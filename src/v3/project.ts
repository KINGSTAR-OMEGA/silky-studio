/** The PROJECT FILE of Silky Studio: everything the editor can change lives in this one JSON-able object.
 *  The Remotion composition (Pilot3Data) reads it, so what you see in the editor is exactly what renders. */

export type WinKey = string; // pilot keys: w1..w7, w5b, wc; new videos use their own keys


export type WinSpec = {
  key: WinKey; title: string; label: string; x: number; y: number; z: number; appear: number; light?: boolean;
  /** data-driven windows (project.scene): which code-drawn content to show and its height in px (width is always 1280) */
  code?: string; h?: number; w?: number;
  /** camera focus zoom for this window (default FOCUS); the builder fits it to the window size */
  zoom?: number;
};

/** DATA-DRIVEN SCENE (added 2026-11-25 for video v4): everything the pilot hard-coded in Pilot3.tsx, as data. Present = the generic scene is used. */
export type Scene = {
  /** wallpaper: "night" (default, dark) or "dawn" (lighter macOS-like) */
  wallpaper?: "night" | "dawn";
  /** frontmost app over time (menu bar name + Dock bounce) */
  focus?: { t: number; app: string; win?: string }[];
  words: { w: string; s: number; e: number }[];
  start?: Pose; overview?: Pose;
  hook: { a: number; b: number; split: number; until: number }; // word indexes a..b-1, line 2 starts at split, fades out at `until` (s)
  captions: { from: number; to: number };
  steps: { n: string; l: string; at: number }[];
  remo: { presence: { a: number; b: number }[]; points: { a: number; b: number; ang: number }[]; waves: { a: number; b: number }[]; exprs: { a: number; b: number; expr: "happy" | "think" | "wow" }[];
    /** reaction cameos (2026-11-26): an emotion at a spoken word; hands = HANDS keys; anim = extra motion; look = where the eyes go */
    lip?: { fps: number; open: number[]; round: number[]; wide: number[] };   // mouth shapes per video frame, measured from the voice audio (tools/lipsync_features.py)
    moments?: { a: number; b: number; expr: string; front?: string; rear?: string; anim?: "shake" | "tremble" | "bounce" | "freeze" | "bop" | "nod"; extras?: string[]; confetti?: boolean; why?: string }[] };
  recap: { at: number; until: number; title: string; rows: string[]; note: string; marks?: { rows: number[]; a: number; b: number }[] };
  cues: Record<string, number>;
  wave?: number[]; // narration level, 0..1 per 0.1 s
  pauses?: { t: number; d: number }[]; // silences between beats (s), for the waveform window
};

/** a camera move: "go" glides to a target (window, overview, or a custom pose), "drift" is the slow settle between moves */
export type Pose = { x: number; y: number; zoom: number };
export type MoveSpec = {
  id: string;
  kind: "go" | "drift";
  a: number; // start (s)
  b: number; // end (s)
  ease?: Ease; // cubic-bezier (x1, y1, x2, y2) of the move's progress 0..1; default = the measured camera ease
  target?: WinKey | "overview" | Pose; // go only
  zoom?: number; // drift only: zoom factor reached (1.05 = 5 % closer)
  dx?: number; dy?: number; // drift only
  name?: string;
};

/** a GROUP of sounds = one lane on the timeline. The four default ones can be renamed, recoloured, reordered, deleted; new ones can be created. */
export type SfxLane = string;
export type Group = { id: string; name: string; color: string };
export const DEFAULT_GROUPS: Group[] = [
  { id: "whoosh", name: "Whoosh", color: "#5b8def" },
  { id: "ui", name: "Taps & dings", color: "#a97bff" },
  { id: "click", name: "Clicks & keys", color: "#2bb673" },
  { id: "hit", name: "Hits & risers", color: "#ff8a4c" },
];
export type SfxClip = {
  id: string;
  t: number; // the MOMENT the sound is about (s); the file starts at t - anchor
  src: string; // public path, e.g. sfx/whoosh_s_00.wav
  anchor: number; // seconds from file start to its moment (onset or peak, measured)
  dur: number; // file length (s)
  gain: number; // linear
  rate: number; // playback rate (pitch)
  pan?: number; // -1 = left ear .. 0 = centre .. 1 = right ear
  lane: SfxLane;
  label: string;
  muted?: boolean;
};

/** KEYFRAMES: a channel is a list of keys; `ease` shapes the segment from this key to the next (cubic-bezier, y may overshoot) */
export type Ease = [number, number, number, number];
export type Key = { t: number; v: number; ease?: Ease };
export type Channels = Record<string, Key[]>;
export const DEFAULT_EASE: Ease = [0.65, 0, 0.35, 1];
export const EASE_PRESETS: { name: string; e: Ease }[] = [
  { name: "Linear", e: [0, 0, 1, 1] },
  { name: "Smooth", e: [0.65, 0, 0.35, 1] },
  { name: "Silky (camera)", e: [0.7, 0, 0.4, 1] },
  { name: "Ease out", e: [0.16, 1, 0.3, 1] },
  { name: "Ease in", e: [0.7, 0, 0.84, 0] },
  { name: "Overshoot", e: [0.34, 1.56, 0.64, 1] },
  { name: "Hold", e: [1, 0, 1, 0] },
];

