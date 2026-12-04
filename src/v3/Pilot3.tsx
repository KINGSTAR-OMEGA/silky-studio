import React from "react";
import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import { FPS, TOTAL_V3, W, WIN, camAt, f, t, applyProjectToWorld } from "./cam";
import { Project, Scene, getProject, setProjectRuntime, setViewRuntime, EditView, evalChannel, overallGain } from "./project";
import { CONTENT } from "./content4";
import { Dock, MenuBar, FONT as MAC_FONT } from "./macos";
import { Media, Rect, Wallpaper, WIN_W, Win, World, contentH } from "./World";
import { RemoRig, HANDS } from "./RemoRig";
import { PictureScene } from "./PictureScene";
import type { Expr, Extra } from "./RemoRig";

export { TOTAL_V3 };

const FONT = "'Segoe UI', 'Inter', Arial, sans-serif";
const ACCENT = "#8fd3ff";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const outCubic = (n: number) => 1 - Math.pow(1 - n, 3);
const SNAP = Easing.bezier(0.16, 1, 0.3, 1);

/* ------------------------------------------------------------------ source rects (crop to the useful part, never the sidebars) */
const R: Record<string, Rect> = {
  w1: [240, 300, 1440, 780],
  w2: [330, 20, 1200, 600],
  w3: [0, 0, 1920, 1080],
  w4: [0, 0, 1920, 1080],
  w5: [270, 190, 1620, 880],
  w6: [0, 0, 1920, 1080],
  w7: [0, 0, 1920, 1080],
};

/* ------------------------------------------------------------------ code-drawn windows */
const FILES = ["whoosh_short.wav", "whoosh_long.wav", "click.wav", "tick_soft.wav", "typing.wav", "pop.wav", "success_chime.wav", "riser.wav", "thud.wav", "music_bed.mp3"];

