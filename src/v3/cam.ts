import { Easing } from "remotion";
import wordsJson from "../words.json";
import { MoveSpec, Pose, WinKey, bezier, getProject } from "./project";

export type { WinKey, Pose };
export const FPS = 30;
export const f = (s: number) => Math.round(s * FPS);
export const W = wordsJson.words as { w: string; s: number; e: number }[];
export const t = (i: number) => W[i].s;
export const TOTAL_V3 = f(56);

/* world layout: a 3 x 3 board of windows, camera snakes through it in story order.
   WIN is mutable on purpose: the editor moves windows by writing into it (applyProjectToWorld). */
export const WIN: Record<WinKey, { x: number; y: number }> = {
  w1: { x: 0, y: 0 },
  w2: { x: 1400, y: 0 },
  w3: { x: 2800, y: 0 },
  w4: { x: 2800, y: 950 },
  w5: { x: 1400, y: 950 },
  w5b: { x: 0, y: 950 },
  w6: { x: 0, y: 1900 },
  wc: { x: 1400, y: 1900 },
  w7: { x: 2800, y: 1900 },
};

export const FOCUS = 1.08;
export const SHIFT_Y = 26; // windows sit a little lower so the step tracker never touches a title bar
/** vertical camera offset: the pilot keeps 26; a data-driven scene (menu bar on top, Dock below) lifts the picture so windows sit between the step pill and the captions */
export const shiftY = (): number => (getProject()?.scene?.focus ? 5 : SHIFT_Y);
export const OVER = 0.36;
export const PERSPECTIVE = 1800;

export const OVERVIEW: Pose = { x: 1400, y: 950, zoom: OVER }; // mutable on purpose: applyProjectToWorld copies project.scene.overview into it
const DEFAULT_OVERVIEW: Pose = { x: 1400, y: 950, zoom: OVER };
/** where the camera starts (the hook pose) */
export const startPose = (): Pose => getProject()?.scene?.start ?? { x: WIN.w7.x, y: WIN.w7.y, zoom: 1.1 };
export const poseOfWindow = (w: WinKey): Pose => ({ x: WIN[w].x, y: WIN[w].y, zoom: getProject()?.windows.find((q) => q.key === w)?.zoom ?? FOCUS });

/* "start fast, take a long time to settle" (graph-editor style), and a gentle drift that never fully stops */
export const EASE_MOVE = Easing.bezier(0.7, 0, 0.4, 1); // MEASURED from the Bricks reference: camera moves are near-symmetric ease-in-out (peak speed at ~0.5 of the move), 1.0-1.3 s long
export const EASE_DRIFT = Easing.bezier(0.25, 0.55, 0.4, 1);
export const EASE_MOVE_ARGS: [number, number, number, number] = [0.7, 0, 0.4, 1];
export const EASE_DRIFT_ARGS: [number, number, number, number] = [0.25, 0.55, 0.4, 1];

/** the story as data (this is what the editor edits). Order does not matter: it is sorted by start time. */
export const DEFAULT_MOVE_SPECS: MoveSpec[] = [
  { id: "m00", kind: "drift", a: 0, b: 6.6, zoom: 1.07, dx: -40, dy: -20 },
  { id: "m01", kind: "go", a: 4.7, b: 5.9, target: "overview", name: "hook -> overview" },
  { id: "m02", kind: "go", a: 7.5, b: 8.7, target: "w1", name: "-> Claude prompt" },
  { id: "m03", kind: "drift", a: 8.9, b: 12.2, zoom: 1.04, dx: 30, dy: 0 },
  { id: "m04", kind: "go", a: 10.85, b: 12.05, target: "w2", name: "-> Claude build" },
  { id: "m05", kind: "drift", a: 12.3, b: 17.2, zoom: 1.05, dx: 40, dy: 10 },
  { id: "m06", kind: "go", a: 16.5, b: 17.7, target: "w3", name: "-> Node.js" },
  { id: "m07", kind: "drift", a: 18.0, b: 20.4, zoom: 1.035, dx: 20, dy: 0 },
  { id: "m08", kind: "go", a: 19.4, b: 20.6, target: "w4", name: "-> Terminal voice" },
  { id: "m09", kind: "drift", a: 20.9, b: 27.8, zoom: 1.05, dx: 30, dy: 10 },
  { id: "m10", kind: "go", a: 27.15, b: 28.35, target: "w5", name: "-> Audio library" },
  { id: "m11", kind: "drift", a: 28.6, b: 33.0, zoom: 1.045, dx: -30, dy: 0 },
  { id: "m12", kind: "go", a: 32.35, b: 33.55, target: "w5b", name: "-> Files" },
  { id: "m13", kind: "drift", a: 33.7, b: 35.6, zoom: 1.03, dx: 20, dy: 0 },
  { id: "m14", kind: "go", a: 35.0, b: 36.2, target: "w6", name: "-> Render" },
  { id: "m15", kind: "drift", a: 36.4, b: 43.6, zoom: 1.05, dx: 30, dy: 8 },
  { id: "m16", kind: "go", a: 43.2, b: 44.4, target: "wc", name: "-> Fix it" },
  { id: "m17", kind: "drift", a: 44.6, b: 46.6, zoom: 1.03, dx: 20, dy: 0 },
  { id: "m18", kind: "go", a: 46.3, b: 47.5, target: "overview", name: "-> overview" },
  { id: "m19", kind: "drift", a: 47.9, b: 56, zoom: 1.06, dx: 0, dy: 0 },
];

