import { useRef, useSyncExternalStore } from "react";
import type { PlayerRef } from "@remotion/player";
import { DEFAULT_PROJECT } from "../../src/v3/defaultProject";
import { loudestRms } from "./util";
import { mergeDesign, type Design } from "./liveMerge";
import { DEFAULT_EASE, DEFAULT_GROUPS, evalChannel, type EditView, type Group, type Ease, type Key, type MoveSpec, type Project, type SfxClip, type SfxLane, type WinKey } from "../../src/v3/project";

export type LibItem = { id: string; src: string; type: string; role: string; lane: SfxLane; label: string; pack_file: string | null; dur: number; anchor: number; gain: number; set: "sig" | "set" | "user"; own?: boolean /* belongs to the open project (project.sounds) */ };
export type Sel = { kind: "sfx" | "move" | "window" | "voice" | "music"; id: string } | null;
export type Saved = "saved" | "saving" | "dirty" | "offline";
export type Layout = { left: number; right: number; bottom: number; map: number; gside: number; frames: number; leftOpen: boolean; rightOpen: boolean };
export const LAYOUT_DEFAULT: Layout = { left: 224, right: 284, bottom: 360, map: 180, gside: 190, frames: 250, leftOpen: true, rightOpen: true };
const loadLayout = (): Layout => { try { return { ...LAYOUT_DEFAULT, ...JSON.parse(localStorage.getItem("silky.layout") ?? "{}") }; } catch { return { ...LAYOUT_DEFAULT }; } };

export type State = {
  project: Project;
  sel: Sel;
  view: EditView;
  snap: boolean;
  pps: number; // timeline zoom: pixels per second
  library: LibItem[];
  saved: Saved;
  canUndo: boolean;
  canRedo: boolean;
  tab: "sounds" | "windows";
  bottom: "timeline" | "graph";
  chan: string | null; // channel shown in the graph editor
  selKey: number | null; // selected key index in that channel
  layout: Layout;
  vtool: "look" | "orbit" | "pan"; // what a plain drag does in the 3D view (default: nothing)
  showActive: boolean; // "Show active at playhead": highlight everything happening at the playhead
  inspTab: "edit" | "active";
  findSrc: string | null; // library sound whose every use on the timeline is highlighted
  groupsOpen: boolean; // the group manager replaces the sound list
  stars: string[]; // src of every starred (favourite) sound; saved in data/stars.json for the video skills
  projectId: string; // which project file is open ("main" = the original pilot)
  home: boolean; // the Home page (all projects) is showing instead of the editor
  hoverMove: string | null; // the glide row the mouse is over in the Frames list (its frame is outlined in the Frame view)
  findMode: boolean; // "Show uses": while on, clicking a sound in the list highlights all its uses on the timeline
  replAll: boolean; // Replace: change every use of the same sound, not just the selected clip
  importNote: string; // why a file that was chosen or dropped did not become a sound ("" = nothing to say)
};

const defaultView: EditView = { on: false, x: 1400, y: 950, zoom: 0.5, rx: 14, ry: -16 };
let state: State = { project: structuredClone(DEFAULT_PROJECT), sel: null, view: defaultView, snap: true, pps: 17, library: [], saved: "saved", canUndo: false, canRedo: false, tab: "sounds", bottom: "timeline", chan: null, selKey: null, layout: loadLayout(), vtool: "look", showActive: false, inspTab: "edit", replAll: false, findSrc: null, findMode: false, hoverMove: null, stars: [], projectId: (() => { try { return localStorage.getItem("silky.project") || "main"; } catch { return "main"; } })(), home: false, groupsOpen: false, importNote: "" };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export const getState = () => state;
export const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => sel(state));
}
export const setState = (patch: Partial<State>) => { state = { ...state, ...patch }; emit(); };

/* ---------------------------------------------------------------- history (undo / redo): ONE stack for project edits AND 3D-view changes */
type Entry = { k: "p"; v: Project } | { k: "v"; v: EditView };
const past: Entry[] = [];
const future: Entry[] = [];
let lastKey = "", lastAt = 0;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
const flags = () => ({ canUndo: past.length > 0, canRedo: future.length > 0 });

