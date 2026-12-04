import React, { useEffect, useRef, useState } from "react";
import { Library } from "./Library";
import { Viewport } from "./Viewport";
import { MiniMap } from "./MiniMap";
import { Inspector } from "./Inspector";
import { Timeline } from "./Timeline";
import { Splitter } from "./Splitter";
import { GroupManager } from "./GroupManager";
import { GraphEditor } from "./GraphEditor";
import { Home } from "./Home";
import { Logo } from "./Logo";
import { RenderDialog } from "./RenderDialog";
import { RendersDialog } from "./RendersDialog";
import { LAYOUT_DEFAULT, goHome, toggleActive, setView, tweenView, deleteSelection, duplicateSelection, getState, holds, loadFromDisk, ph, redo, resetToPilot, revertToOpened, save, seek, setLayout, setMasterDb, setState, togglePlay, undo, useStore, usePlayhead } from "./store";
import { camAt } from "../../src/v3/cam";

type Report = { mode: "asis" | "youtube"; masterDb: number; lufs: number; peak: number; dippedMs: number; limitedMs: number; capped?: boolean };
type Job = { kind: string; status: string; progress?: number; out?: string; log: string[]; report?: Report; projectId?: string } | null;

const Toolbar: React.FC = () => {
  const name = useStore((s) => s.project.name);
  const saved = useStore((s) => s.saved);
  const canUndo = useStore((s) => s.canUndo);
  const canRedo = useStore((s) => s.canRedo);
  const fps = useStore((s) => s.project.fps);
  const duration = useStore((s) => s.project.duration);
  const leftOpen = useStore((s) => s.layout.leftOpen);
  const rightOpen = useStore((s) => s.layout.rightOpen);
  const projectId = useStore((s) => s.projectId);
  const { frame, playing } = usePlayhead(15); // the clock text: 15 updates a second is plenty
  const [job, setJob] = useState<Job>(null);
  const [menu, setMenu] = useState(false);
  const [renders, setRenders] = useState<string | false>(false); // Renders window: false = closed, string = open (file to highlight, "" = none)
  const poll = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const watch = () => {
    clearInterval(poll.current);
    poll.current = setInterval(async () => {
      try {
        const j = await (await fetch("/api/job")).json();
        setJob(j);
        if (j && j.status === "done" && j.report && j.report.mode === "youtube" && j.projectId === getState().projectId && getState().project.mix?.masterDb === undefined) setMasterDb(j.report.masterDb);
        if (!j || j.status !== "running") clearInterval(poll.current);
      } catch { clearInterval(poll.current); }
    }, 1000);
  };
  const start = async (url: string, opts?: unknown) => {
    setMenu(false);
    await save();
    const r = await fetch(url + "?id=" + encodeURIComponent(getState().projectId), { method: "POST", headers: opts ? { "x-render-options": JSON.stringify(opts) } : {}, body: JSON.stringify(getState().project) });
    if (!r.ok) { setJob({ kind: "job", status: "failed", log: [(await r.json()).error ?? "could not start"] }); return; }
    setJob({ kind: "starting", status: "running", log: [] }); watch();
  };
  const revert = () => { if (confirm("Undo everything changed since this project was opened? (Ctrl+Z brings it back.)")) revertToOpened(); };
  const reset = () => { if (confirm("Reset this project to the original pilot as it was built? (Ctrl+Z brings it back.)")) resetToPilot(); };

  return (
    <div className="toolbar">
      <button className="brand" onClick={() => void goHome()} title="Home: all your projects"><Logo size={22} />Silky Studio</button>
      <span className="pname">{name}</span>
      <span className={"saved " + saved}>{saved === "saved" ? "All changes saved" : saved === "saving" ? "Saving…" : saved === "dirty" ? "Unsaved…" : holds(projectId) ? "Not saving (server off)" : "Not saving: this project could not be loaded"}</span>
      <div className="sp" />
      <button className={"tb sq" + (leftOpen ? " lit" : "")} onClick={() => setLayout({ leftOpen: !leftOpen })} title="Show / hide the sounds panel">◧</button>
      <button className={"tb sq" + (rightOpen ? " lit" : "")} onClick={() => setLayout({ rightOpen: !rightOpen })} title="Show / hide the map and inspector">◨</button>
      <button className="tb sq" onClick={() => { localStorage.removeItem("silky.layout"); setLayout({ ...LAYOUT_DEFAULT }); }} title="Reset the panel sizes">⟲</button>
      <span className="div" />
      <button className="tb" disabled={!canUndo} onClick={undo} title="Undo (Ctrl+Z)">↶</button>
      <button className="tb" disabled={!canRedo} onClick={redo} title="Redo (Ctrl+Y)">↷</button>
      <span className="div" />
      <button className="tb" onClick={() => seek(0)} title="To start (Home)">⏮</button>
      <button className="tb play" onClick={togglePlay} title="Play / pause (Space)">{playing ? "❚❚" : "▶"}</button>
      <button className="tb" onClick={() => seek(duration * fps - 1)} title="To end (End)">⏭</button>
      <span className="tc">{(frame / fps).toFixed(2)}s</span>
      <div className="sp" />
      <button className="tb text" onClick={revert} title="Back to how this project was when you opened it">Revert</button>
      {projectId === "main" && <button className="tb text" onClick={reset} title="The original project only: back to the first video as it was built">Reset</button>}
      <button className="tb text" onClick={() => start("/api/export-mix")}>Export audio</button>
      <div className="menuwrap">
        <button className="tb text primary" onClick={() => setMenu(!menu)} title="Render options: size, motion blur, quality, range, one test frame">Render…</button>
        <button className="tb text" onClick={() => setRenders("")} title="All rendered videos and test frames">Renders</button>
        {renders !== false && <RendersDialog highlight={renders || undefined} onClose={() => setRenders(false)} />}
        {menu && <RenderDialog onClose={() => setMenu(false)} onStart={(o) => start("/api/render", o)} />}
      </div>
      {job && (
        <div className={"job " + job.status}>
          <b>{job.kind}: {job.status}</b>
          {job.status === "running" && <div className="bar"><i style={{ width: `${Math.round((job.progress ?? 0) * 100)}%` }} /></div>}
          <small>{job.status === "done" && job.out ? job.out : job.log.slice(-1)[0] ?? ""}</small>
          {job.status === "done" && job.report && <small title={job.report.mode === "asis" ? "As you set it: the voice is not processed" : job.report.capped ? "YouTube level: kept a little under -14 LUFS, because this recording's sharp peaks would otherwise be squashed" : "YouTube level: one fixed overall gain"}>{job.report.capped ? "kept under -14 · " : ""}{job.report.lufs.toFixed(1)} LUFS · peak {job.report.peak.toFixed(1)} dB · overall {job.report.masterDb >= 0 ? "+" : ""}{job.report.masterDb.toFixed(1)} dB</small>}
          {job.status === "done" && job.out && /[\/]out[\/]silky_/.test(job.out) && <button onClick={() => setRenders(job.out!.split(/[\/]/).pop()!)}>View</button>}
          {job.status === "running" ? <button onClick={() => fetch("/api/cancel", { method: "POST" })}>Cancel</button> : <button onClick={() => setJob(null)}>×</button>}
        </div>
      )}
    </div>
  );
};