type Move = { a: number; b: number; dx: number; dy: number; dl: number; ease: (n: number) => number; name: string };

const buildMoves = (specs: MoveSpec[]): Move[] => {
  const moves: Move[] = [];
  const hook: Pose = startPose();
  let cur: Pose = hook;
  let pend = { dx: 0, dy: 0, dl: 0 }; // drift accumulated since the last big move
  const sorted = [...specs].sort((p, q) => p.a - q.a || (p.kind === "drift" ? -1 : 1));
  for (const m of sorted) {
    const b = Math.max(m.b, m.a + 0.05);
    if (m.kind === "go") {
      const to: Pose = m.target === "overview" || !m.target ? OVERVIEW : typeof m.target === "string" ? poseOfWindow(m.target) : m.target;
      // move from wherever the drift left us, so drifts never accumulate across the video
      moves.push({ a: m.a, b, dx: to.x - cur.x - pend.dx, dy: to.y - cur.y - pend.dy, dl: Math.log(to.zoom / cur.zoom) - pend.dl, ease: m.ease ? bezier(m.ease) : EASE_MOVE, name: m.name ?? m.id });
      cur = to;
      pend = { dx: 0, dy: 0, dl: 0 };
    } else {
      const raw = m.zoom ?? 1.04;
      const zf = m.a < 1 ? raw : 1 + (raw - 1) * 0.55; // gentler drift on windows
      const dx = m.dx ?? 0, dy = m.dy ?? 0;
      moves.push({ a: m.a, b, dx, dy, dl: Math.log(zf), ease: m.ease ? bezier(m.ease) : EASE_DRIFT, name: "drift" });
      pend = { dx: pend.dx + dx, dy: pend.dy + dy, dl: pend.dl + Math.log(zf) };
    }
  }
  return moves;
};

export let MOVES: Move[] = buildMoves(DEFAULT_MOVE_SPECS);
let builtKey = "default";

/** called by the Pilot3Data composition on every render: cheap when nothing changed */
export const applyProjectToWorld = (): void => {
  const p = getProject();
  if (!p) return;
  const key = JSON.stringify([p.windows.map((w) => [w.key, w.x, w.y]), p.moves, p.scene?.start, p.scene?.overview]);
  if (key === builtKey) return;
  for (const w of p.windows) WIN[w.key] = { x: w.x, y: w.y };
  Object.assign(OVERVIEW, p.scene?.overview ?? DEFAULT_OVERVIEW);
  MOVES = buildMoves(p.moves);
  builtKey = key;
};

export const camAt = (frame: number): Pose => {
  const s = frame / FPS;
  const hook = startPose();
  let x = hook.x, y = hook.y, l = Math.log(hook.zoom);
  for (const m of MOVES) {
    const p = Math.min(1, Math.max(0, (s - m.a) / (m.b - m.a)));
    if (p === 0) continue;
    const e = m.ease(p);
    x += m.dx * e; y += m.dy * e; l += m.dl * e;
  }
  // always-alive micro float
  x += Math.sin(s * 0.9) * 5;
  y += Math.cos(s * 0.7) * 4;
  return { x, y, zoom: Math.exp(l) };
};

/* screen-space speed (px/frame) and zoom rate, for motion blur and the slight 3D lean */
export const camVel = (frame: number) => {
  const a = camAt(frame), b = camAt(frame - 1);
  return { vx: (a.x - b.x) * a.zoom, vy: (a.y - b.y) * a.zoom, vz: a.zoom / b.zoom - 1 };
};