/** the project as it was when it was opened ("Revert") */
let openedAs: Project | null = null;
/** the shared sound list plus the open project's own sounds */
const withOwn = (lib: LibItem[], p: Project): LibItem[] => [...lib.filter((l) => !l.own), ...(p.sounds ?? []).map((s) => ({ ...s, own: true }))];
const replaceProject = (p: Project, from: Project): void => { const o = p as unknown as Record<string, unknown>; for (const k of Object.keys(o)) delete o[k]; Object.assign(o, structuredClone(from)); };
/** back to how this project was when it was opened; undoable */
export function revertToOpened(): void { const snap = openedAs; if (!snap) return; mutate((p) => replaceProject(p, snap)); setState({ sel: null }); }
/** the ORIGINAL project only: back to the first video as it was built in code; undoable */
export function resetToPilot(): void { mutate((p) => replaceProject(p, DEFAULT_PROJECT)); setState({ sel: null }); }

/** keys starting with "g:" are gesture tokens (one drag = one undo step, however long it takes); other keys coalesce within 700 ms */
function pushHistory(e: Entry, key: string): void {
  const now = performance.now();
  const same = key !== "" && key === lastKey && (key.startsWith("g:") || now - lastAt < 700);
  if (!same) {
    past.push(e);
    if (past.length > 300) past.shift();
    future.length = 0;
  }
  lastKey = key; lastAt = now;
}
let gestureN = 0;
export const newGesture = (): string => `g:${++gestureN}`;

export function mutate(fn: (p: Project) => void, key = ""): void {
  pushHistory({ k: "p", v: structuredClone(state.project) }, key);
  const next = structuredClone(state.project);
  fn(next);
  state = { ...state, project: next, ...flags(), saved: "dirty" };
  emit();
  scheduleSave();
}
/** change the 3D editing view (orbit / pan / zoom / on-off); undoable like everything else */
export function setView(patch: Partial<EditView>, key = ""): void {
  pushHistory({ k: "v", v: { ...state.view } }, key);
  state = { ...state, view: { ...state.view, ...patch }, ...flags() };
  emit();
}
let tweenId = 0;
/** glide the 3D view to a new angle / zoom / position (one undo step) */
export function tweenView(to: Partial<EditView>, ms = 260): void {
  pushHistory({ k: "v", v: { ...state.view } }, "");
  const from = { ...state.view }; const id = ++tweenId; const t0 = performance.now();
  const ease = (p: number) => 1 - Math.pow(1 - p, 3);
  const step = () => {
    if (id !== tweenId) return;
    const p = Math.min(1, (performance.now() - t0) / ms), e = ease(p);
    const v = { ...from };
    (["x", "y", "zoom", "rx", "ry"] as const).forEach((k) => { const tv = to[k]; if (tv !== undefined) v[k] = from[k] + (tv - from[k]) * e; });
    state = { ...state, view: { ...v, on: to.on ?? from.on }, ...flags() }; emit();
    if (p < 1) setTimeout(step, 16); // timers, not rAF: keeps working when the tab is in the background
  };
  setTimeout(step, 0);
}
export function undo(): void {
  const e = past.pop(); if (!e) return;
  tweenId++; lastKey = "";
  if (e.k === "p") { future.push({ k: "p", v: structuredClone(state.project) }); state = { ...state, project: e.v, saved: "dirty" }; scheduleSave(); }
  else { future.push({ k: "v", v: { ...state.view } }); state = { ...state, view: e.v }; }
  state = { ...state, ...flags() }; emit();
}
export function redo(): void {
  const e = future.pop(); if (!e) return;
  tweenId++; lastKey = "";
  if (e.k === "p") { past.push({ k: "p", v: structuredClone(state.project) }); state = { ...state, project: e.v, saved: "dirty" }; scheduleSave(); }
  else { past.push({ k: "v", v: { ...state.view } }); state = { ...state, view: e.v }; }
  state = { ...state, ...flags() }; emit();
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 600);
}
/** the id of the project whose content is in memory. NOTHING is saved unless it equals state.projectId: a project file must
 *  only ever receive its own content (2026-12-04: deleting the open project and renaming another one on Home wrote the
 *  deleted content over it; a project that failed to load could be saved over with the built-in one the same way). */
