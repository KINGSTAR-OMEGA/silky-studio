import React from "react";
import { Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { FPS } from "./cam";
import type { Scene } from "./project";
import { getProject } from "./project";
import { Cursor, FONT, FONT_D, Icon } from "./macos";
import type { CurPt } from "./macos";
import { INNER_SCALE } from "./World";

/** MACOS APP WINDOWS for the data-driven scene (video v4): it should look like a screen recording of a MacBook.
 *  One window per real piece of software, each one DOING something on every spoken line (typing, progress, scrolling, a mouse pointer that clicks and drags).
 *  Windows: finder (study folder), claude (a Claude session, two chats), doc (TextEdit-like), audio (waveform editor), safari (YouTube Studio).
 *  Everything drawn in code is an illustration of an app (labelled); the numbers table and the waveform are REAL data. Times come from scene.cues (seconds). */
const MONO = "'SF Mono', 'Cascadia Mono', Consolas, monospace";
const BLUE = "#0a84ff", GREEN = "#30d158", RED = "#ff453a", ORANGE = "#ff9f0a", T1 = "#f5f5f7", T2 = "#98989f", SEP = "rgba(255,255,255,0.09)", PANEL = "#2c2c2e", SIDE = "rgba(44,44,46,0.96)";
const SNAP = Easing.bezier(0.16, 1, 0.3, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** TYPE SCALE (user, 2026-11-25: 'these texts are too big, make them a little smaller'): all literal font sizes go through fs(); big headings shrink most. */
/** WINDOW_ZOOM: windows are shown 10 % larger on screen (camera focus zoom x1.1, set in the project) while the TEXT keeps its on-screen size, so the text is drawn 1/1.1 smaller here = more room inside every window (user 2026-11-26: "like watching 110 % of the window, same text and font size, more area") */
export const WINDOW_ZOOM = 1.1;
const fs = (n: number) => Math.max(11, Math.round((n <= 22 ? n * 0.92 : n <= 32 ? n * 0.84 : n * 0.72) / WINDOW_ZOOM));
const lh = (n: number) => `${Math.round(n * 0.84)}px`;

export type CProps = { sc: Scene };
const useS = () => useCurrentFrame() / FPS;
const pop = (s: number, at: number | undefined, dur = 0.5) => (at === undefined ? 0 : interpolate(s, [at, at + dur], [0, 1], { ...clamp, easing: SNAP }));
const cue = (sc: Scene, k: string): number => sc.cues[k] ?? 9999;
const rng = (seed: number) => { let s = seed * 9301 + 49297; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const CPS = 1.15 / FPS; // seconds per typed character
const typed = (s: number, at: number, text: string) => text.slice(0, Math.max(0, Math.min(text.length, Math.floor((s - at) / CPS))));
const typeEnd = (at: number, text: string) => at + text.length * CPS;

/** flat translucent YELLOW MARKER behind a line (the reference highlights code / text exactly like this: no glow, no outline); sweeps in from the left, fades after `hold` s */
const Mark: React.FC<{ at: number; dur?: number; hold?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, dur = 0.5, hold = 3.5, children, style }) => {
  const s = useS();
  const w = pop(s, at, dur), f = interpolate(s, [at + hold, at + hold + 0.8], [1, 0], clamp);
  return <div style={{ position: "relative", ...style }}><div style={{ position: "absolute", left: -10, right: -10, top: 0, bottom: 0, borderRadius: 7, background: "rgba(245,196,40,0.30)", transformOrigin: "left", transform: `scaleX(${w})`, opacity: f }} /><div style={{ position: "relative" }}>{children}</div></div>;
};
const pad2 = (n: number) => String(n).padStart(2, "0"), pad3 = (n: number) => String(n).padStart(3, "0");
const ClipImg: React.FC<{ clip: "A" | "B"; t: number; w: number; h: number; r?: number }> = ({ clip, t, w, h, r = 0 }) => (
  <Img src={staticFile(`v4/ref/clip${clip}/f${pad3(Math.max(1, Math.min(270, Math.floor(t * 30) + 1)))}.jpg`)} style={{ width: w, height: h, objectFit: "cover", borderRadius: r, display: "block" }} />
);
const Caret: React.FC<{ color?: string }> = ({ color = BLUE }) => {
  const fr = useCurrentFrame();
  return <span style={{ display: "inline-block", width: 3, height: "1em", background: color, marginLeft: 2, verticalAlign: "text-bottom", borderRadius: 2, opacity: fr % 18 < 11 ? 1 : 0 }} />;
};
const Tile: React.FC<{ seed: number; w: number; h: number; hue?: number; r?: number; style?: React.CSSProperties }> = ({ seed, w, h, hue, r = 10, style }) => {
  const g = rng(seed + 3);
  const h0 = hue ?? Math.floor(g() * 360);
  return (
    <div style={{ width: w, height: h, borderRadius: r, overflow: "hidden", position: "relative", background: `linear-gradient(180deg, hsl(${h0},62%,56%), hsl(${(h0 + 40) % 360},70%,74%) 62%, hsl(${(h0 + 130) % 360},36%,32%) 63%)`, ...style }}>
      <div style={{ position: "absolute", left: `${20 + g() * 55}%`, top: `${14 + g() * 18}%`, width: w * 0.2, height: w * 0.2, borderRadius: "50%", background: "rgba(255,255,255,0.78)", transform: "translate(-50%,-50%)" }} />
      <div style={{ position: "absolute", left: "18%", bottom: "30%", width: w * 0.15, height: h * 0.25, borderRadius: 999, background: "rgba(20,24,40,0.5)" }} />
    </div>
  );
};
const Bar: React.FC<{ p: number; color?: string; w?: number; h?: number }> = ({ p, color = BLUE, w = 260, h = 8 }) => (
  <div style={{ width: w, height: h, borderRadius: h / 2, background: "rgba(255,255,255,0.12)", overflow: "hidden" }}><div style={{ width: `${p * 100}%`, height: h, borderRadius: h / 2, background: color }} /></div>
);
const Spinner: React.FC = () => {
  const fr = useCurrentFrame();
  return <span style={{ display: "inline-block", width: 16, height: 16, borderRadius: 8, border: "2.5px solid rgba(255,255,255,0.25)", borderTopColor: T1, transform: `rotate(${fr * 14}deg)` }} />;
};
const Check: React.FC<{ color?: string; size?: number }> = ({ color = GREEN, size = 22 }) => (
  <span style={{ width: size, height: size, borderRadius: size / 2, background: color, display: "inline-grid", placeItems: "center", flex: "none" }}><Icon n="check" size={size * 0.62} color="#fff" sw={3} /></span>
);
const Pill: React.FC<{ children: React.ReactNode; bg: string; color: string; style?: React.CSSProperties }> = ({ children, bg, color, style }) => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: 8, background: bg, color, borderRadius: 999, padding: "6px 16px", fontWeight: 600, ...style }}>{children}</span>
);

/** scrolling stack of items (a chat, a document): each item has a start time and a height; the list scrolls so the newest stays in view */
type FeedItem = { t0: number; h: number; node: (p: number, s: number) => React.ReactNode };
const Feed: React.FC<{ items: FeedItem[]; height: number; pad?: number; gap?: number; bar?: string }> = ({ items, height, pad = 24, gap = 16, bar = "rgba(255,255,255,0.38)" }) => {
  const s = useS();
  let y = pad;
  const pos: number[] = [];
  items.forEach((it) => { pos.push(y); y += it.h + gap; });
  const calc = (st: number) => { let acc = pad; items.forEach((it) => { acc += (it.h + gap) * pop(st, it.t0, 0.45); }); return Math.max(0, acc - gap - height + pad); };
  const scroll = calc(s);
  const total = y - gap + pad, thumbH = Math.max(44, (height * height) / Math.max(total, height + 1));
  const thumbY = total > height ? 4 + (scroll / (total - height)) * (height - thumbH - 8) : 4;
  const barOp = Math.min(1, Math.abs(scroll - calc(s - 0.25)) / 1.5);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height, overflow: "hidden", WebkitMaskImage: "linear-gradient(transparent 0, #000 26px)" }}>
      {items.map((it, i) => {
        const p = pop(s, it.t0, 0.45);
        if (p <= 0.001) return null;
        return <div key={i} style={{ position: "absolute", left: pad, right: pad, top: pos[i] - scroll, height: it.h, opacity: p, transform: `translateY(${(1 - p) * 22}px)` }}>{it.node(p, s)}</div>;
      })}
      {total > height && <div style={{ position: "absolute", right: 5, top: thumbY, width: 7, height: thumbH, borderRadius: 4, background: bar, opacity: barOp }} />}
    </div>
  );
};
const Label: React.FC<{ children: React.ReactNode; right?: boolean; dark?: boolean }> = ({ children, right, dark }) => (
  <div style={{ position: "absolute", bottom: 10, [right ? "right" : "left"]: 20, fontSize: fs(13), color: dark ? "#8e8e93" : "#6c6c70", fontFamily: FONT }}>{children}</div>
);

