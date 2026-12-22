"""The kit's pattern book: every part of tools/interiors/kit/, to look at and to count.

    python3 tools/interiors/kit/_gallery.py [outdir] [--shoot] [--only text] [--group chairs] [--serve]

Writes all parts at both levels of detail to outdir (default: interior-kit in the temporary directory)
with a small viewer, prints what each costs, and lists faults: faces with no area, coloured faces
that lie in one plane on top of each other (they flicker), parts that stand below the floor. --shoot
photographs them in sheets of twelve, from a standing person's eyes 1.5 m and more away; surfaces
seen from behind are drawn in magenta and reported. --serve [port] keeps the viewer open.
"""
import array
import json
import math
import pathlib
import subprocess
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3]))
from tools.interiors.kit import _draw as kit  # noqa: E402


def flicker(P):
    """Pairs of faces that look the same way, lie in one plane and overlap in different colours."""
    planes, out = {}, []
    for w, c, _ in P.faces:
        n = kit.normal(w)
        d = kit._dot(n, w[0])
        k = max(range(3), key=lambda i: abs(n[i]))
        q = [tuple(p[i] for i in range(3) if i != k) for p in w]
        if kit._area(q) < 0:
            q.reverse()
        planes.setdefault((round(n[0], 2) + 0.0, round(n[1], 2) + 0.0, round(n[2], 2) + 0.0, round(d / .0006)), []).append((q, c, w))
    for g in planes.values():
        if len({f[1] for f in g}) < 2:
            continue
        g = [(q, c, w, min(p[0] for p in q), max(p[0] for p in q), min(p[1] for p in q), max(p[1] for p in q)) for q, c, w in g]
        g.sort(key=lambda f: f[3])
        for i, a in enumerate(g):
            for b in g[i + 1:]:
                if b[3] > a[4] - .002:
                    break
                if a[1] == b[1] or b[5] > a[6] - .002 or b[6] < a[5] + .002:
                    continue
                r = a[0]
                for (x0, y0), (x1, y1) in zip(b[0], b[0][1:] + b[0][:1]):
                    s, r = r, []
                    f = lambda p: (x1 - x0) * (p[1] - y0) - (y1 - y0) * (p[0] - x0)
                    for p, q in zip(s, s[1:] + s[:1]):
                        u, v = f(p), f(q)
                        if u >= 0:
                            r.append(p)
                        if (u > 0) != (v > 0) and abs(u - v) > 1e-12:
                            t = u / (u - v)
                            r.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
                    if len(r) < 3:
                        break
                if len(r) >= 3 and kit._area(r) > 4e-5:
                    out.append((round(kit._area(r) * 1e4, 1), tuple(round(x, 3) for x in a[2][0]), tuple(round(x) for x in kit.rgb(a[1])), tuple(round(x) for x in kit.rgb(b[1]))))
    return out