let owner: string | null = null;
export const holds = (id: string): boolean => owner === id;
export async function save(): Promise<void> {
  if (owner !== state.projectId) { setState({ saved: "offline" }); return; }
  setState({ saved: "saving" });
  try {
    const r = await fetch("/api/project?id=" + encodeURIComponent(state.projectId), { method: "POST", body: JSON.stringify(state.project) });
    setState({ saved: r.ok ? "saved" : "offline" });
  } catch { setState({ saved: "offline" }); }
}
/** A NEW editor window opens the live video that was built or changed after you last picked a project yourself; a reload
 *  of the same window keeps what is open. (2026-12-07: the window reopened an old sample instead of the video just made.) */
async function openNewlyBuilt(): Promise<void> {
  try {
    if (sessionStorage.getItem("silky.window")) return;
    sessionStorage.setItem("silky.window", "1");
    const picked = Number(localStorage.getItem("silky.pickedAt") || 0);
    const list = (await (await fetch("/api/projects")).json()) as { id: string; built?: number }[];
    const fresh = list.filter((p) => (p.built ?? 0) > picked).sort((a, b) => (b.built ?? 0) - (a.built ?? 0))[0];
    if (!fresh) return;
    state = { ...state, projectId: fresh.id };
    localStorage.setItem("silky.project", fresh.id);
    localStorage.setItem("silky.pickedAt", String(Date.now()));
  } catch { /* private mode or server off: the last project is reopened */ }
}
let startPick: Promise<void> | null = null; // one choice per page: the project id must be settled before anything is read
export async function loadFromDisk(): Promise<void> {
  owner = null;
  await (startPick ??= openNewlyBuilt());
  try {
    let p = await (await fetch("/api/project?id=" + encodeURIComponent(state.projectId))).json();
    if (!p && state.projectId !== "main") { state = { ...state, projectId: "main" }; p = await (await fetch("/api/project?id=main")).json(); } // the last project was deleted
    if (p === null && state.projectId === "main") { // no main project saved: a fresh install opens the first project there is
      const list = (await (await fetch("/api/projects")).json()) as { id: string }[];
      if (list.length) { state = { ...state, projectId: list[0].id }; p = await (await fetch("/api/project?id=" + encodeURIComponent(list[0].id))).json(); }
    }
    if (p && p.audio && p.moves) { state = { ...state, project: p }; owner = state.projectId; }
    else if (p === null && state.projectId === "main") owner = "main";   // very first run: the built-in project IS the main one
  } catch { /* server off: the defaults are shown and nothing is saved */ }
  if (owner === null) state = { ...state, saved: "offline" };
  openedAs = structuredClone(state.project);
  try {
    let lib: LibItem[] = [];
    try { lib = await (await fetch("/sfx/library.json")).json(); } catch { /* a copy without the shared sound list */ }
    let user: LibItem[] = [];
    try { user = await (await fetch("/api/user-library")).json(); } catch { /* no user sounds yet */ }
    state = { ...state, library: withOwn([...lib, ...user], state.project) };
    try { const st = (await (await fetch("/api/stars")).json()) as { src: string }[]; starKept = new Map(st.map((x) => [x.src, x])); state = { ...state, stars: st.map((x) => x.src) }; } catch { /* none yet */ }
  } catch { /* no library */ }
  emit();
}

