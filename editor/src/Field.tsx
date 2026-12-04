import React, { useRef } from "react";
import { clamp } from "./util";

type FieldProps = {
  label: string;
  value: number;
  set: (n: number) => void;
  min: number;
  max: number;
  step?: number;
  def?: number; // default: shows a reset button when different; double-click the label to reset
  unit?: string;
  digits?: number;
  hint?: string;
  mul?: number; // zoom-style steppers: "−" divides, "+" multiplies by this (e.g. 1.1) instead of adding `step`
  steppers?: boolean;
  hard?: boolean; // clamp typed numbers to min/max (default true)
};

/** one consistent control for every number: drag the LABEL to scrub (Shift = faster, Alt = finer), slider, typed value, − / + steppers, reset */
export const Field: React.FC<FieldProps> = ({ label, value, set, min, max, step = 0.01, def, unit, digits, hint, mul, steppers, hard = true }) => {
  const dg = digits ?? (step >= 1 ? 0 : step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3);
  const fit = (n: number) => { const c = hard ? clamp(n, min, max) : n; return +(Math.round(c / step) * step).toFixed(6); };
  const v0 = useRef(0);

  const scrub = (e: React.PointerEvent) => {
    e.preventDefault();
    const x0 = e.clientX; v0.current = value;
    const perPx = (max - min) / 240; // a full sweep of the range is about 240 px of mouse
    document.body.style.cursor = "ew-resize";
    const move = (ev: PointerEvent) => {
      const k = ev.shiftKey ? 5 : ev.altKey ? 0.2 : 1;
      set(fit(v0.current + (ev.clientX - x0) * perPx * k));
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); document.body.style.cursor = ""; };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const bump = (dir: 1 | -1) => set(fit(mul ? (dir > 0 ? value * mul : value / mul) : value + dir * step));
  const pct = clamp(((value - min) / (max - min)) * 100, 0, 100);
  const changed = def !== undefined && Math.abs(value - def) > step / 2;

  return (
    <div className="fld" title={hint}>
      <span className="fl" onPointerDown={scrub} onDoubleClick={() => def !== undefined && set(def)} title="Drag left / right to change · Shift = faster · Alt = finer · double-click = reset">{label}</span>
      <div className="fc">
        {steppers && <button className="st" onClick={() => bump(-1)} title={mul ? "Zoom out" : "Less"}>−</button>}
        <Range value={value} min={min} max={max} step={step} def={def} onChange={(n) => set(fit(n))} />
        {steppers && <button className="st" onClick={() => bump(1)} title={mul ? "Zoom in" : "More"}>+</button>}
        <span className="fv">
          <input type="number" value={+value.toFixed(dg)} step={step} min={hard ? min : undefined} max={hard ? max : undefined}
            onChange={(e) => { const n = parseFloat(e.target.value); if (!Number.isNaN(n)) set(fit(n)); }}
            onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); const d = (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : e.altKey ? 0.1 : 1); set(fit(value + d * step)); } }} />
          {unit && <i>{unit}</i>}
        </span>
        <button className={"rs" + (changed ? " on" : "")} onClick={() => def !== undefined && set(def)} disabled={!changed} title="Reset to default">↺</button>
      </div>
    </div>
  );
};

/** the one slider used everywhere: filled track, sharp grip thumb, optional tick at the default value */
export const Range: React.FC<{ value: number; min: number; max: number; step?: number; onChange: (n: number) => void; def?: number; className?: string; title?: string; onClick?: (e: React.MouseEvent) => void }> = ({ value, min, max, step = 0.01, onChange, def, className, title, onClick }) => {
  const pct = clamp(((value - min) / (max - min)) * 100, 0, 100);
  const d = def === undefined ? -10 : clamp(((def - min) / (max - min)) * 100, 0, 100);
  return <input className={"sl " + (className ?? "")} type="range" min={min} max={max} step={step} value={clamp(value, min, max)} title={title} onClick={onClick}
    style={{ ["--p" as string]: pct + "%", ["--d" as string]: d + "%" }} onChange={(e) => onChange(parseFloat(e.target.value))} />;
};

/** two numbers on one line (centre X / Y) */
export const Pair: React.FC<{ children: React.ReactNode }> = ({ children }) => <div className="pair">{children}</div>;
