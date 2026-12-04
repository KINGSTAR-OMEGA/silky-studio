/** PREVIEW sound effects through the Web Audio API (sample-accurate, no limit on how many play at once).
 *  Why: Remotion's <Audio> in the Player shares a pool of HTML audio tags (14) and starts short clips late, so dense short sounds (keys, clicks, pops) were dropped or silent in the editor
 *  while the exported mix was fine (user 2026-11-26: "I hear it perfectly in your mp3 but not in Silky Studio").
 *  The final render does NOT use this: it still uses Remotion's own audio mixing (Pilot3 AudioLayers, sfxExternal = false).
 *  Volumes match Remotion: voice plays at project.audio.voice.gain, a sound at min(1, gain) (same ratio as export_mix.py). */
import type { PlayerRef } from "@remotion/player";
import { overallGain } from "../../src/v3/project";
import { getState, subscribe } from "./store";
import { stopPreview } from "./util";

let ctx: AudioContext | null = null;
const bufs = new Map<string, Promise<AudioBuffer>>();
let live: AudioBufferSourceNode[] = [];
let anchor = { ctxT: 0, t: 0, on: false };

const getCtx = () => (ctx ??= new AudioContext({ latencyHint: "interactive" }));
/** left / right position of a clip: constant power, centre = unchanged (the same law as export_mix.py) */
export function panned(c: BaseAudioContext, from: AudioNode, pan: number): AudioNode {
  if (!pan) return from;
  const two = c.createGain(); two.channelCount = 2; two.channelCountMode = "explicit"; two.channelInterpretation = "speakers"; // a mono file goes to both ears first
  const split = c.createChannelSplitter(2), join = c.createChannelMerger(2), ang = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  from.connect(two).connect(split);
  [Math.cos(ang), Math.sin(ang)].forEach((k, ch) => { const g = c.createGain(); g.gain.value = k * Math.SQRT2; split.connect(g, ch); g.connect(join, 0, ch); });
  return join;
}
const load = (src: string): Promise<AudioBuffer> => {
  let p = bufs.get(src);
  if (!p) { p = fetch("/" + src).then((r) => r.arrayBuffer()).then((b) => getCtx().decodeAudioData(b)); bufs.set(src, p); }
  return p;
};

function stopAll() { tok++; for (const s of live) { try { s.stop(); } catch { /* already stopped */ } } live = []; anchor.on = false; }

let tok = 0, getT: () => number = () => 0;
async function startAt() {
  stopAll(); const my = ++tok;
  const p = getState().project, a = p.audio, c = getCtx();
  if (c.state === "suspended") await c.resume();
  if (a.sfxMuted) return;
  const clips = a.sfx.filter((x) => !x.muted);
  const got = await Promise.all(clips.map((x) => load(x.src).catch(() => null)));        // decode first, so nothing starts late
  if (my !== tok) return;                                                                  // paused / seeked meanwhile
  const t0 = getT();                                                                       // the picture's time NOW (after decoding)
  const base = c.currentTime + 0.02;
  anchor = { ctxT: base, t: t0, on: true };
  (window as unknown as { __sfxSched?: number }).__sfxSched = ((window as unknown as { __sfxSched?: number }).__sfxSched ?? 0) + 1;   // debug: how many times the sound schedule was (re)built
  clips.forEach((x, i) => {                                                                // synchronous: every start() is scheduled in the same tick
    const b = got[i]; if (!b) return;
    const st = x.t - x.anchor / x.rate, en = st + x.dur / x.rate;
    if (en <= t0) return;
    const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = x.rate;
    const g = c.createGain(); g.gain.value = Math.min(1, x.gain) * overallGain(p);
    s.connect(g); panned(c, g, x.pan ?? 0).connect(c.destination);
    s.start(base + Math.max(0, st - t0), Math.max(0, t0 - st) * x.rate);
    live.push(s);
  });
}

/** "Listen" on a clip: it sounds exactly as in the video (its volume, speed and left / right), without the voice and music */
let one: AudioBufferSourceNode | null = null, oneTok = 0;
export async function previewClip(x: { src: string; gain: number; rate: number; pan?: number }): Promise<void> {
  const my = ++oneTok; stopPreview(); try { one?.stop(); } catch { /* already stopped */ }
  const c = getCtx(); if (c.state === "suspended") await c.resume();
  const b = await load(x.src).catch(() => null); if (!b || my !== oneTok) return;
  const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = x.rate;
  const g = c.createGain(); g.gain.value = Math.min(1, x.gain) * overallGain(getState().project);
  s.connect(g); panned(c, g, x.pan ?? 0).connect(c.destination); s.start(); one = s;
}
/** Listen to the clip with this id as it is NOW (used right after a replace) */
export const previewClipId = (id: string): void => { const c = getState().project.audio.sfx.find((x) => x.id === id); if (c) void previewClip(c); };

export function attachSfxEngine(player: PlayerRef, getFrame: () => number, fps: () => number): () => void {
  getT = () => getFrame() / fps();
  const onPlay = () => { void startAt(); };
  const onPause = () => stopAll();
  const onSeek = () => { if (player.isPlaying()) void startAt(); };
  const onFrame = () => {                                                      // drift guard: if the picture and the sound clock differ by > 0.12 s, re-sync
    if (!anchor.on || !ctx || document.hidden) return; // a hidden window updates the picture only about once a second: not a real drift
    const expect = anchor.t + (ctx.currentTime - anchor.ctxT), now = getFrame() / fps();
    if (Math.abs(expect - now) > 0.12 && player.isPlaying()) void startAt();
  };
  // live edits while playing (volume, mute, moment, speed, delete...): re-schedule from the playhead after a short pause in the editing, so a change is heard at once
  let last = getState().project.audio, lastAll = overallGain(getState().project), timer: ReturnType<typeof setTimeout> | null = null;
  const unsub = subscribe(() => {
    const a = getState().project.audio, all = overallGain(getState().project);
    if (a === last && all === lastAll) return;
    const changed = a.sfx !== last.sfx || a.sfxMuted !== last.sfxMuted || all !== lastAll; last = a; lastAll = all;
    if (!changed || !anchor.on || !player.isPlaying()) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { void startAt(); }, 120);
  });
  player.addEventListener("play", onPlay); player.addEventListener("pause", onPause); player.addEventListener("ended", onPause);
  player.addEventListener("seeked", onSeek); player.addEventListener("frameupdate", onFrame);
  player.addEventListener("waiting", onPause); player.addEventListener("resume", onSeek); // the picture is loading: the effects wait with it
  getState().project.audio.sfx.forEach((c) => { void load(c.src).catch(() => null); });   // decode ahead, so the first Play starts at once
  return () => { unsub(); if (timer) clearTimeout(timer); stopAll(); player.removeEventListener("play", onPlay); player.removeEventListener("pause", onPause); player.removeEventListener("ended", onPause); player.removeEventListener("seeked", onSeek); player.removeEventListener("frameupdate", onFrame); player.removeEventListener("waiting", onPause); player.removeEventListener("resume", onSeek); };
}

(window as unknown as { __sfxLive: () => number }).__sfxLive = () => live.length;   // debug: how many sound clips are scheduled right now
