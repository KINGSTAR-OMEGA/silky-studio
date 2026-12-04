import { useEffect, useState } from "react";
import words from "../../src/words.json";
import { evalChannel, type MoveSpec, type Project, type SfxClip, type WinSpec } from "../../src/v3/project";

export type Word = { w: string; s: number; e: number };
const PILOT_WORDS = (words as { words: Word[] }).words;
/** the spoken words of THIS project (every project used to get the first video's words: wrong snapping and wrong "voice says") */
export const wordsOf = (pr: Project): Word[] => pr.words ?? pr.scene?.words ?? (pr.audio.voice.src.startsWith("v3/") ? PILOT_WORDS : []);

/** loudness of a sound's loudest 100 ms (linear RMS); used to keep the same loudness when a sound is replaced */
const loud = new Map<string, Promise<number>>();
export function loudestRms(src: string): Promise<number> {
  let p = loud.get(src);
  if (!p) {
    p = (async () => {
      const buf = await (await fetch("/" + src)).arrayBuffer();
      const ctx = new AudioContext();
      const a = await ctx.decodeAudioData(buf);
      void ctx.close();
      const chs = Array.from({ length: a.numberOfChannels }, (_, i) => a.getChannelData(i));
      const w = Math.min(a.length, Math.floor(a.sampleRate * 0.1)), hop = Math.max(1, Math.floor(w / 4));
      let best = 0;
      for (let s = 0; s + w <= a.length; s += hop) {
        let sum = 0;
        for (const c of chs) for (let i = s; i < s + w; i++) sum += c[i] * c[i];
        const r = Math.sqrt(sum / (w * chs.length)); if (r > best) best = r;
      }
      return best;
    })();
    loud.set(src, p);
  }
  return p;
}

/** waveform peaks (0..1) per 1/100 s, decoded in the browser; cached */
const cache = new Map<string, Promise<Float32Array>>();
export function loadPeaks(src: string): Promise<Float32Array> {
  let p = cache.get(src);
  if (!p) {
    p = (async () => {
      const buf = await (await fetch("/" + src)).arrayBuffer();
      const ctx = new AudioContext();
      const a = await ctx.decodeAudioData(buf);
      ctx.close();
      const ch = a.getChannelData(0);
      const per = Math.floor(a.sampleRate / 100);
      const out = new Float32Array(Math.ceil(ch.length / per));
      for (let i = 0; i < out.length; i++) {
        let m = 0; const s = i * per, e = Math.min(ch.length, s + per);
        for (let j = s; j < e; j += 4) { const v = Math.abs(ch[j]); if (v > m) m = v; }
        out[i] = m;
      }
      return out;
    })();
    cache.set(src, p);
  }
  return p;
}
export function usePeaks(src: string): Float32Array | null {
  const [pk, setPk] = useState<Float32Array | null>(null);
  useEffect(() => { let on = true; loadPeaks(src).then((p) => on && setPk(p)).catch(() => {}); return () => { on = false; }; }, [src]);
  return pk;
}

export const fmt = (s: number): string => {
  const m = Math.floor(s / 60), r = s - m * 60;
  return `${m}:${r.toFixed(2).padStart(5, "0")}`;
};
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** a sound clip's volume as the 0-100 % the whole editor shows: 0 % = off (-40 dB or lower), 100 % = full */
export const gainToPct = (g: number): number => Math.round(((g <= 0.0005 ? -40 : Math.max(-40, 20 * Math.log10(g))) + 40) / 40 * 1000) / 10;
export const pctToGain = (pct: number): number => { const db = (pct / 100) * 40 - 40; return db <= -39.5 ? 0 : Math.min(1, Math.pow(10, db / 20)); };

/** a tiny audio previewer (library + inspector) */
let cur: HTMLAudioElement | null = null;
export function stopPreview(): void { cur?.pause(); }
export function previewSound(src: string, gain = 1): void {
  cur?.pause();
  cur = new Audio("/" + src);
  cur.volume = Math.min(1, gain);
  cur.play().catch(() => {});
}

/** EVERYTHING that is happening at second t (what the "Active now" mode highlights) */
export type Active = {
  t: number;
  moves: { m: MoveSpec; p: number }[];
  resting?: MoveSpec;
  windows: { w: WinSpec; p: number }[];
  sfx: { c: SfxClip; into: number; hit: boolean }[];
  keys: { id: string; v: number; near: boolean }[];
  word?: string;
  musicDb: number;
  /** picture projects: the story part and the caption on screen */
  scene?: { t: number; end: number; label: string };
  caption?: { t: number; end: number; text: string };
};
export function activeAt(pr: Project, t: number): Active {
  const moves = pr.moves.filter((m) => t >= m.a && t <= m.b).map((m) => ({ m, p: (t - m.a) / Math.max(0.05, m.b - m.a) })).sort((x, y) => (x.m.kind === "go" ? -1 : 1) - (y.m.kind === "go" ? -1 : 1));
  const done = pr.moves.filter((m) => m.kind === "go" && m.b < t).sort((x, y) => y.b - x.b)[0];
  const windows = pr.windows.filter((w) => t >= w.appear && t <= w.appear + 1.13).map((w) => ({ w, p: (t - w.appear) / 1.13 }));
  const sfx = pr.audio.sfx.map((c) => { const s0 = c.t - c.anchor / c.rate, s1 = s0 + c.dur / c.rate; return { c, into: t - s0, on: t >= s0 && t <= s1, hit: Math.abs(t - c.t) < 0.15 }; })
    .filter((x) => x.on).map(({ c, into, hit }) => ({ c, into, hit })).sort((a, b) => a.c.t - b.c.t);
  const keys = Object.entries(pr.channels ?? {}).map(([id, ks]) => ({ id, v: evalChannel(ks, t, 0), near: ks.some((k) => Math.abs(k.t - t) < 0.5) }));
  const w = wordsOf(pr).find((x) => t >= x.s && t <= x.e + 0.05);
  const mk = pr.channels?.["music.db"];
  const zone = pr.audio.music.zones.find((z) => t >= z[0] && t < z[1]);
  const sc = pr.picture?.scenes ?? [];
  const si = sc.reduce((k, s, i) => (s.t <= t + 1e-6 ? i : k), -1);
  const scene = si >= 0 ? { t: sc[si].t, end: sc[si + 1]?.t ?? pr.duration, label: sc[si].label } : undefined;
  const caption = pr.picture?.captions?.find((c) => t >= c.t && t < c.end);
  return { t, moves, resting: done, windows, sfx, keys, word: w?.w, musicDb: mk?.length ? evalChannel(mk, t, 0) : zone ? zone[2] : 0, scene, caption };
}

/** listen to a file that is NOT in the library yet (streamed from the folder you are browsing) */
export function previewFile(url: string): void {
  cur?.pause();
  cur = new Audio(url);
  cur.volume = 0.9;
  cur.play().catch(() => {});
}