def pack(names):
    recs, blob, faults = [], array.array("f"), []
    for n in names:
        i = kit.info(n)
        rec = {"hang": i.mount == "wall" and (i.note.endswith(" is at y = 0.") or "y = 0" in (i.fn.__doc__ or "")), "name": n, "group": i.group, "origin": i.mount, "tris": [], "at": []}
        for lod in (0, 1):
            P = kit.build(n, lod)
            start = len(blob) // 10
            for w, c, sh in P.faces:
                m = kit.normal(w)
                if any(not math.isfinite(x) for p in w for x in p):
                    raise SystemExit(f"{n}: not a number")
                c = kit.settle(c)[0]                       # as the kit file will hold it
                rgb = [[min(1, x / 255 * s) for x in kit.rgb(c)] for s in sh]
                for k in range(1, len(w) - 1):
                    for v in (0, k, k + 1):
                        blob.extend((*w[v], *m, *rgb[v], c.kind))
            rec["tris"].append(P.triangles)
            rec["at"].append([start, len(blob) // 10 - start])
            if not lod:
                rec["size"], rec["solids"], rec["lamps"], rec["seats"] = P.size, P.solids, P.lamps, P.seats
                if i.mount in ("floor", "wall", "top") and P.size[2] < -.007 and not rec["hang"]:
                    faults.append(f"{n}: goes {-P.size[2]:.3f} m below its foot")
                if i.mount == "wall" and P.size[4] < -.002:
                    faults.append(f"{n}: goes {-P.size[4]:.3f} m into the wall")
                if i.mount == "ceiling" and P.size[3] > .002:
                    faults.append(f"{n}: goes above the ceiling")
                for f in flicker(P)[:3]:
                    faults.append(f"{n}: flicker {f}")
        recs.append(rec)
    return recs, blob, faults


PAGE = """<!doctype html><meta charset="utf-8"><title>interior kit</title>
<style>body{margin:0;background:#ddd}#l div{position:absolute;color:#111;background:#fffc;padding:1px 5px;font:12px sans-serif}</style><div id="l"></div>
<script type="importmap">{"imports":{"three":"/three/three.module.js"}}</script>
<script type="module">
import * as T from 'three';
const data = await (await fetch('scene.json')).json(), buf = new Float32Array(await (await fetch('scene.bin')).arrayBuffer());
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.setScissorTest(true); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; document.body.prepend(r.domElement);
const s = new T.Scene(); s.background = new T.Color('#e6e1d8'); s.add(new T.HemisphereLight('#f4f3ee', '#a89a88', 2.0)); const sun = new T.DirectionalLight('#fff3df', 1.7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0008; sun.shadow.normalBias = .006; s.add(sun, sun.target);
const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#b9a98f'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#a39276'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256); g.strokeStyle = '#ada08a'; g.lineWidth = 1; g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(40, 40); tex.anisotropy = 8;
const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshLambertMaterial({ map: tex })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
const wall = new T.Mesh(new T.PlaneGeometry(40, 8), new T.MeshLambertMaterial({ color: '#dcd8cc' })); wall.receiveShadow = true; s.add(wall);
const ceil = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshLambertMaterial({ color: '#efede6' })); ceil.rotation.x = Math.PI / 2; s.add(ceil);
const top = new T.Mesh(new T.BoxGeometry(1.6, .04, .8), new T.MeshLambertMaterial({ color: '#c9b08c' })); top.castShadow = top.receiveShadow = true; s.add(top);
const mat = new T.MeshLambertMaterial({ vertexColors: true }), lampm = new T.MeshBasicMaterial({ vertexColors: true }), glass = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .32, depthWrite: false }), back = new T.MeshBasicMaterial({ color: '#ff00ff', side: T.BackSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
const cache = new Map(), geo = (i, e) => { const k = i * 2 + e; if (cache.has(k)) return cache.get(k); const [o, n] = data[i].at[e], out = [[], [], []], c = new T.Color();
  for (let v = o; v < o + n; v++) { const a = v * 10, q = buf[a + 9]; c.setRGB(buf[a + 6], buf[a + 7], buf[a + 8], T.SRGBColorSpace); out[q === 1 || q === 4 ? 1 : q === 2 ? 2 : 0].push(buf[a], buf[a + 1], buf[a + 2], buf[a + 3], buf[a + 4], buf[a + 5], c.r, c.g, c.b); }
  const gs = out.map((l) => { if (!l.length) return null; const b = new T.InterleavedBuffer(new Float32Array(l), 9), x = new T.BufferGeometry(); x.setAttribute('position', new T.InterleavedBufferAttribute(b, 3, 0)); x.setAttribute('normal', new T.InterleavedBufferAttribute(b, 3, 3)); x.setAttribute('color', new T.InterleavedBufferAttribute(b, 3, 6)); return x; }); cache.set(k, gs); return gs; };
const cam = new T.PerspectiveCamera(42, 1, .05, 80); let group;
const draw = (i, e, view, X, Y, W, H, near = 1) => { const b = data[i], [x0, x1, y0, y1, z0, z1] = b.size; if (group) s.remove(group); group = new T.Group(); s.add(group);
  const [m, l, gl] = geo(i, e); if (m) { const a = new T.Mesh(m, mat); a.castShadow = a.receiveShadow = true; group.add(a, new T.Mesh(m, back)); } if (l) group.add(new T.Mesh(l, lampm)); if (gl) group.add(new T.Mesh(gl, glass));
  const lift = b.origin === 'ceiling' ? Math.max(2.7, .4 - y0) : b.origin === 'top' ? .76 : b.hang ? 1.15 - y0 : 0; group.position.y = lift; ceil.visible = b.origin === 'ceiling'; ceil.position.y = lift; top.visible = b.origin === 'top'; top.position.set(0, .739, 0); wall.visible = (b.origin === 'wall' ) && view !== 'rear'; wall.position.set(0, 4, 0);
  const c = new T.Vector3((x0 + x1) / 2, (y0 + y1) / 2 + lift, (z0 + z1) / 2), R = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2, t = ({ front: 32, left: -38, face: 0, rear: 212 }[view]) * Math.PI / 180;
  cam.aspect = W / H; cam.updateProjectionMatrix(); const d = Math.max(b.origin === 'top' || R < .3 ? .75 : 1.35, R / Math.tan(21 * Math.PI / 180) * 1.08) * near, up = Math.max(-.5, Math.min(.6, (1.62 - c.y) / d));
  cam.position.set(c.x + Math.sin(t) * d * Math.sqrt(1 - up * up), c.y + up * d, c.z + Math.cos(t) * d * Math.sqrt(1 - up * up)); cam.lookAt(c);
  const S = Math.max(1, R * 1.3); Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: .1, far: 30 }); sun.shadow.camera.updateProjectionMatrix(); sun.target.position.copy(c); sun.position.set(c.x - 5, c.y + 8, c.z + (view === 'rear' ? -6 : 6));
  r.setViewport(X, Y, W, H); r.setScissor(X, Y, W, H); r.render(s, cam);
  const px = new Uint8Array(W * H * 4), G = r.getContext(); G.readPixels(X, Y, W, H, G.RGBA, G.UNSIGNED_BYTE, px); let bad = 0; for (let j = 0; j < px.length; j += 4) if (px[j] > 250 && px[j + 1] < 5 && px[j + 2] > 250) bad++; return bad; };
window.sheet = (list, cols, rows, view, e = 0, near = 1) => { const W = Math.floor(innerWidth / cols), H = Math.floor(innerHeight / rows), L = document.getElementById('l'), bad = []; L.textContent = ''; r.setViewport(0, 0, innerWidth, innerHeight); r.setScissor(0, 0, innerWidth, innerHeight); r.setClearColor('#888'); r.clear();
  list.forEach((i, k) => { const x = (k % cols) * W, y = Math.floor(k / cols) * H, b = data[i]; const n = draw(i, e, view, x, innerHeight - y - H, W - 2, H - 2, near); if (n > 3) bad.push(`${b.name} (${view}): ${n} pixels from behind`); const d = document.createElement('div'); d.style.left = x + 'px'; d.style.top = y + 'px'; d.textContent = `${b.name}  ${b.tris[0]}/${b.tris[1]}`; L.append(d); }); return bad; };
window.kit = data; let at = 0, v = 0, e = 0; const vs = ['front', 'left', 'face', 'rear'], go = () => window.sheet([...Array(12).keys()].map((k) => at + k).filter((k) => k < data.length), 4, 3, vs[v], e); go();
addEventListener('keydown', (k) => { if (k.key === 'ArrowRight' && at + 12 < data.length) at += 12; if (k.key === 'ArrowLeft') at = Math.max(0, at - 12); if (k.key === 'v') v = (v + 1) % 4; if (k.key === 'e') e = 1 - e; go(); });
document.title = 'ready';
</script>"""

SHOOT = """const { chromium } = require('playwright'); const [port, out, views, lods, near, cols, rows] = process.argv.slice(1);
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: 1880, height: 1290 } });
p.on('pageerror', (x) => console.log('page error:', x.message)); p.on('console', (x) => { if (x.type() === 'error') console.log('console:', x.text()); });
await p.goto(`http://127.0.0.1:${port}/`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 }); const n = await p.evaluate(() => window.kit.length), C = Number(cols), R = Number(rows);
for (let i = 0; i < n; i += C * R) for (const v of views.split(',')) for (const e of lods.split(',')) { const bad = await p.evaluate(([i, n, v, e, near, C, R]) => window.sheet([...Array(C * R).keys()].map((k) => i + k).filter((k) => k < n), C, R, v, e, near), [i, n, v, Number(e), Number(near), C, R]); bad.forEach((x) => console.log(x)); await p.screenshot({ path: `${out}/sheet-${String(i / (C * R)).padStart(2, '0')}-${v}${e === '1' ? '-far' : ''}.jpg`, type: 'jpeg', quality: 88 }); }
await b.close(); })().catch((x) => { console.error(x); process.exit(1); });"""


def serve(out, three, port=0):
    import http.server
    import threading

    class Handler(http.server.SimpleHTTPRequestHandler):
        def translate_path(self, path):
            path = path.split("?")[0]
            return str(three / path[7:]) if path.startswith("/three/") else str(out / (path.strip("/") or "index.html"))

        def log_message(self, *a):
            pass
    s = http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def main():
    import argparse
    import tempfile
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("outdir", nargs="?", default=str(pathlib.Path(tempfile.gettempdir()) / "interior-kit"))
    ap.add_argument("--shoot", action="store_true")
    ap.add_argument("--serve", nargs="?", type=int, const=0, default=None)
    ap.add_argument("--only", default="")
    ap.add_argument("--group", default="")
    ap.add_argument("--views", default="front")
    ap.add_argument("--lods", default="0")
    ap.add_argument("--near", default="1")
    ap.add_argument("--grid", default="4x3")
    ap.add_argument("--quiet", action="store_true")
    a = ap.parse_args()
    groups, only = [g for g in a.group.split(",") if g], [q for q in a.only.split(",") if q]
    names = [n for n in kit.names() if (not groups or kit.info(n).group in groups) and (not only or any(q in n for q in only))]
    recs, blob, faults = pack(names)
    out = pathlib.Path(a.outdir).resolve()
    out.mkdir(parents=True, exist_ok=True)
    (out / "scene.json").write_text(json.dumps(recs))
    (out / "scene.bin").write_bytes(blob.tobytes())
    (out / "index.html").write_text(PAGE)
    if not a.quiet:
        for r in recs:
            x0, x1, y0, y1, z0, z1 = r["size"]
            print(f"  {r['name']:26s} {r['tris'][0]:5d} /{r['tris'][1]:5d}   {x1 - x0:.2f} x {z1 - z0:.2f} x {y1 - y0:.2f}")
    for f in faults:
        print("FAULT", f)
    print(f"{len(recs)} parts, {sum(r['tris'][0] for r in recs):,} triangles near, {sum(r['tris'][1] for r in recs):,} far -> {out}")
    if a.shoot or a.serve is not None:
        s = serve(out, pathlib.Path(__file__).resolve().parents[3] / "node_modules/three/build", a.serve or 0)
        port = s.server_address[1]
        if a.shoot:
            for old in out.glob("sheet-*.jpg"):
                old.unlink()
            subprocess.run(["node", "-e", SHOOT, str(port), str(out), a.views, a.lods, a.near, *a.grid.split("x")], check=True)
        if a.serve is not None:
            import threading
            print(f"http://127.0.0.1:{port}/  arrows: next sheet, e: far level, v: view, Ctrl-C to stop")
            try:
                threading.Event().wait()
            except KeyboardInterrupt:
                pass
        s.shutdown()


if __name__ == "__main__":
    main()
