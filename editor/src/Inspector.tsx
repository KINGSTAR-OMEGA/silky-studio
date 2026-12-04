import React, { useState } from "react";
import type { WinKey } from "../../src/v3/project";
import { DEFAULT_MOVE_SPECS, EASE_DRIFT_ARGS, EASE_MOVE_ARGS, camAt } from "../../src/v3/cam";
import { addKey, groupsOf, createMusicCurve, deleteSelection, duplicateSelection, mutate, openGraph, replaceSfx, seek, setFind, setState, ph, useStore, type LibItem } from "./store";
import { ActivePanel } from "./ActivePanel";
import { BezierEditor } from "./BezierEditor";
import { Field } from "./Field";
import { ReplaceFromComputer } from "./PickFile";
import { previewClip, previewClipId } from "./sfxEngine";

const KS = 0.4; // project gains are scaled by 0.4 (browser volume cannot exceed 1); the UI shows dB relative to that "100 %"
const toDb = (g: number) => (g <= 0 ? -60 : 20 * Math.log10(g / KS));
const fromDb = (d: number) => Math.min(1, KS * Math.pow(10, d / 20));
/** volume scale of a sound: -40 dB or lower = OFF (gain 0, really silent; user 2026-11-26: "I set it to 0 but still hear it"), 0 dB = full */
/** a sound and its pair count as one family for "Do for all": the click press (t_sig_click_00) and its release (t_sig_click_00_up) */
const fam = (src: string) => src.replace(/_up(?=\.\w+$)/, "");
const gToDb = (g: number) => (g <= 0.0005 ? -40 : Math.max(-40, 20 * Math.log10(g)));
const RATE_MIN = 0.5, RATE_MAX = 2;
/** export loudness of the whole video (see MixSettings) */
const MixBox: React.FC = () => {
  const project = useStore((s) => s.project);
  const mode = project.mix?.mode ?? (project.picture ? "asis" : "youtube");
  const db = project.mix?.masterDb;
  const pick = (m: "asis" | "youtube") => { if (m !== mode) mutate((p) => { p.mix = { mode: m }; }); };
  return (
    <>
      <div className="sub">Export loudness</div>
      <div className="seg">
        <button className={mode === "asis" ? "on" : ""} onClick={() => pick("asis")} title="What you hear is what you get">As I set it</button>
        <button className={mode === "youtube" ? "on" : ""} onClick={() => pick("youtube")} title="One fixed overall gain to about -14 LUFS">YouTube level</button>
      </div>
      {mode === "asis" ? (
        <>
          <Field label="Overall" value={db ?? 0} min={-12} max={12} step={0.5} def={0} unit="dB" hint="Moves voice, music and sounds together" set={(n) => mutate((p) => { p.mix = { mode: "asis", ...(n ? { masterDb: n } : {}) }; }, "mixdb")} />
          <p className="hint">The voice is not processed. If a peak would pass -1 dB, only music and sounds dip for that instant.</p>
          {Math.max(project.audio.voice.muted ? 0 : project.audio.voice.gain, project.audio.music.muted ? 0 : project.audio.music.gain) * Math.pow(10, (db ?? 0) / 20) > 1.0001 && <p className="hint">This high, the preview cannot play the voice or music any louder. The exported file does.</p>}
        </>
      ) : (
        <>
          <p className="hint">One fixed gain brings the video to about -14 LUFS, so your volume changes stay exactly as you set them. Peaks are held at -2 dB; a recording with very sharp peaks stays a little under -14 instead of being squashed.</p>
          {db !== undefined ? (
            <div className="btns"><span className="dimtxt">Overall gain {db >= 0 ? "+" : ""}{db.toFixed(2)} dB</span><button onClick={() => mutate((p) => { p.mix = { mode: "youtube" }; })} title="Measure again at the next export">Work it out again</button></div>
          ) : <p className="hint">The overall gain is worked out at the next export.</p>}
        </>
      )}
    </>
  );
};
const dToG = (d: number) => (d <= -39.5 ? 0 : Math.min(1, Math.pow(10, d / 20)));

