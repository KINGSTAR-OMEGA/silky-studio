"""Mix the Silky Studio project's audio (voice + music + every sound clip) into one 48 kHz / 24-bit wav.
usage: python export_mix.py project.json out.wav
Gains in the project are scaled by 0.4 (browser volume cannot exceed 1); this script divides that back out, so the balance is exactly what the editor plays.

Overall loudness (project "mix", changed 2026-12-04 because the old single-pass loudnorm re-levelled the whole video on its own):
  asis     what you set is what you get, plus the optional overall gain. The voice is NOT processed. If a peak would pass
           -1 dBTP (measured 4x oversampled), only music and sounds dip for that instant. Default for picture projects.
  youtube  ONE fixed gain to about -14 LUFS, peaks held at -2 dBTP by a short limiter. If a recording's peaks are so sharp
           that -14 would mean holding them by more than 3 dB for over 3 % of the time, it stays a little quieter instead.
           The gain is worked out on the first export (the editor stores it), so volume changes made afterwards come
           through exactly. Default for board videos.
The last printed line is a JSON report."""
import sys, json, os, re, subprocess, tempfile
import numpy as np
from scipy import signal, ndimage
from scipy.io import wavfile

SR = 48000
KSCALE = 0.4
HOP = 96  # 2 ms: resolution of the peak-control envelope
PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public")


def tmp_wav():
    fd, p = tempfile.mkstemp(suffix=".wav")
    os.close(fd)
    return p


def load(rel):
    """48 kHz float, two channels. A MONO file goes to both ears at FULL level, exactly as the editor plays it
    (ffmpeg's own mono-to-stereo step would make it 3 dB quieter)."""
    src, tmp = os.path.join(PUBLIC, rel), tmp_wav()
    cmd = ["ffmpeg", "-v", "error", "-y", "-i", src, "-map", "0:a:0", "-ar", str(SR), "-c:a", "pcm_f32le"]
    subprocess.run(cmd + [tmp], check=True)
    x = wavfile.read(tmp)[1]
    if x.ndim == 2 and x.shape[1] > 2:
        subprocess.run(cmd + ["-ac", "2", tmp], check=True)
        x = wavfile.read(tmp)[1]
    os.remove(tmp)
    x = np.array(x, dtype=np.float32)
    if x.ndim == 1:
        x = x[:, None]
    if x.shape[1] == 1:
        x = np.repeat(x, 2, 1)
    return x


def bezier(e, p):
    """vectorised cubic-bezier easing (same maths as the editor): e = (x1, y1, x2, y2), p in 0..1"""
    x1, y1, x2, y2 = e
    t = p.copy()
    for _ in range(10):
        x = ((1 - 3 * x2 + 3 * x1) * t ** 3 + (3 * x2 - 6 * x1) * t ** 2 + 3 * x1 * t) - p
        dx = 3 * (1 - 3 * x2 + 3 * x1) * t ** 2 + 2 * (3 * x2 - 6 * x1) * t + 3 * x1
        t = np.clip(t - x / np.where(np.abs(dx) < 1e-6, 1e-6, dx), 0, 1)
    return (1 - 3 * y2 + 3 * y1) * t ** 3 + (3 * y2 - 6 * y1) * t ** 2 + 3 * y1 * t


def eval_channel(keys, t):
    out = np.full(len(t), keys[0]["v"], dtype=np.float64)
    for a, b in zip(keys[:-1], keys[1:]):
        m = (t >= a["t"]) & (t < b["t"])
        if m.any():
            pr = (t[m] - a["t"]) / (b["t"] - a["t"])
            out[m] = a["v"] + (b["v"] - a["v"]) * bezier(a.get("ease") or [0.65, 0, 0.35, 1], pr)
    out[t >= keys[-1]["t"]] = keys[-1]["v"]
    return out


def zone_db(zones, t):
    """music level by section, 1 s crossfades; same rules as the editor's preview"""
    if not zones:
        return np.zeros(len(t), np.float32)
    db = np.full(len(t), zones[0][2], np.float64)
    for z0, z1, d in zones:
        db[(t >= z0) & (t < z1)] = d
    db[t >= zones[-1][1]] = zones[-1][2]
    padded = np.pad(db, (SR, SR), mode="edge")  # no false fade towards 0 dB at the first and last second
    return signal.fftconvolve(padded, np.ones(SR) / SR, mode="same")[SR:-SR].astype(np.float32)