/* ---------------------------------------------------------------- LIVE VIDEOS: the design (video.json) can change while the project is open */
let liveBusy = false;
/** ask for the video's current design; if it changed, merge it into the open project. -> a short note, or "" */
export async function syncLive(): Promise<string> {
  const link = state.project.live, pid = state.projectId;
  if (!link || liveBusy || state.home) return "";
  liveBusy = true;
  try {
    const j = (await (await fetch("/api/live/design?video=" + encodeURIComponent(link.id))).json()) as { design?: Design; rev?: string; error?: string };
    if (j.error) return "The video's files have a problem: " + j.error;
    if (!j.design || !j.rev || state.projectId !== pid || !state.project.live || state.project.live.rev === j.rev) return "";
    const r = mergeDesign(state.project, j.design, j.rev);
    state = { ...state, project: r.project, library: withOwn(state.library, r.project), saved: "dirty" };
    emit(); scheduleSave();
    if (ph.frame >= Math.round(r.project.duration * r.project.fps)) seek(0);
    const parts = [r.added && `${r.added} sound${r.added === 1 ? "" : "s"} added`, r.changed && `${r.changed} updated`, r.removed && `${r.removed} removed`].filter(Boolean);
    return "Video updated" + (parts.length ? ": " + parts.join(", ") : "") + " · your own edits are kept";
  } catch { return ""; } finally { liveBusy = false; }
}

/* ---------------------------------------------------------------- STARRED sounds (favourites) */
/** write data/stars.json: for every starred sound its group (lane) too, so the video skills can say "use the starred whoosh".
 *  Groups differ from project to project, so a star KEEPS the group it was saved with. It is only worked out again for the
 *  sounds named in `changed`: just starred, or just moved to another group by the user. (2026-12-04: starring any sound
 *  re-labelled every other star with the open project's grouping, and a starred whoosh became a tap.) */
let starTimer: ReturnType<typeof setTimeout> | undefined;
let starKept = new Map<string, { src: string }>(); // entries read from stars.json
const starDirty = new Set<string>();
export function syncStars(changed: string[] = []): void {
  for (const s of changed) starDirty.add(s);
  clearTimeout(starTimer);
  starTimer = setTimeout(() => {
    const { library, stars, project } = state;
    for (const src of stars) {
      const l = library.find((x) => x.src === src);
      if (!l || (starKept.has(src) && !starDirty.has(src))) continue;
      starKept.set(src, { id: l.id, src: l.src, label: l.label, group: groupOf(l, project), groupName: groupsOf(project).find((g) => g.id === groupOf(l, project))?.name, type: l.type, dur: l.dur, mine: l.set === "user" } as { src: string });
    }
    starDirty.clear();
    fetch("/api/stars", { method: "POST", body: JSON.stringify(stars.map((s) => starKept.get(s)).filter(Boolean)) }).catch(() => undefined);
  }, 300);
}
export function toggleStar(it: LibItem): void {
  const on = state.stars.includes(it.src);
  state = { ...state, stars: on ? state.stars.filter((s) => s !== it.src) : [...state.stars, it.src] }; emit(); syncStars(on ? [] : [it.src]);
}

/* ---------------------------------------------------------------- HOME: several projects */
/** save what is open, then show the Home page */
export async function goHome(): Promise<void> {
  clearTimeout(saveTimer); ph.playing && playerRef.current?.pause();
  await save();
  state = { ...state, home: true, sel: null, findSrc: null, findMode: false, groupsOpen: false }; emit();
}
/** put a project from disk into memory (its own undo history, camera and playhead start fresh); `home` = stay on the Home page */
async function load(id: string, home: boolean): Promise<boolean> {
  const r = await fetch("/api/project?id=" + encodeURIComponent(id));
  const p = await r.json();
  if (!p || !p.audio || !p.moves) return false;
  past.length = 0; future.length = 0;
  try { localStorage.setItem("silky.project", id); localStorage.setItem("silky.pickedAt", String(Date.now())); } catch { /* private mode */ }
  openedAs = structuredClone(p);
  owner = id;
  state = { ...state, project: p, projectId: id, library: withOwn(state.library, p), home, sel: null, view: defaultView, chan: null, selKey: null, findSrc: null, findMode: false, showActive: false, tab: "sounds", saved: "saved", importNote: "", ...flags() };
  setPh(0, false); emit();
  return true;
}
/** open another project in the editor */
export async function openProject(id: string): Promise<boolean> {
  clearTimeout(saveTimer);
  if (!state.home) await save();
  return load(id, false);
}
/** the project in memory has just been deleted: from this moment it must never be saved again, under any name */
export function forgetOpenProject(): void { clearTimeout(saveTimer); owner = null; }
/** ... and another one takes its place while the Home page stays up */
export const takeProject = (id: string): Promise<boolean> => load(id, true);