const Bottom: React.FC = () => {
  const tab = useStore((s) => s.bottom);
  const nKeys = useStore((s) => Object.values(s.project.channels ?? {}).reduce((n, k) => n + k.length, 0));
  return (
    <div className="bottom">
      <div className="btabs">
        <button className={tab === "timeline" ? "on" : ""} onClick={() => setState({ bottom: "timeline" })}>Timeline</button>
        <button className={tab === "graph" ? "on" : ""} onClick={() => setState({ bottom: "graph" })}>Graph editor{nKeys ? <em>{nKeys}</em> : null}</button>
      </div>
      {tab === "timeline" ? <Timeline /> : <GraphEditor />}
    </div>
  );
};

/** the whole right column is ONE scroll area: board map on top, then the inspector; a floating "Top" button jumps back up */
const RightColumn: React.FC = () => {
  const L = useStore((s) => s.layout);
  const sel = useStore((s) => s.sel);
  const video = useStore((s) => !!s.project.picture);
  const ref = useRef<HTMLDivElement>(null);
  const inspRef = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  useEffect(() => {
    // when something gets selected, bring the inspector into view if it is mostly below the fold
    const sc = ref.current, ins = inspRef.current; if (!sc || !ins || !sel) return;
    const top = ins.offsetTop - sc.scrollTop;
    if (top > sc.clientHeight * 0.55) sc.scrollTo({ top: ins.offsetTop - 6, behavior: "smooth" });
  }, [sel]);
  return (
    <div className="right" ref={ref} onScroll={() => setAway((ref.current?.scrollTop ?? 0) > 120)}>
      {!video && <div className="map-wrap" style={{ height: L.map }}><MiniMap /></div>}
      {!video && <Splitter axis="y" value={L.map} min={90} max={460} reset={LAYOUT_DEFAULT.map} onChange={(v) => setLayout({ map: v })} />}
      <div ref={inspRef} className="insp-wrap"><Inspector /></div>
      {away && <button className="totop" onClick={() => ref.current?.scrollTo({ top: 0, behavior: "smooth" })} title={video ? "Back to the top" : "Back to the board map"}>↑ Top</button>}
    </div>
  );
};

