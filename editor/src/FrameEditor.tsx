import React, { useRef } from "react";
import { OVERVIEW, shiftY, camAt, poseOfWindow, startPose } from "../../src/v3/cam";
import { applyProjectToWorld } from "../../src/v3/cam";
import { setProjectRuntime, type MoveSpec, type Pose } from "../../src/v3/project";
import { LAYOUT_DEFAULT, mutate, newGesture, setLayout, setState, useStore, usePlayhead } from "./store";
import { Splitter } from "./Splitter";
import { activeAt } from "./util";
import { clamp } from "./util";

/** the camera frame of a pose as a rectangle in WORLD units: what the 1920x1080 picture captures there */
const rectOf = (p: Pose) => ({ cx: p.x, cy: p.y - shiftY(), w: 1920 / p.zoom, h: 1080 / p.zoom });
const poseFromRect = (cx: number, cy: number, zoom: number): Pose => ({ x: Math.round(cx), y: Math.round(cy + shiftY()), zoom: +zoom.toFixed(3) });

const targetPose = (m: MoveSpec): Pose => (m.target === "overview" || !m.target ? OVERVIEW : typeof m.target === "string" ? poseOfWindow(m.target) : m.target);

/** FRAME EDITOR: see the whole board flat, and drag the blue rectangle to decide what the camera captures at the END of a glide.
 *  Drag inside = move, drag a corner = zoom (the opposite corner stays put), wheel = zoom. No 3D orbit involved, nothing else can shift. */