/* ---------------------------------------------------------------- shared handles */
export const playerRef: { current: PlayerRef | null } = { current: null };
export const ph = { frame: 0, playing: false, subs: new Set<() => void>() };
export const setPh = (frame: number, playing = ph.playing) => { ph.frame = frame; ph.playing = playing; ph.subs.forEach((l) => l()); };
/** Subscribe to the playhead. `rate` = max re-renders per second WHILE PLAYING (paused scrubbing is always instant):
 *  60 = every frame (the preview / toolbar clock), lower for panels that only need to look current (map, lists), 0 = never re-render
 *  (the component reads `ph.frame` itself when something is clicked). Panels were re-rendering 30x per second during playback = lag. */
export function usePlayhead(rate = 60): { frame: number; playing: boolean } {
  const last = useRef({ at: 0, key: ph.frame * 2 + (ph.playing ? 1 : 0) });
  const snap = () => {
    if (rate <= 0) return 0;
    const key = ph.frame * 2 + (ph.playing ? 1 : 0), L = last.current;
    if (!ph.playing || rate >= 60) { L.key = key; return key; }
    const now = performance.now();
    if (now - L.at >= 1000 / rate || (L.key & 1) === 0) { L.key = key; L.at = now; }
    return L.key;
  };
  useSyncExternalStore((l) => { ph.subs.add(l); return () => ph.subs.delete(l); }, snap);
  if (rate <= 0) return { frame: ph.frame, playing: ph.playing };
  const k = last.current.key;
  return { frame: k >> 1, playing: (k & 1) === 1 };
}
export const seek = (frame: number) => { const f = Math.max(0, Math.min(Math.round(state.project.duration * state.project.fps) - 1, Math.round(frame))); playerRef.current?.seekTo(f); setPh(f); };
export const togglePlay = () => { const p = playerRef.current; if (!p) return; if (p.isPlaying()) p.pause(); else p.play(); };

/* ---------------------------------------------------------------- helpers used by several panels */
export const uid = (p: string) => p + Math.random().toString(36).slice(2, 7);
export const groupsOf = (pr: Project = state.project): Group[] => (pr.groups && pr.groups.length ? pr.groups : DEFAULT_GROUPS);
export const laneColor = (l: string, pr: Project = state.project): string => groupsOf(pr).find((x) => x.id === l)?.color ?? "#8892a8";
/** the group a library sound belongs to: the user's manual choice, else its guessed one, else the first group */
export const groupOf = (it: { id: string; lane: string }, pr: Project = state.project): string => {
  const gs = groupsOf(pr);
  const want = pr.libGroups?.[it.id] ?? it.lane;
  return gs.some((g) => g.id === want) ? want : gs[0].id;
};
/** make a colour darker (f < 1) or lighter (f > 1) */
export const tint = (hex: string, f: number): string => {
  const n = parseInt(hex.slice(1), 16); const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => (f <= 1 ? v * f : v + (255 - v) * (f - 1)));
  return "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
};

