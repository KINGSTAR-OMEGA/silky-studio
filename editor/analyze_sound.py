"""Bring ONE outside sound file into the editor's library.
usage: python analyze_sound.py <input file> <out dir (public/sfx/user)> <id> <label> [origin path]
Converts to 44.1 kHz stereo wav (max 20 s), measures the moment (onset / peak), loudness and guesses the group (lane); prints ONE json line = the library item.
Default gain follows the same rule as the project sounds: level relative to the voice's strong-syllable loudness, then x0.4 (browser volume cannot exceed 1)."""
import sys, os, json, subprocess, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sound_class import classify, features
import numpy as np
from scipy import signal
from scipy.io import wavfile

inp, outdir, sid, label = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
origin = sys.argv[5] if len(sys.argv) > 5 else None
KS = 0.4
SR = 44100
PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public")
os.makedirs(outdir, exist_ok=True)
out_wav = os.path.join(outdir, sid + ".wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", inp, "-t", "20", "-ar", str(SR), "-ac", "2", "-sample_fmt", "s16", out_wav], check=True)
sr, x = wavfile.read(out_wav)
x = x.astype(np.float32) / 32768.0
if x.ndim == 1:
    x = np.stack([x, x], 1)
mono = x.mean(1)
dur = len(mono) / sr


def loud(m, win):
    w = min(len(m), int(win * sr))
    if w < 8:
        return float(np.sqrt((m ** 2).mean())) + 1e-9
    c = np.concatenate([[0.0], np.cumsum(m.astype(np.float64) ** 2)])
    idx = np.arange(0, len(m) - w + 1, max(1, int(0.025 * sr)))
    return float(np.sqrt(((c[idx + w] - c[idx]) / w).max())) + 1e-9


env = np.abs(signal.hilbert(mono))
k = max(1, int(0.002 * sr))
env = np.convolve(env, np.ones(k) / k, mode="same")
mx = env.max() + 1e-12
onset = int(np.argmax(env > 0.10 * mx)) / sr
peak = int(np.argmax(env)) / sr
end = (len(env) - int(np.argmax(env[::-1] > 0.10 * mx))) / sr
active = max(0.01, end - onset)
attack = (peak - onset) * 1000
i0 = int(max(0, peak - 0.05) * sr)
seg = mono[i0: i0 + int(0.15 * sr)] * np.hanning(min(len(mono) - i0, int(0.15 * sr)))
spec = np.abs(np.fft.rfft(seg, 4096)) ** 2
fr = np.fft.rfftfreq(4096, 1 / sr)
cent = float((fr * spec).sum() / (spec.sum() + 1e-12))

# guess the group from the NAME / folder first, then from the shape of the sound
lane, why = classify(label, origin or "", features(mono, sr))
anchor = peak if lane == "whoosh" else onset

# the voice reference (cached)
vref_file = os.path.join(outdir, "_vref.json")
if os.path.exists(vref_file):
    vref = json.load(open(vref_file))["vref"]
elif not os.path.exists(os.path.join(PUBLIC, "v3", "voice_only.wav")):
    vref = 0.17  # no reference voice on this computer: a normal speaking level
else:
    voice = os.path.join(PUBLIC, "v3", "voice_only.wav")
    tmp = tempfile.mktemp(suffix=".wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", voice, "-ar", str(SR), "-ac", "1", tmp], check=True)
    vs, vx = wavfile.read(tmp); os.remove(tmp)
    vx = vx.astype(np.float32) / 32768.0
    w = int(0.1 * vs)
    c = np.concatenate([[0.0], np.cumsum(vx.astype(np.float64) ** 2)])
    idx = np.arange(0, len(vx) - w, int(0.05 * vs))
    e = np.sqrt((c[idx + w] - c[idx]) / w); e = e[e > 10 ** (-45 / 20)]
    vref = float(np.percentile(e, 90)) if len(e) else 0.17
    json.dump({"vref": vref}, open(vref_file, "w"))
LEVEL = {"whoosh": -6.0, "ui": -7.5, "click": -3.5, "hit": -1.5}
ref = loud(mono, 0.1)
if lane in ("whoosh", "hit"):
    ref = max(ref, 1.15 * loud(mono, 0.3))
gain = float(min(1.0, vref * 10 ** (LEVEL[lane] / 20) / ref * KS))
print(json.dumps(dict(id=sid, src=os.path.relpath(out_wav, PUBLIC).replace(os.sep, "/"), type="user", role="user", lane=lane, label=label, pack_file=origin, dur=round(dur, 3), anchor=round(float(anchor), 3), gain=round(gain, 4), set="user")))