/* =============================================================== YOUTUBE in Safari (step 1): REAL channel page + REAL clip (a screen recording of YouTube, like the reference) */
const YT_TITLES: [string, string][] = [["Why Astronauts Can't Flush in Space", "686K views"], ["The Prisoner Who Tunneled Into a Bank", "1M views"], ["Why Samurai Feared The Flying Thunder", "1.6M views"], ["The Instinct That Makes You Crash", "12M views"], ["How Mine Salting Worked", "7.3M views"], ["How One Cart Stopped an Entire Army", "9.9M views"]];
const YTBtn: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div style={{ textAlign: "center", fontSize: fs(15), color: "#f1f1f1" }}><div style={{ width: 52, height: 52, borderRadius: 26, background: "#272727", display: "grid", placeItems: "center", margin: "0 auto 4px" }}>{children}</div>{label}</div>
);
export const YTWindow: React.FC<CProps> = ({ sc }) => {
  const s = useS();
  const a = cue(sc, "yt_in"), pick = cue(sc, "yt_pick");
  const open = pop(s, pick + 0.4, 0.5);
  const clipT = Math.max(0, s - (pick + 0.5));
  const LEFT = 80, TOP = 98;
  const cur: CurPt[] = [{ t: a + 0.2, x: 1150, y: 520 }, { t: pick - 0.6, x: 548, y: 430 }, { t: pick, x: 548, y: 430, click: true }, { t: pick + 1.4, x: 960, y: 380 }];
  const svg = (d: string, rot = 0) => <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="#f1f1f1" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={{ transform: `rotate(${rot}deg)` }}><path d={d} /></svg>;
  return (
    <div style={{ position: "absolute", inset: 0, background: "#161618", fontFamily: FONT, color: "#f1f1f1" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 58, background: "#262628", borderBottom: `1px solid ${SEP}`, display: "flex", alignItems: "center", padding: "0 20px", gap: 16 }}>
        <Icon n="sidebar" size={22} color={T2} /><Icon n="chevL" size={22} color={T2} sw={2.2} /><Icon n="chevR" size={22} color="#5c5c60" sw={2.2} />
        <div style={{ flex: 1, maxWidth: 660, margin: "0 auto", height: 38, borderRadius: 12, background: "#111113", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: fs(19), color: "#d0d0d6" }}><Icon n="lock" size={16} color={T2} sw={2} />youtube.com/@Example Clips3000/shorts</div>
        <Icon n="share" size={22} color={T2} /><Icon n="plus" size={22} color={T2} /><Icon n="tabs" size={22} color={T2} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 58, height: 40, background: "#1f1f21", borderBottom: `1px solid ${SEP}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, background: "#2f2f32", borderRadius: 10, padding: "5px 14px", fontSize: fs(16), width: 360 }}><span style={{ width: 18, height: 14, borderRadius: 4, background: "#ff0033", display: "inline-grid", placeItems: "center" }}><span style={{ borderLeft: "6px solid #fff", borderTop: "4px solid transparent", borderBottom: "4px solid transparent" }} /></span>Example Clips - Shorts - YouTube<span style={{ flex: 1 }} /><span style={{ color: T2 }}>×</span></div>
      </div>
      <div style={{ position: "absolute", left: 0, top: TOP, bottom: 0, right: 0, background: "#0f0f0f", overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: LEFT, borderRight: "1px solid #1d1d1d", display: "flex", flexDirection: "column", gap: 20, alignItems: "center", paddingTop: 22, fontSize: fs(13), color: "#c8c8c8" }}>
          {[["Home", "M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"], ["Shorts", "M8 4l9 5-3 2 3 2-9 5V4z"], ["Subs", "M4 6h16v10H4zM8 20h8"], ["You", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20a8 8 0 0 1 16 0"]].map(([t, d], i) => <div key={t} style={{ textAlign: "center" }}><svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={i === 1 ? "#fff" : "#c8c8c8"} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg><div style={{ marginTop: 3 }}>{t}</div></div>)}
        </div>
        <div style={{ position: "absolute", left: LEFT + 44, top: 24, display: "flex", alignItems: "center", gap: 22 }}>
          <span style={{ width: 92, height: 92, borderRadius: 46, background: "#d8261c", display: "grid", placeItems: "center", fontSize: fs(46), fontWeight: 800, color: "#fff", fontFamily: FONT_D }}>R</span>
          <div><div style={{ fontFamily: FONT_D, fontSize: fs(36), fontWeight: 700, display: "flex", alignItems: "center", gap: 10 }}>Example Clips <span style={{ fontSize: fs(18), color: "#aaa" }}>✓</span></div><div style={{ fontSize: fs(17), color: "#aaa", marginTop: 4 }}>@Example Clips3000 · 212K subscribers</div></div>
          <span style={{ marginLeft: 30, background: "#f1f1f1", color: "#0f0f0f", borderRadius: 999, padding: "8px 22px", fontWeight: 600, fontSize: fs(18) }}>Subscribe</span>
        </div>
        <div style={{ position: "absolute", left: LEFT + 44, top: 142, display: "flex", gap: 34, fontSize: fs(18), color: "#aaa" }}>{["Home", "Videos", "Shorts", "Playlists"].map((t) => <span key={t} style={{ color: t === "Shorts" ? "#fff" : "#aaa", fontWeight: t === "Shorts" ? 700 : 500, borderBottom: t === "Shorts" ? "2.5px solid #fff" : "none", paddingBottom: 8 }}>{t}</span>)}</div>
        <div style={{ position: "absolute", left: LEFT + 44, top: 194, display: "flex", gap: 16 }}>
          {YT_TITLES.map(([t, v], i) => {
            const p = pop(s, a + 0.3 + i * 0.18, 0.45);
            return <div key={t} style={{ width: 156, opacity: p, transform: `translateY(${(1 - p) * 24}px)` }}>
              <div style={{ width: 156, height: 270, borderRadius: 12, overflow: "hidden", boxShadow: "0 4px 14px rgba(0,0,0,0.5)" }}><Img src={staticFile(`v4/ref/th${pad2(i + 1)}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /></div>
              <div style={{ fontSize: fs(16), fontWeight: 600, marginTop: 8, lineHeight: lh(20), height: 44, overflow: "hidden" }}>{t}</div><div style={{ fontSize: fs(15), color: "#aaa" }}>{v}</div>
            </div>;
          })}
        </div>
        {open > 0.01 && (
          <div style={{ position: "absolute", inset: 0, background: `rgba(0,0,0,${0.66 * open})` }}>
            <div style={{ position: "absolute", left: "50%", top: 18, width: 316, height: 562, marginLeft: -190, opacity: open, transform: `translateY(${(1 - open) * 60}px)` }}>
              <div style={{ position: "relative", width: 316, height: 562, borderRadius: 18, overflow: "hidden", background: "#000" }}>
                <ClipImg clip="A" t={clipT} w={316} h={562} />
                <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 150, background: "linear-gradient(0deg, rgba(0,0,0,0.78), rgba(0,0,0,0))" }} />
                <div style={{ position: "absolute", left: 14, top: 12, display: "flex", gap: 12 }}><span style={{ fontSize: fs(18) }}>❚❚</span><span style={{ fontSize: fs(18) }}>🔊</span></div>
                <div style={{ position: "absolute", left: 14, right: 14, bottom: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: fs(17), fontWeight: 600 }}><span style={{ width: 32, height: 32, borderRadius: 16, background: "#d8261c", display: "grid", placeItems: "center", fontWeight: 800 }}>R</span>@Example Clips3000<span style={{ background: "#f1f1f1", color: "#0f0f0f", borderRadius: 999, padding: "4px 14px", fontSize: fs(15) }}>Subscribe</span></div>
                  <div style={{ fontSize: fs(17), marginTop: 10 }}>Why Astronauts Can't Flush in Space</div>
                </div>
                <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 3, background: "rgba(255,255,255,0.3)" }}><div style={{ width: `${Math.min(100, clipT / 61 * 100 * 4)}%`, height: 3, background: "#ff0033" }} /></div>
              </div>
              <div style={{ position: "absolute", left: 334, bottom: 40, display: "flex", flexDirection: "column", gap: 14 }}>
                <YTBtn label="Like">{svg("M7 11v9H4v-9zM7 11l4-7c1.6 0 2.6 1 2.3 2.7L12.8 9H19a2 2 0 0 1 2 2.3l-1 6a2 2 0 0 1-2 1.7H7")}</YTBtn>
                <YTBtn label="Dislike">{svg("M7 11v9H4v-9zM7 11l4-7c1.6 0 2.6 1 2.3 2.7L12.8 9H19a2 2 0 0 1 2 2.3l-1 6a2 2 0 0 1-2 1.7H7", 180)}</YTBtn>
                <YTBtn label="Comments">{svg("M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8l-4 3v-3H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z")}</YTBtn>
                <YTBtn label="Share">{svg("M13 5l7 6-7 6v-4c-5 0-8 1.5-10 5 1-6 4-10 10-10z")}</YTBtn>
              </div>
            </div>
            <div style={{ position: "absolute", left: 28, bottom: 28, display: "flex", alignItems: "center", gap: 14, background: "rgba(40,40,44,0.92)", border: `1px solid ${SEP}`, borderRadius: 18, padding: "12px 20px", opacity: pop(s, pick + 1.2, 0.5), transform: `translateX(${(1 - pop(s, pick + 1.2, 0.5)) * -50}px)`, boxShadow: "0 14px 34px rgba(0,0,0,0.5)" }}>
              <span style={{ width: 46, height: 46, borderRadius: 23, background: "#d8261c", display: "grid", placeItems: "center", fontSize: fs(24), fontWeight: 800 }}>R</span>
              <div><div style={{ fontWeight: 700, fontSize: fs(20) }}>Example Clips</div><div style={{ color: "#c4c4ca", fontSize: fs(16) }}>686,862 views</div></div>
            </div>
          </div>
        )}
      </div>
      <Cursor pts={cur} />
      <Label right dark>screen recording of YouTube</Label>
    </div>
  );
};

/* =============================================================== FINDER (step 1) */
export const Finder: React.FC<CProps> = ({ sc }) => {
  const s = useS();
  const a = cue(sc, "fin_in"), lk = cue(sc, "fin_lock"), mq = 99999;
  const n = 11;
  const shown = Math.min(n, Math.max(0, Math.floor((s - a - 0.3) / 0.22) + 1));
  const marq = interpolate(s, [mq, mq + 1.4], [0, 1], clamp) * interpolate(s, [mq + 1.9, mq + 2.4], [1, 0], clamp);
  const lp = pop(s, lk, 0.5);
  const SBW = 246;
  const fav: [string, string][] = [["share", "AirDrop"], ["clock", "Recents"], ["apps", "Applications"], ["desktop", "Desktop"], ["doc", "Documents"], ["download", "Downloads"]];
  const cur: CurPt[] = [{ t: a + 0.2, x: 1150, y: 560 }, { t: a + 1.6, x: 640, y: 200 }, { t: lk - 0.5, x: 900, y: 40 }, { t: lk, x: 960, y: 30, click: true }, { t: lk + 1.2, x: 1020, y: 300 }];
  const Row: React.FC<{ ic: string; t: string; on?: boolean; col?: string }> = ({ ic, t, on, col }) => (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "6px 10px", borderRadius: 9, color: on ? "#fff" : "#e0e0e4", fontWeight: on ? 600 : 400, background: on ? "rgba(255,255,255,0.14)" : "transparent" }}>
      {col ? <span style={{ width: 13, height: 13, borderRadius: 7, background: col, margin: "0 4px" }} /> : <Icon n={ic} size={20} />}{t}
    </div>
  );
  return (
    <div style={{ position: "absolute", inset: 0, background: "#1e1e1e", fontFamily: FONT, color: T1 }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: SBW, background: SIDE, borderRight: `1px solid ${SEP}`, padding: "14px 12px", fontSize: fs(17) }}>
        <div style={{ fontSize: fs(13), fontWeight: 600, color: T2, margin: "2px 0 6px 10px" }}>Favourites</div>
        {fav.map(([ic, x]) => <Row key={x} ic={ic} t={x} />)}
        <Row ic="folder" t="study" on />
        <div style={{ fontSize: fs(13), fontWeight: 600, color: T2, margin: "14px 0 6px 10px" }}>iCloud</div>
        <Row ic="cloud" t="iCloud Drive" />
        <div style={{ fontSize: fs(13), fontWeight: 600, color: T2, margin: "14px 0 6px 10px" }}>Locations</div>
        <Row ic="drive" t="Macintosh HD" />
        <div style={{ fontSize: fs(13), fontWeight: 600, color: T2, margin: "14px 0 6px 10px" }}>Tags</div>
        <Row ic="" t="Red" col="#ff453a" /><Row ic="" t="Orange" col="#ff9f0a" />
      </div>
      <div style={{ position: "absolute", left: SBW, right: 0, top: 0, height: 60, display: "flex", alignItems: "center", padding: "0 18px", gap: 14, borderBottom: `1px solid ${SEP}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 2, background: "rgba(255,255,255,0.08)", borderRadius: 10, padding: "5px 8px" }}><Icon n="chevL" size={20} color={T2} sw={2.2} /><Icon n="chevR" size={20} color="#5c5c60" sw={2.2} /></div>
        <span style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: FONT_D, fontWeight: 700, fontSize: fs(21) }}><Icon n="folder" size={22} />study</span>
        <span style={{ flex: 1 }} />
        <Pill bg="rgba(255,159,10,0.18)" color={ORANGE} style={{ opacity: lp, fontSize: fs(16), padding: "5px 14px" }}><Icon n="lock" size={17} color={ORANGE} sw={2} />Locked · study only</Pill>
        <div style={{ display: "flex", gap: 4, background: "rgba(255,255,255,0.08)", borderRadius: 10, padding: "5px 8px" }}><span style={{ background: "rgba(255,255,255,0.14)", borderRadius: 7, padding: "0 6px", display: "grid", placeItems: "center" }}><Icon n="grid" size={19} color={T1} /></span><Icon n="list" size={20} color={T2} /><Icon n="columns" size={20} color={T2} /><Icon n="gallery" size={20} color={T2} /></div>
        <Icon n="group" size={21} color={T2} /><Icon n="share" size={21} color={T2} /><Icon n="tag" size={21} color={T2} /><Icon n="ellipsis" size={21} color={T2} />
        <div style={{ display: "flex", alignItems: "center", gap: 8, background: "rgba(255,255,255,0.09)", borderRadius: 10, padding: "6px 14px", width: 150, color: T2, fontSize: fs(17) }}><Icon n="search" size={17} color={T2} sw={2} />Search</div>
      </div>
      <div style={{ position: "absolute", left: SBW + 28, top: 80, right: 24, display: "flex", flexWrap: "wrap", gap: "20px 22px", filter: `brightness(${1 - 0.14 * lp})` }}>
        {Array.from({ length: n }).map((_, i) => {
          const p = i < shown ? pop(s, a + 0.3 + i * 0.22, 0.45) : 0;
          const picked = marq > 0.05 && i / n < marq;
          const lockP = pop(s, lk + 0.25 + i * 0.1, 0.35);
          return (
            <div key={i} style={{ width: 140, opacity: p, transform: `scale(${0.86 + 0.14 * p})` }}>
              <div style={{ position: "relative", borderRadius: 14, padding: 4, background: picked ? "rgba(10,132,255,0.38)" : "transparent" }}>
                <div style={{ width: 132, height: 150, borderRadius: 12, overflow: "hidden", boxShadow: "0 5px 14px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.10)" }}><Img src={staticFile(`v4/ref/th${pad2(i + 1)}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /></div>
                <span style={{ position: "absolute", right: 12, bottom: 12, opacity: lockP, width: 26, height: 26, borderRadius: 13, background: "rgba(30,30,32,0.75)", display: "grid", placeItems: "center" }}><Icon n="lock" size={15} color="#fff" sw={2.2} /></span>
              </div>
              <div style={{ textAlign: "center", marginTop: 4 }}><span style={{ fontSize: fs(15), padding: "2px 9px", borderRadius: 7, background: picked ? BLUE : "transparent", color: picked ? "#fff" : "#d8d8dc" }}>short_{String(i + 1).padStart(2, "0")}.mp4</span></div>
            </div>
          );
        })}
      </div>
      {marq > 0.02 && marq < 1 && <div style={{ position: "absolute", left: 316, top: 160, width: 12 + marq * 900, height: 12 + marq * 320, border: "1.5px solid rgba(10,132,255,0.95)", background: "rgba(10,132,255,0.14)", borderRadius: 6 }} />}
      <div style={{ position: "absolute", left: SBW, right: 0, bottom: 0, height: 56, borderTop: `1px solid ${SEP}`, background: "rgba(40,40,42,0.7)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 18px", fontSize: fs(14), color: T2 }}>Macintosh HD<Icon n="chevR" size={13} color={T2} />Users<Icon n="chevR" size={13} color={T2} />you<Icon n="chevR" size={13} color={T2} />Documents<Icon n="chevR" size={13} color={T2} /><Icon n="folder" size={15} /><span style={{ color: T1 }}>study</span></div>
        <div style={{ textAlign: "center", fontSize: fs(14), color: T2 }}>{shown} items, 41.6 GB available</div>
      </div>
      <div style={{ position: "absolute", right: 24, top: 74, width: 400, opacity: lp, transform: `translateX(${(1 - lp) * 60}px)`, background: "rgba(58,58,62,0.94)", border: `1px solid ${SEP}`, borderRadius: 20, padding: "14px 18px", display: "flex", alignItems: "center", gap: 14, boxShadow: "0 18px 44px rgba(0,0,0,0.5)" }}>
        <span style={{ width: 46, height: 46, borderRadius: 11, background: "linear-gradient(160deg,#ffb84d,#ff8a00)", display: "grid", placeItems: "center" }}><Icon n="lock" size={26} color="#fff" sw={2} /></span>
        <div><div style={{ fontWeight: 700, fontSize: fs(19) }}>Study only</div><div style={{ color: "#c4c4ca", fontSize: fs(17) }}>Never re-upload these Shorts.</div></div>
      </div>
      <Cursor pts={cur} />
      <Label right dark>illustration of Finder</Label>
    </div>
  );
};