/** a library sound's normal volume IN THIS PROJECT (the shared library was measured against the first video's voice) */
export const libGain = (it: { gain: number; own?: boolean }, p: Project = state.project): number => (it.own || !p.libScale ? it.gain : Math.min(1, +(it.gain * p.libScale).toFixed(5)));
export function addSfx(item: LibItem, t: number): string {
  const id = uid("s");
  mutate((p) => { p.audio.sfx.push({ id, t: Math.max(0, +t.toFixed(3)), src: item.src, anchor: item.anchor, dur: item.dur, gain: libGain(item, p), rate: 1, lane: groupOf(item, p), label: item.label }); });
  setState({ sel: { kind: "sfx", id } });
  return id;
}
export function swapSfx(id: string, item: LibItem): void {
  mutate((p) => { const c = p.audio.sfx.find((x) => x.id === id); if (c) { c.src = item.src; c.anchor = item.anchor; c.dur = item.dur; c.label = item.label; c.lane = groupOf(item, p); c.gain = libGain(item, p); } });
}
/** a new camera move at second `at`; a glide is centred on it, or with `arrive` it ENDS there */
export function addMove(kind: "go" | "drift", at: number, target?: MoveSpec["target"], arrive = false): string {
  const id = uid("m");
  const a = Math.max(0, arrive ? at - 1.2 : at - 0.6), b = Math.max(a + 0.1, arrive ? at : at + 0.6);
  mutate((p) => { const m: MoveSpec = kind === "go" ? { id, kind, a: +a.toFixed(2), b: +b.toFixed(2), target: target ?? "overview", name: "new move" } : { id, kind, a: +at.toFixed(2), b: +(at + 3).toFixed(2), zoom: 1.04, dx: 20, dy: 0 }; p.moves.push(m); });
  setState({ sel: { kind: "move", id } });
  return id;
}
export function deleteSelection(): void {
  if (state.bottom === "graph" && state.chan && state.selKey !== null) { deleteKey(state.chan, state.selKey); return; }
  const s = state.sel; if (!s) return;
  mutate((p) => {
    if (s.kind === "sfx") p.audio.sfx = p.audio.sfx.filter((c) => c.id !== s.id);
    if (s.kind === "move") p.moves = p.moves.filter((m) => m.id !== s.id);
  });
  setState({ sel: null });
}
export function duplicateSelection(): void {
  const s = state.sel; if (!s) return;
  if (s.kind === "sfx") {
    const c = state.project.audio.sfx.find((x) => x.id === s.id); if (!c) return;
    const id = uid("s");
    mutate((p) => { p.audio.sfx.push({ ...c, id, t: +(c.t + 0.5).toFixed(3) } as SfxClip); });
    setState({ sel: { kind: "sfx", id } });
  }
}


/* ---------------------------------------------------------------- KEYFRAMES (channels) */
export type ChanMeta = { id: string; group: string; label: string; unit: string; def: number; color: string; step: number; min?: number; max?: number };
export const WCOL = ["#e6b450", "#9bd16b", "#59c2d6", "#e68bc2", "#8aa0ff", "#f0956b", "#7fe0b0", "#c9a0ff", "#ffd37a"];
export function channelMeta(id: string, p: Project = state.project): ChanMeta {
  if (id === "cam.rx") return { id, group: "Camera", label: "Tilt (camera down +)", unit: "°", def: 0, color: "#ff7a7a", step: 0.5, min: -80, max: 80 };
  if (id === "cam.ry") return { id, group: "Camera", label: "Orbit (camera right +)", unit: "°", def: 0, color: "#7ab8ff", step: 0.5, min: -80, max: 80 };
  if (id === "cam.rz") return { id, group: "Camera", label: "Roll", unit: "°", def: 0, color: "#b79bff", step: 0.25, min: -45, max: 45 };
  if (id === "music.db") return { id, group: "Music", label: "Volume", unit: "dB", def: 0, color: "#c58be8", step: 1, min: -60, max: 6 };
  const m = id.match(/^win\.(\w+)\.(x|y|z)$/);
  if (m) {
    const i = p.windows.findIndex((w) => w.key === m[1]);
    const w = p.windows[i];
    return { id, group: "Windows", label: `${w?.label ?? m[1]} · ${m[2] === "z" ? "Depth" : m[2].toUpperCase() + " move"}`, unit: m[2] === "z" ? "" : "px", def: 0, color: WCOL[Math.max(0, i) % WCOL.length], step: m[2] === "z" ? 1 : 10 };
  }
  return { id, group: "Other", label: id, unit: "", def: 0, color: "#aaa", step: 1 };
}
export const ALL_CHANNELS = (p: Project): string[] => (p.picture ? ["music.db"] : ["cam.rx", "cam.ry", "cam.rz", "music.db", ...p.windows.flatMap((w) => ["x", "y", "z"].map((a) => `win.${w.key}.${a}`))]);

