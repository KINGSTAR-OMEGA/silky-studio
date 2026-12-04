import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { FPS } from "./cam";

/** macOS PIECES for the data-driven scene: menu bar, Dock, mouse pointer, line icons. Everything is drawn in code (no Apple assets). */
export const FONT = "'SF Pro Text', 'Segoe UI Variable Text', 'Segoe UI', system-ui, Arial, sans-serif";
export const FONT_D = "'SF Pro Display', 'Segoe UI Variable Display', 'Segoe UI', system-ui, Arial, sans-serif";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const SNAP = Easing.bezier(0.16, 1, 0.3, 1);

/* ------------------------------------------------------------------ line icons (SF-Symbols-like, 24 x 24) */
export const Icon: React.FC<{ n: string; size?: number; color?: string; sw?: number }> = ({ n, size = 22, color = "#0a84ff", sw = 1.7 }) => {
  const P: Record<string, React.ReactNode> = {
    folder: <path d="M3 8.2A2.2 2.2 0 0 1 5.2 6h3.6l1.8 2H18.8A2.2 2.2 0 0 1 21 10.2v6.6A2.2 2.2 0 0 1 18.8 19H5.2A2.2 2.2 0 0 1 3 16.8z" />,
    clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
    apps: <><path d="M12 3.5c3.2 2.4 4.8 5.6 4.8 9.2L12 16.5l-4.8-3.8c0-3.6 1.6-6.8 4.8-9.2z" /><circle cx="12" cy="9.5" r="1.4" /><path d="M7.2 14.5l-2.2 3 3.2-.6M16.8 14.5l2.2 3-3.2-.6" /></>,
    desktop: <><rect x="3" y="4.5" width="18" height="11.5" rx="2" /><path d="M9 20h6M12 16v4" /></>,
    doc: <><path d="M7 3.5h6.5L18 8v11a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1-1.5z" /><path d="M13.5 3.5V8H18" /></>,
    download: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5v8M8.5 12.5L12 16l3.5-3.5" /></>,
    lock: <><rect x="5.5" y="10.5" width="13" height="9" rx="2.2" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></>,
    search: <><circle cx="10.5" cy="10.5" r="5.8" /><path d="M15 15l4.5 4.5" /></>,
    chevL: <path d="M14.5 6l-6 6 6 6" />, chevR: <path d="M9.5 6l6 6-6 6" />,
    grid: <><rect x="4" y="4" width="6.5" height="6.5" rx="1.6" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" /></>,
    list: <path d="M8 6.5h12M8 12h12M8 17.5h12M4 6.5h.1M4 12h.1M4 17.5h.1" />,
    share: <><path d="M12 15V4M8.5 7.5L12 4l3.5 3.5" /><path d="M7 11H6a1.5 1.5 0 0 0-1.5 1.5v6A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 18 11h-1" /></>,
    wifi: <><path d="M3.5 9.5a12 12 0 0 1 17 0M6.5 12.8a7.7 7.7 0 0 1 11 0M9.5 16a3.4 3.4 0 0 1 5 0" /><circle cx="12" cy="19" r="0.9" fill={color} /></>,
    sliders: <><path d="M4 8h9M17 8h3M4 16h3M11 16h9" /><circle cx="15" cy="8" r="2" /><circle cx="9" cy="16" r="2" /></>,
    speaker: <><path d="M4 10v4h3.5L12 18V6L7.5 10z" /><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.2 6.8a7.6 7.6 0 0 1 0 10.4" /></>,
    cloud: <path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 8.6 3.9 3.9 0 0 1 17.5 18z" />,
    drive: <><rect x="3.5" y="8" width="17" height="8.5" rx="2.5" /><circle cx="17" cy="12.2" r="0.9" fill={color} stroke="none" /></>,
    tag: <><path d="M4 5.5v6l8.2 8.2a1.6 1.6 0 0 0 2.3 0l5-5a1.6 1.6 0 0 0 0-2.3L11.3 4.2H5.3A1.3 1.3 0 0 0 4 5.5z" /><circle cx="8.3" cy="8.3" r="1.3" /></>,
    ellipsis: <><circle cx="12" cy="12" r="8.5" /><path d="M8.5 12h.01M12 12h.01M15.5 12h.01" strokeWidth="2.6" /></>,
    columns: <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M9.2 4.5v15M14.8 4.5v15" /></>,
    gallery: <><rect x="3.5" y="4.5" width="17" height="10" rx="2" /><path d="M5 18.5h2.5M10.8 18.5h2.5M16.5 18.5H19" /></>,
    sidebar: <><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M9.5 4.5v15" /></>,
    tabs: <><rect x="8" y="3.5" width="12.5" height="12.5" rx="2.5" /><path d="M5.5 8v9.5a2 2 0 0 0 2 2H17" /></>,
    compose: <><path d="M12 5H6.5A2.5 2.5 0 0 0 4 7.5v10A2.5 2.5 0 0 0 6.5 20h10a2.5 2.5 0 0 0 2.5-2.5V12" /><path d="M17.5 3.5l3 3L12 15l-4 1 1-4z" /></>,
    chevD: <path d="M6 9.5l6 6 6-6" />, group: <><rect x="4" y="4.5" width="16" height="6" rx="1.8" /><rect x="4" y="13.5" width="16" height="6" rx="1.8" /></>,
    bell: <path d="M7 16.5V11a5 5 0 0 1 10 0v5.5l1.5 1.5h-13zM10 20a2 2 0 0 0 4 0" />,
    plus: <path d="M12 5v14M5 12h14" />, check: <path d="M5.5 12.5l4.2 4.2 8.8-9.4" />, record: <circle cx="12" cy="12" r="6" fill={color} stroke="none" />,
    play: <path d="M8 5.5v13l11-6.5z" fill={color} />, back: <path d="M17 6v12L8 12zM6 6v12" />, fwd: <path d="M7 6v12l9-6zM18 6v12" />,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>{P[n]}</svg>;
};

/* ------------------------------------------------------------------ mouse pointer with waypoints (content pixels of one window) */
export type CurPt = { t: number; x: number; y: number; click?: boolean };
export const Cursor: React.FC<{ pts: CurPt[] }> = ({ pts }) => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  if (!pts.length) return null;
  const first = pts[0].t, last = pts[pts.length - 1].t;
  const vis = interpolate(s, [first - 0.5, first - 0.1, last + 1.0, last + 1.5], [0, 1, 1, 0], clamp);
  if (vis <= 0.01) return null;
  let i = 0;
  while (i < pts.length - 1 && pts[i + 1].t <= s) i++;
  const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)];
  const k = b.t === a.t ? 1 : Math.min(1, Math.max(0, (s - a.t) / (b.t - a.t)));
  const e = Easing.bezier(0.45, 0, 0.25, 1)(k);
  const x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e;
  const clickAt = pts.filter((p) => p.click).map((p) => p.t);
  const press = Math.max(0, ...clickAt.map((t) => (s < t ? 1 - Math.min(1, (t - s) / 0.06) : 1 - Math.min(1, (s - t) / 0.12)))); // press-down peaks EXACTLY at the click time t (the click sound lands at t); release 0.12 s
  return (
    <svg width={34} height={40} viewBox="0 0 34 40" style={{ position: "absolute", left: x - 4, top: y - 3, opacity: vis, transform: `scale(${1 - 0.18 * press})`, transformOrigin: "4px 3px", filter: "drop-shadow(0 3px 5px rgba(0,0,0,0.45))", pointerEvents: "none", zIndex: 50 }}>
      <path d="M4 3 L4 27 L10 21.5 L14.2 31 L18.4 29.2 L14.3 20 L22.5 20 Z" fill="#fff" stroke="#000" strokeWidth={2} strokeLinejoin="round" />
    </svg>
  );
};

