import React, { useRef } from "react";
import { applyProjectToWorld, camAt } from "../../src/v3/cam";
import { setProjectRuntime } from "../../src/v3/project";
import { mutate, setState, useStore, usePlayhead } from "./store";
import { activeAt } from "./util";
import { clamp } from "./util";

const DX0 = -800, DX1 = 3600, DY0 = -560, DY1 = 2500; // default world extent shown on the map (grows with the board)
const WW = 1280, HH = 800; // a window on the map (width x about height incl. title bar)

/** top-down map of the board: drag windows to rearrange them; the blue frame is what the camera sees right now */
export const MiniMap: React.FC = () => {
  const project = useStore((s) => s.project);
  const sel = useStore((s) => s.sel);
  const view = useStore((s) => s.view);
  const snap = useStore((s) => s.snap);
  const { frame } = usePlayhead(12);
  const svg = useRef<SVGSVGElement>(null);
  const xs = project.windows.map((w) => w.x), ys = project.windows.map((w) => w.y);
  const X0 = Math.min(DX0, Math.min(...xs) - 900), X1 = Math.max(DX1, Math.max(...xs) + 900), Y0 = Math.min(DY0, Math.min(...ys) - 800), Y1 = Math.max(DY1, Math.max(...ys) + 800);
  setProjectRuntime(project); applyProjectToWorld();
  const showActive = useStore((s) => s.showActive);
  const A = showActive ? activeAt(project, frame / project.fps) : null;
  const cam = view.on ? { x: view.x, y: view.y, zoom: view.zoom } : camAt(frame);

  const toWorld = (cx: number, cy: number) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: X0 + ((cx - r.left) / r.width) * (X1 - X0), y: Y0 + ((cy - r.top) / r.height) * (Y1 - Y0) };
  };
  const g = (v: number) => (snap ? Math.round(v / 50) * 50 : Math.round(v));

  const down = (e: React.PointerEvent, key: string) => {
    e.stopPropagation(); e.preventDefault();
    setState({ sel: { kind: "window", id: key } });
    const w = project.windows.find((q) => q.key === key)!;
    const p0 = toWorld(e.clientX, e.clientY);
    const x0 = w.x, y0 = w.y;
    const move = (ev: PointerEvent) => {
      const p = toWorld(ev.clientX, ev.clientY);
      mutate((pr) => { const t = pr.windows.find((q) => q.key === key); if (t) { t.x = g(clamp(x0 + p.x - p0.x, X0 + 200, X1 - 200)); t.y = g(clamp(y0 + p.y - p0.y, Y0 + 200, Y1 - 200)); } }, "map:" + key);
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };

  const vw = 1920 / cam.zoom, vh = 1080 / cam.zoom;
  return (
    <div className="panel map">
      <div className="ph">Board map <small>drag windows · blue = camera view</small></div>
      <svg ref={svg} viewBox={`${X0} ${Y0} ${X1 - X0} ${Y1 - Y0}`} onPointerDown={() => setState({ sel: null })}>
        <rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill="#10131a" />
        {project.windows.map((w) => {
          const on = sel?.kind === "window" && sel.id === w.key;
          const hot = !!A?.windows.some((x) => x.w.key === w.key);
          return (
            <g key={w.key} onPointerDown={(e) => down(e, w.key)} style={{ cursor: "grab" }}>
              <rect x={w.x - (w.w ?? WW) / 2} y={w.y - ((w.h ?? 720) + 44) / 2} width={w.w ?? WW} height={(w.h ?? 720) + 44} rx={50} fill={w.light ? "#d9dbe3" : "#2a3350"} stroke={hot ? "#ffd166" : on ? "#4f8cff" : "#46517a"} strokeWidth={hot ? 34 : on ? 26 : 12} opacity={0.5 + Math.min(0.5, (w.z + 60) / 140)} />
              <text x={w.x} y={w.y + 30} fontSize={150} textAnchor="middle" fill={w.light ? "#333" : "#cfd8f5"} style={{ pointerEvents: "none" }}>{w.label}</text>
              <text x={w.x} y={w.y + 200} fontSize={100} textAnchor="middle" fill={w.light ? "#555" : "#8b97c2"} style={{ pointerEvents: "none" }}>depth {w.z}</text>
            </g>
          );
        })}
        <rect x={cam.x - vw / 2} y={cam.y - vh / 2} width={vw} height={vh} fill="#4f8cff22" stroke="#4f8cff" strokeWidth={28} rx={40} style={{ pointerEvents: "none" }} />
        <circle cx={cam.x} cy={cam.y} r={44} fill="#4f8cff" style={{ pointerEvents: "none" }} />
      </svg>
    </div>
  );
};
