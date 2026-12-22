"""Fetch, even out and pack the CC0 materials and skies of ?look=photo (branch realism/look-test).

    python3 tools/look/fetch_materials.py <cache dir>

Only ambientCG and Poly Haven, all CC0 1.0. Needs Pillow, numpy, ffmpeg-free. Writes
  public/look/<name>.c.avif   colour over its own average, times 0.4 (so 1.0 of the average = 0.4 linear), sRGB
  public/look/<name>.n.avif   r, g: normal x, y (OpenGL); b: roughness
  public/look/sky-<name>.avif upper half of the sky, radiance / RANGE to the power 1/2.2; the sun cut out
  public/look/look.json       sizes in metres, average colours, the light of each sky (coarse radiance)
"""
import io, json, pathlib, subprocess, sys, zipfile
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "public/look"
CACHE = pathlib.Path(sys.argv[1]); CACHE.mkdir(parents=True, exist_ok=True)
N = 1024
FINE = {'asphalt', 'asphalt_worn', 'concrete', 'limestone'}   # blotches out too: only the grain is wanted
# name, source, asset, size of the picture in metres, roughness only from the file or fixed, quality
MATS = [
    ("asphalt_worn", "ph", "asphalt_02", 3.0),
    ("asphalt", "acg", "Asphalt025C", 1.5),
    ("concrete", "acg", "Concrete042A", 2.4),
    ("granite", "acg", "Granite002A", 1.0),
    ("grass", "acg", "Grass004", 1.6),
    ("brick", "ph", "red_brick", None),
    ("brick_old", "acg", "Bricks101", None),
    ("limestone", "acg", "Concrete047A", 2.4),
    ("brownstone", "ph", "sandstone_cracks", 1.6),
    ("bark", "acg", "Bark012", 1.0),
    ("slate", "ph", "roof_slates_02", None),
    ("metal", "ph", "blue_metal_plate", 1.5),
    ("leaves", "ph", "leafy_grass", 1.6),
]

def get(url):
    f = CACHE / url.split("/")[-1].replace("?", "_").replace("=", "_")
    if not f.exists():
        subprocess.run(["curl", "-sfL", "--retry", "3", "-A", "material-fetch", "-o", str(f), url], check=True)
    return f.read_bytes()

def maps(src, asset):
    if src == "ph":
        d = json.loads(subprocess.run(["curl", "-sf", f"https://api.polyhaven.com/files/{asset}"], check=True, capture_output=True).stdout)
        pick = lambda *ks: next(d[k]["2k"]["jpg"]["url"] for k in ks if k in d)
        return [Image.open(io.BytesIO(get(pick(*k)))) for k in (("Diffuse", "diff", "col_01", "col_1"), ("nor_gl",), ("Rough", "rough", "arm"))]
    z = zipfile.ZipFile(io.BytesIO(get(f"https://ambientcg.com/get?file={asset}_2K-JPG.zip")))
    pick = lambda k: Image.open(io.BytesIO(z.read(next(n for n in z.namelist() if n.endswith(k)))))
    return [pick("_Color.jpg"), pick("_NormalGL.jpg"), pick("_Roughness.jpg")]

lin = lambda a: np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
srgb = lambda a: np.where(a <= 0.0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - 0.055)

def blur(a, sigma):
    """Gaussian blur that wraps round, by FFT."""
    fx = np.fft.fftfreq(a.shape[1])[None, :]; fy = np.fft.fftfreq(a.shape[0])[:, None]
    g = np.exp(-2 * (np.pi * sigma) ** 2 * (fx ** 2 + fy ** 2))
    return np.stack([np.fft.ifft2(np.fft.fft2(a[..., c]) * g).real for c in range(a.shape[2])], -1)

def save(a, path, q, sub="4:4:4"):
    Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)).save(path, quality=q, subsampling=sub, speed=4)
    return path.stat().st_size

