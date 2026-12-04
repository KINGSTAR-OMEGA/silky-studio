"""Guess which GROUP a sound belongs to: whoosh | ui (taps & dings) | click (clicks & keys) | hit (hits & risers).
1) the NAME and the folder it came from say most (whoosh, swipe, click, impact, pop, ding ...): earliest keyword wins;
2) otherwise the SHAPE of the sound decides (length, attack, noise vs tone, low or high, where the loudest point is).
Returns (group, why). Used by analyze_sound.py (new imports) and regroup.py (re-guessing the library)."""
import re
import numpy as np
from scipy import signal

KEYWORDS = {
    "whoosh": r"whoosh|swoosh|swish|swipe|slide|sweep|fly[\s_-]?by|flyby|transition|swirl|woosh|whip|zip|wind",
    "hit": r"impact|boom|thud|slam|punch|explosion|stinger|riser|rise|build[\s_-]?up|crash|thump|sub[\s_-]?drop|subdrop|bass[\s_-]?drop|\bhit\b|hits|cinematic|drum|kick",
    "click": r"click|keyboard|key[\s_-]?press|keystroke|typing|\bkey\b|\bkeys\b|mouse|button|switch|\btick\b|\btap\b|snap|clack|trigger",
    "ui": r"pop|ding|bell|chime|notification|notify|beep|ping|coin|success|error|alert|bubble|bloop|blip|icon|sparkle|pluck|ui[\s_-]|\bui\b|message|toggle|confirm|complete|bounce|boing",
}


def keyword_group(text: str):
    t = text.lower()
    best = None
    for g, rx in KEYWORDS.items():
        m = re.search(rx, t)
        if m and (best is None or m.start() < best[1]):
            best = (g, m.start(), m.group(0))
    return (best[0], best[2]) if best else (None, None)


def features(mono: np.ndarray, sr: int) -> dict:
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
    seg = mono[i0: i0 + int(0.15 * sr)]
    seg = seg * np.hanning(len(seg)) if len(seg) > 8 else seg
    spec = np.abs(np.fft.rfft(seg, 4096)) ** 2 + 1e-18
    fr = np.fft.rfftfreq(4096, 1 / sr)
    cent = float((fr * spec).sum() / spec.sum())
    band = (fr > 100) & (fr < 10000)
    flat = float(np.exp(np.mean(np.log(spec[band]))) / np.mean(spec[band]))
    low = float(spec[fr < 250].sum() / spec.sum())
    hi = float(spec[fr > 4000].sum() / spec.sum())
    return dict(onset=onset, peak=peak, end=end, active=active, attack=attack, cent=cent, flat=flat, low=low, hi=hi, peak_pos=(peak - onset) / active)


def classify(label: str, origin: str, f: dict):
    """-> (group, why)"""
    parts = [p for p in re.split(r"[\\/]", origin or "") if p][-3:]
    g, word = keyword_group(" ".join([label] + parts))
    if g:
        return g, f"name/folder says “{word}”"
    a, att, cent, flat = f["active"], f["attack"], f["cent"], f["flat"]
    if a < 0.12:
        return ("click", "very short and sharp") if cent < 6500 else ("ui", "very short and bright")
    if f["peak_pos"] > 0.6 and a > 1.2:
        return "hit", "builds up to a peak (riser)"
    if cent < 350 and a > 0.35 and att < 150:
        return "hit", "low and heavy with a tail"
    if flat > 0.04 and 0.25 <= a <= 3.5 and (att >= 35 or f["peak_pos"] > 0.25):
        return "whoosh", "noise-like swell"
    if flat < 0.04 and 0.06 <= a <= 2.2:
        return "ui", "pitched / tonal"
    if att < 15 and a < 0.5:
        return "click", "sharp and short"
    return "ui", "no strong sign (default)"