const FolderContent: React.FC<{ start: number }> = ({ start }) => {
  const fr = useCurrentFrame();
  return (
    <div style={{ position: "absolute", inset: 0, background: "#fbfbfc", fontFamily: FONT, color: "#20232d" }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 230, background: "#eceef3", padding: "26px 22px", fontSize: 22, color: "#5b6174", lineHeight: "46px" }}>
        <div style={{ fontWeight: 700, fontSize: 17, letterSpacing: 2, color: "#8b91a3" }}>PROJECT</div>
        <div>src</div><div>out</div><div style={{ color: "#20232d", fontWeight: 700 }}>public</div><div style={{ paddingLeft: 22, color: "#20232d", fontWeight: 700 }}>audio</div>
      </div>
      <div style={{ position: "absolute", left: 230, right: 0, top: 0, height: 74, borderBottom: "1px solid #e1e3ea", display: "flex", alignItems: "center", padding: "0 34px", fontSize: 28, fontWeight: 600 }}>
        my-video <span style={{ color: "#a0a5b6", margin: "0 10px" }}>/</span> public <span style={{ color: "#a0a5b6", margin: "0 10px" }}>/</span> <span style={{ color: "#2b6ff6" }}>audio</span>
      </div>
      <div style={{ position: "absolute", left: 260, right: 40, top: 96 }}>
        {FILES.map((nm, i) => {
          const p = interpolate(fr, [f(start) + i * 5, f(start) + i * 5 + 16], [0, 1], { ...clamp, easing: SNAP });
          const music = i === FILES.length - 1;
          return (
            <div key={nm} style={{ display: "flex", alignItems: "center", height: 54, opacity: p, transform: `translateY(${(1 - p) * -34}px)`, borderBottom: "1px solid #eef0f4", fontSize: 25 }}>
              <span style={{ width: 28, height: 28, borderRadius: 8, background: music ? "#f4a623" : "#2b6ff6", marginRight: 18, opacity: 0.9 }} />
              <span style={{ flex: 1, fontWeight: 500 }}>{nm}</span>
              <span style={{ color: "#8b91a3", fontSize: 21 }}>{music ? "music" : "sound effect"}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const PROMPT = "the text is too small, fix it";
const ChatContent: React.FC<{ base: number }> = ({ base }) => {
  const fr = useCurrentFrame();
  const typeStart = f(44.2);
  const n = Math.max(0, Math.min(PROMPT.length, Math.floor((fr - typeStart) / 1.1)));
  const fixAt = f(t(122));
  const fx = interpolate(fr, [fixAt, fixAt + 14], [0, 1], { ...clamp, easing: SNAP });
  const cap = 22 + 16 * fx;
  return (
    <div style={{ position: "absolute", inset: 0, background: "#171a22", fontFamily: FONT, display: "flex" }}>
      <div style={{ width: 640, padding: "40px 40px", boxSizing: "border-box", borderRight: "1px solid #272b36" }}>
        <div style={{ fontSize: 19, color: "#7f8699", marginBottom: 10 }}>You</div>
        <div style={{ background: "#232733", borderRadius: 18, padding: "20px 24px", fontSize: 32, color: "#fff", minHeight: 76 }}>
          {PROMPT.slice(0, n)}<span style={{ opacity: fr % 16 < 9 ? 1 : 0, color: ACCENT }}>|</span>
        </div>
        <div style={{ opacity: fx, transform: `translateY(${(1 - fx) * 22}px)`, marginTop: 34 }}>
          <div style={{ fontSize: 19, color: "#7f8699", marginBottom: 10 }}>Claude</div>
          <div style={{ background: "#1c2b27", border: "1px solid #2e5a4b", borderRadius: 18, padding: "20px 24px", fontSize: 30, color: "#bff0d8" }}>
            Done. The captions are now bigger and have a soft outline.
          </div>
        </div>
      </div>
      <div style={{ flex: 1, padding: 40, boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 19, color: "#7f8699", marginBottom: 12 }}>Preview · illustration</div>
        <div style={{ flex: 1, borderRadius: 16, overflow: "hidden", position: "relative", background: "linear-gradient(180deg,#2f6fe6,#8fc2ff 60%,#2f7d46 61%)" }}>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 150, textAlign: "center", color: "#fff", fontWeight: 700, fontSize: cap, textShadow: fx > 0.5 ? "0 0 6px #000, 0 2px 8px #000" : "none" }}>
            At sunset the light travels farther
          </div>
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ the board of windows */
export const BOARD: { key: keyof typeof WIN; title: string; appear: number; z: number; label: string; light?: boolean }[] = [
  { key: "w1", title: "Claude", appear: 4.60, z: 0, label: "1 · Prompt" },
  { key: "w2", title: "Claude — building the project", appear: 4.68, z: -40, label: "1 · Build" },
  { key: "w3", title: "nodejs.org", appear: 4.76, z: 20, label: "Node.js" },
  { key: "w4", title: "Terminal — voice", appear: 4.84, z: -30, label: "2 · Voice" },
  { key: "w5", title: "YouTube Studio — Audio library", appear: 4.92, z: 10, label: "3 · Music" },
  { key: "w5b", title: "my-video / public / audio", appear: 5.00, z: -50, label: "3 · Files", light: true },
  { key: "w6", title: "Terminal — render", appear: 5.08, z: 0, label: "4 · Render" },
  { key: "wc", title: "Claude (illustration)", appear: 5.16, z: 30, label: "Fix it" },
  { key: "w7", title: "why-is-the-sky-blue.mp4", appear: 0.0, z: -20, label: "The result" },
];


/* a click that feels physical: page dims + blurs, the button lifts out with a shadow, presses on the click, thin pulse */
const ClickPop: React.FC<{ at: number; w: number; h: number; rect: [number, number, number, number]; cursor: [number, number]; media: React.ReactNode }> = ({ at, w, h, rect, cursor, media }) => {
  const fr = useCurrentFrame();
  const c = f(at);
  const a = c - f(0.9), b = c + f(1.0);
  if (fr < a || fr > b) return null;
  const [x, y, rw, rh] = rect;
  const r = 8.5;
  const inn = interpolate(fr, [a, a + 10], [0, 1], { ...clamp, easing: SNAP });
  const out = interpolate(fr, [b - 10, b], [1, 0], clamp);
  const p = Math.min(inn, out);
  const lift = spring({ frame: fr - a - 2, fps: FPS, config: { damping: 13, stiffness: 190, mass: 0.8 } }) * out;
  const press = interpolate(fr, [c, c + 3, c + 10], [0, 1, 0], clamp) * 0.065;
  const pulse = fr - c;
  const hole = `M0 0H${w}V${h}H0Z M${x + r} ${y}H${x + rw - r}A${r} ${r} 0 0 1 ${x + rw} ${y + r}V${y + rh - r}A${r} ${r} 0 0 1 ${x + rw - r} ${y + rh}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + rh - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: `rgba(5,9,18,${0.55 * p})`, backdropFilter: `blur(${6 * p}px)`, clipPath: `path(evenodd, "${hole}")` }} />
      <div style={{ position: "absolute", left: x, top: y, width: rw, height: rh, borderRadius: r, overflow: "hidden", transform: `scale(${1 + 0.07 * lift - press})`, boxShadow: `0 ${(18 - press * 120) * lift}px ${(40 - press * 200) * lift}px rgba(0,0,0,0.55), 0 0 0 ${1.2 * lift}px rgba(255,255,255,0.3)` }}>
        <div style={{ position: "absolute", left: -x, top: -y, width: w, height: h }}>{media}</div>
      </div>
      {pulse >= 0 && pulse < 16 && (
        <div style={{ position: "absolute", left: cursor[0] - 44, top: cursor[1] - 44, width: 88, height: 88, borderRadius: 44, border: "2px solid rgba(255,255,255,0.75)", opacity: 1 - pulse / 16, transform: `scale(${interpolate(pulse, [0, 16], [0.25, 1], { ...clamp, easing: SNAP })})` }} />
      )}
    </>
  );
};

const Board: React.FC = () => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  const zoom = camAt(fr).zoom;
  const labelOp = interpolate(zoom, [0.5, 0.72], [1, 0], clamp);
  const dimOther = interpolate(s, [47.3, 48.2, 51.3, 52.1], [1, 0.4, 0.4, 1], clamp);
  return (
    <>
      <div style={{ position: "absolute", left: 1400 - 4500, top: 950 - 3037, transform: "translateZ(-700px)" }}><Wallpaper /></div>
      {BOARD.map((b0) => {
        const ov = getProject()?.windows.find((w) => w.key === b0.key); // editor overrides (title / depth / when it appears)
        const b = ov ? { ...b0, title: ov.title, appear: ov.appear, z: ov.z, label: ov.label } : b0;
        const rect = R[b.key];
        const h = rect ? contentH(rect) : 720;
        const chs = getProject()?.channels; // keyframed window motion (offsets from its board position)
        const x = WIN[b.key].x + evalChannel(chs?.[`win.${b.key}.x`], s, 0), y = WIN[b.key].y + evalChannel(chs?.[`win.${b.key}.y`], s, 0);
        const zOff = evalChannel(chs?.[`win.${b.key}.z`], s, 0);
        const dim = b.key === "w1" ? 1 : dimOther;
        return (
          <React.Fragment key={b.key}>
            <Win
              cx={x} cy={y} h={h} title={b.title} appear={b.appear} z={b.z + zOff} dim={dim} light={b.light}
            >
              {b.key === "w1" && <Media rect={R.w1} poster="v3/p1.jpg" src="seg/A.mp4" play={8.0} start={0.8} len={4.3} />}
              {b.key === "w2" && <Media rect={R.w2} poster="v3/p2.jpg" src="v2/r1.mp4" play={11.3} start={1.5} len={12.8} />}
              {b.key === "w3" && (
                <>
                  <Media rect={R.w3} poster="v3/p3.jpg" src="seg/C.mp4" play={17.5} start={0} len={2.5} />
                  <ClickPop at={19.4} w={WIN_W} h={720} rect={[318.5, 619.5, 358, 61]} cursor={[498, 642]} media={<Media rect={R.w3} poster="v3/p3.jpg" src="seg/C.mp4" play={17.5} start={0} len={2.5} />} />
                </>
              )}
              {b.key === "w4" && <Media rect={R.w4} poster="v3/p4.jpg" src="seg/D.mp4" play={20.6} start={0} len={6.7} />}
              {b.key === "w5" && <Media rect={R.w5} poster="v3/p5.jpg" src="seg/E.mp4" play={28.2} start={0} len={4.7} />}
              {b.key === "w5b" && <FolderContent start={33.1} />}
              {b.key === "w6" && (
                <>
                  <Media rect={R.w6} poster="v3/p6.jpg" src="seg/F1.mp4" play={35.9} start={0} len={2.2} />
                  <Media rect={R.w6} poster="v3/p6.jpg" src="seg/F2.mp4" play={38.1} start={0} len={4.23} noPoster />
                </>
              )}
              {b.key === "wc" && <ChatContent base={43.8} />}
              {b.key === "w7" && <Media rect={R.w7} poster="v3/p7.jpg" frames="v2/sky_frames" nframes={360} play={0} />}
            </Win>
            {/* label under each window, only visible in the overview */}
            <div style={{ position: "absolute", left: x - 400, top: y + h / 2 + TITLE_HALF + 44, width: 800, textAlign: "center", fontFamily: FONT, fontWeight: 600, fontSize: 64, color: "#fff", opacity: labelOp * interpolate(fr, [f(b.appear) + 8, f(b.appear) + 24], [0, 1], clamp), textShadow: "0 4px 24px rgba(0,0,0,0.8)", transform: "translateZ(0)" }}>
              {b.label}
            </div>
          </React.Fragment>
        );
      })}
    </>
  );
};
const TITLE_HALF = 22;


/** per-character reveal like the reference text animator: left-to-right stagger, each char rises (offset ~0.4 x font size), fades in and de-blurs */
const AnimChars: React.FC<{ text: string; start: number; spread: number; size: number; color?: string; dur?: number }> = ({ text, start, spread, size, color, dur = 0.34 }) => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  const chars = Array.from(text);
  const step = chars.length > 1 ? Math.min(0.04, spread / (chars.length - 1)) : 0;
  return (
    <>
      {chars.map((ch, i) => {
        const p = interpolate(s, [start + i * step, start + i * step + dur], [0, 1], { ...clamp, easing: Easing.bezier(0.6, 0, 0.25, 1) });
        // letters that have not started yet are invisible: keep their width for layout but give the browser nothing to paint (no blur / transform layer)
        if (p <= 0.001) return <span key={i} style={{ display: "inline-block", whiteSpace: "pre", visibility: "hidden", color }}>{ch}</span>;
        return (
          <span key={i} style={{ display: "inline-block", whiteSpace: "pre", opacity: p, filter: p < 1 ? `blur(${(1 - p) * size * 0.2}px)` : undefined, transform: `translateY(${(1 - p) * size * 0.4}px)`, color }}>{ch}</span>
        );
      })}
    </>
  );
};

/* ------------------------------------------------------------------ overlays (2D) */
const Hook: React.FC = () => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  if (s > 5.2) return null;
  const line1 = W.slice(0, 7), line2 = W.slice(7, 15);
  const fade = interpolate(s, [4.7, 5.2], [1, 0], clamp);
  const word = (w: { w: string; s: number; e?: number }, key: string) => {
    const hot = /free/i.test(w.w);
    return (
      <span key={key} style={{ display: "inline-block", color: hot ? "#7ee2a8" : "#fff", margin: "0 14px" }}>
        <AnimChars text={w.w.replace(/[.,]$/, "")} start={w.s} spread={0.22} size={88} dur={0.42} />
      </span>
    );
  };
  return (
    <>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(3,6,14,0.62) 0%, rgba(3,6,14,0.0) 70%)", opacity: fade }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 380, textAlign: "center", fontFamily: FONT, fontWeight: 600, fontSize: 88, lineHeight: "118px", opacity: fade, textShadow: "0 6px 40px rgba(0,0,0,0.7)" }}>
        <div>{line1.map((w, i) => word(w, `a${i}`))}</div>
        <div>{line2.map((w, i) => word(w, `b${i}`))}</div>
      </div>
    </>
  );
};

type Grp = { s: number; e: number; words: { w: string; s: number }[] };
const GROUPS: Grp[] = (() => {
  const g: Grp[] = [];
  let cur: Grp | null = null;
  W.forEach((w, i) => {
    if (!cur) cur = { s: w.s, e: w.e, words: [] };
    cur.words.push({ w: w.w, s: w.s });
    cur.e = w.e;
    const nx = W[i + 1];
    const gap = nx ? nx.s - w.e : 9;
    if (/[.,!?]$/.test(w.w) || cur.words.length >= 5 || gap > 0.4) { g.push(cur); cur = null; }
  });
  return g;
})();
const KEY = /^(free|nothing|offline|claude|remotion)$/i;

const Captions: React.FC = () => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  if (s < 5.0 || s > 51.4) return null;
  const idx = GROUPS.findIndex((g, i) => s >= g.s - 0.02 && s < Math.min(g.e + 0.5, GROUPS[i + 1]?.s ?? 99));
  if (idx < 0) return null;
  const g = GROUPS[idx];
  const outP = interpolate(s, [g.e + 0.25, g.e + 0.5], [1, 0], clamp);
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 190, background: "linear-gradient(0deg, rgba(0,0,0,0.5), rgba(0,0,0,0))" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 38, display: "flex", justifyContent: "center", opacity: GROUPS[idx + 1] && s > GROUPS[idx + 1].s - 0.02 ? 1 : outP }}>
        <div style={{ display: "flex", gap: 14, fontFamily: FONT, fontWeight: 600, fontSize: 50, letterSpacing: 0.2 }}>
          {g.words.map((wd, i) => {
            const clean = wd.w.replace(/[^A-Za-z0-9'$]/g, "");
            return (
              <span key={i} style={{ display: "inline-block", color: KEY.test(clean) ? ACCENT : "#fff", textShadow: "0 2px 14px rgba(0,0,0,0.8), 0 0 3px rgba(0,0,0,0.9)" }}>
                <AnimChars text={wd.w.replace(/[.,]$/, "")} start={wd.s} spread={0.2} size={50} />
              </span>
            );
          })}
        </div>
      </div>
    </>
  );
};

const STEPS = [
  { n: "1", l: "Claude", at: 8.1 },
  { n: "2", l: "Voice", at: 20.0 },
  { n: "3", l: "Sound", at: 27.72 },
  { n: "4", l: "Render", at: 35.54 },
];
const Tracker: React.FC = () => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  const inn = interpolate(s, [7.6, 8.4], [0, 1], { ...clamp, easing: SNAP });
  const out = interpolate(s, [46.2, 46.8], [1, 0], clamp);
  if (s < 7.6 || s > 46.9) return null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 20, display: "flex", justifyContent: "center", opacity: inn * out, transform: `translateY(${(1 - inn) * -40}px)` }}>
      <div style={{ display: "flex", gap: 6, padding: 6, borderRadius: 40, background: "rgba(10,14,26,0.72)", border: "1px solid rgba(255,255,255,0.14)", backdropFilter: "blur(14px)" }}>
        {STEPS.map((st, i) => {
          const next = STEPS[i + 1]?.at ?? 99;
          const active = s >= st.at && s < next;
          const done = s >= next;
          return (
            <div key={st.n} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 20px", borderRadius: 30, fontFamily: FONT, fontWeight: 600, fontSize: 24, background: active ? "#fff" : "transparent", color: active ? "#0b1020" : done ? "#7ee2a8" : "#8a92a8" }}>
              <span style={{ opacity: 0.8 }}>{done ? "✓" : st.n}</span>{st.l}
            </div>
          );
        })}
      </div>
    </div>
  );
};

const Clock: React.FC = () => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  if (s < 5.3 || s > 8.0) return null;
  const o = interpolate(s, [5.3, 5.8, 7.5, 8.0], [0, 1, 1, 0], clamp);
  const v = interpolate(s, [5.3, 8.0], [0, 60], clamp);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 70, textAlign: "center", opacity: o, fontFamily: FONT, color: "#fff" }}>
      <span style={{ fontSize: 30, letterSpacing: 6, color: "#a8b0c8", fontWeight: 600 }}>THE WHOLE STACK  </span>
      <span style={{ fontSize: 58, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>00:{String(Math.floor(v)).padStart(2, "0")}</span>
    </div>
  );
};

/* ------------------------------------------------------------------ Remo */
type Pres = { a: number; b: number };
const PRESENCE: Pres[] = [{ a: 5.3, b: 12.4 }, { a: 14.2, b: 17.5 }, { a: 19.2, b: 20.9 }, { a: 23.4, b: 27.4 }, { a: 43.6, b: 47.2 }, { a: 49.3, b: 56 }];
const POINTS: { a: number; b: number; ang: number }[] = [
  { a: 8.2, b: 11.0, ang: -118 }, { a: 14.5, b: 16.8, ang: -142 }, { a: 19.4, b: 20.6, ang: -124 }, { a: 24.2, b: 26.9, ang: -108 }, { a: 44.0, b: 46.2, ang: -126 },
];
const WAVES: { a: number; b: number }[] = [{ a: 5.5, b: 7.4 }, { a: 52.4, b: 55.6 }];

const Remo: React.FC = () => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  const pres = PRESENCE.find((p) => s >= p.a - 0.1 && s <= p.b + 0.6);
  if (!pres) return null;
  const inn = interpolate(s, [pres.a, pres.a + 0.8], [0, 1], { ...clamp, easing: SNAP });
  const out = interpolate(s, [pres.b, pres.b + 0.55], [0, 1], { ...clamp, easing: (n) => n * n });
  const lift = (1 - inn) * 520 + out * 520;
  // pose
  const pt = POINTS.find((p) => s >= p.a && s <= p.b);
  const ptP = pt ? interpolate(s, [pt.a, pt.a + 0.45, pt.b - 0.35, pt.b], [0, 1, 1, 0], { ...clamp, easing: SNAP }) : 0;
  const pointA = 6 + ((pt?.ang ?? -120) - 6) * ptP + (pt ? Math.sin(s * 5) * 3 * ptP : 0);
  const wv = WAVES.find((w) => s >= w.a - 0.4 && s <= w.b + 0.4);
  const wvP = wv ? interpolate(s, [wv.a, wv.a + 0.4, wv.b - 0.2, wv.b + 0.3], [0, 1, 1, 0], clamp) : 0;
  const waveB = -6 + (140 - -6) * wvP + (wv ? Math.sin(s * 10) * 14 * wvP : 0);
  let expr: Expr = "happy";
  if (s >= 43.8 && s < 45.6) expr = "think";
  if (s >= 49.5 && s < 51.5) expr = "wow";
  // lip-sync from the word timings
  const w = W.find((x) => s >= x.s && s <= x.e);
  const mouth = w ? 0.3 + 0.55 * Math.abs(Math.sin((s - w.s) * 17)) : 0;
  const blinkPhase = (s % 3.4);
  const blink = blinkPhase < 0.17 ? Math.sin((blinkPhase / 0.17) * Math.PI) : 0;
  const look: [number, number] = expr === "think" ? [-8, -10] : [-10, -2];
  return (
    <div style={{ position: "absolute", right: -46, bottom: -100, width: 560 * 0.58, height: 760 * 0.58, transform: `translateY(${lift}px)`, pointerEvents: "none" }}>
      <div style={{ transform: "scale(0.58) scaleX(-1)", transformOrigin: "0 0", width: 560, height: 760, filter: "drop-shadow(0 18px 28px rgba(0,0,0,0.45))" }}>
        <RemoRig id="remo" expr={expr} look={look} blink={blink} mouth={mouth} pointA={pointA} waveB={waveB} tail={Math.sin(s * 3.6) * 7} bob={Math.sin(s * 2.3) * 4} tilt={Math.sin(s * 1.2) * 2 + (expr === "think" ? 7 : 0)} />
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ receipt + end */
const ROWS = ["Remotion", "Node.js", "Kokoro voice", "YouTube Audio Library", "Sound effects"];
const Receipt: React.FC = () => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  if (s < 49.0 || s > 52.2) return null;
  const veil = interpolate(s, [49.0, 49.6, 51.5, 52.1], [0, 1, 1, 0], clamp);
  const card = interpolate(s, [49.3, 50.0], [0, 1], { ...clamp, easing: SNAP }) * interpolate(s, [51.5, 52.1], [1, 0], clamp);
  const tot = interpolate(s, [50.9, 51.3], [0, 1], { ...clamp, easing: SNAP });
  return (
    <>
      <AbsoluteFill style={{ background: `rgba(5,8,18,${0.6 * veil})`, backdropFilter: `blur(${14 * veil}px)` }} />
      <div style={{ position: "absolute", left: 960 - 440, top: 150 + (1 - card) * 60, width: 880, opacity: card, background: "#F6F3EC", borderRadius: 22, padding: "46px 60px 40px", boxSizing: "border-box", boxShadow: "0 40px 100px rgba(0,0,0,0.55)", fontFamily: FONT, color: "#1b1f2a" }}>
        <div style={{ fontSize: 24, letterSpacing: 6, color: "#7b8091", fontWeight: 600 }}>WHAT THIS VIDEO COST</div>
        <div style={{ marginTop: 20 }}>
          {ROWS.map((r, i) => {
            const o = interpolate(s, [49.55 + i * 0.1, 49.55 + i * 0.1 + 0.3], [0, 1], { ...clamp, easing: SNAP });
            return (
              <div key={r} style={{ display: "flex", alignItems: "baseline", fontSize: 38, fontWeight: 500, padding: "10px 0", opacity: o, transform: `translateY(${(1 - o) * 14}px)`, filter: `blur(${(1 - o) * 7}px)` }}>
                <span>{r}</span><span style={{ flex: 1, borderBottom: "2px dotted #b7bac5", margin: "0 16px", transform: "translateY(-8px)" }} />
                <span style={{ fontFamily: "Consolas, monospace", fontWeight: 700 }}>$0.00</span>
              </div>
            );
          })}
        </div>
        <div style={{ height: 3, background: "#1b1f2a", margin: "16px 0 12px", transformOrigin: "left", transform: `scaleX(${tot})` }} />
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 44, fontWeight: 700, opacity: tot }}>
          <span>Total</span><span style={{ fontFamily: "Consolas, monospace" }}>$0.00</span>
        </div>
        <div style={{ marginTop: 18, opacity: tot, fontSize: 26, color: "#8a5a12", background: "#FBEBCB", borderRadius: 12, padding: "9px 18px", display: "inline-block", fontWeight: 600 }}>
          Not included: your Claude plan, the one paid tool
        </div>
      </div>
    </>
  );
};

const EndText: React.FC = () => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  if (s < 51.8) return null;
  const a = interpolate(s, [51.9, 52.6], [0, 1], { ...clamp, easing: outCubic });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 120, textAlign: "center", fontFamily: FONT, opacity: a, filter: `blur(${(1 - a) * 10}px)`, transform: `translateY(${(1 - a) * 16}px)` }}>
      <div style={{ fontSize: 28, letterSpacing: 8, color: "#a8b0c8", fontWeight: 600 }}>NEXT VIDEO</div>
      <div style={{ fontSize: 84, fontWeight: 700, color: "#fff", textShadow: "0 6px 30px rgba(0,0,0,0.6)" }}>Every prompt, step by step</div>
    </div>
  );
};

/* ------------------------------------------------------------------ DATA-DRIVEN SCENE (video v4): everything below reads project.scene, nothing is hard-coded to a video */
const SceneBoard: React.FC<{ sc: Scene }> = ({ sc }) => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  const p = getProject()!;
  const zoom = camAt(fr).zoom;
  const labelOp = interpolate(zoom, [0.5, 0.72], [1, 0], clamp);
  const ov = sc.overview ?? { x: 1400, y: 950, zoom: 0.36 };
  const APPKEY: Record<string, string> = { Finder: "finder", Claude: "claude", TextEdit: "doc", Audio: "audio", Safari: "safari" };
  let front = "";
  if (sc.focus) for (const f of sc.focus) if (s >= f.t) front = f.win ?? APPKEY[f.app] ?? "";
  return (
    <>
      <div style={{ position: "absolute", left: ov.x - 4500, top: ov.y - 3037, transform: "translateZ(-700px)" }}><Wallpaper variant={sc.wallpaper ?? "night"} /></div>
      {p.windows.map((w) => {
        const C = CONTENT[w.code ?? w.key];
        const h = w.h ?? 720;
        const chs = p.channels;
        const x = w.x + evalChannel(chs?.[`win.${w.key}.x`], s, 0), y = w.y + evalChannel(chs?.[`win.${w.key}.y`], s, 0);
        const zOff = evalChannel(chs?.[`win.${w.key}.z`], s, 0);
        return (
          <React.Fragment key={w.key}>
            <Win cx={x} cy={y} h={h} w={w.w} title={w.title} appear={w.appear} z={w.z + zOff} light={w.light} inactive={!!sc.focus && front !== w.key}>{C ? <C sc={sc} /> : null}</Win>
            <div style={{ position: "absolute", left: x - 400, top: y + h / 2 + TITLE_HALF + 44, width: 800, textAlign: "center", fontFamily: FONT, fontWeight: 600, fontSize: 64, color: "#fff", opacity: labelOp * interpolate(fr, [f(w.appear) + 8, f(w.appear) + 24], [0, 1], clamp), textShadow: "0 4px 24px rgba(0,0,0,0.8)", transform: "translateZ(0)" }}>{w.label}</div>
          </React.Fragment>
        );
      })}
    </>
  );
};

const SceneHook: React.FC<{ sc: Scene }> = ({ sc }) => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  const hk = sc.hook;
  if (s > hk.until + 0.1) return null;
  const fade = interpolate(s, [hk.until - 0.5, hk.until], [1, 0], clamp);
  const word = (w: { w: string; s: number }, key: string) => (
    <span key={key} style={{ display: "inline-block", color: /numbers/i.test(w.w) ? ACCENT : "#fff", margin: "0 14px" }}>
      <AnimChars text={w.w.replace(/[.,]$/, "")} start={w.s} spread={0.22} size={76} dur={0.42} />
    </span>
  );
  const ws = sc.words;
  return (
    <>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(3,6,14,0.62) 0%, rgba(3,6,14,0.0) 70%)", opacity: fade }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 380, textAlign: "center", fontFamily: FONT, fontWeight: 600, fontSize: 76, lineHeight: "104px", opacity: fade, textShadow: "0 6px 40px rgba(0,0,0,0.7)" }}>
        <div>{ws.slice(hk.a, hk.split).map((w, i) => word(w, `a${i}`))}</div>
        <div>{ws.slice(hk.split, hk.b).map((w, i) => word(w, `b${i}`))}</div>
      </div>
    </>
  );
};

const SceneCaptions: React.FC<{ sc: Scene }> = ({ sc }) => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  const groups = React.useMemo(() => {
    const g: Grp[] = [];
    let cur: Grp | null = null;
    sc.words.forEach((w, i) => {
      if (!cur) cur = { s: w.s, e: w.e, words: [] };
      cur.words.push({ w: w.w, s: w.s });
      cur.e = w.e;
      const nx = sc.words[i + 1];
      if (/[.,!?:]$/.test(w.w) || cur.words.length >= 5 || (nx ? nx.s - w.e : 9) > 0.4) { g.push(cur); cur = null; }
    });
    return g;
  }, [sc.words]);
  if (s < sc.captions.from || s > sc.captions.to) return null;
  const idx = groups.findIndex((g, i) => s >= g.s - 0.02 && s < Math.min(g.e + 0.5, groups[i + 1]?.s ?? 9999));
  if (idx < 0) return null;
  const g = groups[idx];
  const outP = interpolate(s, [g.e + 0.25, g.e + 0.5], [1, 0], clamp);
  const KEY4 = /^(claude|measure|numbers|frame|frames|every|voice|step|study|number)$/i;
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 260, background: "linear-gradient(0deg, rgba(10,12,34,0.45), rgba(0,0,0,0))" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 122, display: "flex", justifyContent: "center", opacity: groups[idx + 1] && s > groups[idx + 1].s - 0.02 ? 1 : outP }}>
        <div style={{ display: "flex", gap: 14, fontFamily: FONT, fontWeight: 600, fontSize: 50, letterSpacing: 0.2 }}>
          {g.words.map((wd, i) => (
            <span key={i} style={{ display: "inline-block", color: KEY4.test(wd.w.replace(/[^A-Za-z0-9']/g, "")) ? ACCENT : "#fff", textShadow: "0 2px 14px rgba(0,0,0,0.8), 0 0 3px rgba(0,0,0,0.9)" }}>
              <AnimChars text={wd.w.replace(/[.,]$/, "")} start={wd.s} spread={0.2} size={50} />
            </span>
          ))}
        </div>
      </div>
    </>
  );
};

const SceneTracker: React.FC<{ sc: Scene }> = ({ sc }) => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  const st = sc.steps;
  const first = st[0].at, last = sc.recap.at;
  if (s < first - 0.6 || s > last) return null;
  const inn = interpolate(s, [first - 0.6, first + 0.2], [0, 1], { ...clamp, easing: SNAP });
  const out = interpolate(s, [last - 0.5, last], [1, 0], clamp);
  let ai = 0;
  st.forEach((x, i) => { if (s >= x.at - 0.1) ai = i; });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 30, display: "flex", justifyContent: "center", opacity: inn * out, transform: `translateY(${(1 - inn) * -40}px)` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "10px 32px", borderRadius: 40, background: "rgba(10,14,26,0.72)", border: "1px solid rgba(255,255,255,0.14)", backdropFilter: "blur(14px)", fontFamily: FONT, fontWeight: 600, fontSize: 20, color: "#fff" }}>
        <span style={{ color: "#8a92a8" }}>Step {st[ai].n} of {st.length}</span>
        <span>{st[ai].l}</span>
        <span style={{ display: "flex", gap: 7 }}>
          {st.map((x, i) => <span key={x.n} style={{ width: 8, height: 8, borderRadius: 4, background: i < ai ? "#7ee2a8" : i === ai ? "#fff" : "#3b4460" }} />)}
        </span>
      </div>
    </div>
  );
};

/** REMO_LIFE: pseudo-random but deterministic idle life, so every render is identical */
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const blinkAt = (s: number) => { let v = 0; const k0 = Math.floor(s / 3.4); for (const k of [k0 - 1, k0]) { const t0 = k * 3.4 + hash(k) * 2.6, dbl = hash(k + 50) > 0.72; for (const tt of dbl ? [t0, t0 + 0.27] : [t0]) { const x = (s - tt) / 0.16; if (x >= 0 && x <= 1) v = Math.max(v, Math.sin(x * Math.PI)); } } return v; };
const lookAt = (s: number, base: [number, number]): [number, number] => {
  const P = 1.7, k = Math.floor(s / P), u = Math.min(1, (s - k * P) / 0.18), e = u * u * (3 - 2 * u);
  const tg = (j: number): [number, number] => [base[0] + (hash(j) - 0.5) * 12, base[1] + (hash(j + 7) - 0.5) * 9];
  const a = tg(k - 1), b = tg(k);
  return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
};
const earAt = (s: number) => { const P = 4.3, k = Math.floor(s / P), t0 = k * P + hash(k + 3) * 3, x = (s - t0) / 0.32; return x >= 0 && x <= 1 ? 7 * Math.sin(x * Math.PI * 3) * (1 - x) : 0; };
const MOOD_TAIL: Record<string, [number, number]> = { joy: [6.5, 13], cheer: [7.5, 15], love: [6, 12], panic: [11, 9], proud: [2.4, 6], sleepy: [1.2, 3], deadpan: [1.4, 3], facepalm: [1.6, 4], shh: [1.2, 2] };

const Confetti: React.FC<{ a: number; b: number }> = ({ a, b }) => {
  const fr = useCurrentFrame(); const s = fr / FPS;
  if (s < a || s > b + 1.8) return null;
  const COL = ["#FFD84A", "#25C4B1", "#FF5C7A", "#8EC5FF", "#F89A46", "#fff"];
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {Array.from({ length: 46 }).map((_, i) => {
        const t = s - (a + hash(i) * 0.5); if (t < 0) return null;
        const x = 960 + (hash(i + 20) - 0.5) * 1700 + Math.sin(t * 4 + i) * 40, y = -40 + t * (260 + hash(i + 40) * 340) - 0 * t, op = Math.min(1, (b + 1.6 - s) * 2);
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: 14, height: 22, background: COL[i % 6], borderRadius: 3, opacity: Math.max(0, op), transform: `rotate(${t * (200 + hash(i + 60) * 300)}deg) scaleY(${Math.cos(t * 9 + i)})` }} />;
      })}
    </AbsoluteFill>
  );
};

/** elbow look of Remo in the video: 0 old tube arm, 1 angular sleeve, 2 fox glove (colour break), 3 teal elbow patch, 4 flat facets, 5 soft organic */
const REMO_ARM_STYLE: 0 | 1 | 2 | 3 | 4 | 5 = 2;
const SceneRemo: React.FC<{ sc: Scene }> = ({ sc }) => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  const R4 = sc.remo;
  const moms = R4.moments ?? [];
  const mo = [...moms].reverse().find((m) => s >= m.a - 0.05 && s <= m.b + 0.5);
  const pres = R4.presence.find((p) => s >= p.a - 0.1 && s <= p.b + 0.6);
  if (!pres && !mo) return null;
  // ---- entrance / exit (a moment outside a presence window pops in with a springy overshoot)
  let lift = 0;
  if (pres) {
    const inn = interpolate(s, [pres.a, pres.a + 0.8], [0, 1], { ...clamp, easing: SNAP });
    const out = interpolate(s, [pres.b, pres.b + 0.55], [0, 1], { ...clamp, easing: (n) => n * n });
    lift = (1 - inn) * 520 + out * 520;
  } else if (mo) {
    const sp = spring({ frame: Math.max(0, fr - Math.round(mo.a * FPS)), fps: FPS, config: { damping: 10, stiffness: 150, mass: 0.7 } });
    const ex = Math.max(0, (s - mo.b) / 0.4);
    lift = (1 - sp) * 560 + Math.min(1, ex) * Math.min(1, ex) * 560;
  }
  const expr = ((mo?.expr as Expr) ?? R4.exprs.find((e) => s >= e.a && s < e.b)?.expr ?? "happy") as Expr;
  const age = mo ? s - mo.a : 9;
  const env = mo ? interpolate(s, [mo.a, mo.a + 0.3, mo.b - 0.25, mo.b], [0, 1, 1, 0], clamp) : 0;
  const anim = mo?.anim;
  // ---- existing point / wave poses
  const pt = R4.points.find((p) => s >= p.a && s <= p.b);
  const ptP = pt ? interpolate(s, [pt.a, pt.a + 0.45, pt.b - 0.35, pt.b], [0, 1, 1, 0], { ...clamp, easing: SNAP }) : 0;
  let pointA = 6 + ((pt?.ang ?? -120) - 6) * ptP + (pt ? Math.sin(s * 5) * 3 * ptP : 0);
  const wv = R4.waves.find((w) => s >= w.a - 0.4 && s <= w.b + 0.4);
  const wvP = wv ? interpolate(s, [wv.a, wv.a + 0.4, wv.b - 0.2, wv.b + 0.3], [0, 1, 1, 0], clamp) : 0;
  const waveB = -6 + (140 - -6) * wvP + (wv ? Math.sin(s * 10) * 14 * wvP : 0);
  // ---- hands for the moment (IK targets)
  const hk = (k?: string) => (k ? (HANDS as Record<string, { x: number; y: number }>)[k] : undefined);
  const hf = hk(mo?.front), hr = hk(mo?.rear);
  const ease = mo ? interpolate(s, [mo.a + 0.05, mo.a + 0.4, mo.b - 0.3, mo.b], [0, 1, 1, 0], { ...clamp, easing: SNAP }) : 0;   // (a missing moment used to give a non-monotonic range and crashed the preview at the hook)
  const jit = anim === "tremble" ? Math.sin(s * 47) * 7 * env : 0;
  const frontHand = hf ? { x: hf.x + jit, y: hf.y + (anim === "tremble" ? Math.cos(s * 41) * 7 * env : 0), p: ease } : undefined;
  const rearHand = hr ? { x: hr.x - jit, y: hr.y + (anim === "tremble" ? Math.cos(s * 37) * 7 * env : 0), p: ease } : undefined;
  if (anim === "shake" && pt) pointA += Math.sin(s * 24) * 12 * env;
  // ---- idle life + word-varied lip sync
  const wi = sc.words.findIndex((x) => s >= x.s && s <= x.e);
  const w = wi >= 0 ? sc.words[wi] : undefined;
  // lip sync: mouth shapes measured from the voice audio (open / round / wide per frame, 30 ms look-ahead because a mouth moves a little before the sound); fallback = old word-timing wobble
  const lip = R4.lip;
  const li = lip ? Math.max(0, Math.min(lip.open.length - 1, Math.round((s + 0.03) * lip.fps))) : 0;
  const mouth = lip ? lip.open[li] : w ? (0.25 + 0.6 * Math.abs(Math.sin((s - w.s) * (12 + 8 * hash(wi))))) * (0.7 + 0.3 * hash(wi + 9)) : 0;
  const mouthRound = lip ? lip.round[li] : 0, mouthWide = lip ? lip.wide[li] : 0;
  const talk = lip ? lip.open[li] > 0.03 : false;
  const frozen = anim === "freeze";
  const blink = frozen && env > 0.5 ? 0 : blinkAt(s);
  const base: [number, number] = expr === "think" ? [-8, -10] : expr === "sleepy" ? [-8, 8] : expr === "deadpan" ? [-12, -2] : [-10, -2];
  const look = lookAt(s, base);
  // ---- motion: sway, bounce, bops on the real sound events, squash when the face changes
  let bob = Math.sin(s * 2.3) * 4;
  let tiltV = Math.sin(s * 1.2) * 2;
  if (anim === "bounce") bob -= 16 * Math.abs(Math.sin(s * 9)) * env;
  if (anim === "nod") tiltV += Math.sin(s * 8) * 5 * env;
  if (anim === "shake") tiltV += Math.sin(s * 22) * 8 * env;
  if (anim === "bop") {
    const sfx = getProject()?.audio?.sfx ?? [];
    let pulse = 0;
    for (const c of sfx) { if (c.muted || c.t > s || s - c.t > 0.3) continue; pulse = Math.max(pulse, Math.exp(-(s - c.t) / 0.09)); }
    bob -= 12 * pulse; tiltV -= 4 * pulse;
  }
  if (frozen) { bob = 0; tiltV = 0; }
  const squash = mo ? 1 + 0.08 * Math.exp(-6 * age) * Math.sin(age * 26) : 1;
  const [tf, ta] = MOOD_TAIL[expr] ?? [3.6, 7];
  const dx = anim === "tremble" ? Math.sin(s * 53) * 3 * env : 0;
  const extras = mo?.extras as Extra[] | undefined;
  const popIn = mo ? Math.min(1, age / 0.25) : 1;
  return (
    <>
      {mo?.confetti && <Confetti a={mo.a + 0.2} b={mo.b} />}
      <div style={{ position: "absolute", right: -80, bottom: -150, width: 560 * 0.52, height: 760 * 0.52, transform: `translate(${dx}px, ${lift}px)`, pointerEvents: "none" }}>
        <div style={{ transform: "scale(0.52) scaleX(-1)", transformOrigin: "0 0", width: 560, height: 760, filter: "drop-shadow(0 18px 28px rgba(0,0,0,0.45))" }}>
          <div style={{ transform: `scale(${squash})`, transformOrigin: "50% 100%", width: 560, height: 760 }}>
          <RemoRig id="remo4" expr={expr} look={look} blink={blink} mouth={mouth} pointA={pointA} waveB={waveB} tail={Math.sin(s * tf) * ta} bob={bob} tilt={tiltV + (expr === "think" ? 7 : 0)} t={s} ear={earAt(s)} breath={Math.sin(s * 2.1) * 0.5 + 0.5} frontHand={frontHand} rearHand={rearHand} extras={extras} pop={popIn} armStyle={REMO_ARM_STYLE} mouthRound={mouthRound} mouthWide={mouthWide} talk={talk} />
          </div>
        </div>
      </div>
    </>
  );
};

const SceneRecap: React.FC<{ sc: Scene }> = ({ sc }) => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  const rc = sc.recap;
  if (s < rc.at - 0.2 || s > rc.until) return null;
  const veil = interpolate(s, [rc.at, rc.at + 0.6, rc.until - 0.6, rc.until], [0, 1, 1, 0], clamp);
  const card = interpolate(s, [rc.at + 0.2, rc.at + 0.9], [0, 1], { ...clamp, easing: SNAP }) * interpolate(s, [rc.until - 0.6, rc.until], [1, 0], clamp);
  return (
    <>
      <AbsoluteFill style={{ background: `rgba(5,8,18,${0.6 * veil})`, backdropFilter: `blur(${14 * veil}px)` }} />
      <div style={{ position: "absolute", left: 960 - 460, top: 90 + (1 - card) * 60, width: 920, opacity: card, background: "#F6F3EC", borderRadius: 22, padding: "40px 60px 34px", boxSizing: "border-box", boxShadow: "0 40px 100px rgba(0,0,0,0.55)", fontFamily: FONT, color: "#1b1f2a" }}>
        <div style={{ fontSize: 24, letterSpacing: 6, color: "#7b8091", fontWeight: 600 }}>{rc.title}</div>
        <div style={{ marginTop: 14 }}>
          {rc.rows.map((r, i) => {
            const mk = rc.marks ?? [];
            const o = interpolate(s, [rc.at + 0.35 + i * 0.05, rc.at + 0.65 + i * 0.05], [0, 1], { ...clamp, easing: SNAP });   // rows are all there before the first word of the list
            // flat yellow marker bar sweeps in while this row's word is spoken (recap in sync with the voice)
            const hit = Math.max(0, ...mk.filter((m) => m.rows.includes(i)).map((m) => interpolate(s, [m.a, m.a + 0.16, m.b - 0.04, m.b + 0.12], [0, 1, 1, 0], clamp)));
            const seq = mk.length ? interpolate(s, [mk[0].a - 0.2, mk[0].a, mk[mk.length - 1].b, mk[mk.length - 1].b + 0.4], [0, 1, 1, 0], clamp) : 0;
            const dim = 1 - 0.45 * seq * (1 - hit);
            return (
              <div key={r} style={{ position: "relative", display: "flex", alignItems: "center", fontSize: 34, fontWeight: 500, padding: "7px 0", opacity: o * dim, transform: `translateY(${(1 - o) * 14}px)`, filter: `blur(${(1 - o) * 7}px)` }}>
                <div style={{ position: "absolute", left: -16, right: -16, top: 3, bottom: 3, borderRadius: 8, background: "rgba(245,196,40,0.42)", transformOrigin: "0 50%", transform: `scaleX(${hit})` }} />
                <span style={{ position: "relative", width: 44, fontFamily: "Consolas, monospace", fontWeight: 700, color: hit > 0.5 ? "#6a5a1a" : "#8b91a3" }}>{i + 1}</span><span style={{ position: "relative", fontWeight: hit > 0.5 ? 650 : 500, color: hit > 0.5 ? "#161616" : undefined }}>{r}</span>
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 16, fontSize: 25, color: "#8a5a12", background: "#FBEBCB", borderRadius: 12, padding: "9px 18px", display: "inline-block", fontWeight: 600 }}>{rc.note}</div>
      </div>
    </>
  );
};

/* two floating phone-shaped players (real clips) in the hook, like the reference's opening: slide up, drift, leave when the windows come in */
const ScenePhones: React.FC<{ sc: Scene }> = ({ sc }) => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  const out = sc.hook.until + 1.4;
  if (s > out) return null;
  const O = interpolate(s, [sc.hook.until - 0.3, out], [1, 0], clamp);
  const PH = (clip: "A" | "B", cx: number, rot: number, delay: number, title: string, sub: string) => {
    const p = interpolate(s, [delay, delay + 1.0], [0, 1], { ...clamp, easing: SNAP });
    const t = Math.max(0, s - delay);
    const idx = String(Math.max(1, Math.min(270, Math.floor(t * 30) + 1))).padStart(3, "0");
    return (
      <div style={{ position: "absolute", left: cx - 150, top: 190 + (1 - p) * 520 + Math.sin(s * 0.8 + cx) * 6, width: 300, height: 533, transform: `rotate(${rot}deg)`, opacity: p * O }}>
        <div style={{ width: 300, height: 533, borderRadius: 26, overflow: "hidden", boxShadow: "0 40px 90px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.12)", background: "#000" }}>
          <Img src={staticFile(`v4/ref/clip${clip}/f${idx}.jpg`)} style={{ width: 300, height: 533, objectFit: "cover", display: "block" }} />
        </div>
        <div style={{ position: "absolute", left: 14, bottom: -26, background: "rgba(40,40,44,0.92)", border: "1px solid rgba(255,255,255,0.14)", borderRadius: 16, padding: "10px 18px", fontFamily: FONT, color: "#fff", opacity: interpolate(s, [delay + 0.8, delay + 1.4], [0, 1], clamp), boxShadow: "0 14px 34px rgba(0,0,0,0.45)" }}>
          <div style={{ fontWeight: 700, fontSize: 20 }}>{title}</div><div style={{ fontSize: 16, color: "#c4c4ca" }}>{sub}</div>
        </div>
      </div>
    );
  };
  return <>{PH("A", 250, -4, 0.3, "Example Clips", "212K subscribers")}{PH("B", 1670, 4, 0.8, "The Prisoner Who Tunneled Into a Bank", "1M views")}</>;
};

const Scene4: React.FC<{ sc: Scene; total: number }> = ({ sc, total }) => {
  const fr = useCurrentFrame();
  const fade = interpolate(fr, [total - 16, total - 1], [0, 1], clamp);
  return (
    // explicit root text defaults: the editor page has its own font / size / colour (12 px, light text) that the Player would inherit, a render does not: pin them so preview == render
    <AbsoluteFill style={{ background: "#050812", fontFamily: MAC_FONT, fontSize: 16, lineHeight: "normal", letterSpacing: "normal", textTransform: "none", color: "#fff" }}>
      <World><SceneBoard sc={sc} /></World>
      <AbsoluteFill style={{ background: "radial-gradient(circle, transparent 60%, rgba(0,0,0,0.28) 100%)" }} />
      {sc.focus && <MenuBar focus={sc.focus} />}
      {sc.focus && <Dock focus={sc.focus} />}
      <ScenePhones sc={sc} />
      <SceneHook sc={sc} />
      <SceneTracker sc={sc} />
      <SceneRecap sc={sc} />
      <SceneCaptions sc={sc} />
      <SceneRemo sc={sc} />
      <AbsoluteFill style={{ background: "#000", opacity: fade }} />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ main */
const Pilot3Scene: React.FC = () => {
  const fr = useCurrentFrame();
  const proj = getProject();
  if (proj?.scene) return <Scene4 sc={proj.scene} total={Math.round(proj.duration * proj.fps)} />;
  const fade = interpolate(fr, [TOTAL_V3 - 16, TOTAL_V3 - 1], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#050812" }}>
      <World><Board /></World>
      <AbsoluteFill style={{ background: "radial-gradient(circle, transparent 55%, rgba(0,0,0,0.5) 100%)" }} />
      <Hook />
      <Clock />
      <Tracker />
      <Receipt />
      <EndText />
      <Captions />
      <Remo />
      <AbsoluteFill style={{ background: "#000", opacity: fade }} />
    </AbsoluteFill>
  );
};

/** music level (linear) at time s from the project's zones (dB relative to the music file), 1 s crossfades between zones */
const musicGainAt = (zones: [number, number, number][], s: number): number => {
  if (!zones.length) return 1;
  let db = zones[0][2];
  for (let i = 0; i < zones.length; i++) {
    const [a, b, d] = zones[i];
    if (s >= a && s < b) {
      db = d;
      const prev = zones[i - 1], next = zones[i + 1];
      if (prev && s < a + 0.5) db = d + (prev[2] - d) * (1 - (s - a + 0.5) / 1);
      if (next && s > b - 0.5) db = d + (next[2] - d) * ((s - b + 0.5) / 1);
    }
  }
  return Math.pow(10, db / 20);
};

/** every sound is its own <Audio> in its own <Sequence>, so it shows as a separate clip and mixes exactly as laid out in the editor */
export const AudioLayers: React.FC<{ project: Project; sfxExternal?: boolean }> = ({ project, sfxExternal }) => {
  const { voice, music, sfx, sfxMuted } = project.audio;
  const FPS = project.fps || 30;
  const all = overallGain(project), loud = (v: number) => Math.min(1, v * all); // a browser cannot play a track louder than 1
  return (
    <>
      {!voice.muted && <Audio src={staticFile(voice.src)} volume={loud(voice.gain)} />}
      {!music.muted && <Audio src={staticFile(music.src)} volume={(fr) => loud(music.gain * (project.channels?.["music.db"]?.length ? Math.pow(10, evalChannel(project.channels["music.db"], fr / FPS, 0) / 20) : musicGainAt(music.zones, fr / FPS)))} />}
      {!sfxMuted && !sfxExternal && sfx.filter((c) => !c.muted).map((c) => {
        const start = Math.round((c.t - c.anchor / c.rate) * FPS);
        const skip = start < 0 ? -start : 0;
        return (
          <Sequence key={c.id} from={Math.max(0, start)} durationInFrames={Math.max(2, Math.ceil((c.dur / c.rate) * FPS) - skip + 2)} layout="none" name={`${c.lane}: ${c.label}`}>
            <Audio src={staticFile(c.src)} volume={loud(Math.min(1, c.gain))} playbackRate={c.rate} startFrom={skip} />
          </Sequence>
        );
      })}
    </>
  );
};


export type Pilot3Props = { project: Project; view?: EditView; sfxExternal?: boolean };   // sfxExternal: the editor plays sound effects itself (Web Audio); renders leave it off

/** the data-driven composition: the same scene, steered by a Project (editor) and an optional 3D editing view */
export const Pilot3Data: React.FC<Pilot3Props> = ({ project, view, sfxExternal }) => {
  setProjectRuntime(project);
  setViewRuntime(view ?? null);
  if (project.picture) return (   // a finished video is the picture: no board, no camera
    <AbsoluteFill>
      <AudioLayers project={project} sfxExternal={!!sfxExternal} />
      <PictureScene picture={project.picture} />
    </AbsoluteFill>
  );
  applyProjectToWorld();
  return (
    <AbsoluteFill>
      <AudioLayers project={project} sfxExternal={!!sfxExternal} />
      <Pilot3Scene />
    </AbsoluteFill>
  );
};
