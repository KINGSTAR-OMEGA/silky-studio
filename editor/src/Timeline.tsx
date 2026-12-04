import React, { useEffect, useMemo, useRef } from "react";
import type { MoveSpec } from "../../src/v3/project";
import { groupsOf, tint, addSfx, channelMeta, getState, laneColor, mutate, openGraph, ph, seek, setState, toggleActive, useStore, usePlayhead, winColor } from "./store";
import { activeAt, clamp, fmt, usePeaks, wordsOf } from "./util";
import { Range } from "./Field";
import { importAndAdd } from "./userLib";

const HEAD_W = 136;
const makeRows = (groups: { id: string }[], video: boolean) => [
  { id: "ruler", h: 26 },
  ...(video ? [{ id: "scenes", h: 28 }, { id: "captions", h: 28 }] : [{ id: "camera", h: 40 }, { id: "windows", h: 28 }]),
  { id: "keys", h: 20 },
  { id: "voice", h: 44 },
  { id: "music", h: 44 },
  ...groups.map((g) => ({ id: "lane:" + g.id, h: 30 })),
];
const estW = (s: string) => s.length * 6.1 + 12;

const Speaker: React.FC<{ off?: boolean }> = ({ off }) => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.5 6v4h2.6L9 13V3L5.1 6H2.5z" fill="currentColor" fillOpacity={off ? 0.15 : 0.35} />
    {off ? <path d="M11.5 5.5l3 5M14.5 5.5l-3 5" /> : <><path d="M11.2 5.8a3.2 3.2 0 010 4.4" /><path d="M13 4a5.6 5.6 0 010 8" /></>}
  </svg>
);

/** big waveform for the voice / music rows */
const Wave: React.FC<{ src: string; width: number; height: number; color: string; dim?: boolean }> = ({ src, width, height, color, dim }) => {
  const pk = usePeaks(src);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c || !pk) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.max(1, Math.floor(width * dpr)); c.height = Math.floor(height * dpr);
    const g = c.getContext("2d")!; g.scale(dpr, dpr); g.clearRect(0, 0, width, height);
    g.fillStyle = color; g.globalAlpha = dim ? 0.3 : 0.95;
    const mid = height / 2; const per = pk.length / width;
    for (let x = 0; x < width; x++) {
      let m = 0; const s = Math.floor(x * per), e = Math.max(s + 1, Math.floor((x + 1) * per));
      for (let i = s; i < e && i < pk.length; i++) if (pk[i] > m) m = pk[i];
      const h = Math.max(1, Math.min(1, m * 1.15) * (height - 6));
      g.fillRect(x, mid - h / 2, 1, h);
    }
  }, [pk, width, height, color, dim]);
  return <canvas ref={ref} style={{ width, height, display: "block" }} />;
};

/** the little waveform inside a sound clip */
const ClipWave: React.FC<{ src: string; width: number; height: number; color: string }> = ({ src, width, height, color }) => {
  const pk = usePeaks(src);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c || !pk || width < 6) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.floor(width * dpr); c.height = Math.floor(height * dpr);
    const g = c.getContext("2d")!; g.scale(dpr, dpr); g.clearRect(0, 0, width, height);
    g.fillStyle = color; g.globalAlpha = 0.9;
    const per = pk.length / width; const mid = height / 2;
    let peak = 0.001; for (let i = 0; i < pk.length; i++) if (pk[i] > peak) peak = pk[i];
    for (let x = 0; x < width; x++) {
      let m = 0; const s = Math.floor(x * per), e = Math.max(s + 1, Math.floor((x + 1) * per));
      for (let i = s; i < e && i < pk.length; i++) if (pk[i] > m) m = pk[i];
      const h = Math.max(1, (m / peak) * (height - 4));
      g.fillRect(x, mid - h / 2, 1, h);
    }
  }, [pk, width, height, color]);
  return <canvas ref={ref} style={{ width, height, display: "block", position: "absolute", left: 0, top: 0 }} />;
};

/** "0:02.93 / 0:56.00": a tiny component so the clock can tick every frame without re-rendering the whole timeline */
const TimeText: React.FC<{ fps: number; dur: number }> = ({ fps, dur }) => {
  const { frame } = usePlayhead(15);
  return <span className="tl-time">{fmt(frame / fps)} <em>/ {fmt(dur)}</em></span>;
};