/* =============================================================== CLAUDE session (steps 2, 3, 6, 7) */
const PA = "Study these Shorts at 30 frames a second. Use every frame, not a sample.";
const PB = "Don't describe the look. Measure it: cuts, camera, colour, speed, hook.";
const PC = "Build a 5-second test: one camera move, one character, one background.";
const PD = "Compare it with the reference and fix each gap with its own agent.";

const Msg: React.FC<{ who: "you" | "claude"; children: React.ReactNode; tint?: string }> = ({ who, children, tint }) => (
  <div style={{ display: "flex", justifyContent: who === "you" ? "flex-end" : "flex-start" }}>
    <div style={{ maxWidth: 1180, background: who === "you" ? BLUE : tint ?? PANEL, color: "#fff", borderRadius: 22, padding: "12px 22px", fontSize: fs(24), lineHeight: lh(32), borderBottomRightRadius: who === "you" ? 7 : 22, borderBottomLeftRadius: who === "you" ? 22 : 7 }}>{children}</div>
  </div>
);
const Tool: React.FC<{ cmd: string; children?: React.ReactNode }> = ({ cmd, children }) => (
  <div style={{ display: "flex", gap: 16 }}>
    <span style={{ width: 54, flex: "none", fontSize: fs(18), color: T2, paddingTop: 12, fontFamily: FONT }}>Bash</span>
    <div style={{ flex: 1, background: "#161618", border: `1px solid ${SEP}`, borderRadius: 16, padding: "12px 20px", fontFamily: MONO, fontSize: fs(21), color: "#d0d0d6" }}>
      <div><span style={{ color: GREEN }}>$ </span>{cmd}</div>{children}
    </div>
  </div>
);
const Frame: React.FC<{ w: number; h: number; k: number; flat?: boolean }> = ({ w, h, k, flat }) => (
  <div style={{ width: w, height: h, borderRadius: 12, overflow: "hidden", position: "relative", background: flat ? "linear-gradient(180deg,#8aa0b8,#b9c6d3 60%,#7c8a78 61%)" : "linear-gradient(180deg,#2f6fe6,#ffb36b 58%,#3a2a58 59%)" }}>
    <div style={{ position: "absolute", left: `${18 + k * 24}%`, bottom: "26%", width: w * 0.12, height: h * 0.3, borderRadius: 999, background: flat ? "#68707c" : "#14182a" }} />
    <div style={{ position: "absolute", right: "10%", top: "14%", width: w * 0.13, height: w * 0.13, borderRadius: "50%", background: flat ? "#e8edf3" : "#fff2c4" }} />
  </div>
);