const bezCache = new Map<string, (p: number) => number>();
export const bezier = (e: Ease): ((p: number) => number) => {
  const k = e.join(",");
  let f = bezCache.get(k);
  if (f) return f;
  const [x1, y1, x2, y2] = e;
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = (t: number) => ((ax * t + bx) * t + cx) * t;
  const Y = (t: number) => ((ay * t + by) * t + cy) * t;
  const dX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  f = (p: number) => {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    let t = p;
    for (let i = 0; i < 8; i++) { const d = dX(t); if (Math.abs(d) < 1e-6) break; t -= (X(t) - p) / d; }
    if (t < 0 || t > 1 || Math.abs(X(t) - p) > 1e-4) { let lo = 0, hi = 1; t = p; for (let i = 0; i < 30; i++) { const m = X(t); if (Math.abs(m - p) < 1e-5) break; if (m < p) lo = t; else hi = t; t = (lo + hi) / 2; } }
    return Y(t);
  };
  bezCache.set(k, f);
  return f;
};
export const evalChannel = (keys: Key[] | undefined, t: number, fallback: number): number => {
  if (!keys || keys.length === 0) return fallback;
  if (t <= keys[0].t) return keys[0].v;
  const last = keys[keys.length - 1];
  if (t >= last.t) return last.v;
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].t <= t) i++;
  const a = keys[i], b = keys[i + 1];
  return a.v + (b.v - a.v) * bezier(a.ease ?? DEFAULT_EASE)((t - a.t) / (b.t - a.t));
};

export type MusicZone = [number, number, number]; // start s, end s, level in dB relative to the music file

/** PICTURE PROJECT (added 2026-12-04, first use: vertical cartoon reels): the picture is a finished video file and Silky edits its sound.
 *  Present = no board, windows or camera; the project plays this video. */
export type Picture = {
  src: string; // public path: light copy with frequent key frames, used by the editor preview
  full: string; // public path: full-quality picture used for the finished file (never re-compressed at its own size)
  width: number; height: number;
  scenes?: { t: number; label: string }[];
  captions?: { t: number; end: number; text: string }[];
};
/** LIVE VIDEO (added 2026-12-04): the picture is not a file but CODE in pilot/live/<id>/, drawn live in the editor and rendered
 *  only when asked. The project has `picture` too (size, story parts, captions; src and full stay empty), so it is edited like
 *  a finished video: sound only. `base` = the sound design last taken from the video's video.json, so later changes of the
 *  design flow in without overwriting what was changed in the editor (see liveMerge.ts). */
export type LiveBase = { sfx: SfxClip[]; voice: Project["audio"]["voice"]; music: Project["audio"]["music"] };
export type LiveLink = { id: string; rev: string; base: LiveBase };
/** how the audio export sets the overall loudness.
 *  "asis"    = what you set is what you get; the voice is never processed; peaks are caught at -1 dBTP.
 *  "youtube" = ONE fixed gain brings the video to about -14 LUFS. It is worked out once and stored (masterDb),
 *              so later volume changes come through exactly instead of being levelled away. */
export type MixSettings = { mode: "asis" | "youtube"; masterDb?: number };
/** the user's "Overall" slider ("As I set it" mode only) as a factor on every track. The preview must apply it too:
 *  "what you hear is what you get" (2026-12-04: only the export followed it). "YouTube level" is worked out at export. */
export const overallGain = (p: { mix?: MixSettings; picture?: unknown }): number =>
  (p.mix?.mode ?? (p.picture ? "asis" : "youtube")) === "asis" ? Math.pow(10, (p.mix?.masterDb ?? 0) / 20) : 1;
/** a sound that belongs to one project (shown in its sound list) */
export type ProjectSound = { id: string; src: string; type: string; role: string; lane: SfxLane; label: string; pack_file: string | null; dur: number; anchor: number; gain: number; set: "sig" | "set" | "user"; own?: boolean };

export type Project = {
  name: string;
  /** render-only: false = no motion blur at all (much faster); missing / true = real sub-frame motion blur */
  renderBlur?: boolean;
  fps: number;
  duration: number;
  windows: WinSpec[];
  moves: MoveSpec[];
  /** generic data-driven scene (see Scene); absent = the legacy pilot scene */
  scene?: Scene;
  /** a finished video as the picture (see Picture) */
  picture?: Picture;
  /** the picture is live code, not a file (see LiveLink) */
  live?: LiveLink;
  /** the spoken words with their times (snapping, "Show active"); a scene project keeps them in scene.words */
  words?: { w: string; s: number; e: number }[];
  /** sounds that belong to this project */
  sounds?: ProjectSound[];
  /** the shared library's default volumes were measured against the first video's voice; this fits them to this project's voice */
  libScale?: number;
  mix?: MixSettings;
  /** animation curves: "cam.rx|ry|rz" (degrees), "music.db", "win.<key>.x|y|z" (offsets) */
  channels?: Channels;
  /** sound groups = timeline lanes (missing = the four defaults) */
  groups?: Group[];
  /** the user's manual group for a library sound: { libraryId: groupId } */
  libGroups?: Record<string, string>;
  audio: {
    voice: { src: string; gain: number; muted?: boolean };
    music: { src: string; gain: number; muted?: boolean; zones: MusicZone[] };
    sfx: SfxClip[];
    sfxMuted?: boolean;
  };
};

/** editor-only 3D view (never saved, never rendered): orbit / pan / zoom around the board */
export type EditView = { on: boolean; x: number; y: number; zoom: number; rx: number; ry: number; frame?: boolean /* editor-only: the flat FRAME editor (no orbit) */ };

let current: Project | null = null;
let view: EditView | null = null;
export const setProjectRuntime = (p: Project | null) => { current = p; };
export const getProject = (): Project | null => current;
export const setViewRuntime = (v: EditView | null) => { view = v; };
export const getView = (): EditView | null => (view && view.on ? view : null);
