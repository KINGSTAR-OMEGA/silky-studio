"""SMART regroup: LISTENS to each sound with earshot's CLAP model (runs in the earshot venv).
If editor/group_model.json exists (trained on the user's own pack folders by train_groups.py) it is used; otherwise CLAP text prompts decide.
usage: <earshot venv python> smart_group.py <public dir> [id1 id2 ...]   -> json {id: {"lane":..., "why":..., "old":...}}
Name / folder words win when they are clear (the person who named the file knew what it is); otherwise the listening decides."""
import sys, os, json
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sound_class import keyword_group

pub = sys.argv[1]
only = set(sys.argv[2:])
here = os.path.dirname(os.path.abspath(__file__))
lib = json.load(open(os.path.join(os.environ.get("SILKY_USERLIB") or os.path.join(pub, "sfx", "user"), "library.json"), encoding="utf8"))
items = [it for it in lib if (not only or it["id"] in only) and os.path.exists(os.path.join(pub, it["src"]))]
paths = [os.path.join(pub, it["src"]).replace("\\", "/") for it in items]
model_file = os.path.join(here, "group_model.json")
guess = {}   # id -> (lane, why)

if paths and os.path.exists(model_file):
    from earshot import vocab
    m = json.load(open(model_file))
    W = np.array(m["W"], dtype=np.float32); b = np.array(m["b"], dtype=np.float32); classes = m["classes"]
    E = vocab.embed_files(paths)
    E = np.asarray(E if not isinstance(E, (list, tuple)) else [np.asarray(e).reshape(-1) for e in E], dtype=np.float32)
    E = E / (np.linalg.norm(E, axis=1, keepdims=True) + 1e-9)
    Z = E @ W.T + b
    P = np.exp(Z - Z.max(1, keepdims=True)); P /= P.sum(1, keepdims=True)
    for it, p in zip(items, P):
        k = int(p.argmax()); guess[it["id"]] = (classes[k], f"listened: {classes[k]} {p[k] * 100:.0f} % (trained on your pack, {m.get('cv_accuracy', 0) * 100:.0f} % cross-checked)")
elif paths:
    from earshot import api
    PROMPTS = {
        "whoosh": ["a whoosh", "a swoosh passing by", "a fast air swipe transition"],
        "ui": ["a soft pop", "a notification ding", "a bubble pop", "an interface beep"],
        "click": ["a mouse click", "a keyboard key press", "a button click"],
        "hit": ["a deep cinematic impact hit", "a boom", "a rising riser"],
    }
    scores = {p: {} for p in paths}
    for g, qs in PROMPTS.items():
        for q in qs:
            r = api.rank(paths, q)
            rows = r if isinstance(r, list) else r.get("ranked") or r.get("results")
            for row in rows:
                p = row["path"].replace("\\", "/")
                scores[p][g] = max(scores[p].get(g, -9.0), float(row["z"]))
    for it, p in zip(items, paths):
        s = scores[p]; best = max(s, key=s.get)
        guess[it["id"]] = (best, "listened: " + ", ".join(f"{g} {z:.1f}" for g, z in sorted(s.items(), key=lambda x: -x[1])[:2]))

out = {}
for it in items:
    lane, why = guess.get(it["id"], (it.get("lane", "ui"), "no listening result"))
    kg, word = keyword_group(" ".join([it.get("label", ""), os.path.basename(os.path.dirname(it.get("pack_file") or ""))]))
    if kg:
        why = f"name/folder says “{word}”" + ("" if kg == lane else f" (listening said {lane})")
        lane = kg
    out[it["id"]] = {"lane": lane, "why": why, "old": it.get("lane")}
print(json.dumps(out))