def material(m):
    name, src, asset, size = m
    c, n, r = maps(src, asset)
    fit = lambda im, mode: np.asarray(im.convert(mode).resize((N, N), Image.LANCZOS), np.float64) / 255
    c = lin(fit(c, "RGB"))
    even = blur(c, N / (30 if name in FINE else 9))
    c = c / np.maximum(even, 0.004)                 # slow changes of tone out: they are what shows as a repeat
    c /= c.mean((0, 1))
    n = fit(n, "RGB"); r = fit(r, "L")
    n[..., :2] -= n[..., :2].mean((0, 1)) - 0.5
    s = save(srgb(np.clip(c * 0.4, 0, 1)), OUT / f"{name}.c.avif", 62)
    s += save(np.dstack([n[..., 0], n[..., 1], r]), OUT / f"{name}.n.avif", 60)
    print(f"{name:14} {asset:24} {s / 1e3:6.0f} kB  rough {r.mean():.2f}", flush=True)
    return name, {"asset": asset, "source": src, "size": size, "rough": round(float(r.mean()), 3)}

RANGE = 4.0
def rgbe(b):
    """Radiance .hdr -> float array."""
    i = b.index(b"\n\n") + 2; j = b.index(b"\n", i); h, w = (int(x) for x in b[i:j].split()[1::2]); p = j + 1
    out = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        p += 4
        for ch in range(4):
            x = 0
            while x < w:
                k = b[p]
                if k > 128: out[y, x:x + k - 128, ch] = b[p + 1]; x += k - 128; p += 2
                else: out[y, x:x + k, ch] = np.frombuffer(b, np.uint8, k, p + 1); x += k; p += 1 + k
    return out[..., :3].astype(np.float64) * np.exp2(out[..., 3:].astype(np.float64) - 136)

def sky(name, asset, width=4096):
    d = json.loads(subprocess.run(["curl", "-sf", f"https://api.polyhaven.com/files/{asset}"], check=True, capture_output=True).stdout)
    a = rgbe(get(d["hdri"]["4k"]["hdr"]["url"]))
    H, W = a.shape[:2]; a = a[: H // 2]
    L = a @ [0.2126, 0.7152, 0.0722]
    # where the sun is: the middle of the brightest pixels
    y, x = np.unravel_index(np.argmax(blur(L[..., None], 6)[..., 0]), L.shape)
    med = np.median(L)
    print(f"sky {name}: {W}x{H}, sun u {x / W:.3f} elev {90 - 180 * (y + .5) / H:.1f}, median {med:.3f}, max {L.max():.0f}", flush=True)
    a = a / med                                       # radiance over the sky's median
    cap = RANGE * 1.0
    a = np.minimum(a, cap)                            # the sun itself is a light of its own in the game
    # what the sky sends from each of 32 x 8 patches, for the light on things
    g = a.reshape(8, a.shape[0] // 8, 32, W // 32, 3).mean((1, 3))
    b = a
    s = save((b / RANGE) ** (1 / 2.2), OUT / f"sky-{name}.avif", 84, "4:2:0")
    print(f"   {s / 1e3:.0f} kB")
    return {"asset": asset, "sunU": round(x / W, 4), "sunElev": round(90 - 180 * (y + .5) / H, 1), "range": RANGE, "patches": np.round(g, 3).tolist()}

if __name__ == "__main__":
    from concurrent.futures import ThreadPoolExecutor
    OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(4) as ex:
        a = ex.map(material, MATS); b = [ex.submit(sky, "day", "kloofendal_48d_partly_cloudy_puresky"), ex.submit(sky, "dusk", "belfast_sunset_puresky")]
        meta = {"materials": dict(a), "skies": {"day": b[0].result(), "dusk": b[1].result()}}
    (OUT / "look.json").write_text(json.dumps(meta, separators=(",", ":")))
    print("total", sum(f.stat().st_size for f in OUT.iterdir()) / 1e6, "MB")
