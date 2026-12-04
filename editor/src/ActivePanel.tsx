import React from "react";
import { EASE_DRIFT_ARGS, EASE_MOVE_ARGS } from "../../src/v3/cam";
import { addKey, channelMeta, laneColor, mutate, openGraph, ph, seek, setState, setView, useStore, usePlayhead, winColor } from "./store";
import { activeAt, gainToPct, pctToGain } from "./util";
import { Range } from "./Field";
import { previewClip } from "./sfxEngine";

const Chip: React.FC<{ color: string }> = ({ color }) => <i className="achip" style={{ background: color }} />;
const Sec: React.FC<{ title: string; color: string; count: number; note?: string; children: React.ReactNode }> = ({ title, color, count, note, children }) => (
  <div className="asec">
    <div className="ah"><Chip color={color} /><b>{title}</b><span>{count}</span></div>
    {count === 0 ? <div className="aempty">{note ?? "nothing at this second"}</div> : children}
  </div>
);

/** "Active now": everything that is happening at the playhead, colour-coded like the timeline, each row clickable / editable */
export const ActivePanel: React.FC = () => {
  const project = useStore((s) => s.project);
  const { frame } = usePlayhead(8);
  const t = frame / project.fps;
  const A = activeAt(project, t);
  const pick = (sel: { kind: "sfx" | "move" | "window"; id: string }) => setState({ sel, inspTab: "edit" });

  return (
    <div className="pad active">
      <div className="at">At <b>{t.toFixed(2)} s</b> {A.word ? <>· voice says “<b>{A.word}</b>”</> : <span className="dimtxt">· silence</span>}</div>

      {project.picture && <>
        <Sec title="Story part" color="#3ec1d3" count={A.scene ? 1 : 0}>
          {A.scene && <div className="arow" onClick={() => seek(Math.ceil(A.scene!.t * project.fps - 1e-4))}><Chip color="#3ec1d3" /><div className="nm"><b>{A.scene.label}</b><small>{A.scene.t.toFixed(2)}–{A.scene.end.toFixed(2)} s · click = start of this part</small></div></div>}
        </Sec>
        <Sec title="Caption on screen" color="#e6b450" count={A.caption ? 1 : 0}>
          {A.caption && <div className="arow" onClick={() => seek(Math.ceil(A.caption!.t * project.fps - 1e-4))}><Chip color="#e6b450" /><div className="nm"><b>{A.caption.text}</b><small>{A.caption.t.toFixed(2)}–{A.caption.end.toFixed(2)} s</small></div></div>}
        </Sec>
      </>}

      {!project.picture && <><Sec title="Camera" color="#3ec1d3" count={A.moves.length} note={A.resting ? `resting after “${A.resting.name ?? A.resting.id}”` : "resting"}>
        {A.moves.map(({ m, p }) => (
          <div key={m.id} className="arow" onClick={() => pick({ kind: "move", id: m.id })}>
            <Chip color={m.kind === "go" ? "#3ec1d3" : "#6b7a99"} />
            <div className="nm"><b>{m.kind === "go" ? "Glide " + (m.name ?? "") : "Slow drift"}</b><small>{m.a.toFixed(2)}–{m.b.toFixed(2)} s · {(p * 100).toFixed(0)} % · curve {(m.ease ?? (m.kind === "go" ? EASE_MOVE_ARGS : EASE_DRIFT_ARGS)).join(", ")}</small></div>
            {m.kind === "go" && <button className="mini" onClick={(e) => { e.stopPropagation(); setState({ sel: { kind: "move", id: m.id }, inspTab: "edit" }); setView({ on: true, frame: true, x: 1400, y: 950, zoom: 0.34, rx: 0, ry: 0 }); }}>Frame</button>}
          </div>
        ))}
      </Sec>

      <Sec title="Windows sliding in" color="#e6b450" count={A.windows.length}>
        {A.windows.map(({ w, p }) => (
          <div key={w.key} className="arow" onClick={() => pick({ kind: "window", id: w.key })}>
            <Chip color={winColor(w.key, project)} />
            <div className="nm"><b>{w.label}</b><small>{w.title} · {(p * 100).toFixed(0)} % in</small></div>
          </div>
        ))}
      </Sec></>}

      <Sec title="Sounds playing" color="#8fb3ff" count={A.sfx.length}>
        {A.sfx.map(({ c, into, hit }) => (
          <div key={c.id} className="arow" onClick={() => pick({ kind: "sfx", id: c.id })}>
            <Chip color={laneColor(c.lane)} />
            <div className="nm"><b>{c.label.replace(/\.(wav|mp3)$/i, "")}{hit ? "  ◀ hit now" : ""}</b><small>{c.lane} · moment {c.t.toFixed(2)} s · {into.toFixed(2)} s in</small></div>
            <button className="mini" title="Listen" onClick={(e) => { e.stopPropagation(); void previewClip(c); }}>▶</button>
            <button className={"mini" + (c.muted ? " off" : "")} title={c.muted ? "Unmute" : "Mute"} onClick={(e) => { e.stopPropagation(); mutate((p) => { const x = p.audio.sfx.find((q) => q.id === c.id); if (x) x.muted = !x.muted; }); }}>{c.muted ? "🔇" : "🔊"}</button>
            <Range className="inl" min={0} max={100} step={1} value={gainToPct(c.gain)} title={`Volume ${Math.round(gainToPct(c.gain))} %`} onClick={(e) => e.stopPropagation()} onChange={(n) => mutate((p) => { const x = p.audio.sfx.find((q) => q.id === c.id); if (x) x.gain = +pctToGain(n).toFixed(5); }, "ag" + c.id)} />
          </div>
        ))}
      </Sec>

      <Sec title="Music & voice" color="#c58be8" count={2}>
        <div className="arow" onClick={() => setState({ sel: { kind: "music" as never, id: "music" }, inspTab: "edit" })}>
          <Chip color="#c58be8" /><div className="nm"><b>Music level</b><small>{A.musicDb.toFixed(0)} dB {project.channels?.["music.db"] ? "(volume curve)" : "(section level)"}</small></div>
        </div>
        <div className="arow" onClick={() => setState({ sel: { kind: "voice" as never, id: "voice" }, inspTab: "edit" })}>
          <Chip color="#7fd1ae" /><div className="nm"><b>Voice</b><small>{A.word ? `“${A.word}”` : "no speech"} · volume {Math.round((project.audio.voice.gain / 0.4) * 100)} %</small></div>
        </div>
      </Sec>

      <Sec title="Animated properties (keyframes)" color="#ff9ecb" count={A.keys.length} note={project.picture ? "no keyframes yet: Music → ◆ Edit volume as a curve" : "no keyframes yet: use ◆ Key tilt here, or Animate this window"}>
        {A.keys.map(({ id, v, near }) => { const m = channelMeta(id, project); return (
          <div key={id} className="arow" onClick={() => { setState({ inspTab: "edit" }); openGraph(id, null); }}>
            <Chip color={m.color} /><div className="nm"><b>{m.group} · {m.label}</b><small>{v.toFixed(1)} {m.unit}{near ? " · a keyframe is right here" : ""}</small></div>
            <button className="mini" title="Add / update a key at this second" onClick={(e) => { e.stopPropagation(); addKey(id, ph.frame / project.fps); }}>◆</button>
          </div>); })}
      </Sec>

      <p className="hint">{project.live ? "The picture is drawn live from the video's code: ask for a picture change and it appears here, no render needed. Here you edit the sound." : project.picture ? "The picture (characters, captions, pop-ups) is a finished video: it is changed in its own scene code and rendered again. Here you edit the sound." : "Not editable here yet (scripted in code): captions, Remo’s movements, the step tracker, the click pop."}</p>
      <div className="btns"><button onClick={() => seek(Math.max(0, frame - project.fps))}>◀ 1 s</button><button onClick={() => seek(frame + project.fps)}>1 s ▶</button></div>
    </div>
  );
};