export const FrameEditor: React.FC<{ stage: React.RefObject<HTMLDivElement | null> }> = ({ stage }) => {
  const project = useStore((s) => s.project);
  const sel = useStore((s) => s.sel);
  const view = useStore((s) => s.view);
  const { frame } = usePlayhead(15);
  setProjectRuntime(project); applyProjectToWorld();

  const gos = project.moves.filter((m) => m.kind === "go").sort((a, b) => a.a - b.a);
  const selMove = sel?.kind === "move" ? gos.find((m) => m.id === sel.id) : undefined;
  const vz = view.zoom;
  const toX = (wx: number) => 960 + (wx - view.x) * vz;
  const toY = (wy: number) => 540 + (wy - view.y + shiftY()) * vz;
  const svg = useRef<SVGSVGElement>(null);
  const k = () => 1920 / (stage.current?.getBoundingClientRect().width || 1920); // screen px -> composition px

  const setTarget = (id: string, pose: Pose, key: string) => mutate((p) => { const m = p.moves.find((q) => q.id === id); if (m) m.target = pose; }, key);

  const startMove = (e: React.PointerEvent) => {
    if (!selMove) return;
    e.preventDefault(); e.stopPropagation();
    const g = newGesture(); const p0 = targetPose(selMove); const x0 = e.clientX, y0 = e.clientY;
    const move = (ev: PointerEvent) => {
      const dx = ((ev.clientX - x0) * k()) / vz, dy = ((ev.clientY - y0) * k()) / vz;
      setTarget(selMove.id, { x: Math.round(p0.x + dx), y: Math.round(p0.y + dy), zoom: p0.zoom }, g);
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };

  const startResize = (sx: number, sy: number) => (e: React.PointerEvent) => {
    if (!selMove) return;
    e.preventDefault(); e.stopPropagation();
    const g = newGesture(); const r0 = rectOf(targetPose(selMove));
    const fixed = { x: r0.cx - (sx * r0.w) / 2, y: r0.cy - (sy * r0.h) / 2 };
    const move = (ev: PointerEvent) => {
      const bb = svg.current!.getBoundingClientRect();
      const px = ((ev.clientX - bb.left) / bb.width) * 1920, py = ((ev.clientY - bb.top) / bb.height) * 1080;
      const wx = view.x + (px - 960) / vz, wy = view.y + (py - 540) / vz - shiftY();
      const dxw = (wx - fixed.x) * sx, dyw = (wy - fixed.y) * sy; // how far the dragged corner is from the fixed one, on its own side
      let w = Math.max(dxw, (dyw * 16) / 9);
      w = clamp(w, 1920 / 2.5, 1920 / 0.2);
      const h = (w * 9) / 16;
      setTarget(selMove.id, poseFromRect(fixed.x + (sx * w) / 2, fixed.y + (sy * h) / 2, 1920 / w), g);
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };

  let wheelG = "", wheelAt = 0;
  const onWheel = (e: React.WheelEvent) => {
    if (!selMove) return;
    const now = performance.now(); if (now - wheelAt > 500) wheelG = newGesture(); wheelAt = now;
    const p = targetPose(selMove); const r = rectOf(p);
    const z = clamp(p.zoom * Math.exp(-e.deltaY * 0.001), 0.2, 2.5);
    setTarget(selMove.id, poseFromRect(r.cx, r.cy, z), wheelG);
  };

  const hover = useStore((s) => s.hoverMove);
  const showActive = useStore((s) => s.showActive);
  const A = showActive ? activeAt(project, frame / project.fps) : null;
  const live = camAt(frame);
  const drawRect = (p: Pose, cls: string, opts?: { dash?: boolean; label?: string; onClick?: () => void; handles?: boolean; drag?: boolean }) => {
    const r = rectOf(p);
    const x = toX(r.cx - r.w / 2), y = toY(r.cy - r.h / 2), w = r.w * vz, h = r.h * vz;
    return (
      <g key={cls + (opts?.label ?? "")}>
        <rect x={x} y={y} width={w} height={h} className={cls} strokeDasharray={opts?.dash ? "14 8" : undefined}
          style={{ cursor: opts?.drag ? "move" : opts?.onClick ? "pointer" : "default", pointerEvents: opts?.drag || opts?.onClick ? "all" : "none" }}
          onPointerDown={opts?.drag ? startMove : opts?.onClick ? (e) => { e.stopPropagation(); opts.onClick!(); } : undefined} />
        {opts?.label && <text x={x + 10} y={y + 26} className="fe-lab" style={{ pointerEvents: "none" }}>{opts.label}</text>}
        {opts?.handles && ([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sy]) => (
          <rect key={sx + "," + sy} x={x + (sx > 0 ? w : 0) - 9} y={y + (sy > 0 ? h : 0) - 9} width={18} height={18} className="fe-h" style={{ cursor: sx * sy > 0 ? "nwse-resize" : "nesw-resize" }} onPointerDown={startResize(sx, sy)} />
        ))}
      </g>
    );
  };

  const prev = selMove ? (() => { const i = gos.findIndex((g) => g.id === selMove.id); return i > 0 ? targetPose(gos[i - 1]) : startPose(); })() : null;

  return (
    <svg ref={svg} className="fe" viewBox="0 0 1920 1080" preserveAspectRatio="none" onWheel={onWheel}>
      {gos.map((m, i) => (m.id === selMove?.id ? null : drawRect(targetPose(m), "fe-other" + (hover === m.id ? " hov" : "") + (A ? (A.moves.some((x) => x.m.id === m.id) ? " act" : " dim") : ""), { label: `${i + 1}  ${m.name?.replace(/^-?>\s*/, "") ?? m.id}`, })))}
      {prev && selMove && drawRect(prev, "fe-prev", { dash: true, label: "starts here" })}
      {selMove && drawRect(targetPose(selMove), "fe-sel", { label: `${gos.findIndex((g) => g.id === selMove.id) + 1}  ${selMove.name?.replace(/^-?>\s*/, "") ?? "glide"}  (ends here)`, drag: true, handles: true })}
      {(!selMove || A) && drawRect(live, "fe-live", { label: "camera now" })}
      {A && A.windows.map(({ w }) => <g key={w.key} style={{ pointerEvents: "none" }}><rect x={toX(w.x - 640)} y={toY(w.y - 400)} width={1280 * vz} height={800 * vz} className="fe-win" /><text x={toX(w.x - 630)} y={toY(w.y - 400) + 28} className="fe-lab">sliding in: {w.label}</text></g>)}
    </svg>
  );
};

/** FRAMES LIST: every camera glide in time order, each with its own Edit button. Only the frame being edited can be dragged; all others are locked, so stacked frames can never be grabbed by mistake. */
export const FramesList: React.FC = () => {
  const project = useStore((s) => s.project);
  const sel = useStore((s) => s.sel);
  const gos = project.moves.filter((m) => m.kind === "go").sort((a, b) => a.a - b.a);
  const editing = sel?.kind === "move" ? sel.id : null;
  const L = useStore((s) => s.layout);
  const showActive = useStore((s) => s.showActive);
  const { frame } = usePlayhead(8);
  const A = showActive ? activeAt(project, frame / project.fps) : null; // Show active ON: the glide(s) playing at the playhead light up in the list too
  const prog = (id: string) => A?.moves.find((x) => x.m.id === id)?.p;
  return (
    <aside className="frames" style={{ width: L.frames }}>
      <div className="fsplit"><Splitter axis="x" invert value={L.frames} min={190} max={560} reset={LAYOUT_DEFAULT.frames} onChange={(v) => setLayout({ frames: v })} /></div>
      <div className="fh"><b>Frames</b><small>{gos.length}</small>{A && <small className="actnote">{A.moves.some((x) => x.m.kind === "go") ? "◉ playing now is lit" : "◉ camera resting"}</small>}<span className="sp" />{editing && <button className="chip" onClick={() => setState({ sel: null })} title="Stop editing (nothing is selected)">Done</button>}</div>
      <div className="frlist">
        {gos.map((m, i) => {
          const pose = targetPose(m); const on = editing === m.id;
          return (
            <div key={m.id} className={"fr" + (on ? " on" : "") + (A ? (prog(m.id) !== undefined ? " act" : " dim") : "")} onMouseEnter={() => setState({ hoverMove: m.id })} onMouseLeave={() => setState({ hoverMove: null })}>
              <span className="n">{i + 1}</span>
              <div className="nm"><b>{m.name?.replace(/^-?>\s*/, "") || (typeof m.target === "string" ? m.target : "Custom view")}</b><small>{m.a.toFixed(1)}–{m.b.toFixed(1)} s · zoom {pose.zoom.toFixed(2)}×{prog(m.id) !== undefined && <em> · now {Math.round((prog(m.id) ?? 0) * 100)} %</em>}</small></div>
              <button className={"fe-btn" + (on ? " on" : "")} onClick={() => setState({ sel: on ? null : { kind: "move", id: m.id }, inspTab: "edit" })}>{on ? "● Editing" : "✎ Edit"}</button>
            </div>
          );
        })}
        {gos.length === 0 && <p className="hint" style={{ padding: 10 }}>No camera glides yet. Press “+ New glide here”.</p>}
      </div>
      <p className="hint fnote">{editing ? "Only the blue frame can be dragged. All other frames are locked." : "Pick a frame to edit. Nothing can be moved until you do."}</p>
    </aside>
  );
};

export const frameHint = (hasSel: boolean): string => hasSel ? "Drag the blue frame to move it · drag a corner or use the wheel to zoom · Ctrl+Z undoes" : "Press ✎ Edit on a frame in the list (or click a glide on the timeline) to edit what the camera captures at the end of that glide";