export const App: React.FC = () => {
  const [ready, setReady] = useState(false);
  useEffect(() => { loadFromDisk().then(() => setReady(true)); }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (getState().home) return; // Home page: editor shortcuts are off
      const t = e.target as HTMLElement;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && (t as HTMLInputElement).type !== "range" && (t as HTMLInputElement).type !== "checkbox") return;
      const mod = e.ctrlKey || e.metaKey;
      const fps = getState().project.fps;
      if (e.code === "Space") { e.preventDefault(); togglePlay(); }
      else if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
      else if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); duplicateSelection(); }
      else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); deleteSelection(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); seek(ph.frame - (e.shiftKey ? fps : 1)); }
      else if (e.key === "ArrowRight") { e.preventDefault(); seek(ph.frame + (e.shiftKey ? fps : 1)); }
      else if (e.key === "Home") seek(0);
      else if (e.key === "End") seek(getState().project.duration * fps - 1);
      else if (e.key.toLowerCase() === "n") setState({ snap: !getState().snap });
      else if (e.key.toLowerCase() === "a" && !mod) toggleActive();
      else if (e.key === "Escape" && (getState().findSrc || getState().findMode)) setState({ findSrc: null, findMode: false });
      else if (getState().project.picture) return; // a finished video has no camera: F / V / R do nothing
      else if (e.key === "Escape" && getState().view.on) setView({ on: false, frame: false });
      else if (e.key.toLowerCase() === "f" && !mod) { const vw = getState().view; if (vw.on && vw.frame) setView({ on: false, frame: false }); else setView({ on: true, frame: true, x: 1400, y: 950, zoom: 0.34, rx: 0, ry: 0 }); }
      else if (e.key.toLowerCase() === "v" && !mod) { const vw = getState().view; if (vw.on && !vw.frame) setView({ on: false }); else { const c = camAt(ph.frame); setView({ on: true, frame: false, x: c.x, y: c.y, zoom: c.zoom, rx: 0, ry: 0 }); } }
      else if (e.key.toLowerCase() === "r" && !mod && getState().view.on) tweenView({ rx: 0, ry: 0 });
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const L = useStore((s) => s.layout);
  const groupsOpen = useStore((s) => s.groupsOpen);
  const home = useStore((s) => s.home);
  if (!ready) return <div className="loading"><div style={{ display: "grid", justifyItems: "center", gap: 12 }}><Logo size={72} />Loading Silky Studio…</div></div>;
  if (home) return <Home />;
  const cols = `${L.leftOpen ? L.left + "px 5px" : "0px 0px"} minmax(0, 1fr) ${L.rightOpen ? "5px " + L.right + "px" : "0px 0px"}`;
  return (
    <div className="app" style={{ gridTemplateRows: `38px minmax(0, 1fr) 5px ${L.bottom}px` }}>
      <Toolbar />
      <div className="main" style={{ gridTemplateColumns: cols }}>
        {L.leftOpen ? <Library /> : <span />}
        {L.leftOpen ? <Splitter axis="x" value={L.left} min={150} max={420} reset={LAYOUT_DEFAULT.left} onChange={(v) => setLayout({ left: v })} /> : <span />}
        <Viewport />
        {L.rightOpen ? <Splitter axis="x" invert value={L.right} min={200} max={520} reset={LAYOUT_DEFAULT.right} onChange={(v) => setLayout({ right: v })} /> : <span />}
        {L.rightOpen ? (
          <RightColumn />
        ) : <span />}
      </div>
      <Splitter axis="y" invert value={L.bottom} min={120} max={640} reset={LAYOUT_DEFAULT.bottom} onChange={(v) => setLayout({ bottom: v })} />
      <Bottom />
      {groupsOpen && <GroupManager />}
    </div>
  );
};