def peaks4(x, other=None):
    """per sample: the largest 4x oversampled absolute value around it (either ear)"""
    out = np.zeros(len(x), np.float32)
    step, pad = SR * 10, 64
    for a in range(0, len(x), step):
        lo, hi, end = max(0, a - pad), min(len(x), a + step + pad), min(len(x), a + step)
        u = np.abs(signal.resample_poly(x[lo:hi], 4, 1, axis=0)).reshape(hi - lo, 4, 2).max((1, 2))
        out[a:end] = u[a - lo: end - lo]
    return out


def bed_need(v, bed, ceil):
    """per sample: the largest gain for the BED ALONE that keeps voice + bed under the ceiling (the voice is never scaled)"""
    need = np.ones(len(v), np.float32)
    step, pad = SR * 10, 64
    for a in range(0, len(v), step):
        lo, hi, end = max(0, a - pad), min(len(v), a + step + pad), min(len(v), a + step)
        v4 = signal.resample_poly(v[lo:hi], 4, 1, axis=0)
        b4 = signal.resample_poly(bed[lo:hi], 4, 1, axis=0)
        over = (np.abs(v4 + b4) > ceil) & (np.abs(v4) < ceil)
        s4 = np.ones(v4.shape, np.float32)
        s4[over] = np.clip((ceil - np.abs(v4[over])) / (np.abs(b4[over]) + 1e-9), 0, 1)
        s = s4.reshape(hi - lo, 4, 2).min((1, 2))
        need[a:end] = s[a - lo: end - lo]
    return need


def envelope(need, release=0.0):
    """a smooth gain curve that is never above `need`: about 10 ms before and after each peak, optionally a slower recovery"""
    n = int(np.ceil(len(need) / HOP))
    blk = np.pad(need, (0, n * HOP - len(need)), constant_values=1.0).reshape(n, HOP).min(1)
    look = ndimage.minimum_filter1d(blk, 11)
    if release:
        k, y = 1 - np.exp(-HOP / SR / release), 1.0
        for i, v in enumerate(look):
            y = v if v < y else y + (v - y) * k
            look[i] = y
    sm = ndimage.uniform_filter1d(look, 5)
    g = np.interp(np.arange(len(need)), np.arange(n) * HOP + HOP / 2, sm).astype(np.float32)
    return np.minimum(g, ndimage.minimum_filter1d(need, 65))


def limit(x, ceil):
    """hold the true peak of the whole mix under `ceil`; returns (signal, gain curve)"""
    g = envelope(np.minimum(1.0, ceil / np.maximum(peaks4(x), 1e-9)).astype(np.float32), 0.08)
    return x * g[:, None], g


def write(path, x, codec):
    tmp = tmp_wav()
    wavfile.write(tmp, SR, x.astype(np.float32))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-c:a", codec, path], check=True)
    os.remove(tmp)


def loudness(x=None, path=None):
    """(integrated LUFS, true peak dBFS) measured by ffmpeg"""
    tmp = None
    if path is None:
        tmp = path = tmp_wav()
        wavfile.write(tmp, SR, x.astype(np.float32))
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True, encoding="utf8", errors="replace").stderr
    if tmp:
        os.remove(tmp)
    s = r[r.rfind("Summary:"):]
    i = re.search(r"I:\s+(-?[\d.]+|-?inf) LUFS", s)
    p = re.search(r"Peak:\s+(-?[\d.]+|-?inf) dBFS", s)
    f = lambda m: max(-99.0, float(m.group(1))) if m else -99.0
    return f(i), f(p)


