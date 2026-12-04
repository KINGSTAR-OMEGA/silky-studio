import React from "react";
import { clamp } from "./util";

/** a draggable divider between two panels. axis "x" = vertical bar (resizes widths), "y" = horizontal bar (resizes heights).
 *  `invert` when the panel being resized sits on the far side (right panel / bottom panel). Double-click resets. */
export const Splitter: React.FC<{ axis: "x" | "y"; value: number; min: number; max: number; onChange: (v: number) => void; reset?: number; invert?: boolean }> = ({ axis, value, min, max, onChange, reset, invert }) => {
  const down = (e: React.PointerEvent) => {
    e.preventDefault();
    const p0 = axis === "x" ? e.clientX : e.clientY, v0 = value;
    document.body.style.cursor = axis === "x" ? "col-resize" : "row-resize";
    document.body.style.userSelect = "none";
    const move = (ev: PointerEvent) => {
      const d = (axis === "x" ? ev.clientX : ev.clientY) - p0;
      onChange(clamp(v0 + (invert ? -d : d), min, max));
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); document.body.style.cursor = ""; document.body.style.userSelect = ""; };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  return <div className={"split " + axis} onPointerDown={down} onDoubleClick={() => reset !== undefined && onChange(reset)} title="Drag to resize · double-click to reset" />;
};
