import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Player, type PlayerRef } from "@remotion/player";
import { EditorComposition } from "./EditorComposition";
import { camAt } from "../../src/v3/cam";
import { attachSfxEngine } from "./sfxEngine";
import { addMove, getState, keyTiltHere, newGesture, ph, playerRef, save, setPh, setState, setView, toggleActive, tweenView, useStore } from "./store";
import { LiveBar, useLivePreview } from "./LiveBar";
import { FrameEditor, FramesList, frameHint } from "./FrameEditor";
import { clamp } from "./util";

/** angles use everyday words: Tilt + = the camera looks DOWN at the board (top comes toward you); Orbit + = the camera moves to the RIGHT.
 *  (internally the view stores CSS rotations: rx = -tilt, ry = orbit) */
const PRESETS: { name: string; v: { rx: number; ry: number; zoom?: number; x?: number; y?: number } }[] = [
  { name: "Front", v: { rx: 0, ry: 0 } },
  { name: "From above", v: { rx: -38, ry: 0 } },
  { name: "From below", v: { rx: 22, ry: 0 } },
  { name: "From left", v: { rx: 0, ry: -34 } },
  { name: "From right", v: { rx: 0, ry: 34 } },
  { name: "3/4 view", v: { rx: -22, ry: -28 } },
  { name: "Whole board", v: { rx: -22, ry: -28, zoom: 0.36, x: 1400, y: 950 } },
];

const Num: React.FC<{ label: string; v: number; step: number; unit: string; set: (n: number) => void }> = ({ label, v, step, unit, set }) => (
  <label className="hudnum" title={label}>
    <span>{label}</span>
    <input type="number" step={step} value={+v.toFixed(1)} onChange={(e) => { const n = parseFloat(e.target.value); if (!Number.isNaN(n)) set(n); }} />
    <small>{unit}</small>
  </label>
);

