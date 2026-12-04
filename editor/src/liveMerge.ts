/** LIVE VIDEOS: bring a changed sound design (video.json) into the project without losing what was changed in the editor.
 *  Three-way, field by field: base = what the design said last time. A field the editor never touched follows the new design;
 *  a field changed in the editor stays; a clip deleted in the editor stays deleted; a clip added in the editor stays. */
import type { Group, MusicZone, Project, ProjectSound, SfxClip } from "../../src/v3/project";

export type Design = {
  title: string; width: number; height: number; fps: number; duration: number;
  scenes?: { t: number; label: string }[]; captions?: { t: number; end: number; text: string }[]; words?: { w: string; s: number; e: number }[];
  sounds?: ProjectSound[]; libScale?: number; groups?: Group[];
  voice?: { src: string; gain: number } | null; music?: { src: string; gain: number; zones?: MusicZone[] } | null;
  sfx: SfxClip[];
};

const SILENCE = "live/_silence.wav";
/** the same rule as editor/live.mjs tracksOf */
export const tracksOf = (d: Design): { voice: Project["audio"]["voice"]; music: Project["audio"]["music"] } => ({
  voice: d.voice ? { src: d.voice.src, gain: d.voice.gain } : { src: SILENCE, gain: 0.4, muted: true },
  music: d.music ? { src: d.music.src, gain: d.music.gain, zones: d.music.zones ?? [] } : { src: SILENCE, gain: 0.4, muted: true, zones: [] },
});

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const CLIP: (keyof SfxClip)[] = ["t", "src", "anchor", "dur", "gain", "rate", "pan", "lane", "label", "muted"];

function follow<T extends object>(cur: T, was: T, now: T, keys: string[]): { out: T; changed: boolean } {
  const out = { ...cur } as Record<string, unknown>, c = cur as Record<string, unknown>, w = was as Record<string, unknown>, n = now as Record<string, unknown>;
  let changed = false;
  for (const k of keys) {
    if (!same(c[k], w[k]) || same(w[k], n[k])) continue;
    if (n[k] === undefined) delete out[k]; else out[k] = structuredClone(n[k]);
    changed = true;
  }
  return { out: out as T, changed };
}

export type MergeResult = { project: Project; added: number; changed: number; removed: number };
export function mergeDesign(p: Project, d: Design, rev: string): MergeResult {
  const next = structuredClone(p), base = p.live!.base, t = tracksOf(d);
  let added = 0, changed = 0, removed = 0;
  for (const k of ["voice", "music"] as const) {
    const r = follow(next.audio[k] as object, base[k] as object, t[k] as object, ["src", "gain", "muted", "zones"]);
    next.audio[k] = r.out as never; if (r.changed) changed++;
  }
  const was = new Map(base.sfx.map((c) => [c.id, c])), now = new Map(d.sfx.map((c) => [c.id, c]));
  const out: SfxClip[] = [];
  for (const c of next.audio.sfx) {
    const b = was.get(c.id), n = now.get(c.id);
    if (!b) { out.push(c); continue; }                                   // added in the editor
    if (!n) { if (CLIP.every((f) => same(c[f], b[f]))) removed++; else out.push(c); continue; }   // gone from the design: kept only if it was edited
    const r = follow(c, b, n, CLIP as string[]);
    if (r.changed) changed++;
    out.push(r.out);
  }
  for (const n of d.sfx) if (!was.has(n.id) && !out.some((c) => c.id === n.id)) { out.push(structuredClone(n)); added++; }
  next.audio.sfx = out;
  next.live = { id: p.live!.id, rev, base: { sfx: structuredClone(d.sfx), voice: t.voice, music: t.music } };
  next.duration = d.duration; next.fps = d.fps;
  next.picture = { src: "", full: "", width: d.width, height: d.height, scenes: d.scenes ?? [], captions: d.captions ?? [] };
  next.words = d.words ?? []; next.sounds = d.sounds ?? []; next.libScale = d.libScale;
  return { project: next, added, changed, removed };
}
