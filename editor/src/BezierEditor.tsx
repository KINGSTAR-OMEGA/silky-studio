import React, { useRef } from "react";
import { EASE_PRESETS, bezier, type Ease } from "../../src/v3/project";
import { clamp } from "./util";

const W = 168, H = 150, PX = 14, PY = 26; // plot area padding; y range -0.6 .. 1.6 so overshoot is visible
const Y0 = -0.6, Y1 = 1.6;
const sx = (x: number) => PX + x * (W - 2 * PX);
const sy = (y: number) => PY + (1 - (y - Y0) / (Y1 - Y0)) * (H - 2 * PY);

/** the classic cubic-bezier easing editor: drag the two handles, or pick a preset */
export const BezierEditor: React.FC<{ value: Ease; onChange: (e: Ease) => void; onReset?: () => void }> = ({ value, onChange, onReset }) => {
  const svg = useRef<SVGSVGElement>(null);
  const [x1, y1, x2, y2] = value;
  const f = bezier(value);
  const path = Array.from({ length: 41 }, (_, i) => { const p = i / 40; return `${i ? "L" : "M"}${sx(p).toFixed(1)} ${sy(f(p)).toFixed(1)}`; }).join(" ");

  const drag = (which: 0 | 1) => (e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    const move = (ev: PointerEvent) => {
      const r = svg.current!.getBoundingClientRect();
      const px = ((ev.clientX - r.left) / r.width) * W, py = ((ev.clientY - r.top) / r.height) * H;
      const x = clamp((px - PX) / (W - 2 * PX), 0, 1);
      const y = clamp(Y0 + (1 - (py - PY) / (H - 2 * PY)) * (Y1 - Y0), Y0, Y1);
      const nx = +x.toFixed(2), ny = +y.toFixed(2);
      onChange(which === 0 ? [nx, ny, x2, y2] : [x1, y1, nx, ny]);
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };

  return (
    <div className="bez">
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: 220, touchAction: "none" }}>
        <rect x={sx(0)} y={sy(1)} width={sx(1) - sx(0)} height={sy(0) - sy(1)} fill="#12151c" stroke="#2c3140" />
        <line x1={sx(0)} y1={sy(0)} x2={sx(1)} y2={sy(1)} stroke="#2c3140" strokeDasharray="3 3" />
        <line x1={sx(0)} y1={sy(0)} x2={sx(x1)} y2={sy(y1)} stroke="#5b8def" strokeWidth={1.3} />
        <line x1={sx(1)} y1={sy(1)} x2={sx(x2)} y2={sy(y2)} stroke="#ff8a4c" strokeWidth={1.3} />
        <path d={path} fill="none" stroke="#e6e9f2" strokeWidth={2.2} />
        <circle cx={sx(x1)} cy={sy(y1)} r={6} fill="#5b8def" stroke="#fff" strokeWidth={1.4} style={{ cursor: "grab" }} onPointerDown={drag(0)} />
        <circle cx={sx(x2)} cy={sy(y2)} r={6} fill="#ff8a4c" stroke="#fff" strokeWidth={1.4} style={{ cursor: "grab" }} onPointerDown={drag(1)} />
        <text x={sx(0)} y={H - 6} fontSize={9} fill="#8b93a8">start</text>
        <text x={sx(1)} y={H - 6} fontSize={9} fill="#8b93a8" textAnchor="end">end</text>
        <text x={PX} y={12} fontSize={9} fill="#8b93a8">slow ← speed → fast</text>
      </svg>
      <div className="presets">
        {EASE_PRESETS.map((p) => <button key={p.name} className={"chip" + (p.e.join() === value.join() ? " on" : "")} onClick={() => onChange([...p.e] as Ease)}>{p.name}</button>)}
        {onReset && <button className="chip" onClick={onReset} title="Back to the default for this move">Reset</button>}
      </div>
      <small className="val">cubic-bezier({value.map((v) => v.toFixed(2)).join(", ")})</small>
    </div>
  );
};
