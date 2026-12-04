"""Re-guess the group of every sound in the user library (public/sfx/user/library.json) with the improved rules.
usage: python regroup.py <public dir>   -> prints a json object {id: {"lane": group, "why": reason, "old": old lane}}"""
import sys, os, json, subprocess, tempfile
import numpy as np
from scipy.io import wavfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sound_class import classify, features

pub = sys.argv[1]
lib_file = os.path.join(os.environ.get("SILKY_USERLIB") or os.path.join(pub, "sfx", "user"), "library.json")
lib = json.load(open(lib_file, encoding="utf8")) if os.path.exists(lib_file) else []
out = {}
for it in lib:
    wav = os.path.join(pub, it["src"])
    if not os.path.exists(wav):
        continue
    sr, x = wavfile.read(wav)
    x = x.astype(np.float32) / 32768.0
    mono = x.mean(1) if x.ndim == 2 else x
    g, why = classify(it.get("label", ""), it.get("pack_file") or "", features(mono, sr))
    out[it["id"]] = {"lane": g, "why": why, "old": it.get("lane")}
print(json.dumps(out))