export const Viewport: React.FC = () => {
  const project = useStore((s) => s.project);
  const view = useStore((s) => s.view);
  const ref = useRef<PlayerRef>(null);
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const vtool = useStore((s) => s.vtool);
  const L = useStore((s) => s.layout);
  const showActive = useStore((s) => s.showActive);
  const sel = useStore((s) => s.sel);
  const pic = project.picture; // a finished video as the picture: no board, no camera, only the sound is edited
  const live = useLivePreview(stage, ref);

  useEffect(() => {
    const p = ref.current; if (!p) return;
    playerRef.current = p;
    const onF = (e: { detail: { frame: number } }) => setPh(e.detail.frame);
    const onPlay = () => setPh(ph.frame, true);
    const onPause = () => setPh(ph.frame, false);
    p.addEventListener("frameupdate", onF as never);
    p.addEventListener("play", onPlay); p.addEventListener("pause", onPause);
    const detach = attachSfxEngine(p, () => ph.frame, () => getState().project.fps);   // sound effects play through Web Audio in the editor (see sfxEngine.ts)
    return () => { detach(); p.removeEventListener("frameupdate", onF as never); p.removeEventListener("play", onPlay); p.removeEventListener("pause", onPause); };
  }, []);

  /** start from EXACTLY what the camera sees now (no jump), then orbit from there */
  const enter3D = () => { const c = camAt(ph.frame); setView({ on: true, frame: false, x: c.x, y: c.y, zoom: c.zoom, rx: 0, ry: 0 }); };
  const exit3D = () => setView({ on: false, frame: false });
  /** FRAME editor: the whole board flat, with the camera frame of the selected glide to drag around */
  const enterFrame = () => setView({ on: true, frame: true, x: 1400, y: 950, zoom: 0.34, rx: 0, ry: 0 });

  /* orbit / pan / zoom with the mouse while the 3D view is on (turntable feel: drag right = the board turns to the right) */
  const down = (e: React.PointerEvent) => {
    if (!view.on || view.frame) return;
    const orbit = vtool === "orbit" || e.altKey;
    const pan = vtool === "pan" || e.shiftKey || e.button === 1 || e.button === 2;
    if (!orbit && !pan) return; // "Look only": a plain drag does nothing, so the board can never be moved by accident
    e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY, v0 = { ...getState().view }, g = newGesture();
    const w = box.current!.getBoundingClientRect().width;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (pan) setView({ x: v0.x - (dx * 1920) / w / v0.zoom, y: v0.y - (dy * 1920) / w / v0.zoom }, g);
      else setView({ ry: clamp(v0.ry - dx * 0.25, -85, 85), rx: clamp(v0.rx - dy * 0.25, -85, 85) }, g);
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const wheelState = useRef({ g: "", at: 0 });
  const wheel = (e: React.WheelEvent) => {
    if (!view.on || view.frame) return;
    const now = performance.now();
    if (now - wheelState.current.at > 500) wheelState.current.g = newGesture();
    wheelState.current.at = now;
    setView({ zoom: clamp(view.zoom * Math.exp(-e.deltaY * 0.0012), 0.15, 3) }, wheelState.current.g);
  };

  return (
    <div className="viewport">
      <div className="vp-hud">
        {!pic && <div className="seg">
          <button className={!view.on ? "on" : ""} onClick={exit3D} title="What the final video shows">Camera</button>
          <button className={view.on && view.frame ? "on" : ""} onClick={() => (view.on && view.frame ? null : enterFrame())} title="See the whole board flat and drag the camera frame (F)">Frame</button>
          <button className={view.on && !view.frame ? "on" : ""} onClick={() => (view.on && !view.frame ? null : enter3D())} title="Orbit the board in 3D (V). Ctrl+Z undoes every angle change.">3D view</button>
        </div>}
        <button className={"chip act" + (showActive ? " on" : "")} onClick={toggleActive} title="Highlight everything happening at the playhead (A)">◉ Show active</button>
        <button className="chip" onClick={() => { void ref.current?.requestFullscreen(); }} title="Play the video full screen. Space = play / pause, Esc = leave full screen">⛶ Full screen</button>
        {pic && !project.live && <span className="dimtxt" title="The picture is a finished video file. Here you edit its voice, music and sounds.">Video picture {pic.width} × {pic.height} · you edit the sound</span>}
        {project.live && <LiveBar live={live} save={save} />}
        {view.on && view.frame && <span className="dimtxt">{frameHint(sel?.kind === "move")}</span>}
        {view.on && view.frame && <button className="chip accent" onClick={() => addMove("go", ph.frame / project.fps, "overview")} title="Add a new camera glide at the playhead, then drag its frame">+ New glide here</button>}
        {view.on && !view.frame && (
          <>
            <div className="seg" title="What a plain mouse drag does. Alt+drag always orbits, Shift+drag always pans, the wheel always zooms.">
              <button className={vtool === "look" ? "on" : ""} onClick={() => setState({ vtool: "look" })}>Look only</button>
              <button className={vtool === "orbit" ? "on" : ""} onClick={() => setState({ vtool: "orbit" })}>Orbit</button>
              <button className={vtool === "pan" ? "on" : ""} onClick={() => setState({ vtool: "pan" })}>Pan</button>
            </div>
            <Num label="Tilt" v={-view.rx} step={1} unit="°" set={(n) => setView({ rx: clamp(-n, -85, 85) }, "n-rx")} />
            <Num label="Orbit" v={view.ry} step={1} unit="°" set={(n) => setView({ ry: clamp(n, -85, 85) }, "n-ry")} />
            <Num label="Zoom" v={view.zoom} step={0.05} unit="×" set={(n) => setView({ zoom: clamp(n, 0.15, 3) }, "n-z")} />
            <button className="chip" onClick={() => tweenView({ rx: 0, ry: 0 })} title="Level the camera: back to straight-on (R)">Level</button>
            <div className="seg">
              {PRESETS.map((p) => <button key={p.name} onClick={() => tweenView({ ...p.v })}>{p.name}</button>)}
            </div>
            <button className="chip accent" onClick={() => { const v = getState().view; addMove("go", ph.frame / project.fps, { x: Math.round(v.x), y: Math.round(v.y), zoom: +v.zoom.toFixed(3) }, true); }} title="Add a camera glide that arrives at this place and zoom at the playhead. (To keep the 3D angle too, use ◆ Key tilt here.)">● Key camera here</button>
            <button className="chip accent" onClick={() => keyTiltHere(ph.frame / project.fps)} title="Animate the 3D angle: the camera tilts / orbits into this exact angle at the playhead (adds keyframes; edit them in the Graph editor)">◆ Key tilt here</button>
          </>
        )}
      </div>
      <div className={"vp-frame" + (view.on ? " edit" : "") + (view.on && view.frame ? " withlist" : "")} style={view.on && view.frame ? { paddingRight: L.frames } : undefined} ref={box}>
        <div className="vp-stage" ref={stage} style={pic ? { aspectRatio: `${pic.width} / ${pic.height}`, width: "auto", height: "100%" } : undefined}>
        <Player
          ref={ref}
          component={EditorComposition}
          inputProps={{ project, view, sfxExternal: true, liveDpr: live.dpr }}
          durationInFrames={Math.round(project.duration * project.fps)}
          fps={project.fps}
          compositionWidth={pic?.width ?? 1920}
          compositionHeight={pic?.height ?? 1080}
          style={{ width: "100%", height: "100%" }}
          controls={false}
          clickToPlay={false}
          doubleClickToFullscreen={false}
          numberOfSharedAudioTags={14}
          acknowledgeRemotionLicense
        />
        {/* the paused frame, drawn like a render (sharpFrame.ts), over the live picture. Inside the Player's box, so full screen shows it too */}
        {live.sharp && live.place && ref.current?.getContainerNode() && createPortal(
          <img className="silky-sharp" src={live.sharp.url} alt="" draggable={false} style={{ position: "absolute", ...live.place, maxWidth: "none", pointerEvents: "none", zIndex: 2 }} />,
          ref.current.getContainerNode()!,
        )}
        {view.on && view.frame && <FrameEditor stage={stage} />}
        {view.on && !view.frame && <div className={"vp-capture " + vtool}  onPointerDown={down} onWheel={wheel} onContextMenu={(e) => e.preventDefault()}>
          <span className="vp-tip">{vtool === "look" ? "Look only: a plain drag does nothing · wheel = zoom · Alt+drag = orbit · Shift+drag = pan · Ctrl+Z = undo" : vtool === "orbit" ? "Drag = orbit · Shift+drag = pan · wheel = zoom · Ctrl+Z = undo" : "Drag = pan · Alt+drag = orbit · wheel = zoom · Ctrl+Z = undo"}</span>
        </div>}
        </div>
        {view.on && view.frame && <FramesList />}
      </div>
    </div>
  );
};
