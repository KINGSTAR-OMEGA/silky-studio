"""Write the sound design (video.json) of a LIVE VIDEO: a video that Silky Studio plays straight from its code.

A live video is the folder  pilot/live/<id>/  with
    video.tsx   the picture (a Remotion component; it may import video.json to time things to the sounds)
    design.py   calls this module and saves video.json
Silky Studio finds the folder by itself and creates the project "live-<id>" once. When design.py is run again, the
editor takes over what changed in the design and keeps everything the user changed there (matched by sound id, so
give every sound an id that stays the same between runs).

Sounds come from the owner's pack (the signature set was cut from it) when it is on this computer; check the starred
sounds first (tools/starred.py of the video-sound-design skill). Elsewhere, or with SILKY_SOUNDS=starter, the sounds in
tools/starter_sounds/ are used: they are made by code and free to share.
"""
import io, json, os, shutil, subprocess, tempfile
import numpy as np, soundfile as sf, scipy.signal as ss

SR = 48000
KS = 0.4                                    # project gain 0.4 = 100 % (a browser cannot play above 1)
PILOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIG = os.path.join(os.path.expanduser("~"), ".claude", "skills", "video-sound-design", "assets", "signature_set").replace("\\", "/") + "/"
PACK = (os.environ.get("SILKY_PACK") or os.path.join(PILOT, "..", "..", "Chrome downlaods", "The Ultimate Sound Effects Pack")).replace("\\", "/") + "/The Ultimate Sound Effects Pack/The Ultimate Sound Effects Pack/"
STARTER = os.path.join(PILOT, "tools", "starter_sounds").replace("\\", "/") + "/"
STARTER_FILES = {"whoosh": "whoosh_s_00", "riser": "riser_s_00", "impact": "impact_00", "pop": "pop_00", "arrive": "pop_01", "click": "click_00",
                 "ding": "ding_soft_00", "key": "key_00", "bell": "chime_00", "paper": "swell_down_00"}


def _short(path):
    """what is written into video.json: where a sound came from, without the folders of this computer"""
    p = path.replace("\\", "/")
    for root, name in ((SIG, "signature_set/"), (PACK, "pack/"), (STARTER, "starter/")):
        if p.startswith(root):
            return name + p[len(root):]
    return os.path.basename(p)

# name: (file, longest seconds kept, level in dB against the -18 dB reference, lane, label, sustained?)
SOUNDS = {
    "whoosh": (SIG + "whoosh_s_00.wav", 1.3, -5, "whoosh", "Whoosh", False),
    "riser": (SIG + "riser_s_00.wav", 2.4, -9, "hit", "Riser", False),
    "impact": (SIG + "impact_00.wav", 3.0, -2, "hit", "Impact", False),
    "pop": (SIG + "pop_00.wav", 0.3, -3, "ui", "Pop", False),
    "arrive": (SIG + "pop_01.wav", 0.2, -5.5, "ui", "Message bubble", False),
    "click": (SIG + "click_00.wav", 0.25, -2, "click", "Click", False),
    "ding": (SIG + "ding_short_00.wav", 1.2, -5, "ui", "Ding", False),
    "key": (SIG + "key_00.wav", 0.17, -5, "click", "Key tick", False),      # key_01.wav is silent
    "bell": (PACK + "Alarm/bells-positive-sound-SBA-300462621.mp3", 1.4, -4, "ui", "Bell", False),
    "paper": (PACK + "PAPER/Paper Whoosh.wav", 1.0, -6, "hit", "Paper whoosh", False),
}
if os.environ.get("SILKY_SOUNDS") == "starter" or not os.path.isdir(SIG):
    SOUNDS = {n: (STARTER + STARTER_FILES[n] + ".wav",) + v[1:] for n, v in SOUNDS.items()}
GROUPS = [{"id": "whoosh", "name": "Whoosh", "color": "#5b8def"}, {"id": "ui", "name": "Taps & dings", "color": "#a97bff"},
          {"id": "click", "name": "Clicks & keys", "color": "#2bb673"}, {"id": "hit", "name": "Hits & risers", "color": "#ff8a4c"},
          {"id": "bg", "name": "Background", "color": "#b5c26a"}]