/* ------------------------------------------------------------------ menu bar (fixed overlay, shows the frontmost app) */
const APPLE = "M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z";
export const MenuBar: React.FC<{ focus: { t: number; app: string; win?: string }[] }> = ({ focus }) => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  let app = "Finder";
  for (const f of focus) if (s >= f.t) app = f.app;
  const menus = app === "Finder" ? ["File", "Edit", "View", "Go", "Window", "Help"] : app === "Safari" ? ["File", "Edit", "View", "History", "Bookmarks", "Window", "Help"] : ["File", "Edit", "Format", "View", "Window", "Help"];
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 26, display: "flex", alignItems: "center", padding: "0 16px", fontFamily: FONT, fontSize: 14, color: "#fff", background: "rgba(24,24,52,0.34)", backdropFilter: "blur(30px) saturate(1.6)", borderBottom: "1px solid rgba(255,255,255,0.10)", textShadow: "0 1px 2px rgba(0,0,0,0.25)" }}>
      <svg width={15} height={15} viewBox="0 0 24 24" fill="#fff" style={{ marginRight: 17 }}><path d={APPLE} /></svg>
      <span style={{ fontWeight: 700, marginRight: 18 }}>{app}</span>
      {menus.map((m) => <span key={m} style={{ marginRight: 17, opacity: 0.95 }}>{m}</span>)}
      <span style={{ flex: 1 }} />
      <div style={{ display: "flex", alignItems: "center", gap: 15 }}>
        <svg width={28} height={14} viewBox="0 0 32 16" fill="none" stroke="#fff" strokeWidth={1.4}><rect x="1" y="2" width="26" height="12" rx="3.6" opacity="0.8" /><rect x="3" y="4" width="19" height="8" rx="2" fill="#fff" stroke="none" /><path d="M29 6v4" strokeLinecap="round" opacity="0.8" /></svg>
        <Icon n="wifi" size={17} color="#fff" sw={1.8} /><Icon n="search" size={15} color="#fff" sw={2} /><Icon n="sliders" size={16} color="#fff" sw={1.9} /><Icon n="bell" size={16} color="#fff" sw={1.8} />
        <span style={{ fontWeight: 500 }}>Wed 9:41 AM</span>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ Dock */