def build(proj):
    """-> (voice, bed = music + sound effects), both N x 2 float, before any overall gain or peak control"""
    dur = float(proj["duration"])
    N = int(round(dur * SR))
    voice, bed = np.zeros((N, 2), np.float32), np.zeros((N, 2), np.float32)
    a = proj["audio"]

    def put(dst, x, start_s, gain):
        i0 = int(round(start_s * SR))
        s0 = max(0, -i0)
        i0 = max(0, i0)
        seg = x[s0: s0 + max(0, N - i0)]
        dst[i0: i0 + len(seg)] += seg * gain

    if not a["voice"].get("muted"):
        put(voice, load(a["voice"]["src"]), 0, a["voice"]["gain"] / KSCALE)
    if not a["music"].get("muted"):
        m = load(a["music"]["src"])[:N]
        t = np.arange(len(m)) / SR
        keys = (proj.get("channels") or {}).get("music.db")  # a keyframed volume curve (Graph editor) replaces the sections
        db = eval_channel(keys, t).astype(np.float32) if keys else zone_db(a["music"]["zones"], t)
        put(bed, m * (10 ** (db / 20))[:, None].astype(np.float32), 0, a["music"]["gain"] / KSCALE)
    if not a.get("sfxMuted"):
        cache = {}
        for c in a["sfx"]:
            if c.get("muted"):
                continue
            if c["src"] not in cache:
                cache[c["src"]] = load(c["src"])
            x = cache[c["src"]]
            r = float(c.get("rate", 1.0))
            if abs(r - 1) > 1e-3:
                x = signal.resample_poly(x, 1000, int(round(r * 1000)), axis=0).astype(np.float32)
            pan = max(-1.0, min(1.0, float(c.get("pan") or 0.0)))
            if abs(pan) > 1e-6:  # constant power, centre = unchanged (the same law as the editor's preview)
                ang = (pan + 1) * np.pi / 4
                x = (x * np.array([np.cos(ang), np.sin(ang)]) * np.sqrt(2)).astype(np.float32)
            put(bed, x, c["t"] - c["anchor"] / r, min(1.0, c["gain"]) / KSCALE)
    return voice, bed


def master(proj, voice, bed):
    """-> (finished signal, report)"""
    mix = proj.get("mix") or {}
    mode = mix.get("mode") or ("asis" if proj.get("picture") else "youtube")
    stored = mix.get("masterDb")
    dipped = limited = 0
    capped = False
    if mode == "asis":
        db = float(stored or 0.0)
        k = 10 ** (db / 20)
        v, b = voice * np.float32(k), bed * np.float32(k)
        ceil = 10 ** (-1.0 / 20)
        duck = envelope(bed_need(v, b, ceil))
        y = v + b * duck[:, None]
        dipped = int((duck < 0.89).sum() * 1000 / SR)
        if peaks4(v).max() > ceil:  # the voice by itself is over the ceiling (very high volume): only then the whole mix is held
            y, g = limit(y, ceil)
            limited = int((g < 0.89).sum() * 1000 / SR)
    else:
        raw = voice + bed
        ceil = 10 ** (-2.0 / 20)
        if stored is None:
            i = loudness(raw)[0]
            db = 0.0 if i < -60 else -14.0 - i
            for _ in range(10 if i >= -60 else 0):
                z, g = limit(raw * np.float32(10 ** (db / 20)), ceil)
                if (g < 10 ** (-3 / 20)).mean() > 0.03:  # too much of the video would be squashed: stay a little quieter
                    db -= 0.4
                    capped = True
                    continue
                got = loudness(z)[0]
                if capped or abs(got + 14.0) <= 0.1:
                    break
                db += -14.0 - got
        else:
            db = float(stored)
        y, g = limit(raw * np.float32(10 ** (db / 20)), ceil)
        limited = int((g < 0.89).sum() * 1000 / SR)
    return y, dict(mode=mode, masterDb=round(db, 2), dippedMs=dipped, limitedMs=limited, capped=capped)


def main():
    proj = json.load(open(sys.argv[1], encoding="utf8"))
    out = sys.argv[2]
    voice, bed = build(proj)
    y, report = master(proj, voice, bed)
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    over = float(np.abs(y).max())
    write(out, y / over * 0.999 if over > 1 else y, "pcm_s24le")
    report["lufs"], report["peak"] = loudness(path=out)
    print("mixed ->", out, "|", report["mode"], "overall %+.2f dB, %.1f LUFS, true peak %.1f dBFS" % (report["masterDb"], report["lufs"], report["peak"]))
    print(json.dumps(report))


if __name__ == "__main__":
    main()