def _read(path):
    """48 kHz, two channels; any format ffmpeg reads. A silent file is an error."""
    fd, tmp = tempfile.mkstemp(suffix=".wav"); os.close(fd)
    try:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-map", "0:a:0", "-c:a", "pcm_f32le", tmp], check=True)
        x, sr = sf.read(tmp, dtype="float32", always_2d=True)
    finally:
        os.remove(tmp)
    if x.shape[1] == 1:
        x = np.repeat(x, 2, 1)
    x = x[:, :2]
    if sr != SR:
        x = ss.resample_poly(x, SR, sr, axis=0).astype(np.float32)
    assert len(x) and np.abs(x).max() > 1e-3, "silent sound file: " + path
    return x


def _prepare(path, maxlen):
    """cut the leading silence, fade the ends, make the loudest 100 ms sit at -18 dB"""
    x = _read(path)
    on = np.where(np.abs(x).max(1) > 0.02 * np.abs(x).max())[0]
    x = x[max(0, on[0] - int(0.004 * SR)):][: int(maxlen * SR)].copy()
    fo = min(len(x), int(0.06 * SR))
    x[-fo:] *= np.linspace(1, 0, fo)[:, None]
    fi = min(len(x), int(0.002 * SR))
    x[:fi] *= np.linspace(0, 1, fi)[:, None]
    w = int(0.1 * SR)
    e = np.sqrt(np.convolve(x.mean(1) ** 2, np.ones(w) / w, "same"))
    return x * np.float32(10 ** (-18 / 20) / (e.max() + 1e-9))


def _peak(x, rate, sustained):
    """seconds from the start of the (speed-changed) sound to the moment it is about"""
    if sustained:
        return 0.02
    if abs(rate - 1) > 1e-3:
        x = ss.resample_poly(x, 1000, int(round(1000 * rate)), axis=0)
    n = int(0.01 * SR)
    return float(np.argmax(np.convolve(np.abs(x.mean(1)), np.ones(n) / n, "same"))) / SR


def _put(path, data):
    """write bytes only when they differ, so nothing looks changed when nothing changed"""
    if os.path.exists(path) and open(path, "rb").read() == data:
        return False
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + ".tmp", "wb") as f:
        f.write(data)
    os.replace(path + ".tmp", path)
    return True


def _loud(path):
    """loudness of the strong syllables (90th percentile of 100 ms RMS), the same measure analyze_sound.py uses"""
    x = _read(path).mean(1).astype(np.float64)
    x = ss.resample_poly(x, 147, 160)                       # to 44.1 kHz, as that tool measures
    w = int(0.1 * 44100)
    c = np.concatenate([[0.0], np.cumsum(x ** 2)])
    idx = np.arange(0, len(x) - w, int(0.05 * 44100))
    e = np.sqrt((c[idx + w] - c[idx]) / w)
    return float(np.percentile(e[e > 10 ** (-45 / 20)], 90))


