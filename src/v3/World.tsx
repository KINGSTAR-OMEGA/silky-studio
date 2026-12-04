import React from "react";
import { Easing, Freeze, Img, Loop, OffthreadVideo, Sequence, getRemotionEnvironment, interpolate, staticFile, useCurrentFrame } from "remotion";
import { CameraMotionBlur } from "@remotion/motion-blur";
import { FPS, PERSPECTIVE, shiftY, camAt, camVel, f } from "./cam";
import { evalChannel, getProject, getView } from "./project";

const FONT = "'Segoe UI', 'Inter', Arial, sans-serif";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/* ------------------------------------------------------------------ wallpaper */
export type WallVariant = "night" | "dawn";
const WALL = {
  night: { sky: ["#050812", "#0d1530", "#1b2548"], d1: ["#3a4a78", "#141c3a"], d2: ["#27345c", "#0c1230"], d3: ["#1a2347", "#070b1e"], rim: ["#8fa6e0", "#7d93d4", "#6a80c2"], stars: true },
  // lighter macOS-like wallpaper (user, 2026-11-25: 'change the background a little lighter')
  dawn: { sky: ["#4a5db6", "#8a86d8", "#f1b8cb"], d1: ["#9a8fe0", "#5560ac"], d2: ["#8279d6", "#434b9a"], d3: ["#6a6cc6", "#323884"], rim: ["#f0e8ff", "#e3dcff", "#d4ceff"], stars: false },
};
export const Wallpaper: React.FC<{ variant?: WallVariant }> = ({ variant = "night" }) => {
  const W = WALL[variant];
  const stars = React.useMemo(() => {
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    return Array.from({ length: 140 }).map(() => ({ x: rnd() * 4000, y: rnd() * 1300, r: 0.8 + rnd() * 1.6, o: 0.25 + rnd() * 0.6 }));
  }, []);
  return (
    <svg viewBox="0 0 4000 2700" width={9000} height={6075} style={{ display: "block" }}>
      <defs>
        <linearGradient id="wsky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={W.sky[0]} /><stop offset="0.45" stopColor={W.sky[1]} /><stop offset="1" stopColor={W.sky[2]} />
        </linearGradient>
        <linearGradient id="wd1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={W.d1[0]} /><stop offset="1" stopColor={W.d1[1]} /></linearGradient>
        <linearGradient id="wd2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={W.d2[0]} /><stop offset="1" stopColor={W.d2[1]} /></linearGradient>
        <linearGradient id="wd3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={W.d3[0]} /><stop offset="1" stopColor={W.d3[1]} /></linearGradient>
      </defs>
      <rect width={4000} height={2700} fill="url(#wsky)" />
      {W.stars && stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#cfe0ff" opacity={s.o} />)}
      <path d="M0 1500 Q500 1180 1000 1420 T2000 1380 T3000 1300 T4000 1460 L4000 2700 L0 2700Z" fill="url(#wd1)" />
      <path d="M0 1500 Q500 1180 1000 1420 T2000 1380 T3000 1300 T4000 1460" stroke={W.rim[0]} strokeOpacity={0.3} strokeWidth={5} fill="none" />
      <path d="M0 1800 Q700 1500 1400 1760 T2800 1700 T4000 1800 L4000 2700 L0 2700Z" fill="url(#wd2)" />
      <path d="M0 1800 Q700 1500 1400 1760 T2800 1700 T4000 1800" stroke={W.rim[1]} strokeOpacity={0.24} strokeWidth={5} fill="none" />
      <path d="M0 2150 Q900 1900 1800 2120 T4000 2100 L4000 2700 L0 2700Z" fill="url(#wd3)" />
      <path d="M0 2150 Q900 1900 1800 2120 T4000 2100" stroke={W.rim[2]} strokeOpacity={0.2} strokeWidth={5} fill="none" />
    </svg>
  );
};

/* ------------------------------------------------------------------ window chrome */
export const WIN_W = 1280;
export const TITLE_H = 44;
/** everything INSIDE a window (panels, sidebars, rows, icons, text) is drawn at this scale on a canvas 1/scale bigger, so the window frame keeps its size but the content looks less big (user 2026-11-26: "window sizing is perfect, but everything inside the window is a little big") */
export const INNER_SCALE = 0.9;

export const Win: React.FC<{
  cx: number; cy: number; h: number; title: string; appear: number; z?: number; dim?: number; light?: boolean; children: React.ReactNode;
  badge?: { text: string; at: number };
  /** window width in px (default 1280) - sized to the app, the camera zoom is fitted to it */
  w?: number;
  /** not the frontmost app: grey traffic lights, dimmer title (like a real macOS window that is not key) */
  inactive?: boolean;
}> = ({ cx, cy, h, title, appear, z = 0, dim = 1, light = false, children, badge, w = WIN_W, inactive = false }) => {
  const fr = useCurrentFrame();
  const p = interpolate(fr, [f(appear), f(appear) + 34], [0, 1], { ...clamp, easing: Easing.bezier(0.6, 0, 0.25, 1) }); // MEASURED element slide-up ease (Bricks reference)
  if (p <= 0) return null;
  const totalH = h + TITLE_H;
  const bp = badge ? interpolate(fr, [f(badge.at), f(badge.at) + 14], [0, 1], { ...clamp, easing: (n) => 1 - Math.pow(1 - n, 3) }) : 0;
  // macOS look: 14 px corners, unified title bar with a hairline, 13 px traffic lights, hairline ring + layered soft shadow
  const bar = light ? "linear-gradient(#ececec, #e1e1e1)" : "linear-gradient(#3b3b3d, #2f2f31)";
  return (
    <div
      style={{
        position: "absolute", left: cx - w / 2, top: cy - totalH / 2, width: w, height: totalH,
        opacity: p, transform: `translate3d(0, ${(1 - p) * 90}px, ${z}px) scale(${0.9 + 0.1 * p})`,
        filter: dim < 1 ? `brightness(${dim})` : undefined,
      }}
    >
      <div style={{ position: "absolute", inset: 0, borderRadius: 20, overflow: "hidden", background: light ? "#ffffff" : "#1e1e1e", boxShadow: inactive ? "0 30px 70px rgba(0,0,0,0.32), 0 10px 24px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.08)" : "0 50px 100px rgba(0,0,0,0.5), 0 18px 40px rgba(0,0,0,0.38), 0 0 0 1px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(255,255,255,0.10)" }}>
        <div style={{ height: TITLE_H, background: bar, display: "flex", alignItems: "center", padding: "0 18px", position: "relative", borderBottom: light ? "1px solid #cfcfd1" : "1px solid #141415" }}>
          {["#ff5f57", "#febc2e", "#28c840"].map((c) => <span key={c} style={{ width: 13, height: 13, borderRadius: 7, background: inactive ? (light ? "#cfcfd2" : "#505054") : c, marginRight: 8, boxShadow: "inset 0 0 0 0.5px rgba(0,0,0,0.28)" }} />)}
          <div style={{ position: "absolute", left: 0, right: 0, textAlign: "center", fontFamily: FONT, fontSize: 17, fontWeight: 600, color: inactive ? (light ? "#a1a1a6" : "#7c7c82") : light ? "#3a3a3c" : "#dcdce0", letterSpacing: 0.1 }}>{title}</div>
        </div>
        <div style={{ position: "relative", width: w, height: h, background: light ? "#ffffff" : "#1e1e1e", overflow: "hidden" }}><div style={{ position: "absolute", left: 0, top: 0, width: w / INNER_SCALE, height: h / INNER_SCALE, transform: `scale(${INNER_SCALE})`, transformOrigin: "0 0" }}>{children}</div></div>
      </div>
      {badge && bp > 0 && (
        <div style={{ position: "absolute", right: 26, top: -30, opacity: bp, transform: `translateY(${(1 - bp) * 14}px) scale(${0.92 + 0.08 * bp})`, transformOrigin: "90% 100%" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, background: "rgba(14,19,33,0.94)", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 16, padding: "10px 22px", fontFamily: FONT, fontWeight: 600, fontSize: 28, color: "#fff", boxShadow: "0 14px 34px rgba(0,0,0,0.5)" }}>
            <span style={{ width: 12, height: 12, borderRadius: 6, background: "#58d68d" }} />{badge.text}
          </div>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ media inside a window */
export type Rect = [number, number, number, number]; // sx, sy, sw, sh in the 1920x1080 source

export const contentH = (r: Rect) => Math.round((WIN_W * r[3]) / r[2]);

/** poster until `play` second, then real-time video (never sped up), freezing on its last frame */
export const Media: React.FC<{ rect: Rect; poster: string; src?: string; play?: number; start?: number; len?: number; loop?: boolean; noPoster?: boolean; frames?: string; nframes?: number }> = ({ rect, poster, src, play, start = 0, len = 0, loop, noPoster, frames, nframes = 0 }) => {
  const s = WIN_W / rect[2];
  const pos: React.CSSProperties = { position: "absolute", left: -rect[0] * s, top: -rect[1] * s, width: 1920 * s, height: 1080 * s };
  const vid = src ? (
    <OffthreadVideo src={staticFile(src)} startFrom={f(start)} muted style={pos} />
  ) : null;
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      {!noPoster && <Img src={staticFile(poster)} style={pos} />}
      {frames && play !== undefined && (
        <Sequence from={f(play)} durationInFrames={9999} layout="none">
          <FrameLoop dir={frames} n={nframes} style={pos} />
        </Sequence>
      )}
      {src && !frames && play !== undefined && (
        <Sequence from={f(play)} durationInFrames={9999} layout="none">
          <VideoOrFreeze len={f(len)} loop={loop}>{vid}</VideoOrFreeze>
        </Sequence>
      )}
    </div>
  );
};

/** a clip as a pre-extracted JPEG sequence (f0000.jpg ...), looped: robust under parallel rendering (OffthreadVideo raced under concurrency + motion blur) */
const FrameLoop: React.FC<{ dir: string; n: number; style: React.CSSProperties }> = ({ dir, n, style }) => {
  const fr = useCurrentFrame();
  return <Img src={staticFile(`${dir}/f${String(Math.floor(fr) % n).padStart(4, "0")}.jpg`)} style={style} />;
};

const VideoOrFreeze: React.FC<{ len: number; loop?: boolean; children: React.ReactNode }> = ({ len, loop, children }) => {
  const fr = useCurrentFrame();
  if (loop) return <Loop durationInFrames={len}>{children}</Loop>;
  if (len > 0 && fr >= len - 1) return <Freeze frame={len - 2}>{children}</Freeze>;
  return <>{children}</>;
};

/* ------------------------------------------------------------------ the world (3D camera + TRUE motion blur) */
const WorldInner: React.FC<{ children: React.ReactNode; approx?: boolean }> = ({ children, approx }) => {
  const fr = useCurrentFrame();
  const ov = getView(); // editor 3D view (orbit / pan / zoom) replaces the keyframed camera while it is on
  const c = ov ? { x: ov.x, y: ov.y, zoom: ov.zoom } : camAt(fr);
  const v = ov ? { vx: 0, vy: 0, vz: 0 } : camVel(fr);
  const P = PERSPECTIVE;
  const z = P * (1 - 1 / c.zoom);
  const lean = (n: number, k: number, lim: number) => Math.max(-lim, Math.min(lim, n * k));
  const ch = getProject()?.channels; // keyframed camera tilt / orbit / roll (degrees), added on top of the motion lean
  const sec = fr / FPS;
  const kx = ov || !ch ? 0 : evalChannel(ch["cam.rx"], sec, 0), ky = ov || !ch ? 0 : evalChannel(ch["cam.ry"], sec, 0), kz = ov || !ch ? 0 : evalChannel(ch["cam.rz"], sec, 0);
  const ry = ov ? ov.ry : lean(v.vx, 0.045, 5) + ky, rx = ov ? ov.rx : lean(-v.vy, 0.045, 4) - kx, rz = ov ? 0 : lean(v.vx, -0.008, 1.2) + kz;
  const sx = approx ? Math.min(34, Math.abs(v.vx) * 0.3 + Math.abs(v.vz) * 240) : 0;
  const sy = approx ? Math.min(34, Math.abs(v.vy) * 0.3 + Math.abs(v.vz) * 240) : 0;
  return (
    <>
      {approx && (
        <svg width={0} height={0} style={{ position: "absolute" }}>
          <filter id="mblur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={`${sx.toFixed(2)} ${sy.toFixed(2)}`} /></filter>
        </svg>
      )}
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", filter: approx && sx + sy > 0.6 ? "url(#mblur)" : undefined }}>
        <div style={{ position: "absolute", inset: 0, perspective: P, perspectiveOrigin: "960px 540px" }}>
          <div
            style={{
              position: "absolute", left: 0, top: 0, width: 1, height: 1, transformStyle: "preserve-3d", transformOrigin: `${c.x}px ${c.y}px`,
              transform: `translate3d(${960 - c.x}px, ${540 + shiftY() - c.y}px, ${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`,
            }}
          >
            {children}
          </div>
        </div>
      </div>
    </>
  );
};

/** real = sub-frame averaging (CameraMotionBlur) only while the camera moves (renders/stills); approx = cheap directional blur (Studio preview) */
export const BLUR_SAMPLES = 16; // 8 showed dashed streaks on text at peak speed
export const BLUR_SHUTTER = 180; // degrees; film standard

export const World: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const fr = useCurrentFrame();
  const v = camVel(fr);
  const moving = !getView() && (Math.hypot(v.vx, v.vy) > 5 || Math.abs(v.vz) > 0.0035);
  // Studio / live preview uses the cheap directional blur (real blur renders 16 sub-frames per frame); renders and stills use the real one
  const rendering = getRemotionEnvironment().isRendering;
  const real = rendering && getProject()?.renderBlur !== false; // the "Motion blur" switch of the editor's Render window
  if (real && moving) {
    return (
      <CameraMotionBlur shutterAngle={BLUR_SHUTTER} samples={BLUR_SAMPLES}>
        <WorldInner>{children}</WorldInner>
      </CameraMotionBlur>
    );
  }
  return <WorldInner approx={!rendering}>{children}</WorldInner>; // rendering without blur: NO blur at all; the cheap blur is for the live preview only
};