const Text: React.FC<{ label: string; v: string; set: (s: string) => void }> = ({ label, v, set }) => (
  <div className="fld"><span className="fl plain">{label}</span><div className="fc"><input className="tx" type="text" value={v} onChange={(e) => set(e.target.value)} /></div></div>
);

const InspectorEdit: React.FC = () => {
  const project = useStore((s) => s.project);
  const sel = useStore((s) => s.sel);
  const stars = useStore((s) => s.stars);
  const view = useStore((s) => s.view);
  const lib = useStore((s) => s.library);
  const fps = project.fps;
  const dur = project.duration;
  const replAll = useStore((s) => s.replAll);
  const findSrc = useStore((s) => s.findSrc);
  const [swapAll, setSwapAll] = useState(false);
  const [swapQ, setSwapQ] = useState("");
  const replace = (clipId: string, a: LibItem) => { void replaceSfx(clipId, a).then(() => previewClipId(clipId)); };

  if (!sel) {
    return (
      <div className="pad">
        <p className="hint">{project.picture ? "Click a sound, the voice or the music to edit it here." : "Click any clip, window or track to edit it here. The whole right column scrolls."}</p>
        <MixBox />
        <div className="sub">Keys</div>
        <ul className="keys">
          <li><kbd>Space</kbd> play / pause</li>
          <li><kbd>←</kbd><kbd>→</kbd> step a frame · <kbd>Shift</kbd> = 1 s</li>
          <li><kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Y</kbd> undo / redo</li>
          <li><kbd>Del</kbd> delete · <kbd>Ctrl</kbd>+<kbd>D</kbd> duplicate</li>
          <li><kbd>N</kbd> snapping · <kbd>A</kbd> show active</li>
          {!project.picture && <li><kbd>F</kbd> frame editor · <kbd>V</kbd> 3D view · <kbd>R</kbd> level · <kbd>Esc</kbd> back</li>}
          {!project.picture && <li>3D view: wheel = zoom · <kbd>Alt</kbd>+drag = orbit · <kbd>Shift</kbd>+drag = pan</li>}
          <li>Every number: <b>drag its name</b> left / right to scrub (<kbd>Shift</kbd> faster, <kbd>Alt</kbd> finer), double-click the name to reset, ↑ ↓ keys in the box.</li>
        </ul>
      </div>
    );
  }

  /* ---------------------------------------------------------------- sound clip */
  if (sel.kind === "sfx") {
    const c = project.audio.sfx.find((x) => x.id === sel.id);
    if (!c) return null;
    const set = (fn: (x: NonNullable<typeof c>) => void, key: string) => mutate((p) => { const x = p.audio.sfx.find((q) => q.id === c.id); if (x) fn(x); }, key + c.id);
    const alts = lib.filter((l) => (swapAll || l.lane === c.lane) && (!swapQ || (l.label + l.type).toLowerCase().includes(swapQ.toLowerCase()))).sort((x, y) => Number(!!y.own) - Number(!!x.own) || Number(stars.includes(y.src)) - Number(stars.includes(x.src))); // this video's own sounds, then starred
    const nSrc = project.audio.sfx.filter((x) => x.src === c.src).length;
    const nSame = project.audio.sfx.filter((x) => fam(x.src) === fam(c.src)).length;   // this sound + its press/release pair
    const all = replAll && nSame > 1;
    /** "Do for all N uses": Volume and Speed move every use by the SAME amount (so their small differences stay), Group and Mute are set the same on every use; Moment always stays per clip */
    const setVol = (n: number) => mutate((p) => { const t = p.audio.sfx.find((q) => q.id === c.id); if (!t) return; const d = n - gToDb(t.gain); p.audio.sfx.forEach((x) => { if (x === t || (all && fam(x.src) === fam(t.src))) x.gain = dToG(gToDb(x.gain) + d); }); }, "g" + (all ? "all" + c.src : c.id));
    const setRate = (n: number) => mutate((p) => { const t = p.audio.sfx.find((q) => q.id === c.id); if (!t) return; const k = n / t.rate; p.audio.sfx.forEach((x) => { if (x === t || (all && fam(x.src) === fam(t.src))) x.rate = Math.min(RATE_MAX, Math.max(RATE_MIN, +(x.rate * k).toFixed(3))); }); }, "r" + (all ? "all" + c.src : c.id));
    const setPan = (n: number) => mutate((p) => { const t = p.audio.sfx.find((q) => q.id === c.id); if (!t) return; const d = n / 100 - (t.pan ?? 0); p.audio.sfx.forEach((x) => { if (x === t || (all && fam(x.src) === fam(t.src))) x.pan = Math.min(1, Math.max(-1, +((x.pan ?? 0) + d).toFixed(3))); }); }, "pan" + (all ? "all" + c.src : c.id));
    const setSame = (fn: (x: NonNullable<typeof c>) => void, key: string) => mutate((p) => { const t = p.audio.sfx.find((q) => q.id === c.id); if (!t) return; p.audio.sfx.forEach((x) => { if (x === t || (all && fam(x.src) === fam(t.src))) fn(x); }); }, key + (all ? "all" + c.src : c.id));
    return (
      <div className="pad">
        <div className="title">{c.label} <small className="lane">{c.lane}</small></div>
        <ReplaceFromComputer clipId={c.id} />
        {nSame > 1 && <label className="chk" title="Volume and Speed change every use by the same amount, Group, Mute and Replace are applied to every use. Moment stays per clip."><input type="checkbox" checked={replAll} onChange={(e) => setState({ replAll: e.target.checked })} /> Do for all {nSame} uses of this sound</label>}
        <Field label="Moment" value={c.t} min={0} max={dur} step={0.01} unit="s" steppers hint="The second this sound is about (its hit / peak lands here)" set={(n) => set((x) => (x.t = n), "t")} />
        <Field label="Volume" value={Math.round(((gToDb(c.gain) + 40) / 40) * 1000) / 10} min={0} max={100} step={1} unit="%" def={Math.round(((gToDb(c.gain) + 40) / 40) * 1000) / 10} hint={all ? `Changes all ${nSame} uses by the same amount` : "Volume of this one sound"} set={(n) => setVol((n / 100) * 40 - 40)} />
        <Field label="Speed" value={c.rate} min={RATE_MIN} max={RATE_MAX} step={0.01} def={1} unit="×" hint={all ? `Changes all ${nSame} uses by the same factor (also the pitch a little)` : "Playback speed (also changes the pitch a little)"} set={setRate} />
        <Field label="Left / right" value={Math.round((c.pan ?? 0) * 100)} min={-100} max={100} step={1} def={0} hint={all ? `Moves all ${nSame} uses by the same amount` : "-100 = only the left ear, 0 = centre, 100 = only the right ear"} set={setPan} />
        <div className="fld"><span className="fl plain">Group</span><div className="fc">
          <select className="tx" value={c.lane} onChange={(e) => setSame((x) => (x.lane = e.target.value as typeof x.lane), "lane")} title="Which timeline lane this sound sits in (manage the groups with ⚙ in the sound list)">
            {groupsOf(project).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div></div>
        <label className="chk"><input type="checkbox" checked={!!c.muted} onChange={(e) => setSame((x) => (x.muted = e.target.checked), "m")} /> {all ? `Mute all ${nSame} uses` : "Mute this sound"}</label>
        <div className="btns">
          <button onClick={() => void previewClip(c)} title="This sound as it plays in the video: its volume, speed and left / right">▶ Listen</button>
          <button onClick={() => seek(Math.max(0, c.t - 1) * fps)}>Go to</button>
          <button onClick={duplicateSelection}>Duplicate</button>
          <button className={findSrc === c.src ? "lit" : ""} onClick={() => setFind(c.src)} title="Highlight every place this same sound is used on the timeline">◎ All uses ({nSrc})</button>
          <button className="danger" onClick={deleteSelection}>Delete</button>
        </div>
        <div className="sub">Replace with another sound</div>
        
        <div className="swaptools">
          <input className="tx" placeholder="Search sounds…" value={swapQ} onChange={(e) => setSwapQ(e.target.value)} />
          <button className={"chip" + (swapAll ? " on" : "")} onClick={() => setSwapAll(!swapAll)} title="Also show sounds from the other groups (whooshes, taps, clicks, hits)">All groups</button>
        </div>
        <div className="swap">
          {alts.map((a) => (
            <div key={a.id} className={"swap-row" + (a.src === c.src ? " on" : "")} onClick={() => { if (a.src !== c.src) replace(c.id, a); }}>
              <b>{stars.includes(a.src) && <span className="starmark">★ </span>}{a.label.replace(/\.(wav|mp3)$/i, "")}</b><small>{a.lane} · {a.type.replace(/_/g, " ")} · {a.dur.toFixed(2)} s{a.src === c.src ? " · current" : ""}</small>
            </div>
          ))}
          {alts.length === 0 && <div className="aempty">no sounds match</div>}
        </div>
      </div>
    );
  }

  /* ---------------------------------------------------------------- camera move */
  if (sel.kind === "move") {
    const m = project.moves.find((x) => x.id === sel.id);
    if (!m) return null;
    const set = (fn: (x: NonNullable<typeof m>) => void, key: string) => mutate((p) => { const x = p.moves.find((q) => q.id === m.id); if (x) fn(x); }, key + m.id);
    const targetVal = typeof m.target === "string" ? m.target : m.target ? "custom" : "overview";
    const pose = typeof m.target === "object" && m.target ? m.target : null;
    const orig = DEFAULT_MOVE_SPECS.find((s) => s.id === m.id); // the reset arrows go back to the ORIGINAL value of this move
    const setPose = (k: "x" | "y" | "zoom", n: number) => set((x) => { if (typeof x.target === "object") x.target[k] = n; }, "p" + k);
    return (
      <div className="pad">
        <div className="title">{m.kind === "go" ? "Camera glide" : "Slow drift"} <small className="lane">{(m.b - m.a).toFixed(2)} s long</small></div>
        {m.kind === "go" && <Text label="Name" v={m.name ?? ""} set={(s) => set((x) => (x.name = s), "n")} />}
        <Field label="Start" value={m.a} min={0} max={dur} step={0.05} unit="s" steppers set={(n) => set((x) => (x.a = Math.min(n, x.b - 0.1)), "a")} />
        <Field label="End" value={m.b} min={0} max={dur} step={0.05} unit="s" steppers set={(n) => set((x) => (x.b = Math.max(n, x.a + 0.1)), "b")} hint="1.0–1.3 s feels smooth for a glide" />
        {m.kind === "go" ? (
          <>
            <div className="fld"><span className="fl plain">Glide to</span><div className="fc">
              <select className="tx" value={targetVal} onChange={(e) => { const v = e.target.value; set((x) => { if (v === "custom") x.target = { x: 1400, y: 950, zoom: 0.6 }; else x.target = v as WinKey | "overview"; }, "tg"); }}>
                <option value="overview">Overview (whole board)</option>
                {project.windows.map((w) => <option key={w.key} value={w.key}>{w.label} · {w.title}</option>)}
                <option value="custom">Custom view…</option>
              </select>
            </div></div>
            {pose && (
              <>
                <div className="sub">What the camera captures at the end</div>
                <Field label="Zoom" value={pose.zoom} min={0.2} max={2.5} step={0.01} unit="×" steppers mul={1.1} hint="Below 1 = zoomed out (more of the board), above 1 = closer" set={(n) => setPose("zoom", n)} />
                <div className="chips">
                  {[0.35, 0.6, 1, 1.5].map((z) => <button key={z} className={"chip" + (Math.abs(pose.zoom - z) < 0.01 ? " on" : "")} onClick={() => setPose("zoom", z)}>{z}×</button>)}
                </div>
                <Field label="Centre X" value={pose.x} min={-1200} max={6000} step={10} hard={false} set={(n) => setPose("x", n)} />
                <Field label="Centre Y" value={pose.y} min={-400} max={2400} step={10} hard={false} set={(n) => setPose("y", n)} />
              </>
            )}
            <div className="btns">
              <button onClick={() => setState({ view: { on: true, frame: true, x: 1400, y: 950, zoom: 0.34, rx: 0, ry: 0 } })} title="See the whole board and drag the blue frame to choose what the camera captures at the end of this glide">Edit frame on the board</button>
              <button onClick={() => { const c = view.on && !view.frame ? view : camAt(ph.frame); set((x) => { x.target = { x: Math.round(c.x), y: Math.round(c.y), zoom: +c.zoom.toFixed(3) }; }, "use"); }} title="Make this glide end exactly where the camera is looking now">Use current view</button>
            </div>
          </>
        ) : (
          <>
            <div className="sub">Motion during the drift</div>
            <Field label="Zoom in" value={((m.zoom ?? 1) - 1) * 100} min={0} max={15} step={0.1} def={((orig?.zoom ?? 1.04) - 1) * 100} unit="%" steppers hint="How much closer the camera gets (0 = none)" set={(n) => set((x) => (x.zoom = 1 + n / 100), "dz")} />
            <Field label="Slide X" value={m.dx ?? 0} min={-200} max={200} step={1} def={orig?.dx ?? 0} unit="px" steppers hard={false} set={(n) => set((x) => (x.dx = n), "dx")} />
            <Field label="Slide Y" value={m.dy ?? 0} min={-200} max={200} step={1} def={orig?.dy ?? 0} unit="px" steppers hard={false} set={(n) => set((x) => (x.dy = n), "dy")} />
            <div className="btns"><button onClick={() => set((x) => { x.zoom = 1; x.dx = 0; x.dy = 0; }, "still")} title="Make the camera stand still during this drift">Make it still</button></div>
          </>
        )}
        <div className="sub">Speed curve of this move</div>
        <BezierEditor value={m.ease ?? (m.kind === "go" ? EASE_MOVE_ARGS : EASE_DRIFT_ARGS)} onChange={(e) => set((x) => (x.ease = e), "ez")} onReset={() => set((x) => { delete x.ease; }, "ezr")} />
        <div className="btns">
          <button onClick={() => seek(Math.max(0, m.a - 0.5) * fps)}>Go to</button>
          <button className="danger" onClick={deleteSelection}>Delete</button>
        </div>
      </div>
    );
  }

  /* ---------------------------------------------------------------- window */
  if (sel.kind === "window") {
    const w = project.windows.find((x) => x.key === sel.id);
    if (!w) return null;
    const set = (fn: (x: NonNullable<typeof w>) => void, key: string) => mutate((p) => { const x = p.windows.find((q) => q.key === w.key); if (x) fn(x); }, key + w.key);
    return (
      <div className="pad">
        <div className="title">{w.label} <small className="lane">window</small></div>
        <Text label="Title" v={w.title} set={(s) => set((x) => (x.title = s), "t")} />
        <Text label="Label" v={w.label} set={(s) => set((x) => (x.label = s), "l")} />
        <Field label="Appears" value={w.appear} min={0} max={dur} step={0.05} unit="s" steppers set={(n) => set((x) => (x.appear = n), "ap")} />
        <div className="sub">Place on the board</div>
        <Field label="X" value={w.x} min={-1200} max={6000} step={50} hard={false} unit="px" set={(n) => set((x) => (x.x = n), "x")} />
        <Field label="Y" value={w.y} min={-400} max={2400} step={50} hard={false} unit="px" set={(n) => set((x) => (x.y = n), "y")} />
        <Field label="Depth" value={w.z} min={-150} max={150} step={1} def={0} hint="Positive = floats closer to the camera, negative = farther" set={(n) => set((x) => (x.z = n), "z")} />
        <div className="btns"><button onClick={() => { seek((w.appear + 0.4) * fps); setState({ view: { ...view, on: true, frame: false, x: w.x, y: w.y, zoom: 0.8 } }); }}>Look at it in 3D</button></div>
        <div className="sub">Animate this window</div>
        <div className="btns">
          <button onClick={() => addKey(`win.${w.key}.z`, ph.frame / fps)} title="Adds a keyframe for how close / far it floats">◆ Depth</button>
          <button onClick={() => addKey(`win.${w.key}.x`, ph.frame / fps)}>◆ Move X</button>
          <button onClick={() => addKey(`win.${w.key}.y`, ph.frame / fps)}>◆ Move Y</button>
        </div>
        <small className="hintline">Each button adds a keyframe at the playhead and opens the Graph editor.</small>
      </div>
    );
  }

  /* ---------------------------------------------------------------- voice / music */
  if (sel.kind === "voice" || sel.kind === "music") {
    const isV = sel.kind === "voice";
    const tr = isV ? project.audio.voice : project.audio.music;
    const set = (fn: (x: typeof project.audio.music) => void, key: string) => mutate((p) => fn((isV ? p.audio.voice : p.audio.music) as typeof project.audio.music), key);
    return (
      <div className="pad">
        <div className="title">{isV ? "Voice" : "Music"} <small className="lane">{tr.src.split("/").pop()}</small></div>
        <Field label="Volume" value={toDb(tr.gain)} min={-40} max={8} step={0.5} def={0} unit="dB" hint="0 dB = the normal level" set={(n) => set((x) => (x.gain = fromDb(n)), "tg")} />
        <label className="chk"><input type="checkbox" checked={!!tr.muted} onChange={(e) => set((x) => (x.muted = e.target.checked), "tm")} /> Mute</label>
        {!isV && (
          <>
            <div className="btns"><button onClick={createMusicCurve} title="Turns the sections below into an editable volume curve">◆ Edit volume as a curve</button></div>
            {project.channels?.["music.db"] && <p className="hint">The volume curve is active and replaces the sections below. <a href="#" onClick={(e) => { e.preventDefault(); openGraph("music.db"); }}>Open it</a></p>}
            <div className="sub">Music level by section</div>
            {project.audio.music.zones.map((z, i) => (
              <div key={i} className="zbox">
                <small>{z[0].toFixed(1)}–{z[1].toFixed(1)} s</small>
                <Field label="Level" value={z[2]} min={-60} max={0} step={1} unit="dB" set={(n) => mutate((p) => { p.audio.music.zones[i][2] = n; }, "z2" + i)} />
              </div>
            ))}
          </>
        )}
      </div>
    );
  }
  return null;
};

/** the right-hand panel: "Selected" (edit one thing) and "Active now" (everything happening at the playhead) */
export const Inspector: React.FC = () => {
  const tab = useStore((s) => s.inspTab);
  const showActive = useStore((s) => s.showActive);
  return (
    <div className="panel insp">
      <div className="tabs small">
        <button className={tab === "edit" || !showActive ? "on" : ""} onClick={() => setState({ inspTab: "edit" })}>Selected</button>
        <button className={tab === "active" && showActive ? "on" : ""} onClick={() => setState({ inspTab: "active", showActive: true })}>Active now</button>
      </div>
      {tab === "active" && showActive ? <ActivePanel /> : <InspectorEdit />}
    </div>
  );
};