export const ClaudeSession: React.FC<CProps> = ({ sc }) => {
  const s = useS();
  const c = (k: string) => cue(sc, k);
  const flip = c("flipB");
  const ta = c("type_a"), tb = c("type_b"), tc = c("type_c"), td = c("type_d");
  const sendA = typeEnd(ta, PA) + 0.3, sendB = typeEnd(tb, PB) + 0.3, sendC = typeEnd(tc, PC) + 0.3, sendD = typeEnd(td, PD) + 0.3;
  const inputText = s < flip ? (s < sendA ? typed(s, ta, PA) : s >= tb && s < sendB ? typed(s, tb, PB) : "") : s >= tc && s < sendC ? typed(s, tc, PC) : s >= td && s < sendD ? typed(s, td, PD) : "";
  const dl = pop(s, c("dl") + 0.3, 1.3), ff = interpolate(s, [c("ff"), c("ff") + 2.6], [0, 1], clamp), measure = interpolate(s, [c("m1"), c("res_b") + 0.3], [0, 1], clamp);
  const metrics = ["Cuts per Short", "Camera speed", "Brightness · contrast · colour", "Words per second", "Length of the hook"];
  const rowsRes: { k: string; v: string; at: string; dim?: boolean }[] = [
    { k: "cuts per Short", v: "counted · not validated", at: "res_b", dim: true },
    { k: "camera speed", v: "65 % of frames move · 23 % fast", at: "res_cam" },
    { k: "brightness · contrast · colour", v: "0.42 · 0.20 · 0.42", at: "res_b" },
    { k: "words per second", v: "3.4 – 3.9", at: "res_speed" },
    { k: "length of the hook", v: "8 – 17 words (9 of 10)", at: "res_hook" },
    { k: "pivot “you see”", v: "in 8 of 10 Shorts", at: "res_hook" },
  ];
  const glow = interpolate(s, [c("think"), c("think") + 0.5, c("think") + 3.2, c("think") + 3.8], [0, 1, 1, 0], clamp);
  const tag = [c("ag_1"), c("ag_2"), c("ag_3"), c("ag_4"), c("ag_5")];
  const agents = ["Colour", "Outlines", "Lighting", "Characters", "Camera"];
  const own = pop(s, c("ag_own"), 0.5);
  const bad = interpolate(s, [c("ag_bad"), c("ag_bad") + 0.35, c("ag_bad") + 2.4, c("ag_bad") + 2.8], [0, 1, 1, 0], clamp);

  const A: FeedItem[] = [
    { t0: sendA, h: 56, node: () => <Msg who="you">{PA}</Msg> },
    {
      t0: Math.max(c("prompt_few"), sendA + 0.4), h: 196, node: (_p, ss) => {
        const t = Math.max(c("prompt_few"), sendA + 0.4);
        const bl = ["Download the Shorts", "Pull out every frame at 30 fps", "Tile them into contact sheets"];
        return (
          <Msg who="claude">
            <div>Got it. Watching a video the normal way samples about <b style={{ color: "#ffb3ad" }}>4 frames</b>. I'll do this instead:</div>
            {bl.map((x, i) => { const at = t + 0.7 + i * 0.55; const done = ss > at + 1.1 + i * 0.9; return <div key={x} style={{ display: "flex", alignItems: "center", gap: 12, opacity: pop(ss, at, 0.4), transform: `translateX(${(1 - pop(ss, at, 0.4)) * 14}px)`, color: done ? "#9be3b0" : T1 }}>{done ? <Check size={20} /> : <Spinner />}{x}</div>; })}
          </Msg>
        );
      },
    },
    { t0: c("dl"), h: 86, node: () => <Tool cmd="yt-dlp study_list.txt"><div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 8 }}><Bar p={dl} w={300} /><span style={{ color: T2 }}>{Math.round(dl * 12)}/12</span></div></Tool> },
    { t0: c("ff"), h: 86, node: () => <Tool cmd="ffmpeg -i short_01.mp4 -vf fps=30 frames/%05d.jpg"><div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 8 }}><Bar p={ff} w={300} color={GREEN} /><span style={{ color: T2 }}>frame {Math.round(ff * 1800).toLocaleString("en-US")} / 1,800</span></div></Tool> },
    {
      t0: c("sheet_in"), h: 292, node: (_p, ss) => (
        <div style={{ background: "#161618", border: `1px solid ${SEP}`, borderRadius: 16, padding: "12px 20px" }}>
          <div style={{ fontFamily: MONO, fontSize: fs(21), color: "#d0d0d6", marginBottom: 8 }}><span style={{ color: GREEN }}>$ </span>montage frames/*.jpg  →  sheet_001.jpg</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(20, 1fr)", gap: 4 }}>
            {Array.from({ length: 60 }).map((_, i) => <div key={i} style={{ opacity: pop(ss, c("sheet_in") + 0.2 + i * 0.015, 0.3) }}><Img src={staticFile(`v4/ref/sheet/f${pad2(i + 1)}.jpg`)} style={{ width: "100%", height: 74, objectFit: "cover", borderRadius: 4, display: "block" }} /></div>)}
          </div>
        </div>
      ),
    },
    { t0: c("sheet_2s"), h: 36, node: () => <div style={{ color: BLUE, fontSize: fs(24), fontWeight: 600 }}>▲ one sheet = two seconds of video · 60 frames</div> },
    { t0: c("audio"), h: 88, node: () => <Tool cmd={'yt-dlp -f "ba[language=original]"'}><div style={{ marginTop: 6, color: GREEN }}>✓ original audio track (not the dub)</div></Tool> },
    { t0: sendB, h: 56, node: () => <Msg who="you">{PB}</Msg> },
    {
      t0: Math.max(c("m1") - 0.2, sendB + 0.3), h: 440, node: () => (
        <Tool cmd="python measure.py shorts/">
          <div style={{ display: "flex", alignItems: "center", gap: 14, margin: "8px 0 10px" }}><Bar p={measure} w={300} color={BLUE} /><span style={{ color: T2 }}>frames read {Math.round(measure * 18561).toLocaleString("en-US")} / 18,561</span></div>
          {metrics.map((m, i) => <div key={m} style={{ opacity: pop(s, c("m" + (i + 1)), 0.3), color: "#bfbfc6" }}>· {m}</div>)}
          <div style={{ marginTop: 12, padding: "10px 16px", borderRadius: 14, background: "rgba(255,255,255,0.035)" }}>
            {rowsRes.map((r) => { const at = c(r.at) + (r.k.startsWith("pivot") ? 0.5 : 0); return <Mark key={r.k} at={at} hold={r.dim ? 0 : 3.2} style={{ opacity: pop(s, at, 0.45), padding: "2px 0" }}><div style={{ display: "flex", alignItems: "baseline", gap: 18, whiteSpace: "nowrap", color: r.dim ? T2 : GREEN, fontSize: fs(21) }}><span style={{ width: 372, color: "#d0d0d6", flex: "none" }}>{r.k}</span><span>{r.v}</span></div></Mark>; })}
          </div>
        </Tool>
      ),
    },
  ];
  const B: FeedItem[] = [
    { t0: sendC, h: 88, node: () => <Msg who="you">{PC}</Msg> },
    {
      t0: c("test_in"), h: 172, node: (_p, ss) => (
        <div style={{ background: PANEL, borderRadius: 20, padding: "14px 18px" }}>
          <div style={{ display: "flex", gap: 14 }}>
            {[0, 1, 2].map((i) => <div key={i} style={{ opacity: pop(ss, c("test_in") + i * 0.3, 0.45), outline: `3px solid rgba(10,132,255,${interpolate(ss, [c("test_look") + i * 0.9, c("test_look") + i * 0.9 + 0.3, c("test_look") + i * 0.9 + 0.8], [0, 1, 0], clamp)})`, borderRadius: 14 }}><Frame w={292} h={112} k={i} /></div>)}
          </div>
          <div style={{ fontSize: fs(20), color: T2, marginTop: 8 }}>stills first · render later</div>
        </div>
      ),
    },
    {
      t0: c("test_cmp"), h: 236, node: (_p, ss) => (
        <div style={{ background: PANEL, borderRadius: 20, padding: "14px 18px", display: "flex", gap: 28, alignItems: "flex-start" }}>
          <div><div style={{ fontSize: fs(18), color: T2 }}>ours</div><Frame w={290} h={140} k={1} flat /></div>
          <div><div style={{ fontSize: fs(18), color: T2 }}>reference</div><Frame w={290} h={140} k={1} /></div>
          <div style={{ flex: 1, paddingTop: 22 }}>
            {["colour", "outlines", "camera"].map((g, i) => <div key={g} style={{ display: "flex", alignItems: "center", gap: 12, fontSize: fs(22), padding: "5px 0", opacity: pop(ss, c("test_cmp") + 0.5 + i * 0.5, 0.4) }}><span style={{ width: 100 }}>{g}</span><Bar p={pop(ss, c("test_cmp") + 0.7 + i * 0.5, 0.8) * (0.9 - i * 0.2)} color={RED} w={150} h={9} /></div>)}
          </div>
        </div>
      ),
    },
    { t0: sendD, h: 56, node: () => <Msg who="you">{PD}</Msg> },
    {
      t0: Math.max(tag[0] - 0.2, sendD + 0.3), h: 330, node: (_p, ss) => (
        <div style={{ background: PANEL, borderRadius: 20, padding: "10px 20px" }}>
          {agents.map((n, i) => {
            const prog = interpolate(ss, [tag[i] + 0.3, tag[i] + 2.4], [0, 1], clamp);
            const red = bad > 0.5 && i < 2;
            return (
              <div key={n} style={{ display: "flex", alignItems: "center", gap: 16, padding: "9px 0", opacity: pop(ss, tag[i], 0.4), borderBottom: i < 4 ? `1px solid ${SEP}` : "none" }}>
                <span style={{ width: 150, fontSize: fs(24), fontWeight: 600 }}>{n}</span>
                {prog < 1 ? <Spinner /> : <Check />}
                <Bar p={prog} w={300} color={red ? RED : BLUE} h={8} />
                <span style={{ fontSize: fs(19), color: red ? "#ffb3ad" : "#9be3b0", opacity: own, marginLeft: "auto" }}>{red ? "same file · overwritten ✗" : "own copy · own files ✓"}</span>
              </div>
            );
          })}
        </div>
      ),
    },
  ];
  const second = s >= flip;
  // the whole Claude UI is drawn on a LARGER canvas and scaled down, so the window keeps its size but everything inside looks zoomed out (like the reference screenshot)
  const K = 0.82 / WINDOW_ZOOM, LW = Math.round((1512 * WINDOW_ZOOM) / INNER_SCALE), LH = Math.round((805 * WINDOW_ZOOM) / INNER_SCALE), X = 250, IY = LH - 46;   // same canvas text size, 10 % more canvas area
  const cur: CurPt[] = [
    { t: ta - 1.3, x: X + 760, y: 600 }, { t: ta - 0.5, x: X + 420, y: IY, click: true },
    { t: sendA + 0.2, x: X + 1000, y: IY }, { t: c("ff") + 1.0, x: X + 640, y: 460 },
    { t: tb - 0.6, x: X + 440, y: IY, click: true }, { t: sendB + 0.6, x: X + 900, y: 560 },
  ];
  const cur2: CurPt[] = [{ t: tc - 1.2, x: X + 760, y: 600 }, { t: tc - 0.4, x: X + 420, y: IY, click: true }, { t: sendC + 0.6, x: X + 900, y: 480 }, { t: td - 0.6, x: X + 440, y: IY, click: true }, { t: sendD + 0.6, x: X + 940, y: 520 }];
  const chats = ["Study the Shorts", "Build the test", "Hook ideas", "Script v2", "Channel notes"];
  const SBrow = (ic: string, t: string) => <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "7px 12px", color: "#d0d0d6" }}><Icon n={ic} size={19} color={T2} />{t}</div>;
  return (
    <div style={{ position: "absolute", inset: 0, background: "#1e1e1e", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: LW, height: LH, transform: `scale(${K})`, transformOrigin: "0 0", fontFamily: FONT, color: T1, background: "#1e1e1e" }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: X, background: SIDE, borderRight: `1px solid ${SEP}`, padding: "16px 12px", fontSize: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, background: "rgba(255,255,255,0.07)", borderRadius: 12, padding: "9px 14px", color: T2, marginBottom: 14 }}><Icon n="search" size={19} color={T2} sw={2} />Search</div>
          {SBrow("compose", "New")}{SBrow("grid", "Artifacts")}{SBrow("sliders", "Customize")}{SBrow("ellipsis", "More")}
          <div style={{ fontSize: 13, fontWeight: 600, color: T2, margin: "16px 0 6px 12px" }}>Recents</div>
          {chats.map((t, i) => <div key={t} style={{ padding: "8px 12px", borderRadius: 10, background: i === (second ? 1 : 0) ? "rgba(255,255,255,0.13)" : "transparent", color: i === (second ? 1 : 0) ? "#fff" : "#c8c8cd", fontWeight: i === (second ? 1 : 0) ? 600 : 400, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t}</div>)}
          <div style={{ fontSize: 13, fontWeight: 600, color: T2, margin: "16px 0 6px 12px" }}>Cloud</div>
          <div style={{ padding: "8px 12px", color: "#c8c8cd" }}>Final render</div>
          <div style={{ position: "absolute", left: 12, right: 12, bottom: 14, display: "flex", alignItems: "center", gap: 12, borderTop: `1px solid ${SEP}`, paddingTop: 14, fontSize: 17 }}>
            <span style={{ width: 34, height: 34, borderRadius: 17, background: "linear-gradient(160deg,#8e8e93,#5c5c60)", display: "grid", placeItems: "center", fontWeight: 700 }}>Y</span><div><div style={{ fontWeight: 600 }}>You</div><div style={{ fontSize: 13, color: T2 }}>Pro plan</div></div>
          </div>
        </div>
        <div style={{ position: "absolute", left: X, right: 0, top: 0, height: 56, borderBottom: `1px solid ${SEP}`, display: "flex", alignItems: "center", padding: "0 22px", gap: 12, fontSize: 20, fontWeight: 600, fontFamily: FONT_D }}>
          <span style={{ color: "#d97757", fontSize: 24 }}>✺</span>{second ? "Build the test" : "Study the Shorts"}<Icon n="chevD" size={16} color={T2} sw={2.4} /><span style={{ flex: 1 }} />
          <Pill bg="rgba(255,255,255,0.08)" color={T1} style={{ fontSize: 16, fontWeight: 500, padding: "5px 14px" }}>Claude Opus<Icon n="chevD" size={15} color={T2} sw={2.4} /></Pill><Icon n="share" size={21} color={T2} />
        </div>
        <div style={{ position: "absolute", left: X, right: 0, top: 56, height: LH - 56 - 86 }}><Feed items={second ? B : A} height={LH - 56 - 86} pad={36} /></div>
        {(() => {
          const runs: [number, number][] = [[c("dl"), c("res_b") + 2.5], [c("ag_1"), c("ag_5") + 3]];
          const r = runs.find(([a, b]) => s >= a && s <= b);
          if (!r) return null;
          const o = interpolate(s, [r[0], r[0] + 0.4, r[1] - 0.4, r[1]], [0, 1, 1, 0], clamp);
          return <div style={{ position: "absolute", left: X + 40, bottom: 92, display: "flex", alignItems: "center", gap: 10, fontSize: fs(17), color: T2, opacity: o }}><span style={{ color: "#d97757", fontSize: fs(20) }}>✺</span>Cooking… {Math.round(309 + (s - r[0]) * 137).toLocaleString("en-US")} tokens</div>;
        })()}
        <div style={{ position: "absolute", left: X + 36, right: 36, bottom: 16, height: 62, borderRadius: 31, background: PANEL, border: `1px solid ${SEP}`, display: "flex", alignItems: "center", padding: "0 10px 0 22px", gap: 14, fontSize: 22, color: inputText ? T1 : "#6c6c70" }}>
          <Icon n="plus" size={24} color={T2} sw={2} /><span style={{ flex: 1 }}>{inputText || "Enter to send, Ctrl+Enter to queue for later"}{inputText && <Caret />}</span>
          <span style={{ fontSize: 15, color: T2, background: "rgba(255,255,255,0.08)", borderRadius: 999, padding: "3px 12px" }}>Opus</span>
          <span style={{ width: 42, height: 42, borderRadius: 21, background: inputText ? BLUE : "#48484a", display: "grid", placeItems: "center", color: "#fff", fontSize: 24, fontWeight: 700 }}>↑</span>
        </div>
        <Cursor pts={second ? cur2 : cur} />
      </div>
    </div>
  );
};

/* =============================================================== DOC: report.md (steps 4 + 5) - OUTLINE on the left, ONE big explanation on the right.
   Designed from the viewer's side: every part is shown by a concrete example, one thing at a time, the outline shows where we are. */
const EX: [string, string, string][] = [
  ["HOOK", "#007aff", "They built a lighthouse and never installed the light."],
  ["BUILD-UP", "#1f9d55", "Ships still found it. Captains planned around it. The town charged a fee."],
  ["PIVOT", "#e08600", "You see, the tower itself was the signal."],
  ["TWIST", "#9b51d0", "Sailors steered by its shadow at noon."],
];
export const DocWindow: React.FC<CProps> = ({ sc }) => {
  const s = useS();
  const c = (k: string) => cue(sc, k);
  const INK = "#1d1d1f", SUB = "#6e6e73", LINE = "#e3e3e8", ACC = "#007aff", OK = "#2e9d62", BAD = "#d70015";
  const SB = 262; // sidebar width
  // ---- stages: which big panel is on screen
  const ST: [string, number][] = [["intro", c("doc_title") - 0.3], ["cards", c("bp1") - 0.4], ["s1", c("chip1") - 0.5], ["s4", c("verify") - 0.5], ["story", c("story_h") - 0.2], ["s5", c("story_search") - 0.4], ["s6", c("story_facts") - 0.4], ["s7", c("story_script") - 0.4]];
  const idx = (() => { let k = -1; ST.forEach(([, t], i) => { if (s >= t) k = i; }); return k; })();
  const vis = (i: number) => (idx < 0 ? 0 : interpolate(s, [ST[i][1], ST[i][1] + 0.45], [0, 1], clamp) * (i + 1 < ST.length ? interpolate(s, [ST[i + 1][1] - 0.2, ST[i + 1][1] + 0.2], [1, 0], clamp) : 1));
  const Panel: React.FC<{ i: number; children: React.ReactNode }> = ({ i, children }) => { const v = vis(i); return v <= 0.01 ? null : <div style={{ position: "absolute", left: SB + 44, right: 40, top: 66, bottom: 20, opacity: v, transform: `translateY(${(1 - v) * 18}px)` }}>{children}</div>; };
  const H: React.FC<{ n?: string; t: string; sub: string }> = ({ n, t, sub }) => (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>{n && <span style={{ width: 40, height: 40, borderRadius: 20, background: ACC, color: "#fff", display: "grid", placeItems: "center", fontSize: fs(24), fontWeight: 700 }}>{n}</span>}<span style={{ fontFamily: FONT_D, fontSize: fs(44), fontWeight: 800, color: INK }}>{t}</span></div>
      <div style={{ fontSize: fs(25), color: SUB, marginTop: 6 }}>{sub}</div>
    </div>
  );
  const Ex: React.FC = () => <span style={{ fontSize: fs(17), fontWeight: 600, color: "#8e8e93", background: "#f2f2f7", borderRadius: 999, padding: "3px 14px", marginLeft: 12 }}>example · made up</span>;
  // ---- sidebar outline
  const rows: { id: string; t: string; at: number; group: string; stage: string[] }[] = [
    { id: "s1", t: "Script formula", at: c("bp1"), group: "STUDY REPORT", stage: ["s1"] },
    { id: "s2", t: "Picture rules", at: c("bp2"), group: "STUDY REPORT", stage: [] },
    { id: "s3", t: "Camera rules", at: c("bp3"), group: "STUDY REPORT", stage: [] },
    { id: "s4", t: "Second pass", at: c("verify") - 0.4, group: "STUDY REPORT", stage: ["s4"] },
    { id: "s5", t: "Pick", at: c("story_h"), group: "STORY", stage: ["s5"] },
    { id: "s6", t: "Check", at: c("story_search") + 0.3, group: "STORY", stage: ["s6"] },
    { id: "s7", t: "Write", at: c("story_facts") + 0.3, group: "STORY", stage: ["s7"] },
  ];
  const rows0 = rows[0].at;
  const cur = idx < 0 ? "" : ST[idx][0];
  const cardAct = cur === "cards" ? (s >= c("bp3") ? "s3" : s >= c("bp2") ? "s2" : s >= c("bp1") ? "s1" : "") : "";
  const order = ["s1", "s2", "s3", "s4", "s5", "s6", "s7"];
  const stageRank: Record<string, number> = { intro: -1, cards: 0, s1: 0, s4: 3, story: 4, s5: 4, s6: 5, s7: 6 };
  const activeId = cardAct || (cur === "s1" ? "s1" : cur === "s4" ? "s4" : cur === "s5" ? "s5" : cur === "s6" ? "s6" : cur === "s7" ? "s7" : "");
  const rowY = (i: number) => 34 + i * 50 + (i >= 4 ? 40 : 0);
  const pts: CurPt[] = [{ t: c("doc_title") - 1.2, x: 700, y: 440 }, { t: c("bp1"), x: SB + 400, y: 300 }, { t: c("chip1") - 0.6, x: 130, y: rowY(0) + 14, click: true }, { t: c("chip3"), x: 700, y: 330 }, { t: c("verify") - 0.6, x: 130, y: rowY(3) + 14, click: true }, { t: c("bible_flip") + 0.2, x: 760, y: 420 }, { t: c("story_search") - 0.6, x: 130, y: rowY(4) + 14, click: true }, { t: c("story_facts") - 0.6, x: 130, y: rowY(5) + 14, click: true }, { t: c("story_script") - 0.6, x: 130, y: rowY(6) + 14, click: true }, { t: c("story_read") + 0.5, x: 760, y: 360 }];
  const T1s = "Study report", SUBT = "What Claude learned from the frames, written as rules.";
  const cardsData = [["s1", "Script formula", "how the words are built", "doc"], ["s2", "Picture rules", "what every frame looks like", "grid"], ["s3", "Camera rules", "how the camera moves", "play"]];
  const scan = interpolate(s, [c("verify") + 0.3, c("bible_flip") + 2.4], [0, 1], clamp);
  const flip = pop(s, c("bible_flip"), 0.4);
  const rules2 = ["The hook is one sentence", "The camera glides, it never snaps", "Narration runs at 3.5–4 words a second", "Colours stay bright, no pure black"];
  const ruleAt = [0.5, 1.5, 2.6, 3.4];
  const read = Math.floor(Math.max(0, s - c("story_read")) / 1.7);
  return (
    <div style={{ position: "absolute", inset: 0, background: "#ffffff", fontFamily: FONT }}>
      {/* sidebar (document outline) */}
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: SB, background: "#f2f2f7", borderRight: "1px solid #dcdce1", padding: "0 14px" }}>
        <div style={{ position: "absolute", left: 24, top: 12, fontSize: fs(14), fontWeight: 700, color: "#b0b0b6", letterSpacing: 0.6, opacity: 1 - pop(s, rows0, 0.3) }}>OUTLINE</div>
        {rows.map((r, i) => {
          const p = pop(s, r.at, 0.4);
          const act = activeId === r.id;
          const done = !act && (stageRank[cur] ?? -1) > order.indexOf(r.id) - (r.id === "s2" || r.id === "s3" ? 0 : 0) && (r.id === "s2" || r.id === "s3" ? cur !== "cards" : true) && p > 0.5 && !(r.id === "s1" && cur === "cards");
          return (
            <React.Fragment key={r.id}>
              {(i === 0 || i === 4) && <div style={{ position: "absolute", left: 24, top: rowY(i) - 24 - (i === 0 ? 0 : 0), fontSize: fs(14), fontWeight: 700, color: "#8e8e93", letterSpacing: 0.6, opacity: pop(s, rows[i].at, 0.4) }}>{r.group}</div>}
              <div style={{ position: "absolute", left: 14, right: 14, top: rowY(i) + (i === 0 ? 0 : 0), height: 42, borderRadius: 10, background: act ? "rgba(0,122,255,0.16)" : "transparent", display: "flex", alignItems: "center", gap: 12, padding: "0 12px", fontSize: fs(21), fontWeight: act ? 700 : 500, color: act ? ACC : INK, opacity: p }}>
                {done ? <Check color={OK} size={22} /> : <span style={{ width: 22, height: 22, borderRadius: 11, border: `2px solid ${act ? ACC : "#c7c7cc"}`, background: act ? ACC : "transparent", flex: "none" }} />}{r.t}
              </div>
            </React.Fragment>
          );
        })}
      </div>

      <div style={{ position: "absolute", left: SB, right: 0, top: 0, height: 46, background: "#f7f7f9", borderBottom: "1px solid #dcdce1", display: "flex", alignItems: "center", gap: 14, padding: "0 20px", fontSize: fs(16), color: SUB }}>
        <span style={{ background: "#fff", border: "1px solid #d8d8dc", borderRadius: 9, padding: "3px 12px", display: "flex", alignItems: "center", gap: 6 }}>Heading 1<Icon n="chevD" size={13} color={SUB} sw={2.4} /></span>
        <span style={{ background: "#fff", border: "1px solid #d8d8dc", borderRadius: 9, padding: "3px 12px" }}>Helvetica Neue</span>
        <span style={{ display: "flex", background: "#fff", border: "1px solid #d8d8dc", borderRadius: 9, overflow: "hidden" }}><b style={{ padding: "3px 11px", color: INK }}>B</b><i style={{ padding: "3px 11px", borderLeft: "1px solid #d8d8dc" }}>I</i><u style={{ padding: "3px 11px", borderLeft: "1px solid #d8d8dc" }}>U</u></span>
        <Icon n="list" size={20} color={SUB} /><span style={{ flex: 1 }} />
        <span style={{ display: "flex", background: "#e8e8ed", borderRadius: 9, padding: 2, fontSize: fs(15) }}><span style={{ padding: "2px 12px" }}>Edit</span><span style={{ padding: "2px 12px", background: "#fff", borderRadius: 7, color: INK, fontWeight: 600 }}>Preview</span></span>
        <Icon n="share" size={20} color={SUB} />
      </div>
      <Panel i={0}>
        <div style={{ fontFamily: FONT_D, fontSize: fs(54), fontWeight: 800, color: INK }}>{typed(s, c("doc_title"), T1s)}{s < c("doc_title") + T1s.length * CPS + 0.1 && <Caret color={ACC} />}</div>
        <div style={{ fontSize: fs(26), color: SUB, marginTop: 8 }}>{typed(s, c("doc_title") + T1s.length * CPS + 0.2, SUBT)}</div>
        <div style={{ marginTop: 44, display: "flex", alignItems: "center", gap: 14, fontSize: fs(24), color: SUB, opacity: pop(s, c("doc_title") + 1.2, 0.4) }}><Spinner />Claude is writing it all down…</div>
        <div style={{ marginTop: 20 }}>{[520, 640, 420].map((w, i) => <div key={i} style={{ height: 16, width: w * pop(s, c("doc_title") + 1.6 + i * 0.5, 0.8), borderRadius: 8, background: "#ececf0", marginBottom: 16 }} />)}</div>
      </Panel>

      <Panel i={1}>
        <H t="Three parts" sub="Every rule goes in one of these." />
        <div style={{ display: "flex", gap: 20 }}>
          {cardsData.map(([id, t, m, ic], i) => {
            const p = pop(s, c("bp" + (i + 1)) - 0.1, 0.5), on = cardAct === id;
            const body = id === "s1" ? "4 parts: hook, build-up, pivot, twist" : id === "s2" ? "brightness 0.42 · colour 0.42 · contrast 0.20" : "moving in 65 % of frames, slowly";
            return (
              <div key={id} style={{ flex: 1, opacity: p, transform: `translateY(${(1 - p) * 24}px) scale(${on ? 1.03 : 1})`, background: on ? "rgba(0,122,255,0.07)" : "#f7f7f9", border: `2px solid ${on ? ACC : LINE}`, borderRadius: 22, padding: "24px 22px", height: 300 }}>
                <span style={{ width: 62, height: 62, borderRadius: 31, background: ACC, display: "grid", placeItems: "center" }}><Icon n={ic} size={32} color="#fff" sw={1.8} /></span>
                <div style={{ fontFamily: FONT_D, fontSize: fs(31), fontWeight: 800, color: INK, marginTop: 18 }}>{t}</div>
                <div style={{ fontSize: fs(22), color: SUB, marginTop: 6 }}>{m}</div>
                <div style={{ fontSize: fs(20), color: INK, marginTop: 18, borderTop: `1px solid ${LINE}`, paddingTop: 14, opacity: pop(s, c("bp" + (i + 1)) + 0.5, 0.4) }}>{body}</div>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel i={2}>
        <H n="1" t="Script formula" sub="Every Short is written in the same four parts." />
        <div style={{ display: "flex", alignItems: "center", marginBottom: 10 }}><span style={{ fontSize: fs(22), fontWeight: 600, color: SUB }}>Here is what that looks like:</span><Ex /></div>
        {EX.map(([lab, col, txt], i) => {
          const p = pop(s, c("chip" + (i + 1)) - 0.1, 0.45);
          return (
            <div key={lab} style={{ display: "flex", alignItems: "center", gap: 18, padding: "11px 0", opacity: p, transform: `translateX(${(1 - p) * 30}px)`, borderTop: `1px solid ${LINE}` }}>
              <span style={{ width: 128, textAlign: "center", fontSize: fs(20), fontWeight: 800, color: "#fff", background: col, borderRadius: 999, padding: "6px 0", flex: "none" }}>{lab}</span>
              <Mark at={c("chip" + (i + 1))} hold={2.6} style={{ flex: 1 }}><span style={{ fontSize: fs(28), color: INK, lineHeight: lh(36) }}>{txt}</span></Mark>
            </div>
          );
        })}
      </Panel>

      <Panel i={3}>
        <H n="4" t="Second pass" sub="Test every rule against the real frames. The first pass can be wrong." />
        <div style={{ display: "flex", gap: 7, marginBottom: 18, position: "relative" }}>
          {Array.from({ length: 16 }).map((_, i) => <Tile key={i} seed={7} w={46} h={60} r={7} hue={(205 + i * 4) % 360} />)}
          <div style={{ position: "absolute", top: -6, bottom: -6, left: scan * 16 * 53 - 6, width: 56, border: `3px solid ${ACC}`, borderRadius: 12, background: "rgba(0,122,255,0.14)", opacity: scan < 1 ? 1 : 0 }} />
        </div>
        {rules2.map((x, i) => {
          const at = c("verify") + ruleAt[i], bad = i === 1;
          const checked = s >= at + 0.7, ok = !bad || flip > 0.5;
          return (
            <div key={x} style={{ display: "flex", alignItems: "center", gap: 16, padding: "10px 0", borderTop: `1px solid ${LINE}`, opacity: pop(s, at - 0.3, 0.4) }}>
              {!checked ? <Spinner /> : <Check color={ok ? OK : BAD} size={30} />}
              <span style={{ fontSize: fs(27), color: ok || !checked ? INK : "#a1a1a6", textDecoration: bad && checked && !ok ? "line-through" : "none", flex: 1 }}>{x}</span>
              {bad && checked && <span style={{ fontSize: fs(21), fontWeight: 700, color: ok ? OK : BAD }}>{ok ? "fixed: it moves in 65 % of frames" : "first pass was wrong"}</span>}
            </div>
          );
        })}
      </Panel>

      <Panel i={4}>
        <H t="Story" sub="Same style, your own story." />
        <div style={{ display: "flex", gap: 24, marginTop: 24 }}>
          {[["Their story", "already told", false], ["Your story", "nobody has told it", true]].map(([t, d, mine], i) => {
            const p = pop(s, c("story_h") + 0.3 + i * 0.7, 0.5);
            return <div key={String(t)} style={{ flex: 1, opacity: p, transform: `translateY(${(1 - p) * 24}px)`, border: `2px solid ${mine ? OK : LINE}`, background: mine ? "rgba(46,157,98,0.07)" : "#f7f7f9", borderRadius: 22, padding: "30px 28px", height: 220 }}>
              <div style={{ fontFamily: FONT_D, fontSize: fs(36), fontWeight: 800, color: mine ? INK : "#a1a1a6", textDecoration: mine ? "none" : "line-through" }}>{String(t)}</div>
              <div style={{ fontSize: fs(25), color: mine ? OK : SUB, marginTop: 10, fontWeight: 600 }}>{mine ? "✓ " : ""}{String(d)}</div>
            </div>;
          })}
        </div>
      </Panel>

      <Panel i={5}>
        <H n="5" t="Pick" sub="Search first. Skip anything a reference Short already told." />
        <div style={{ display: "flex", alignItems: "center", gap: 12, background: "#f2f2f7", borderRadius: 16, padding: "12px 20px", fontSize: fs(26), color: INK, marginBottom: 14 }}><Icon n="search" size={26} color="#8e8e93" sw={2} />{typed(s, c("story_search"), "has a reference Short told this?")}</div>
        {[["The bridge with one missing plank", "already told → skip", true], ["The lighthouse with no light", "nobody has told it → pick", false]].map(([n, d, told], i) => {
          const p = pop(s, c("story_search") + 1.0 + i * 0.9, 0.45), tp = told ? pop(s, c("story_told"), 0.4) : pop(s, c("story_told") + 0.9, 0.4);
          return (
            <div key={String(n)} style={{ display: "flex", alignItems: "center", gap: 16, padding: "16px 20px", marginBottom: 10, borderRadius: 16, border: `2px solid ${!told && tp > 0.5 ? OK : LINE}`, background: !told && tp > 0.5 ? "rgba(46,157,98,0.07)" : "#fff", opacity: p }}>
              <span style={{ fontSize: fs(28), fontWeight: 600, color: told && tp > 0.5 ? "#a1a1a6" : INK, textDecoration: told && tp > 0.5 ? "line-through" : "none", flex: 1 }}>{String(n)}</span>
              <Pill bg={told ? "rgba(215,0,21,0.10)" : "rgba(46,157,98,0.15)"} color={told ? BAD : OK} style={{ opacity: tp, fontSize: fs(21), padding: "5px 16px" }}>{String(d)}</Pill>
            </div>
          );
        })}
        <div style={{ fontSize: fs(19), color: "#8e8e93", marginTop: 6 }}>example · made-up stories</div>
      </Panel>

      <Panel i={6}>
        <H n="6" t="Check" sub="Fact-check before you write a single line. No source, no line." />
        <div style={{ display: "flex", alignItems: "center", marginBottom: 6 }}><span style={{ fontSize: fs(22), fontWeight: 600, color: SUB }}>The lighthouse with no light</span><Ex /></div>
        {[["Date", "Built in 1862", "harbour archive"], ["Number", "41 metres tall", "survey report"], ["Name", "Cape Harrow lighthouse", "port register"]].map(([k, claim, src], i) => {
          const at = c("fc" + (i + 1)), p = pop(s, at, 0.45), sp = pop(s, at + 0.6, 0.4), ck = pop(s, at + 1.3, 0.3);
          return (
            <div key={k} style={{ display: "flex", alignItems: "center", gap: 18, padding: "16px 0", borderTop: `1px solid ${LINE}`, opacity: p, transform: `translateX(${(1 - p) * 26}px)` }}>
              <span style={{ width: 120, fontSize: fs(24), fontWeight: 700, color: SUB }}>{k}</span>
              <span style={{ fontSize: fs(30), color: INK, flex: 1 }}>{claim}</span>
              <Pill bg="rgba(0,122,255,0.10)" color={ACC} style={{ opacity: sp, fontSize: fs(21), padding: "5px 16px" }}><Icon n="doc" size={20} color={ACC} sw={2} />{src}</Pill>
              <span style={{ width: 40, opacity: ck, transform: `scale(${0.6 + 0.4 * ck})` }}><Check color={OK} size={36} /></span>
            </div>
          );
        })}
      </Panel>

      <Panel i={7}>
        <H n="7" t="Write" sub="Use the formula. Then read it out loud: one sentence, one breath." />
        {EX.map(([lab, col, txt], i) => {
          const on = read === i, p = pop(s, c("story_script") + 0.2 + i * 0.35, 0.4);
          return (
            <div key={lab} style={{ display: "flex", alignItems: "center", gap: 16, padding: "9px 14px", borderRadius: 14, margin: "0 -14px", background: on ? "rgba(245,196,40,0.30)" : "transparent", opacity: p }}>
              <span style={{ width: 118, textAlign: "center", fontSize: fs(18), fontWeight: 800, color: "#fff", background: col, borderRadius: 999, padding: "5px 0", flex: "none" }}>{lab}</span>
              <span style={{ fontSize: fs(25), color: INK, flex: 1, lineHeight: lh(32) }}>{txt}</span>
              <span style={{ fontSize: fs(20), fontWeight: 700, color: on ? ACC : "transparent", width: 150, textAlign: "right" }}>● one breath</span>
            </div>
          );
        })}
        <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 12, fontSize: fs(22), color: SUB, opacity: pop(s, c("story_read"), 0.4) }}><Icon n="speaker" size={26} color={ACC} />read it out loud</div>
      </Panel>
      <Cursor pts={pts} />
      <div style={{ position: "absolute", right: 22, bottom: 10, fontSize: fs(13), color: "#8e8e93" }}>illustration of a text editor</div>
    </div>
  );
};

/* =============================================================== AUDIO editor (step 8) - REAL waveform of this narration */
export const AudioEditor: React.FC<CProps> = ({ sc }) => {
  const s = useS();
  const c = (k: string) => cue(sc, k);
  const win = 24, t0 = Math.max(0, s - win / 2);
  const bars = sc.wave ?? [];
  const AW = Math.round(1240 / INNER_SCALE), X0 = 160, XW = AW - 200;   // the window content canvas is 1/INNER_SCALE wider than the window, so the waveform fills it
  const x = (t: number) => ((t - t0) / win) * XW + X0;
  const i0 = Math.floor(t0 * 10), i1 = Math.min(bars.length, Math.ceil((t0 + win) * 10));
  const pauses = (sc.pauses ?? []).filter((p) => p.t + p.d >= t0 && p.t <= t0 + win && p.d >= 0.35);
  const pz = (k: string) => interpolate(s, [c(k), c(k) + 0.4, c(k) + 2.4, c(k) + 3.0], [0, 1, 1, 0], clamp);
  const nog = 0;   // the old "no gaps" red track belongs to the old step-8 narration; the new narration does not use it
  const tc = (v: number) => `00:${String(Math.floor(v / 60)).padStart(2, "0")}:${String(Math.floor(v % 60)).padStart(2, "0")}.${Math.floor((v % 1) * 10)}`;
  /* step 8 (new narration): the raw take is never processed, only cut; then pauses; then the sound lanes (REAL sound clips of this video) */
  const auIn = c("au_in"), rawA = c("raw_a"), rawB = c("raw_b"), rawC = c("raw_c"), fxIn = c("fx_in");
  const fileP = pop(s, auIn + 0.2, 0.45);
  const chipFade = 1 - pop(s, c("pz_s") - 0.3, 0.3);
  const noChips = ["EQ", "pitch", "speed"].map((n, i) => ({ n, p: pop(s, rawA + i * 0.32, 0.35) }));
  const cutP = interpolate(s, [rawB, rawB + 0.25, rawB + 2.4, rawB + 2.9], [0, 1, 1, 0], clamp);
  const cutPause = (sc.pauses ?? []).find((p) => p.t > s - 0.5 && p.d >= 0.35);
  const lockP = pop(s, rawC, 0.4);
  const fxP = pop(s, fxIn, 0.5);
  const sfxAll = getProject()?.audio?.sfx ?? [];
  const FX: [string, string, string, string][] = [["Whoosh", "#6ea8ff", "whoosh", "fx_whoosh"], ["Clicks", "#7ee2a8", "click", "fx_click"], ["Pops", "#c58be8", "ui", "fx_tick"]];
  const cur: CurPt[] = [{ t: c("nogap") - 0.5, x: 900, y: 120 }, { t: c("pz_s") + 0.3, x: 560, y: 150 }, { t: c("pz_step") + 0.2, x: 880, y: 160 }, { t: c("ch1") + 0.5, x: 700, y: 360 }];
  return (
    <div style={{ position: "absolute", inset: 0, background: "#1b1b1d", fontFamily: FONT, color: T1 }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 64, background: "#262628", borderBottom: `1px solid ${SEP}`, display: "flex", alignItems: "center", gap: 20, padding: "0 26px" }}>
        {["back", "fwd"].map((i) => <span key={i} style={{ width: 38, height: 38, borderRadius: 19, background: "rgba(255,255,255,0.09)", display: "grid", placeItems: "center" }}><Icon n={i} size={20} color={T1} sw={1.6} /></span>)}
        <span style={{ width: 46, height: 46, borderRadius: 23, background: "rgba(48,209,88,0.22)", display: "grid", placeItems: "center" }}><Icon n="play" size={22} color={GREEN} /></span>
        <span style={{ width: 38, height: 38, borderRadius: 19, background: "rgba(255,69,58,0.2)", display: "grid", placeItems: "center" }}><Icon n="record" size={20} color={RED} /></span>
        <span style={{ fontFamily: MONO, fontSize: fs(30), background: "#0c0c0e", borderRadius: 12, padding: "4px 24px", color: "#9be3b0", boxShadow: "inset 0 1px 4px rgba(0,0,0,0.6)" }}>{tc(s)}</span>
        <span style={{ flex: 1 }} />
        <span style={{ opacity: fileP, display: "flex", alignItems: "center", gap: 10, background: "rgba(255,255,255,0.08)", borderRadius: 12, padding: "6px 16px", fontSize: fs(20), fontFamily: MONO }}><Icon n="doc" size={20} color={T2} />narration.mp3</span>
      </div>
      <div style={{ position: "absolute", left: 0, top: 92, width: 146, bottom: 0, background: "#232325", borderRight: `1px solid ${SEP}`, padding: "20px 14px", fontSize: fs(20) }}>
        <div style={{ background: "rgba(10,132,255,0.28)", borderRadius: 10, padding: "8px 12px", fontWeight: 600 }}>Narration</div><div style={{ display: "flex", gap: 6, marginTop: 8 }}>{["M", "S", "R"].map((k) => <span key={k} style={{ width: 28, height: 24, borderRadius: 6, background: "rgba(255,255,255,0.10)", display: "grid", placeItems: "center", fontSize: fs(13), fontWeight: 700, color: k === "R" ? RED : T2 }}>{k}</span>)}</div><div style={{ marginTop: 10, height: 6, borderRadius: 3, background: "rgba(255,255,255,0.14)" }}><div style={{ width: "72%", height: 6, borderRadius: 3, background: "#9be3b0" }} /></div>
        <div style={{ marginTop: 150, fontSize: fs(15), color: nog > 0.2 ? RED : "transparent", marginLeft: 6 }}>no gaps</div>
        <div style={{ marginTop: -118, opacity: lockP, display: "flex", alignItems: "center", gap: 6, fontSize: fs(15), color: GREEN, marginLeft: 4 }}><Icon n="lock" size={16} color={GREEN} sw={2} />untouched</div>
      </div>
      <svg width={AW} height={28} style={{ position: "absolute", left: 0, top: 64 }}>
        <rect x={0} y={0} width={AW} height={28} fill="#232325" />
        {Array.from({ length: Math.ceil(win) + 2 }).map((_, i) => { const tt = Math.floor(t0) + i; const xx = x(tt); return xx < X0 - 4 || xx > X0 + XW + 4 ? null : <g key={i}><line x1={xx} x2={xx} y1={tt % 5 === 0 ? 8 : 18} y2={28} stroke="#6c6c70" strokeWidth={1.2} />{tt % 5 === 0 && <text x={xx + 4} y={16} fontSize={12} fill="#98989f" fontFamily={MONO}>{tc(tt).slice(3, 8)}</text>}</g>; })}
        <line x1={0} x2={AW} y1={27.5} y2={27.5} stroke="rgba(255,255,255,0.09)" />
      </svg>
      <svg width={AW} height={460} style={{ position: "absolute", left: 0, top: 96 }}>
        <rect x={X0 - 6} y={100} width={XW + 12} height={230} rx={12} fill="rgba(10,132,255,0.14)" stroke="rgba(10,132,255,0.35)" />
        {pauses.map((p, i) => {
          const step = p.d >= 0.65, k = step ? pz("pz_step") : pz("pz_s");
          return (
            <g key={i}>
              <rect x={x(p.t)} y={step ? 40 : 90} width={Math.max(3, x(p.t + p.d) - x(p.t))} height={step ? 330 : 240} rx={7} fill={step ? `rgba(255,159,10,${0.2 + 0.35 * k})` : `rgba(10,132,255,${0.14 + 0.4 * k})`} />
              <text x={x(p.t) + (x(p.t + p.d) - x(p.t)) / 2} y={step ? 30 : 80} textAnchor="middle" fontSize={step ? 24 + 6 * k : 20 + 4 * k} fill={step ? ORANGE : BLUE} fontFamily={FONT} fontWeight={600}>{p.d.toFixed(1)} s</text>
            </g>
          );
        })}
        {bars.slice(i0, i1).map((v, i) => {
          const t = (i0 + i) / 10, hh = Math.max(2, v * 200);
          return <rect key={i0 + i} x={x(t)} y={215 - hh / 2} width={Math.max(2, XW / (win * 10) - 1)} height={hh} rx={1.5} fill={t <= s ? "#64d2ff" : "#5c6c8c"} />;
        })}
        {nog > 0.02 && (
          <g opacity={nog}>
            <text x={X0} y={372} fontSize={20} fill={RED} fontFamily={FONT} fontWeight={600}>the same voice with no gaps: hard to follow</text>
            {bars.slice(i0, i1).map((v, i) => {
              const t = (i0 + i) / 10, filled = v < 0.12 ? 0.34 + 0.2 * Math.abs(Math.sin(t * 7.3)) : v;
              const hh = Math.max(2, filled * 90);
              return <rect key={"n" + (i0 + i)} x={x(t)} y={420 - hh / 2} width={Math.max(2, XW / (win * 10) - 1)} height={hh} rx={1.5} fill="#ff6b61" />;
            })}
          </g>
        )}
        {cutPause && cutP > 0.01 && (
          <g opacity={cutP}>
            <line x1={x(cutPause.t + cutPause.d / 2)} x2={x(cutPause.t + cutPause.d / 2)} y1={36} y2={330} stroke="#fff" strokeWidth={2.5} strokeDasharray="7 6" />
            <g transform={`translate(${x(cutPause.t + cutPause.d / 2) - 17} 4)`} stroke="#fff" strokeWidth={2.4} fill="none" strokeLinecap="round"><circle cx={7} cy={24} r={5.5} /><circle cx={27} cy={24} r={5.5} /><path d="M10.5 20 L27 4 M23.5 20 L7 4" /></g>
          </g>
        )}
        {FX.map(([name, col, lane, k], li) => {
          const y0 = 350 + li * 36, hl = interpolate(s, [c(k), c(k) + 0.25, c(k) + 1.8], [0, 1, 0.25], clamp);
          return (
            <g key={name} opacity={fxP}>
              <rect x={X0 - 6} y={y0} width={XW + 12} height={28} rx={8} fill={`rgba(255,255,255,${0.05 + 0.07 * hl})`} />
              <text x={X0 - 18} y={y0 + 19} textAnchor="end" fontSize={fs(17)} fill={col} fontFamily={FONT} fontWeight={600} opacity={0.6 + 0.4 * hl}>{name}</text>
              {sfxAll.filter((q) => q.lane === lane && !q.muted && q.t >= t0 - 0.2 && q.t <= t0 + win + 0.2).map((q) => <rect key={q.id} x={x(q.t) - 2} y={y0 + 5} width={lane === "whoosh" ? 14 : 4} height={18} rx={2} fill={col} opacity={0.55 + 0.45 * hl} />)}
            </g>
          );
        })}
        <line x1={x(s)} x2={x(s)} y1={20} y2={440} stroke="#fff" strokeWidth={2} opacity={0.85} />
        <path d={`M${x(s) - 8} 14 L${x(s) + 8} 14 L${x(s)} 28 Z`} fill="#fff" />
      </svg>
      <div style={{ position: "absolute", left: X0, bottom: 26, display: "flex", gap: 14, opacity: 1 - fxP }}>
        {[["camera move", "ch1"], ["a title", "ch2"], ["one soft sound", "ch3"]].map(([t, k]) => <Pill key={k} bg="rgba(255,159,10,0.2)" color={ORANGE} style={{ opacity: pop(s, c(k), 0.4), transform: `translateY(${(1 - pop(s, c(k), 0.4)) * 14}px)`, fontSize: fs(24) }}>{t}</Pill>)}
      </div>
      <div style={{ position: "absolute", left: X0, top: 468, display: "flex", gap: 14, opacity: chipFade }}>
        {noChips.map(({ n, p }) => <Pill key={n} bg="rgba(255,69,58,0.18)" color={RED} style={{ opacity: p, transform: `translateY(${(1 - p) * 10}px)`, fontSize: fs(20) }}>✕ {n}</Pill>)}
      </div>
      <Cursor pts={cur} />
      <Label right dark>illustration of an audio editor · real waveform</Label>
    </div>
  );
};


/* =============================================================== VOICE TOOL page (step 8): paste the script, pick one voice, press Generate, download. An ILLUSTRATION of a text-to-speech tool (no logo, no real site); the click is a drawn pointer, nothing is really pressed. */
const VOICE_SCRIPT = ["Claude can't copy a Short's vibe.", "It can copy its numbers.", "Here are the exact steps, in order, for making an animated Short with Claude.", "Step one. Pick one style, and collect a handful of Shorts,", "ten to twenty if you can, that look the way you want.", "These are for study only. You never reupload them,", "and you never copy their characters or story.", "Step two. Give Claude every frame, not a summary."];
const VoiceToolPage: React.FC<{ sc: Scene }> = ({ sc }) => {
  const s = useS();
  const c = (k: string) => cue(sc, k);
  const tIn = c("vt_in"), tPaste = c("vt_paste"), tPick = c("vt_pick"), tGen = c("vt_gen"), tDl = c("vt_dl");
  const outAt = c("up_in") - 0.5;
  const vis = interpolate(s, [tIn - 0.5, tIn - 0.1, outAt - 0.3, outAt], [0, 1, 1, 0], clamp);
  if (vis <= 0.01) return null;
  const paste = pop(s, tPaste, 0.5), flash = interpolate(s, [tPaste, tPaste + 0.12, tPaste + 1.0], [0, 1, 0], clamp);
  const picked = pop(s, tPick, 0.3), genP = interpolate(s, [tGen, tGen + 1.2], [0, 1], clamp), done = pop(s, tGen + 1.2, 0.5), dl = pop(s, tDl, 0.45), toast = interpolate(s, [tDl + 0.15, tDl + 0.5, tDl + 2.6, tDl + 3.0], [0, 1, 1, 0], clamp);
  const gen = s >= tGen && s < tGen + 1.2;
  const cur: CurPt[] = [{ t: tPaste - 0.8, x: 1010, y: 640 }, { t: tPick - 0.4, x: 1180, y: 198 }, { t: tPick, x: 1180, y: 198, click: true }, { t: tGen - 0.5, x: 348, y: 556 }, { t: tGen, x: 348, y: 556, click: true }, { t: tDl - 0.6, x: 560, y: 664 }, { t: tDl, x: 548, y: 662, click: true }, { t: tDl + 1.4, x: 900, y: 420 }];
  const BAR = (n: number, seed: number) => Array.from({ length: n }).map((_, i) => 6 + Math.abs(Math.sin(i * 1.7 + seed) * 0.6 + Math.sin(i * 0.37 + seed * 2) * 0.4) * 30);
  const card = (i: number) => (
    <div key={i} style={{ position: "absolute", left: 230 + i * 372, top: 616, width: 350, height: 96, borderRadius: 16, background: "#222224", border: `1px solid ${SEP}`, opacity: done, transform: `translateY(${(1 - done) * 16}px)` }}>
      <div style={{ position: "absolute", left: 18, top: 12, fontSize: fs(17), color: T2 }}>Generation {i + 1}</div>
      <span style={{ position: "absolute", left: 18, top: 44, width: 40, height: 40, borderRadius: 20, background: "rgba(255,255,255,0.1)", display: "grid", placeItems: "center" }}><Icon n="play" size={18} color={T1} /></span>
      <svg width={190} height={44} style={{ position: "absolute", left: 76, top: 42 }}>{BAR(28, i * 3 + 1).map((h, k) => <rect key={k} x={k * 6.8} y={22 - h / 2} width={4} height={h} rx={2} fill="#8e9bb8" />)}</svg>
      <span style={{ position: "absolute", right: 70, top: 52, fontSize: fs(17), color: T2, fontFamily: MONO }}>{i ? "3:21" : "3:20"}</span>
      <span style={{ position: "absolute", right: 16, top: 44, width: 40, height: 40, borderRadius: 20, background: i === 0 && dl > 0 ? "rgba(10,132,255,0.35)" : "rgba(255,255,255,0.1)", display: "grid", placeItems: "center", transform: `scale(${i === 0 ? 1 - 0.12 * Math.sin(Math.min(1, dl) * Math.PI) : 1})` }}><Icon n="download" size={20} color={T1} /></span>
    </div>
  );
  return (
    <div style={{ position: "absolute", inset: 0, background: "#161618", opacity: vis, fontFamily: FONT, color: T1 }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 58, background: "#262628", borderBottom: `1px solid ${SEP}`, display: "flex", alignItems: "center", padding: "0 20px", gap: 16 }}>
        <Icon n="sidebar" size={22} color={T2} /><Icon n="chevL" size={22} color={T2} sw={2.2} /><Icon n="chevR" size={22} color="#5c5c60" sw={2.2} />
        <div style={{ flex: 1, maxWidth: 660, margin: "0 auto", height: 38, borderRadius: 12, background: "#111113", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: fs(19), color: "#d0d0d6" }}><Icon n="lock" size={16} color={T2} sw={2} />text-to-speech tool</div>
        <Icon n="share" size={22} color={T2} /><Icon n="plus" size={22} color={T2} /><Icon n="tabs" size={22} color={T2} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 58, height: 40, background: "#1f1f21", borderBottom: `1px solid ${SEP}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ background: "#2f2f32", borderRadius: 10, padding: "5px 14px", fontSize: fs(16), width: 300, textAlign: "center" }}>Text to Speech</div>
      </div>
      <div style={{ position: "absolute", left: 0, top: 98, bottom: 0, width: 200, background: "#1c1c1e", borderRight: `1px solid ${SEP}`, padding: "22px 16px", fontSize: fs(21) }}>
        {["Text to Speech", "Voices", "History", "Projects"].map((x, i) => <div key={x} style={{ padding: "8px 14px", borderRadius: 10, marginBottom: 2, background: i === 0 ? "rgba(10,132,255,0.30)" : "transparent", color: i === 0 ? "#fff" : "#c8c8cd", fontWeight: i === 0 ? 600 : 400 }}>{x}</div>)}
      </div>
      <div style={{ position: "absolute", left: 230, top: 124, width: 720, height: 372, borderRadius: 18, background: "#222224", border: `1px solid ${SEP}`, padding: "16px 22px", overflow: "hidden" }}>
        <div style={{ fontSize: fs(17), color: T2, marginBottom: 12, display: "flex", justifyContent: "space-between" }}><span>Script</span><span style={{ opacity: paste }}>3,059 characters</span></div>
        <div style={{ opacity: paste, background: `rgba(245,196,40,${0.30 * flash})`, borderRadius: 8, fontSize: fs(22), lineHeight: lh(38), color: "#e6e6ea", transform: `translateY(${(1 - paste) * 14}px)` }}>{VOICE_SCRIPT.map((l) => <div key={l}>{l}</div>)}</div>
        {paste < 0.2 && <div style={{ fontSize: fs(22), color: "#5c5c60" }}>Paste your script here…</div>}
      </div>
      <div style={{ position: "absolute", left: 990, top: 124, width: 380, borderRadius: 18, background: "#222224", border: `1px solid ${SEP}`, padding: "16px 22px" }}>
        <div style={{ fontSize: fs(17), color: T2 }}>Voice</div>
        <div style={{ marginTop: 8, height: 52, borderRadius: 12, background: picked > 0.2 ? "rgba(10,132,255,0.22)" : "#2c2c2e", border: `1px solid ${picked > 0.2 ? BLUE : SEP}`, display: "flex", alignItems: "center", padding: "0 16px", fontSize: fs(21) }}>{picked > 0.2 ? "Rowan · Warm & Steady" : "Choose a voice"}<span style={{ flex: 1 }} /><Icon n="chevR" size={18} color={T2} sw={2.2} /></div>
        <div style={{ marginTop: 18, fontSize: fs(17), color: T2 }}>Model</div><div style={{ marginTop: 6, fontSize: fs(21) }}>v4</div>
        {[["Stability", 20], ["Similarity", 50]].map(([n, v]) => (
          <div key={String(n)} style={{ marginTop: 18 }}><div style={{ display: "flex", justifyContent: "space-between", fontSize: fs(17), color: T2 }}><span>{n}</span><span>{v} %</span></div>
            <div style={{ marginTop: 8, height: 6, borderRadius: 3, background: "#3a3a3c", position: "relative" }}><div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${v}%`, background: "#8e9bb8", borderRadius: 3 }} /><span style={{ position: "absolute", left: `${v}%`, top: -6, width: 18, height: 18, marginLeft: -9, borderRadius: 9, background: "#fff" }} /></div></div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 230, top: 528, width: 236, height: 56, borderRadius: 28, background: gen ? "#8e9bb8" : "#f5f5f7", color: "#111", display: "grid", placeItems: "center", fontSize: fs(22), fontWeight: 700, transform: `scale(${1 - 0.04 * Math.max(0, 1 - Math.abs(s - tGen) / 0.12)})`, overflow: "hidden" }}>
        {gen ? "Generating…" : done > 0.1 ? "Regenerate speech" : "Generate speech"}
        {gen && <div style={{ position: "absolute", left: 0, bottom: 0, height: 4, width: `${genP * 100}%`, background: BLUE }} />}
      </div>
      {card(0)}{card(1)}
      <div style={{ position: "absolute", left: 1000, top: 640, display: "flex", alignItems: "center", gap: 12, background: "rgba(14,19,33,0.96)", border: "1px solid rgba(255,255,255,0.18)", borderRadius: 14, padding: "12px 20px", fontSize: fs(20), opacity: toast, transform: `translateY(${(1 - toast) * 14}px)` }}><Icon n="download" size={22} color={GREEN} />narration.mp3 saved</div>
      <Cursor pts={cur} />
      <Label dark>illustration of a text-to-speech tool</Label>
    </div>
  );
};