/** the curve of music.db made from the old level zones (1 s crossfades), so volume becomes editable as a graph */
const musicKeysFromZones = (p: Project): Key[] => {
  const z = p.audio.music.zones; const out: Key[] = [];
  z.forEach((zz, i) => {
    const a = i === 0 ? zz[0] : zz[0] + 0.5, b = i === z.length - 1 ? zz[1] : zz[1] - 0.5;
    out.push({ t: +a.toFixed(2), v: zz[2], ease: [0.65, 0, 0.35, 1] }, { t: +Math.max(a + 0.05, b).toFixed(2), v: zz[2], ease: [0.65, 0, 0.35, 1] });
  });
  return out;
};

export function openGraph(chan: string, selKey: number | null = null): void { setState({ bottom: "graph", chan, selKey }); }

export function addKey(chan: string, t: number, v?: number): number {
  let idx = 0;
  mutate((p) => {
    p.channels = p.channels ?? {};
    let ks = p.channels[chan];
    if (!ks) ks = p.channels[chan] = chan === "music.db" ? musicKeysFromZones(p) : [];
    const val = v ?? evalChannel(ks, t, channelMeta(chan, p).def);
    const tt = +Math.max(0, Math.min(p.duration, t)).toFixed(3);
    const exist = ks.findIndex((k) => Math.abs(k.t - tt) < 0.02);
    if (exist >= 0) { ks[exist].v = +val.toFixed(3); idx = exist; return; }
    ks.push({ t: tt, v: +val.toFixed(3), ease: [...DEFAULT_EASE] as Ease });
    ks.sort((a, b) => a.t - b.t);
    idx = ks.findIndex((k) => k.t === tt);
  });
  setState({ chan, selKey: idx });
  return idx;
}
export function deleteKey(chan: string, i: number): void {
  mutate((p) => { const ks = p.channels?.[chan]; if (!ks) return; ks.splice(i, 1); if (ks.length === 0 && p.channels) delete p.channels[chan]; });
  setState({ selKey: null });
}
export function setKey(chan: string, i: number, patch: Partial<Key>, coalesce = true): void {
  mutate((p) => { const k = p.channels?.[chan]?.[i]; if (k) Object.assign(k, patch); }, coalesce ? `key:${chan}:${i}` : "");
}
export function clearChannel(chan: string): void {
  mutate((p) => { if (p.channels) delete p.channels[chan]; });
  setState({ selKey: null });
}
export function createMusicCurve(): void {
  mutate((p) => { p.channels = p.channels ?? {}; if (!p.channels["music.db"]) p.channels["music.db"] = musicKeysFromZones(p); });
  openGraph("music.db", null);
}
/** orbit the camera: one tilt/orbit move that ends in the current 3D view at time t (starts 1.2 s earlier from wherever it is) */
export function keyTiltHere(t: number): void {
  const v = state.view;
  const a = Math.max(0, +(t - 1.2).toFixed(2));
  addKey("cam.rx", a); addKey("cam.ry", a);
  addKey("cam.rx", t, +(-v.rx).toFixed(1)); addKey("cam.ry", t, +v.ry.toFixed(1)); // channel tilt: positive = the camera looks DOWN (= minus the CSS x-rotation)
  openGraph("cam.rx", null);
}

export const winColor = (key: string, p: Project = state.project): string => WCOL[Math.max(0, p.windows.findIndex((w) => w.key === key)) % WCOL.length];
export function setLayout(patch: Partial<Layout>): void {
  const layout = { ...state.layout, ...patch };
  state = { ...state, layout };
  try { localStorage.setItem("silky.layout", JSON.stringify(layout)); } catch { /* private mode */ }
  emit();
}

export const toggleActive = (): void => setState({ showActive: !state.showActive, inspTab: !state.showActive ? "active" : "edit" });

/** replace the sound of a clip (or of every clip that uses the same sound) with a library sound; keeps the timing, moves the clip to the new sound's lane.
 *  Volume: in a finished video's sound mix (and when the old sound is not in the list) the new sound gets the SAME LOUDNESS as the one it replaces
 *  (loudest 100 ms of both files); otherwise it keeps how much louder / quieter than normal the user made it. Returns the clip's new volume. */