type DockApp = { name: string; icon: React.ReactNode };
const Squircle: React.FC<{ bg: string; children?: React.ReactNode }> = ({ bg, children }) => (
  <div style={{ width: 66, height: 66, borderRadius: 16, background: bg, display: "grid", placeItems: "center", boxShadow: "0 5px 10px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.35)", overflow: "hidden", position: "relative" }}>{children}</div>
);
const DOCK: DockApp[] = [
  { name: "Finder", icon: <Squircle bg="linear-gradient(160deg,#5ec8ff,#1b6df0)"><div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "50%", background: "linear-gradient(160deg,#f2f8ff,#cfe3ff)" }} /><svg width={50} height={44} viewBox="0 0 50 44" style={{ position: "relative" }}><rect x="11" y="10" width="4" height="10" rx="2" fill="#1a3a6e" /><rect x="35" y="10" width="4" height="10" rx="2" fill="#1a3a6e" /><path d="M10 29c8 8 22 8 30 0" stroke="#1a3a6e" strokeWidth="3" fill="none" strokeLinecap="round" /></svg></Squircle> },
  { name: "Launchpad", icon: <Squircle bg="linear-gradient(160deg,#e8e8ee,#a9abb8)"><div style={{ display: "grid", gridTemplateColumns: "repeat(3, 12px)", gap: 4 }}>{["#ff453a", "#ff9f0a", "#30d158", "#0a84ff", "#bf5af2", "#ff375f", "#64d2ff", "#ffd60a", "#8e8e93"].map((c) => <span key={c} style={{ width: 12, height: 12, borderRadius: 4, background: c }} />)}</div></Squircle> },
  { name: "Claude", icon: <Squircle bg="linear-gradient(160deg,#e58a68,#c9603f)"><span style={{ fontFamily: FONT, fontSize: 40, color: "#fff", fontWeight: 700, lineHeight: 1 }}>✺</span></Squircle> },
  { name: "TextEdit", icon: <Squircle bg="linear-gradient(160deg,#ffffff,#e3e3e8)"><svg width={42} height={46} viewBox="0 0 42 46"><rect x="6" y="3" width="30" height="40" rx="4" fill="#fff" stroke="#c8c8ce" strokeWidth="1.5" /><path d="M12 14h18M12 21h18M12 28h12" stroke="#9a9aa2" strokeWidth="2.4" strokeLinecap="round" /></svg></Squircle> },
  { name: "Audio", icon: <Squircle bg="linear-gradient(160deg,#3a3a40,#111114)"><svg width={46} height={36} viewBox="0 0 46 36">{[6, 14, 22, 30, 38].map((x, i) => <rect key={x} x={x - 2} y={18 - [5, 12, 16, 9, 6][i]} width="4" height={[10, 24, 32, 18, 12][i]} rx="2" fill={["#ff9f0a", "#ff6b35", "#ff453a", "#ff6b35", "#ff9f0a"][i]} />)}</svg></Squircle> },
  { name: "Safari", icon: <Squircle bg="linear-gradient(160deg,#6fd0ff,#1a74e8)"><svg width={50} height={50} viewBox="0 0 50 50"><circle cx="25" cy="25" r="19" fill="#fff" opacity="0.95" /><path d="M25 25 L33 17 L29 29 Z" fill="#ff453a" /><path d="M25 25 L17 33 L21 21 Z" fill="#d6dae6" /></svg></Squircle> },
  { name: "Mail", icon: <Squircle bg="linear-gradient(160deg,#6fd0ff,#1a74e8)"><svg width={42} height={32} viewBox="0 0 42 32"><rect x="2" y="3" width="38" height="26" rx="5" fill="#fff" /><path d="M4 8l17 12L38 8" stroke="#1a74e8" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg></Squircle> },
  { name: "Notes", icon: <Squircle bg="linear-gradient(180deg,#ffe066 0 26%,#fffdf2 26%)"><svg width={40} height={44} viewBox="0 0 40 44"><path d="M6 20h28M6 28h28M6 36h18" stroke="#d6d1b8" strokeWidth="2.4" strokeLinecap="round" /></svg></Squircle> },
  { name: "Music", icon: <Squircle bg="linear-gradient(160deg,#ff6b81,#e0203f)"><span style={{ fontFamily: FONT, fontSize: 38, color: "#fff", lineHeight: 1 }}>♪</span></Squircle> },
  { name: "Settings", icon: <Squircle bg="linear-gradient(160deg,#c4c6d0,#7d7f8c)"><span style={{ fontFamily: FONT, fontSize: 40, color: "#fff", lineHeight: 1 }}>⚙</span></Squircle> },
];
/** Dock size: user 2026-11-26 "this big task bar, adjust the sizes to be accurate" -> icons 66 px x 0.76 = 50 px, bar ~68 px high (was 90) */
const DOCK_SCALE = 0.76;
export const Dock: React.FC<{ focus: { t: number; app: string; win?: string }[] }> = ({ focus }) => {
  const fr = useCurrentFrame();
  const s = fr / FPS;
  let active = "Finder", since = 0;
  for (const f of focus) if (s >= f.t) { active = f.app; since = f.t; }
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 8, display: "flex", justifyContent: "center", pointerEvents: "none", transform: `scale(${DOCK_SCALE})`, transformOrigin: "50% 100%" }}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 12, padding: "9px 16px 12px", borderRadius: 26, background: "rgba(255,255,255,0.20)", backdropFilter: "blur(34px) saturate(1.5)", border: "1px solid rgba(255,255,255,0.30)", boxShadow: "0 12px 40px rgba(0,0,0,0.30)" }}>
        {DOCK.map((d) => {
          const on = d.name === active;
          const p = Math.min(1, Math.max(0, (s - since) / 0.9));
          const bounce = on && s > 1 ? Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p) * 26 : 0;
          return (
            <div key={d.name} style={{ position: "relative", transform: `translateY(${-bounce}px)` }}>
              {d.icon}
              <div style={{ position: "absolute", left: "50%", bottom: -9, width: 5, height: 5, borderRadius: 3, background: "rgba(255,255,255,0.85)", transform: "translateX(-50%)" }} />
            </div>
          );
        })}
        <div style={{ width: 1.5, height: 54, background: "rgba(255,255,255,0.3)", margin: "0 4px 6px" }} />
        <Squircle bg="linear-gradient(160deg,#d6d8e0,#9a9ca8)"><svg width={36} height={42} viewBox="0 0 36 42" fill="none" stroke="#f4f4f8" strokeWidth="2.6" strokeLinecap="round"><path d="M7 11h22l-2 26H9z" fill="rgba(255,255,255,0.15)" /><path d="M5 11h26M13 11V7h10v4M14 18v14M22 18v14" /></svg></Squircle>
      </div>
    </div>
  );
};
export const _snap = SNAP;