/* =============================================================== SAFARI - upload, then YouTube Studio numbers (step 9) */
export const SafariStudio: React.FC<CProps> = ({ sc }) => {
  const s = useS();
  const c = (k: string) => cue(sc, k);
  const flipS = c("studio_bars") - 0.6;
  const phase2 = s >= flipS;
  const up = interpolate(s, [c("up_in"), c("up_in") + 3.2], [0, 1], clamp);
  const bars = pop(s, c("studio_bars"), 0.9), views = pop(s, c("studio_views"), 0.7), x18 = pop(s, c("studio_views") + 0.4, 0.5);
  const D1 = "This voice is synthetic.", D2 = "Method learned from a public tutorial.";
  const d1At = c("studio_desc"), d2At = typeEnd(d1At, D1) + 0.4;
  const items = [{ n: "Short A", v: 72.8, views: "2,758 views", col: GREEN }, { n: "Short B", v: 40.5, views: "~150 views", col: ORANGE }];
  const fade = interpolate(s, [flipS - 0.3, flipS + 0.2], [1, 0], clamp), fade2 = interpolate(s, [flipS, flipS + 0.5], [0, 1], clamp);
  const pub = pop(s, c("up_in") + 3.4, 0.4);
  const cur: CurPt[] = [{ t: c("up_in") - 0.8, x: 900, y: 360 }, { t: c("up_in") - 0.1, x: 98, y: 176, click: true }, { t: c("studio_desc") - 0.3, x: 640, y: 380 }, { t: flipS - 0.5, x: 460, y: 440 }, { t: flipS - 0.1, x: 98, y: 215, click: true }, { t: flipS + 1.2, x: 700, y: 330 }];
  return (
    <div style={{ position: "absolute", inset: 0, background: "#161618", fontFamily: FONT, color: T1 }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 58, background: "#262628", borderBottom: `1px solid ${SEP}`, display: "flex", alignItems: "center", padding: "0 20px", gap: 16 }}>
        <Icon n="sidebar" size={22} color={T2} /><Icon n="chevL" size={22} color={T2} sw={2.2} /><Icon n="chevR" size={22} color="#5c5c60" sw={2.2} />
        <div style={{ flex: 1, maxWidth: 660, margin: "0 auto", height: 38, borderRadius: 12, background: "#111113", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: fs(19), color: "#d0d0d6", position: "relative", overflow: "hidden" }}>
          <Icon n="lock" size={16} color={T2} sw={2} />studio.youtube.com/{phase2 ? "analytics" : "upload"}<div style={{ position: "absolute", left: 0, bottom: 0, height: 3, width: `${(phase2 ? 1 : up) * 100}%`, background: BLUE, opacity: (phase2 ? interpolate(s, [flipS, flipS + 0.8], [1, 0], clamp) : up < 1 ? 1 : 0) }} />
        </div>
        <Icon n="share" size={22} color={T2} /><Icon n="plus" size={22} color={T2} /><Icon n="tabs" size={22} color={T2} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 58, height: 40, background: "#1f1f21", borderBottom: `1px solid ${SEP}`, display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, background: "#2f2f32", borderRadius: 10, padding: "5px 14px", fontSize: fs(16), width: 300 }}><span style={{ width: 18, height: 14, borderRadius: 4, background: "#ff0033", display: "inline-grid", placeItems: "center" }}><span style={{ borderLeft: "6px solid #fff", borderTop: "4px solid transparent", borderBottom: "4px solid transparent" }} /></span>YouTube Studio<span style={{ flex: 1 }} /><span style={{ color: T2 }}>×</span></div>
        <Icon n="plus" size={18} color={T2} sw={2} />
      </div>
      <div style={{ position: "absolute", left: 0, top: 98, bottom: 0, width: 200, background: "#1c1c1e", borderRight: `1px solid ${SEP}`, padding: "22px 16px", fontSize: fs(21) }}>
        {["Dashboard", "Content", "Analytics", "Comments"].map((x, i) => { const on = phase2 ? i === 2 : i === 1; return <div key={x} style={{ padding: "8px 14px", borderRadius: 10, marginBottom: 2, background: on ? "rgba(10,132,255,0.30)" : "transparent", color: on ? "#fff" : "#c8c8cd", fontWeight: on ? 600 : 400 }}>{x}</div>; })}
      </div>
      <div style={{ position: "absolute", left: 230, right: 30, top: 126, opacity: fade, pointerEvents: "none" }}>
        <div style={{ fontFamily: FONT_D, fontSize: fs(30), fontWeight: 700 }}>Upload video</div>
        <div style={{ marginTop: 22, background: "#222224", border: `1px solid ${SEP}`, borderRadius: 18, padding: "18px 22px", display: "flex", alignItems: "center", gap: 20 }}>
          <Tile seed={9} w={96} h={58} r={10} hue={210} />
          <div style={{ flex: 1 }}><div style={{ fontSize: fs(24), fontWeight: 600 }}>how-to-make-animated-shorts.mp4</div><div style={{ marginTop: 8 }}><Bar p={up} w={520} color={pub > 0.5 ? GREEN : BLUE} h={9} /></div></div>
          <div style={{ fontSize: fs(22), color: pub > 0.5 ? GREEN : T2, width: 130, textAlign: "right" }}>{pub > 0.5 ? "✓ ready" : `${Math.round(up * 100)} %`}</div>
        </div>
        <div style={{ marginTop: 26, background: "#222224", border: `1px solid ${SEP}`, borderRadius: 18, padding: "14px 22px", fontSize: fs(24), lineHeight: lh(38), color: "#d8d8dd", opacity: pop(s, d1At - 0.3, 0.4), minHeight: 96 }}>
          <span style={{ color: T2 }}>Description ▸ </span>{typed(s, d1At, D1)}{s < d2At && <Caret />}<br />{typed(s, d2At, D2)}{s >= d2At && s < typeEnd(d2At, D2) + 0.3 && <Caret />}
        </div>
      </div>
      <div style={{ position: "absolute", left: 230, right: 30, top: 126, opacity: fade2 }}>
        <div style={{ fontFamily: FONT_D, fontSize: fs(30), fontWeight: 700 }}>Engagement <span style={{ color: T2, fontWeight: 400, fontSize: fs(21) }}>· stayed to watch · two of our own Shorts</span></div>
        {items.map((it) => (
          <div key={it.n} style={{ display: "flex", alignItems: "center", gap: 20, padding: "26px 0" }}>
            <div style={{ width: 120, fontSize: fs(25), fontWeight: 600 }}>{it.n}</div>
            <div style={{ flex: 1, height: 50, background: "#2a2a2c", borderRadius: 14 }}><div style={{ height: 50, borderRadius: 14, width: `${it.v * bars}%`, background: it.col }} /></div>
            <div style={{ width: 110, fontFamily: MONO, fontSize: fs(30), fontWeight: 700 }}>{(it.v * bars).toFixed(1)}%</div>
            <div style={{ width: 170, fontSize: fs(23), color: "#b0b0b8", opacity: views }}>{it.views}</div>
          </div>
        ))}
        <Pill bg="rgba(48,209,88,0.18)" color={GREEN} style={{ opacity: x18, fontSize: fs(26), fontWeight: 700, transform: `scale(${0.9 + 0.1 * x18})` }}>≈ 18× the views</Pill>
        <div style={{ marginTop: 30, fontSize: fs(24), color: "#b0b0b8", opacity: x18 }}>The number tells you what to fix next.</div>
      </div>
      <Cursor pts={cur} />
      <Label dark>from our own YouTube Studio, Nov 2026 · channel name hidden</Label>
      <VoiceToolPage sc={sc} />
    </div>
  );
};

import { RecordingFiles, RecordingPreview, RecordingPrompt, RecordingTimeline } from "./RecordingLesson";
export const CONTENT: Record<string, React.FC<CProps>> = { yt: YTWindow, finder: Finder, claude: ClaudeSession, doc: DocWindow, audio: AudioEditor, safari: SafariStudio, recordingFiles: RecordingFiles, recordingPreview: RecordingPreview, recordingPrompt: RecordingPrompt, recordingTimeline: RecordingTimeline };