class Video:
    def __init__(self, vid, title, duration, width=1080, height=1920, fps=30):
        self.id, self.title, self.fps, self.width, self.height = vid, title, fps, width, height
        self.duration = round(round(duration * fps) / fps, 4)
        self.dir = os.path.join(PILOT, "live", vid)
        self.public = os.path.join(PILOT, "public", "live", vid)
        self.scenes, self.captions, self.words, self.clips = [], [], [], []
        self.catalog = dict(SOUNDS)
        self.voice_file, self.voice_gain = None, KS
        self.music_file, self.music_gain, self.music_zones = None, KS, []

    # ---------------- the timeline ----------------
    def scene(self, t, label):
        self.scenes.append({"t": round(t, 4), "label": label})

    def caption(self, t, end, text):
        self.captions.append({"t": round(t, 3), "end": round(end, 3), "text": text})

    def word(self, w, s, e):
        self.words.append({"w": w, "s": round(s, 3), "e": round(e, 3)})

    # ---------------- sounds ----------------
    def add_sound(self, name, path, maxlen, level, lane, label, sustained=False):
        """any other file from the user's pack"""
        self.catalog[name] = (path, maxlen, level, lane, label, sustained)

    def sfx(self, cid, t, name, db=0.0, rate=1.0, pan=0.0, lane=None, label=None):
        """cid = an id that stays the same between runs; t = the moment (seconds) the sound is about"""
        assert name in self.catalog, "unknown sound: " + name
        assert all(c[0] != cid for c in self.clips), "sound id used twice: " + cid
        assert 0 <= t < self.duration, (cid, t)
        self.clips.append((cid, float(t), name, float(db), float(rate), float(pan), lane, label))

    def voice(self, path, gain=KS):
        """the narration file, copied byte for byte"""
        self.voice_file, self.voice_gain = path, gain

    def music(self, path, gain=KS, zones=None):
        """a music bed of the video's length; zones = [[from, to, dB], ...]"""
        self.music_file, self.music_gain, self.music_zones = path, gain, zones or []

    # ---------------- write ----------------
    def save(self):
        os.makedirs(self.dir, exist_ok=True)
        silent = os.path.join(PILOT, "public", "live", "_silence.wav")
        if not os.path.exists(silent):
            os.makedirs(os.path.dirname(silent), exist_ok=True)
            sf.write(silent, np.zeros((SR, 2), np.float32), SR, subtype="PCM_16")

        rel = "live/%s/sfx" % self.id
        ready = {}
        for name in sorted({c[2] for c in self.clips}):
            path, maxlen, level, lane, label, sustained = self.catalog[name]
            x = _prepare(path, maxlen)
            k = min(1.0, 0.9 / float(np.abs(x).max()))
            b = io.BytesIO()
            sf.write(b, (x * np.float32(k)).astype(np.float32), SR, format="WAV", subtype="PCM_24")
            _put(os.path.join(self.public, "sfx", name + ".wav"), b.getvalue())
            ready[name] = (x, k)

        clips, gains = [], {}
        for cid, t, name, db, rate, pan, lane, label in sorted(self.clips, key=lambda c: (c[1], c[0])):
            path, maxlen, level, dlane, dlabel, sustained = self.catalog[name]
            x, k = ready[name]
            gain = KS * 10 ** ((level + db) / 20) / k
            assert gain <= 1, "%s: too loud for the editor (gain %.2f), lower db" % (cid, gain)
            clip = {"id": cid, "t": round(t, 6), "src": "%s/%s.wav" % (rel, name),
                    "anchor": round(_peak(x, rate, sustained) * rate, 7), "dur": round(len(x) / SR, 4),
                    "gain": round(gain, 5), "rate": round(rate, 3), "lane": lane or dlane, "label": label or dlabel}
            if abs(pan) > 0.001:
                clip["pan"] = round(pan, 3)
            clips.append(clip)
            gains.setdefault(name, []).append(gain)

        sounds = []
        for name in sorted(ready):
            path, maxlen, level, lane, label, sustained = self.catalog[name]
            x = ready[name][0]
            sounds.append({"id": "live_%s_%s" % (self.id, name), "src": "%s/%s.wav" % (rel, name), "type": name, "role": "video",
                           "lane": lane, "label": label, "pack_file": _short(path), "dur": round(len(x) / SR, 4),
                           "anchor": round(_peak(x, 1.0, sustained), 5), "gain": round(float(np.median(gains[name])), 5), "set": "sig"})

        out = {"title": self.title, "width": self.width, "height": self.height, "fps": self.fps, "duration": self.duration,
               "scenes": self.scenes, "captions": self.captions, "words": self.words, "sounds": sounds, "groups": GROUPS,
               "voice": None, "music": None, "sfx": clips}
        if self.voice_file:
            name = "voice" + os.path.splitext(self.voice_file)[1].lower()
            _put(os.path.join(self.public, name), open(self.voice_file, "rb").read())
            out["voice"] = {"src": "live/%s/%s" % (self.id, name), "gain": self.voice_gain}
            vref = os.path.join(PILOT, "public", "sfx", "user", "_vref.json")
            if os.path.exists(vref):
                out["libScale"] = round(_loud(self.voice_file) / json.load(open(vref))["vref"], 4)
        if self.music_file:
            name = "music" + os.path.splitext(self.music_file)[1].lower()
            _put(os.path.join(self.public, name), open(self.music_file, "rb").read())
            out["music"] = {"src": "live/%s/%s" % (self.id, name), "gain": self.music_gain, "zones": self.music_zones}
        changed = _put(os.path.join(self.dir, "video.json"), (json.dumps(out, indent=1, ensure_ascii=False) + "\n").encode("utf8"))
        print("%s: %.2f s, %d sounds, %d kinds -> video.json %s" % (self.id, self.duration, len(clips), len(ready), "written" if changed else "unchanged"))
        return out
