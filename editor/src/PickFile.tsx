import React, { useRef, useState } from "react";
import { getState, laneColor, libGain, replaceSfx, useStore } from "./store";
import { importFiles } from "./userLib";
import { previewSound } from "./util";
import { previewClipId } from "./sfxEngine";

/** TWO simple ways to replace the selected sound:
 *   1) 📁 From a folder…   -> the normal "choose a file" window of the computer (the file is also saved into My sounds)
 *   2) 🎵 From my sounds… -> a list of the sounds you already brought in before; click one */
export const ReplaceFromComputer: React.FC<{ clipId: string; compact?: boolean }> = ({ clipId, compact }) => {
  const input = useRef<HTMLInputElement>(null);
  const lib = useStore((s) => s.library);
  const mine = lib.filter((l) => l.set === "user");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [openList, setOpenList] = useState(false);
  const [q, setQ] = useState("");

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true); setMsg(""); setOpenList(false);
    try {
      const [item] = await importFiles([file]);
      if (!item) { setMsg("Could not read that file (is it a sound file?)"); return; }
      if (!getState().project.audio.sfx.find((c) => c.id === clipId)) { setMsg("That sound clip is no longer selected."); return; }
      await replaceSfx(clipId, item); previewClipId(clipId);
      setMsg(`Replaced with “${file.name}” (also saved in My sounds)`);
    } catch (e) { setMsg(String((e as Error).message)); } finally { setBusy(false); }
  };

  const use = (id: string) => {
    const it = lib.find((l) => l.id === id); if (!it) return;
    void replaceSfx(clipId, it).then(() => previewClipId(clipId));
    setMsg(`Replaced with “${it.label}”`); setOpenList(false);
  };
  const shown = mine.filter((m) => !q || m.label.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className={"pickfile" + (compact ? " compact" : "")}>
      <input ref={input} type="file" accept="audio/*,.wav,.mp3,.ogg,.flac,.m4a,.aac,.aif,.aiff,.opus" style={{ display: "none" }}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; onFile(f); }} />
      <div className="two">
        <button className="bigbtn" disabled={busy} onClick={() => input.current?.click()} title="Opens the file window of your computer: pick any sound from any folder. It replaces the selected sound and is saved in My sounds.">
          {busy ? "Importing…" : "📁 From a folder…"}
        </button>
        <button className={"bigbtn alt" + (openList ? " on" : "")} onClick={() => setOpenList(!openList)} title="Pick from the sounds you already imported">
          🎵 From my sounds{mine.length ? ` (${mine.length})` : ""}
        </button>
      </div>
      {openList && (
        <div className="minebox">
          {mine.length === 0 ? (
            <div className="aempty">No sounds yet. Use <b>From a folder…</b> once and the sound is saved here for next time.</div>
          ) : (
            <>
              <input className="tx" placeholder="Search my sounds…" value={q} onChange={(e) => setQ(e.target.value)} />
              <div className="minelist">
                {shown.map((m) => (
                  <div key={m.id} className="mine-row" onClick={() => use(m.id)} title={`${m.label}\n${m.lane} · ${m.dur.toFixed(2)} s\nClick to use`}>
                    <button className="play" onClick={(e) => { e.stopPropagation(); previewSound(m.src, libGain(m, getState().project)); }} title="Listen">▶</button>
                    <i style={{ background: laneColor(m.lane) }} />
                    <span className="nm">{m.label.replace(/\.(wav|mp3|ogg|flac|m4a|aac|aif|aiff|opus)$/i, "")}</span>
                    <small>{m.dur.toFixed(1)}s</small>
                  </div>
                ))}
                {shown.length === 0 && <div className="aempty">no match</div>}
              </div>
            </>
          )}
        </div>
      )}
      {msg && <small className="pmsg">{msg}</small>}
    </div>
  );
};
