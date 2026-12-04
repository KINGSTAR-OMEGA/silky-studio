"""Train the sound-group classifier from the user's own Ultimate Sound Effects Pack (folder = category) on top of earshot's CLAP embeddings.
Run once in the earshot venv:   <earshot python> train_groups.py <pack_catalog.json> <pack root> <out model.json>
Prints cross-validated accuracy and writes a tiny json model (logistic regression on 512-d CLAP embeddings)."""
import sys, os, json, random, time
import numpy as np
from earshot import vocab
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_predict, StratifiedKFold
from sklearn.metrics import confusion_matrix

cat_file, root, out = sys.argv[1], sys.argv[2], sys.argv[3]
N = int(sys.argv[4]) if len(sys.argv) > 4 else 160
cat = [x for x in json.load(open(cat_file)) if "error" not in x and not x["file"].startswith("_Mister") and not x["longfile"] and 0.02 < x["dur"] < 12]
top = lambda x: x["file"].split("/")[0]
TRUTH = {
    "whoosh": ("Whoosh All type", "Transitions"),
    "ui": ("Pop", "ICON", "Notification", "Beeps", "Coin", "SHAPE", "DATA"),
    "click": ("CLICK", "MOUSE", "BUTTON", "BEATBOX"),
    "hit": ("Hits", "Impact", "SUBDROP", "Cinematic Riser", "CORPORATE RISER", "Metal Slices"),
}
random.seed(11)
paths, labels = [], []
for g, folders in TRUTH.items():
    pool = [x for x in cat if top(x) in folders]
    random.shuffle(pool)
    for x in pool[:N]:
        paths.append(os.path.join(root, x["file"])); labels.append(g)
print("files", len(paths), {g: labels.count(g) for g in TRUTH}, flush=True)
t0 = time.time()
E = vocab.embed_files(paths)
E = np.asarray(E if not isinstance(E, (list, tuple)) else [np.asarray(e).reshape(-1) for e in E], dtype=np.float32)
print("embedded", E.shape, round(time.time() - t0), "s", flush=True)
E = E / (np.linalg.norm(E, axis=1, keepdims=True) + 1e-9)
y = np.array(labels)
clf = LogisticRegression(C=4.0, max_iter=2000)
pred = cross_val_predict(clf, E, y, cv=StratifiedKFold(5, shuffle=True, random_state=1))
acc = float((pred == y).mean())
print("CROSS-VALIDATED accuracy", round(100 * acc, 1), "%")
classes = sorted(set(labels))
print(classes); print(confusion_matrix(y, pred, labels=classes))
clf.fit(E, y)
json.dump({"classes": list(clf.classes_), "W": clf.coef_.round(5).tolist(), "b": clf.intercept_.round(5).tolist(), "cv_accuracy": acc, "n": len(paths)}, open(out, "w"))
print("wrote", out)
