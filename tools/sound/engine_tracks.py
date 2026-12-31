"""How fast each recorded engine turns, moment by moment: python tools/sound/engine_tracks.py   writes tools/sound/takes/tracks.json (numpy, ffmpeg).

An engine is heard as a comb of tones above its firing frequency. Every 40 ms the comb that fits best is looked for, then the smoothest way
through all of them. PARTS says where that can be trusted and between which limits it lies (seen by eye on the pictures `--look dir` draws).
src/car-voice.js takes its pieces only from there."""
import json, os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)) + '/takes/'
SR, HOP, WIN = 32000, 0.04, 0.32
PARTS = {  # [from s, to s, lowest, highest firing frequency, how it pulls there: 0 not at all, 1 hard]
    'petrol': [(0, 5.0, 22, 30, 0), (5.3, 7.7, 31, 75, 1), (8.6, 9.5, 56, 86, 1), (9.4, 10.4, 80, 105, 1), (10.4, 12.6, 88, 105, 0)],
    'petrol2': [(0, 7.5, 24, 33, 0), (7.7, 8.8, 33, 42, 0.3), (9.0, 10.2, 40, 92, 0.8), (11.8, 20.2, 48, 100, 0.9), (20.9, 26.2, 56, 100, 1), (27.2, 34, 50, 75, 0.2)],
    'diesel': [(0, 5.2, 26, 42, 0), (5.3, 9.0, 34, 44, 0.1), (9.1, 10.2, 36, 114, 1), (10.2, 14, 74, 114, 0), (14.4, 19.3, 54, 68, 0.4), (19.5, 21.5, 58, 118, 1), (21.6, 31.6, 46, 102, 0.7)],
    'eight': [(0, 4.7, 33, 76, 0.9)],
    'coach': [(2.4, 7.1, 58, 92, 1), (8.7, 28.7, 74, 124, 0.9)],
}


def samples(name):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', HERE + name + '.ogg', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, '<f4').astype(float)


def track(x, lo, hi):
    k = 8; n = len(x) // k * k; f = np.fft.rfft(x[:n]); f[len(f) // k:] = 0; y = np.fft.irfft(f, n)[::k]; s = SR / k
    W, H, N = int(WIN * s), int(HOP * s), 8192; w = np.hanning(W); F = np.geomspace(lo, hi, 160); S = []
    for i in range(0, max(1, len(y) - W), H):
        m = np.log(np.abs(np.fft.rfft(y[i:i + W] * w[:len(y[i:i + W])], N)) + 1e-7); m = np.clip(m - np.convolve(m, np.ones(121) / 121, 'same'), -1, 3)
        at = lambda q: np.interp(q * N / s, np.arange(len(m)), m, right=0)
        S.append(sum(at(F * h) / h ** 0.35 for h in range(1, 7)) - 0.6 * sum(at(F * (h + 0.5)) for h in range(0, 4)))
    S = np.array(S); D = S.copy(); P = np.zeros(S.shape, int); idx = np.arange(len(F)); R = 9
    for i in range(1, len(S)):
        best = np.full(len(F), -1e9)
        for d in range(-R, R + 1):
            v = np.full(len(F), -1e9); a, b = slice(max(0, d), len(F) + min(0, d)), slice(max(0, -d), len(F) + min(0, -d)); v[a] = D[i - 1][b] - abs(d) * 0.18
            up = v > best; best[up] = v[up]; P[i][up] = idx[up] - d
        D[i] = best + S[i]
    j = int(D[-1].argmax()); way = [j]
    for i in range(len(S) - 1, 0, -1): j = P[i][j]; way.append(j)
    f = F[way[::-1]]; q = np.convolve(np.pad(f, 2, 'edge'), np.ones(5) / 5, 'valid'); return q


def main():
    out = {}; look = sys.argv[sys.argv.index('--look') + 1] if '--look' in sys.argv else None
    for name, parts in PARTS.items():
        x = samples(name); n = int(len(x) / SR / HOP); f = np.zeros(n); pull = np.zeros(n)
        for a, b, lo, hi, load in parts:
            t = track(x[int(a * SR):int(b * SR)], lo, hi)
            for i, v in enumerate(t):
                k = int(round((a + WIN / 2) / HOP)) + i
                if k < n: f[k] = v; pull[k] = load
        e = np.array([np.sqrt(np.mean(x[max(0, int((i * HOP - 0.08) * SR)):int((i * HOP + 0.08) * SR)] ** 2)) for i in range(n)])
        out[name] = {'hop': HOP, 'f': [round(float(v), 1) for v in f], 'pull': [round(float(v), 1) for v in pull], 'level': [round(float(v), 4) for v in e]}
        good = f > 0; print(name, f'{len(x) / SR:.1f} s, {good.sum() * HOP:.1f} s of use, {f[good].min():.0f} to {f[good].max():.0f} firings a second')
        if look:
            k = 40; m = len(x) // k * k; X = np.fft.rfft(x[:m]); X[len(X) // k:] = 0; y = np.fft.irfft(X, m)[::k]; s = SR / k; W = int(0.4 * s); step = max(1, len(y) // 900); C = []
            for i in range(0, len(y) - W, step): v = np.log(np.abs(np.fft.rfft(y[i:i + W] * np.hanning(W), 1024))[:400] + 1e-6); C.append(v - np.convolve(v, np.ones(61) / 61, 'same'))
            im = np.stack([np.clip((np.array(C).T + 0.5) / 3, 0, 1) * 230] * 3, 2).astype(np.uint8)[::-1].copy()
            for i in np.nonzero(good)[0]:
                c, r = int((i * HOP * s - W / 2) / step), 399 - int(f[i] * 1024 / s)
                if 0 <= c < im.shape[1]: im[r - 1:r + 1, c] = [255, 60, 40]
            open(f'{look}/{name}.ppm', 'wb').write(b'P6 %d %d 255\n' % (im.shape[1], im.shape[0]) + im.tobytes())
    json.dump(out, open(HERE + 'tracks.json', 'w'), separators=(',', ':'))


main()