/** the red playhead line: the ONLY part of the timeline that re-renders every frame (also scrolls the view along while playing) */
const Playhead: React.FC<{ pps: number; hot: boolean; h: number; fps: number; scroller: React.RefObject<HTMLDivElement | null> }> = ({ pps, hot, h, fps, scroller }) => {
  const { frame, playing } = usePlayhead();
  const t = frame / fps;
  useEffect(() => {
    const sc = scroller.current; if (!sc || !playing) return;
    const x = HEAD_W + t * pps;
    if (x < sc.scrollLeft + HEAD_W || x > sc.scrollLeft + sc.clientWidth - 50) sc.scrollLeft = Math.max(0, x - HEAD_W - 120);
  }, [t, playing, pps, scroller]);
  return <div className={"playhead" + (hot ? " hot" : "")} style={{ left: t * pps, height: h }}><i /></div>;
};

export const Timeline: React.FC = () => {
  const project = useStore((s) => s.project);
  const groups = groupsOf(project);
  const pic = project.picture;
  const ROWS = makeRows(groups, !!pic);
  const rowY = (id: string) => { let y = 0; for (const r of ROWS) { if (r.id === id) return y; y += r.h; } return y; };
  const rowH = (id: string) => ROWS.find((r) => r.id === id)?.h ?? 30;
  const TOTAL_H = ROWS.reduce((a, r) => a + r.h, 0);
  const laneOf = (c: { lane: string }) => (groups.some((g) => g.id === c.lane) ? c.lane : groups[0].id); // a clip whose group no longer exists falls back to the first group
  const fillOf = (l: string) => tint(laneColor(l, project), 0.38);
  const waveOf = (l: string) => tint(laneColor(l, project), 1.4);
  const pps = useStore((s) => s.pps);
  const sel = useStore((s) => s.sel);
  const snap = useStore((s) => s.snap);
  const showActive = useStore((s) => s.showActive);
  const F = useStore((s) => s.findSrc);
  const { frame } = usePlayhead(showActive ? 8 : 0); // heavy body: only needs the time for 'Show active' (and then only 8x/s)
  const fps = project.fps, dur = project.duration;
  const scroller = useRef<HTMLDivElement>(null);
  const A = showActive ? activeAt(project, frame / fps) : null;
  const actCls = (on: boolean) => (A ? (on ? " act" : " dim") : "");
  const W = dur * pps + 60;


  const snapT = (v: number, ignore?: string): number => {
    if (!getState().snap) return v;
    const thr = 8 / pps;
    const c: number[] = [0, dur, ph.frame / fps];
    for (const s of project.audio.sfx) if (s.id !== ignore) c.push(s.t);
    for (const m of project.moves) if (m.id !== ignore) c.push(m.a, m.b);
    for (const w of wordsOf(project)) c.push(w.s);
    for (const s of pic?.scenes ?? []) c.push(s.t);
    for (const k of pic?.captions ?? []) c.push(k.t);
    let best = v, bd = thr;
    for (const x of c) { const d = Math.abs(x - v); if (d < bd) { bd = d; best = x; } }
    return best;
  };

  const drag = (e: React.PointerEvent, onMove: (dt: number) => void) => {
    e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX;
    const move = (ev: PointerEvent) => onMove((ev.clientX - x0) / pps);
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };

  const timeAt = (clientX: number) => {
    const sc = scroller.current!; const r = sc.getBoundingClientRect();
    return (clientX - r.left + sc.scrollLeft - HEAD_W) / pps;
  };

  const onRulerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    seek(clamp(timeAt(e.clientX), 0, dur) * fps);
    const move = (ev: PointerEvent) => seek(clamp(timeAt(ev.clientX), 0, dur) * fps);
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };

  const onWheel = (e: React.WheelEvent) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const sc = scroller.current!; const tt = timeAt(e.clientX);
    const np = clamp(pps * Math.exp(-e.deltaY * 0.0015), 5, 160);
    setState({ pps: np });
    requestAnimationFrame(() => { const r = sc.getBoundingClientRect(); sc.scrollLeft = HEAD_W + tt * np - (e.clientX - r.left); });
  };

  const onDrop = (e: React.DragEvent) => {
    if (e.dataTransfer.files.length) {
      e.preventDefault();
      const files = Array.from(e.dataTransfer.files).filter((f) => /\.(wav|mp3|ogg|flac|m4a|aac|aif|aiff|opus)$/i.test(f.name));
      if (files.length) importAndAdd(files, snapT(timeAt(e.clientX)));
      else setState({ importNote: "That is not a sound file (wav, mp3, ogg, flac, m4a, aac, aif, opus)." });
      return;
    }
    const id = e.dataTransfer.getData("text/silky-lib"); if (!id) return;
    e.preventDefault();
    const item = getState().library.find((l) => l.id === id); if (!item) return;
    addSfx(item, snapT(timeAt(e.clientX)));
  };

  /* ------------------------------------------------ clips */
  const sfxLane = (lane: string) => project.audio.sfx.filter((c) => laneOf(c) === lane).sort((a, b) => a.t - b.t);
  const allMuted = (lane: string) => { const l = sfxLane(lane); return l.length > 0 && l.every((c) => c.muted); };
  const winLabel = (k: string) => project.windows.find((w) => w.key === k)?.label ?? k;

  /** a clip label that spills to the right when the block is too small (like a DAW), cut off at the next clip */
  const labelFor = (text: string, width: number, nextLeft: number | null, left: number) => {
    if (estW(text) <= width) return { inside: text, outside: "", maxOut: 0 };
    const room = nextLeft === null ? 260 : nextLeft - (left + width) - 6;
    return { inside: "", outside: room > 34 ? text : "", maxOut: Math.max(0, Math.min(room, 260)) };
  };

  const sfxEls = (lane: string) => {
    const list = sfxLane(lane);
    return list.map((c, idx) => {
      const left = (c.t - c.anchor / c.rate) * pps, w = Math.max(12, (c.dur / c.rate) * pps);
      const nextLeft = idx < list.length - 1 ? (list[idx + 1].t - list[idx + 1].anchor / list[idx + 1].rate) * pps : null;
      const on = sel?.kind === "sfx" && sel.id === c.id;
      const label = c.label.replace(/\.(wav|mp3)$/i, "");
      const lb = labelFor(label, w, nextLeft, left);
      const ln = laneOf(c);
      const h = rowH("lane:" + ln) - 6;
      return (
        <div key={c.id} className={"cw" + (on ? " on" : "") + (c.muted ? " muted" : "") + (F ? (c.src === F ? " act" : " dim") : actCls(!!A?.sfx.some((x) => x.c.id === c.id)))} title={`${c.label}\nmoment ${c.t.toFixed(2)} s · ${c.lane}`}
          style={{ left, top: 3, height: h, width: w, ["--c" as string]: laneColor(ln, project) }}
          onPointerDown={(e) => {
            setState({ sel: { kind: "sfx", id: c.id } });
            const t0 = c.t;
            drag(e, (dt) => mutate((p) => { const x = p.audio.sfx.find((s) => s.id === c.id); if (x) x.t = +Math.max(0, snapT(t0 + dt, c.id)).toFixed(3); }, "drag:" + c.id));
          }}>
          <div className="clip" style={{ background: fillOf(ln), borderTopColor: laneColor(ln, project) }}>
            <ClipWave src={c.src} width={Math.floor(w)} height={h - 3} color={waveOf(ln)} />
            {lb.inside && <span className="cl">{lb.inside}</span>}
          </div>
          <i className="moment" style={{ left: (c.anchor / c.rate) * pps }} />
          {lb.outside && <span className="ol" style={{ maxWidth: lb.maxOut, color: waveOf(ln) }}>{lb.outside}</span>}
        </div>
      );
    });
  };

  const goMoves = project.moves.filter((m) => m.kind === "go").sort((a, b) => a.a - b.a);
  const moveEls = () => project.moves.map((m: MoveSpec) => {
    const on = sel?.kind === "move" && sel.id === m.id;
    const isGo = m.kind === "go";
    const left = m.a * pps, w = Math.max(10, (m.b - m.a) * pps);
    const text = isGo ? "→ " + (m.name ? m.name.replace(/^-?>\s*/, "") : typeof m.target === "string" ? (m.target === "overview" ? "Overview" : winLabel(m.target)) : "Custom view") : "";
    const gi = goMoves.findIndex((g) => g.id === m.id);
    const nextLeft = isGo && gi >= 0 && gi < goMoves.length - 1 ? goMoves[gi + 1].a * pps : null;
    const lb = isGo ? labelFor(text, w, nextLeft, left) : { inside: "", outside: "", maxOut: 0 };
    const edge = (side: "a" | "b") => (e: React.PointerEvent) => {
      setState({ sel: { kind: "move", id: m.id } });
      const v0 = m[side];
      drag(e, (dt) => mutate((p) => { const x = p.moves.find((q) => q.id === m.id); if (!x) return; const v = +Math.max(0, snapT(v0 + dt, m.id)).toFixed(2); if (side === "a") x.a = Math.min(v, x.b - 0.1); else x.b = Math.max(v, x.a + 0.1); }, "edge:" + m.id + side));
    };
    return (
      <div key={m.id} className={"cw" + (on ? " on" : "") + (isGo ? "" : " drift") + (F ? " dim" : actCls(!!A?.moves.some((x) => x.m.id === m.id)))}
        title={isGo ? `${text}\n${m.a.toFixed(2)} → ${m.b.toFixed(2)} s` : `slow drift ${m.a.toFixed(1)}–${m.b.toFixed(1)} s (keeps the camera alive between moves)`}
        style={{ left, width: w, top: isGo ? 4 : 30, height: isGo ? 24 : 7, ["--c" as string]: "#4fd6e8" }}
        onPointerDown={(e) => {
          setState({ sel: { kind: "move", id: m.id } });
          const a0 = m.a, b0 = m.b;
          drag(e, (dt) => mutate((p) => { const x = p.moves.find((q) => q.id === m.id); if (!x) return; const na = Math.max(0, snapT(a0 + dt, m.id)); const d = na - a0; x.a = +na.toFixed(2); x.b = +(b0 + d).toFixed(2); }, "mv:" + m.id));
        }}>
        <div className={"clip " + (isGo ? "go" : "dr")}>
          {lb.inside && <span className="cl">{lb.inside}</span>}
          <i className="grip l" onPointerDown={edge("a")} /><i className="grip r" onPointerDown={edge("b")} />
        </div>
        {lb.outside && <span className="ol cam" style={{ maxWidth: lb.maxOut }}>{lb.outside}</span>}
      </div>
    );
  });

  const winEls = () => {
    const sorted = [...project.windows].sort((a, b) => a.appear - b.appear);
    return sorted.map((w, idx) => {
      const on = sel?.kind === "window" && sel.id === w.key;
      const left = w.appear * pps, width = Math.max(14, 1.13 * pps);
      const next = idx < sorted.length - 1 ? sorted[idx + 1].appear * pps : null;
      const lb = labelFor(w.label, width, next, left);
      const col = winColor(w.key, project);
      return (
        <div key={w.key} className={"cw" + (on ? " on" : "") + (F ? " dim" : actCls(!!A?.windows.some((x) => x.w.key === w.key)))} title={`${w.title}\nappears ${w.appear.toFixed(2)} s`} style={{ left, width, top: 3, height: 22, ["--c" as string]: col }}
          onPointerDown={(e) => {
            setState({ sel: { kind: "window", id: w.key } });
            const a0 = w.appear;
            drag(e, (dt) => mutate((p) => { const x = p.windows.find((q) => q.key === w.key); if (x) x.appear = +Math.max(0, snapT(a0 + dt)).toFixed(2); }, "win:" + w.key));
          }}>
          <div className="clip" style={{ background: col + "cc", borderTopColor: col }}>{lb.inside && <span className="cl dark">{lb.inside}</span>}</div>
          {lb.outside && <span className="ol" style={{ maxWidth: lb.maxOut, color: col }}>{lb.outside}</span>}
        </div>
      );
    });
  };

  /* ------------------------------------------------ picture projects: the story parts and captions of the finished video (read-only, click to jump there) */
  const marks = (row: "scenes" | "captions") => {
    const list = row === "scenes"
      ? (pic?.scenes ?? []).map((s, i, all) => ({ t: s.t, end: all[i + 1]?.t ?? dur, text: s.label }))
      : (pic?.captions ?? []).map((k) => ({ t: k.t, end: k.end, text: k.text }));
    return list.map((m, i) => {
      const left = m.t * pps, width = Math.max(6, (m.end - m.t) * pps - 1);
      const on = !!A && (row === "scenes" ? A.scene?.t === m.t : A.caption?.t === m.t);
      return (
        <div key={row + i} className={"cw mark" + (F ? " dim" : actCls(on))} title={`${m.text}
${m.t.toFixed(2)} → ${m.end.toFixed(2)} s · click to go there`}
          style={{ left, width, top: 3, height: 22, ["--c" as string]: row === "scenes" ? "#3ec1d3" : "#e6b450" }}
          onPointerDown={(e) => { e.stopPropagation(); setState({ sel: null }); seek(Math.ceil(m.t * fps - 1e-4)); }}>
          <div className={"clip " + (row === "scenes" ? "scene" : "cap")}><span className="cl">{m.text}</span></div>
        </div>
      );
    });
  };

  // ruler ticks: labelled majors
  const rulerTicks = useMemo(() => {
    const major = pps > 70 ? 1 : pps > 34 ? 2 : pps > 16 ? 5 : 10;
    const out: React.ReactNode[] = [];
    for (let s = 0; s <= dur; s += major) out.push(<span key={s} className="tick" style={{ left: s * pps }}>{s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : `${s}s`}</span>);
    return out;
  }, [pps, dur]);
  const gridStep = pps > 70 ? 1 : pps > 34 ? 2 : pps > 16 ? 5 : 10;
  const gridBg = `repeating-linear-gradient(90deg, #272c3a 0, #272c3a 1px, transparent 1px, transparent ${gridStep * pps}px)`;

  const toggleLane = (lane: string) => { const m = !allMuted(lane); mutate((p) => { p.audio.sfx.forEach((c) => { if (laneOf(c) === lane) c.muted = m; }); }); }; // laneOf: the same clips the row shows

  return (
    <div className="timeline" onWheel={onWheel}>
      <div className="tl-bar">
        <TimeText fps={fps} dur={dur} />
        <button className={"chip" + (snap ? " on" : "")} onClick={() => setState({ snap: !snap })} title="Snap clips to spoken words, other clips and the playhead (N)">Snap</button>
        <button className={"chip act" + (showActive ? " on" : "")} onClick={toggleActive} title="Highlight everything happening at the playhead (sounds, camera, windows) and list it on the right (A)">◉ Show active</button>
        <span className="sp" />
        <span className="dimtxt">Ctrl + wheel = zoom</span>
        <button className="chip sq" onClick={() => setState({ pps: clamp(pps / 1.25, 5, 160) })} title="Zoom out">−</button>
        <Range className="tlz" min={5} max={160} step={1} value={pps} onChange={(n) => setState({ pps: n })} title="Timeline zoom" />
        <button className="chip sq" onClick={() => setState({ pps: clamp(pps * 1.25, 5, 160) })} title="Zoom in">+</button>
        <button className="chip" onClick={() => { const w = (scroller.current?.clientWidth ?? 800) - HEAD_W; setState({ pps: Math.max(5, (w - 30) / dur) }); if (scroller.current) scroller.current.scrollLeft = 0; }} title="Fit the whole video in view">Fit</button>
      </div>
      <div className="tl-scroll" ref={scroller}>
        <div className="tl-inner" style={{ width: HEAD_W + W, height: TOTAL_H }}>
          <div className="tl-heads" style={{ width: HEAD_W, height: TOTAL_H }}>
            {ROWS.map((r) => {
              if (r.id === "ruler") return <div key={r.id} className="head ruler" style={{ height: r.h }}>Time</div>;
              const lane = r.id.startsWith("lane:") ? r.id.slice(5) : null;
              const name = lane ? groups.find((g) => g.id === lane)?.name ?? lane : r.id === "keys" ? "Keyframes" : r.id[0].toUpperCase() + r.id.slice(1);
              const off = r.id === "voice" ? !!project.audio.voice.muted : r.id === "music" ? !!project.audio.music.muted : lane ? allMuted(lane) : false;
              const color = lane ? laneColor(lane, project) : r.id === "camera" || r.id === "scenes" ? "#3ec1d3" : r.id === "windows" || r.id === "captions" ? "#e6b450" : r.id === "keys" ? "#ff9ecb" : r.id === "voice" ? "#7fd1ae" : "#c58be8";
              const click = () => {
                if (r.id === "voice") mutate((p) => { p.audio.voice.muted = !p.audio.voice.muted; });
                else if (r.id === "music") mutate((p) => { p.audio.music.muted = !p.audio.music.muted; });
                else if (lane) toggleLane(lane);
              };
              const hasMute = r.id === "voice" || r.id === "music" || !!lane;
              return (
                <div key={r.id} className="head" style={{ height: r.h }}>
                  <i style={{ background: color }} /><b>{name}</b>
                  {hasMute && <button className={"mute" + (off ? " off" : "")} onClick={click} title={off ? "Unmute" : "Mute"}><Speaker off={off} /></button>}
                </div>
              );
            })}
          </div>
          <div className="tl-canvas" style={{ width: W, height: TOTAL_H }} onDragOver={(e) => e.preventDefault()} onDrop={onDrop} onPointerDown={() => setState({ sel: null })}>
            <div className="row ruler" style={{ height: rowH("ruler"), width: W }} onPointerDown={onRulerDown}>{rulerTicks}</div>
            {ROWS.slice(1).map((r, i) => <div key={r.id} className={"row" + (i % 2 ? " alt" : "")} style={{ top: rowY(r.id), height: r.h, width: W, backgroundImage: gridBg }} />)}
            {pic ? (
              <>
                <div className="rowc" style={{ top: rowY("scenes"), height: rowH("scenes") }}>{marks("scenes")}</div>
                <div className="rowc" style={{ top: rowY("captions"), height: rowH("captions") }}>{marks("captions")}</div>
              </>
            ) : (
              <>
                <div className="rowc" style={{ top: rowY("camera"), height: rowH("camera") }}>{moveEls()}</div>
                <div className="rowc" style={{ top: rowY("windows"), height: rowH("windows") }}>{winEls()}</div>
              </>
            )}
            <div className="rowc" style={{ top: rowY("keys"), height: rowH("keys") }}>
              {Object.entries(project.channels ?? {}).flatMap(([id, ks]) => ks.map((k, i) => (
                <i key={id + i} className="kdia" title={`${channelMeta(id, project).label} · ${k.t.toFixed(2)} s · ${k.v.toFixed(1)}`}
                  style={{ left: k.t * pps - 4, background: channelMeta(id, project).color }}
                  onPointerDown={(e) => { e.stopPropagation(); seek(k.t * fps); openGraph(id, i); }} />
              )))}
            </div>
            <div className={"rowc wavebox" + (sel?.kind === "voice" ? " on" : "")} style={{ top: rowY("voice"), height: rowH("voice"), width: dur * pps }}
              onPointerDown={(e) => { e.stopPropagation(); setState({ sel: { kind: "voice", id: "voice" } }); }}>
              <Wave src={project.audio.voice.src} width={Math.floor(dur * pps)} height={rowH("voice")} color="#7fd1ae" dim={!!project.audio.voice.muted} />
            </div>
            <div className={"rowc wavebox" + (sel?.kind === "music" ? " on" : "")} style={{ top: rowY("music"), height: rowH("music"), width: dur * pps }}
              onPointerDown={(e) => { e.stopPropagation(); setState({ sel: { kind: "music", id: "music" } }); }}>
              <Wave src={project.audio.music.src} width={Math.floor(dur * pps)} height={rowH("music")} color="#c58be8" dim={!!project.audio.music.muted} />
              {!project.channels?.["music.db"] && project.audio.music.zones.map((z, i) => (
                <div key={i} className="zone" style={{ left: z[0] * pps, width: (z[1] - z[0]) * pps, height: clamp(((z[2] + 40) / 40) * rowH("music"), 6, rowH("music")) }} title={`music ${z[2]} dB`}><span>{z[2]} dB</span></div>
              ))}
            </div>
            {groups.map((g) => <div key={g.id} className="rowc" style={{ top: rowY("lane:" + g.id), height: rowH("lane:" + g.id) }}>{sfxEls(g.id)}</div>)}
            <Playhead pps={pps} hot={showActive} h={TOTAL_H} fps={fps} scroller={scroller} />
          </div>
        </div>
      </div>
    </div>
  );
};
