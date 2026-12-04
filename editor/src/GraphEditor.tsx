import React, { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_EASE, EASE_PRESETS, bezier, evalChannel, type Ease, type Key } from "../../src/v3/project";
import { ALL_CHANNELS, LAYOUT_DEFAULT, addKey, channelMeta, clearChannel, deleteKey, getState, seek, setKey, setLayout, setState, useStore, usePlayhead } from "./store";
import { clamp } from "./util";
import { Splitter } from "./Splitter";

const ML = 52, MR = 16, MT = 12, MB = 24;

/** After-Effects-style graph editor: pick a channel, drag keys, drag the two bezier handles of a segment to shape the speed */
export const GraphEditor: React.FC = () => {
  const project = useStore((s) => s.project);
  const chan = useStore((s) => s.chan);
  const gside = useStore((s) => s.layout.gside);
  const selKey = useStore((s) => s.selKey);
  const { frame } = usePlayhead(15);
  const fps = project.fps, dur = project.duration;
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 600, h: 240 });
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<{ t0: number; t1: number; v0: number; v1: number } | null>(null);

  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const chans = project.channels ?? {};
  const have = Object.keys(chans);
  const meta = chan ? channelMeta(chan, project) : null;
  const keys: Key[] = chan ? chans[chan] ?? [] : [];

  // auto-fit the value range around the keys whenever the channel or its key count changes
  const fit = useMemo(() => {
    let lo = keys.length ? Math.min(...keys.map((k) => k.v)) : -1, hi = keys.length ? Math.max(...keys.map((k) => k.v)) : 1;
    if (meta && meta.unit === "°") { lo = Math.min(lo, -5); hi = Math.max(hi, 5); }
    if (hi - lo < 1e-6) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.3;
    return { t0: 0, t1: dur, v0: lo - pad, v1: hi + pad };
  }, [chan, keys.length, dur]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setView(null), [chan, keys.length]);
  const vw = view ?? fit;

  const W = size.w, H = size.h;
  const pw = Math.max(50, W - ML - MR), ph = Math.max(40, H - MT - MB);
  const tx = (t: number) => ML + ((t - vw.t0) / (vw.t1 - vw.t0)) * pw;
  const ty = (v: number) => MT + (1 - (v - vw.v0) / (vw.v1 - vw.v0)) * ph;
  const fromX = (x: number) => vw.t0 + ((x - ML) / pw) * (vw.t1 - vw.t0);
  const fromY = (y: number) => vw.v0 + (1 - (y - MT) / ph) * (vw.v1 - vw.v0);
  const local = (e: { clientX: number; clientY: number }) => { const r = box.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  const dragKey = (i: number) => (e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (!chan) return;
    setState({ selKey: i });
    const move = (ev: PointerEvent) => {
      const p = local(ev); const ks = getKeys();
      const lo = i > 0 ? ks[i - 1].t + 0.03 : 0, hi = i < ks.length - 1 ? ks[i + 1].t - 0.03 : dur;
      setKey(chan, i, { t: +clamp(fromX(p.x), lo, hi).toFixed(3), v: +fromY(p.y).toFixed(3) });
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const getKeys = (): Key[] => (chan ? getState().project.channels?.[chan] ?? [] : []);

  const dragHandle = (i: number, which: 0 | 1) => (e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (!chan) return;
    const move = (ev: PointerEvent) => {
      const ks = getKeys(); const a = ks[i], b = ks[i + 1]; if (!a || !b) return;
      const p = local(ev); const dt = b.t - a.t, dv = b.v - a.v;
      if (Math.abs(dv) < 1e-6) return;
      const x = +clamp((fromX(p.x) - a.t) / dt, 0, 1).toFixed(2), y = +clamp((fromY(p.y) - a.v) / dv, -0.8, 1.8).toFixed(2);
      const cur = a.ease ?? DEFAULT_EASE;
      setKey(chan, i, { ease: (which === 0 ? [x, y, cur[2], cur[3]] : [cur[0], cur[1], x, y]) as Ease });
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };

  const onDouble = (e: React.MouseEvent) => {
    if (!chan) return;
    const p = local(e); if (p.x < ML) return;
    addKey(chan, fromX(p.x));
  };
  const onRuler = (e: React.PointerEvent) => {
    const set = (ev: { clientX: number; clientY: number }) => seek(clamp(fromX(local(ev).x), 0, dur) * fps);
    set(e);
    const move = (ev: PointerEvent) => set(ev);
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const onWheel = (e: React.WheelEvent) => {
    const p = local(e); const t = fromX(p.x);
    const k = Math.exp(e.deltaY * 0.0015);
    if (e.shiftKey) { const v = fromY(p.y); setView({ ...vw, v0: v - (v - vw.v0) * k, v1: v + (vw.v1 - v) * k }); }
    else { setView({ ...vw, t0: Math.max(0, t - (t - vw.t0) * k), t1: Math.min(dur, t + (vw.t1 - t) * k) }); }
  };

  // paths
  const curve = useMemo(() => {
    if (!chan || keys.length === 0) return "";
    const pts: string[] = [];
    const first = keys[0], last = keys[keys.length - 1];
    pts.push(`M${tx(0)} ${ty(first.v)}`, `L${tx(first.t)} ${ty(first.v)}`);
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i], b = keys[i + 1]; const f = bezier(a.ease ?? DEFAULT_EASE);
      for (let s = 1; s <= 28; s++) { const p = s / 28; pts.push(`L${tx(a.t + (b.t - a.t) * p).toFixed(1)} ${ty(a.v + (b.v - a.v) * f(p)).toFixed(1)}`); }
    }
    pts.push(`L${tx(dur)} ${ty(last.v)}`);
    return pts.join(" ");
  }, [chan, keys, vw, size]); // eslint-disable-line react-hooks/exhaustive-deps

  const grid = useMemo(() => {
    const out: { y: number; label: string }[] = [];
    const n = 5;
    for (let i = 0; i <= n; i++) { const v = vw.v0 + ((vw.v1 - vw.v0) * i) / n; out.push({ y: ty(v), label: Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1) }); }
    return out;
  }, [vw, size]); // eslint-disable-line react-hooks/exhaustive-deps
  const span = vw.t1 - vw.t0, step = span > 40 ? 5 : span > 18 ? 2 : span > 8 ? 1 : 0.5;
  const ticks: number[] = []; for (let t = Math.ceil(vw.t0 / step) * step; t <= vw.t1 + 1e-6; t += step) ticks.push(+t.toFixed(2));

  const selK = selKey !== null ? keys[selKey] : undefined;
  const segI = selKey === null ? null : selKey < keys.length - 1 ? selKey : keys.length > 1 ? selKey - 1 : null; // segment whose ease the presets edit
  const applyEase = (e: Ease) => { if (chan && segI !== null) setKey(chan, segI, { ease: [...e] as Ease }, false); };
  const curVal = chan ? evalChannel(keys, frame / fps, meta?.def ?? 0) : 0;
  const handleSegs = selKey === null ? [] : [selKey - 1, selKey].filter((i) => i >= 0 && i < keys.length - 1);

  return (
    <div className="graph" style={{ gridTemplateColumns: `${gside}px 5px minmax(0, 1fr)` }}>
      <div className="g-side">
        <div className="g-h">Animated properties</div>
        <div className="g-list">
          {have.length === 0 && <p className="hint">Nothing is animated yet. Add a property below, or use <b>◆ Key tilt here</b> in the 3D view.</p>}
          {have.map((id) => { const m = channelMeta(id, project); return (
            <div key={id} className={"g-chan" + (id === chan ? " on" : "")} onClick={() => setState({ chan: id, selKey: null })}>
              <i style={{ background: m.color }} /><div className="nm"><b>{m.label}</b><small>{m.group} · {chans[id].length} keys</small></div>
            </div>); })}
        </div>
        <div className="g-add">
          {adding ? (
            <div className="g-menu">
              {ALL_CHANNELS(project).every((id) => chans[id]) && <p className="hint">Everything that can be animated in this video is already in the list.</p>}
              {["Camera", "Music", "Windows"].filter((g) => ALL_CHANNELS(project).some((id) => channelMeta(id, project).group === g && !chans[id])).map((g) => (
                <div key={g}><div className="sub">{g}</div>
                  {ALL_CHANNELS(project).filter((id) => channelMeta(id, project).group === g && !chans[id]).map((id) => (
                    <button key={id} onClick={() => { setAdding(false); addKey(id, frame / fps); }}>{channelMeta(id, project).label}</button>))}
                </div>))}
              <button className="x" onClick={() => setAdding(false)}>Close</button>
            </div>
          ) : <button className="chip" onClick={() => setAdding(true)}>+ Animate a property…</button>}
        </div>
      </div>

      <Splitter axis="x" value={gside} min={120} max={420} reset={LAYOUT_DEFAULT.gside} onChange={(v) => setLayout({ gside: v })} />
      <div className="g-main">
        <div className="g-bar">
          {meta ? <><i className="dot" style={{ background: meta.color }} /><b>{meta.group} · {meta.label}</b><span className="val">now {curVal.toFixed(1)} {meta.unit}</span></> : <b>Graph editor</b>}
          <span className="sp" />
          {chan && <>
            <button className="chip" onClick={() => addKey(chan, frame / fps)} title="Add a key at the playhead with the current value">◆ Key at playhead</button>
            <button className="chip" disabled={selKey === null} onClick={() => chan && selKey !== null && deleteKey(chan, selKey)}>Delete key</button>
            <button className="chip" onClick={() => setView(null)} title="Fit the view to the curve">Fit</button>
            <button className="chip danger" onClick={() => { if (chan && confirm("Remove all keys of this property?")) clearChannel(chan); }}>Remove property</button>
          </>}
        </div>
        <div className="g-plot" ref={box} onWheel={onWheel} onDoubleClick={onDouble} onPointerDown={() => setState({ selKey: null })}>
          <svg width={W} height={H} style={{ display: "block" }}>
            <rect x={ML} y={MT} width={pw} height={ph} fill="#12151c" />
            {grid.map((g, i) => <g key={i}><line x1={ML} x2={ML + pw} y1={g.y} y2={g.y} stroke="#222735" /><text x={ML - 6} y={g.y + 3} fontSize={10} fill="#8b93a8" textAnchor="end">{g.label}</text></g>)}
            {ticks.map((t) => <g key={t}><line x1={tx(t)} x2={tx(t)} y1={MT} y2={MT + ph} stroke="#1d212c" /><text x={tx(t)} y={H - 8} fontSize={10} fill="#8b93a8" textAnchor="middle">{t}s</text></g>)}
            <rect x={ML} y={H - MB} width={pw} height={MB} fill="transparent" style={{ cursor: "ew-resize" }} onPointerDown={(e) => { e.stopPropagation(); onRuler(e); }} />
            {!chan && <text x={ML + pw / 2} y={MT + ph / 2} fill="#6b7389" textAnchor="middle" fontSize={13}>Pick a property on the left (or add one) to see its curve</text>}
            {chan && keys.length === 0 && <text x={ML + pw / 2} y={MT + ph / 2} fill="#6b7389" textAnchor="middle" fontSize={13}>No keys yet: double-click here to add one</text>}
            {chan && <path d={curve} fill="none" stroke={meta?.color} strokeWidth={2.2} />}
            {handleSegs.map((i) => {
              const a = keys[i], b = keys[i + 1]; const e = a.ease ?? DEFAULT_EASE;
              const p1 = { x: tx(a.t + e[0] * (b.t - a.t)), y: ty(a.v + e[1] * (b.v - a.v)) }, p2 = { x: tx(a.t + e[2] * (b.t - a.t)), y: ty(a.v + e[3] * (b.v - a.v)) };
              return (
                <g key={i}>
                  <line x1={tx(a.t)} y1={ty(a.v)} x2={p1.x} y2={p1.y} stroke="#5b8def" /><line x1={tx(b.t)} y1={ty(b.v)} x2={p2.x} y2={p2.y} stroke="#ff8a4c" />
                  <circle cx={p1.x} cy={p1.y} r={5.5} fill="#5b8def" stroke="#fff" style={{ cursor: "grab" }} onPointerDown={dragHandle(i, 0)} />
                  <circle cx={p2.x} cy={p2.y} r={5.5} fill="#ff8a4c" stroke="#fff" style={{ cursor: "grab" }} onPointerDown={dragHandle(i, 1)} />
                </g>);
            })}
            {keys.map((k, i) => <rect key={i} x={tx(k.t) - 6} y={ty(k.v) - 6} width={12} height={12} transform={`rotate(45 ${tx(k.t)} ${ty(k.v)})`} rx={2}
              fill={i === selKey ? "#fff" : meta?.color} stroke={i === selKey ? meta?.color : "#0b0d12"} strokeWidth={2} style={{ cursor: "grab" }} onPointerDown={dragKey(i)} />)}
            <line x1={tx(frame / fps)} x2={tx(frame / fps)} y1={MT} y2={MT + ph} stroke="#ff5a5f" strokeWidth={1.5} pointerEvents="none" />
          </svg>
        </div>
        <div className="g-foot">
          {selK && chan ? (
            <>
              <span>Key {selKey! + 1}/{keys.length}: <b>{selK.t.toFixed(2)} s</b> · value <b>{selK.v.toFixed(2)} {meta?.unit}</b></span>
              <span className="sp" />
              <span className="dimtxt">{segI !== null ? "Ease of the segment →" : ""}</span>
              {segI !== null && EASE_PRESETS.map((p) => <button key={p.name} className={"chip" + ((keys[segI].ease ?? DEFAULT_EASE).join() === p.e.join() ? " on" : "")} onClick={() => applyEase(p.e)}>{p.name}</button>)}
            </>
          ) : <span className="dimtxt">Double-click to add a key · drag a ◆ to change time and value · drag the coloured handles to shape the speed · wheel = zoom time · Shift+wheel = zoom value</span>}
        </div>
      </div>
    </div>
  );
};