export async function replaceSfx(id: string, item: LibItem, all: boolean = state.replAll): Promise<number> {
  const before = state.project.audio.sfx.find((c) => c.id === id);
  if (!before) return libGain(item);
  const lib = state.library;
  let match = 0;
  if (state.project.picture || !lib.some((l) => l.src === before.src)) {
    try { const [a, b] = await Promise.all([loudestRms(before.src), loudestRms(item.src)]); if (a > 0 && b > 0) match = a / b; } catch { /* unreadable: use the library volume */ }
  }
  let out = libGain(item);
  mutate((p) => {
    const target = p.audio.sfx.find((c) => c.id === id); if (!target) return;
    const oldSrc = target.src;
    const apply = (c: SfxClip) => {
      const old = lib.find((l) => l.src === c.src);
      const normal = old ? libGain(old, p) : 0;
      c.gain = Math.min(1, +(match ? c.gain * match : libGain(item, p) * (normal > 0 ? c.gain / normal : 1)).toFixed(5));
      c.src = item.src; c.anchor = item.anchor; c.dur = item.dur; c.label = item.label; c.lane = groupOf(item, p);
    };
    if (all) p.audio.sfx.forEach((c) => { if (c.src === oldSrc) apply(c); }); else apply(target);
    out = target.gain;
  });
  return out;
}
/** the overall gain of the "YouTube level" mix, worked out by the first export and kept (not an undo step) */
export function setMasterDb(db: number): void {
  const project = { ...state.project, mix: { mode: "youtube" as const, masterDb: +db.toFixed(2) } };
  state = { ...state, project, saved: "dirty" }; emit(); scheduleSave();
}

/** highlight every use of one sound on the timeline (click the same sound again to clear) */
export const setFind = (src: string | null): void => setState({ findSrc: state.findSrc === src ? null : src });

/** the single "Show uses" switch of the sound list */
export const toggleFindMode = (): void => setState({ findMode: !state.findMode, findSrc: null });

/* ---------------------------------------------------------------- GROUPS (manual grouping) */
const PALETTE = ["#e6b450", "#59c2d6", "#e68bc2", "#9bd16b", "#f0956b", "#8aa0ff", "#c9a0ff", "#7fe0b0", "#ff7a7a"];
const withGroups = (p: Project): Group[] => { if (!p.groups || !p.groups.length) p.groups = structuredClone(DEFAULT_GROUPS); return p.groups; };
export function addGroup(name: string): string {
  const id = "g" + Math.random().toString(36).slice(2, 6);
  mutate((p) => { const gs = withGroups(p); gs.push({ id, name: name.trim() || "New group", color: PALETTE[gs.length % PALETTE.length] }); });
  return id;
}
export function editGroup(id: string, patch: Partial<Pick<Group, "name" | "color">>): void {
  mutate((p) => { const g = withGroups(p).find((x) => x.id === id); if (g) Object.assign(g, patch); }, "grp" + id + Object.keys(patch).join());
}
export function moveGroup(id: string, dir: -1 | 1): void {
  mutate((p) => { const gs = withGroups(p); const i = gs.findIndex((g) => g.id === id), j = i + dir; if (i < 0 || j < 0 || j >= gs.length) return; [gs[i], gs[j]] = [gs[j], gs[i]]; });
}
/** delete a group: its sounds and clips move to the first remaining group */
export function deleteGroup(id: string): void {
  mutate((p) => {
    const gs = withGroups(p); if (gs.length <= 1) return;
    const rest = gs.filter((g) => g.id !== id); const to = rest[0].id;
    p.groups = rest;
    p.audio.sfx.forEach((c) => { if (c.lane === id) c.lane = to; });
    if (p.libGroups) for (const k of Object.keys(p.libGroups)) if (p.libGroups[k] === id) p.libGroups[k] = to;
  });
}
/** put library sounds into a group (and move the clips that use them) */
export function assignSounds(items: LibItem[], groupId: string): void {
  mutate((p) => {
    p.libGroups = p.libGroups ?? {};
    for (const it of items) { p.libGroups[it.id] = groupId; p.audio.sfx.forEach((c) => { if (c.src === it.src) c.lane = groupId; }); }
  });
  syncStars(items.map((i) => i.src)); // the user moved these: their saved group follows
}
