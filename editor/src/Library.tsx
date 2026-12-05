import React, { useEffect, useRef, useState } from "react";
import { BOARD } from "../../src/v3/Pilot3";
import { toggleStar, ph, groupsOf, groupOf, addSfx, laneColor, libGain, playerRef, replaceSfx, seek, setFind, setState, toggleFindMode, useStore, usePlayhead, type LibItem } from "./store";
import { adopt, browse, fileUrl, importFiles, removeUserSound, type Browse } from "./userLib";
import { previewFile, previewSound } from "./util";
import { previewClipId } from "./sfxEngine";

const clean = (s: string) => s.replace(/\.(wav|mp3|ogg|flac|m4a|aac|aif|aiff|opus)$/i, "");
type Source = "project" | "mine" | "browse";
let segTimer: ReturnType<typeof setTimeout> | undefined;
/** filled in by the server for the computer it runs on */
declare const __SILKY_PACK__: string;
declare const __SILKY_HOME__: string;
const PACK_DIR = __SILKY_PACK__;

export const Library: React.FC = () => {
  const lib = useStore((s) => s.library);
  const tab = useStore((s) => s.tab);
  const project = useStore((s) => s.project);
  const sel = useStore((s) => s.sel);
  const replAll = useStore((s) => s.replAll);
  const findSrc = useStore((s) => s.findSrc);
  const findMode = useStore((s) => s.findMode);
  const importNote = useStore((s) => s.importNote);
  const stars = useStore((s) => s.stars);
  const [onlyStars, setOnlyStars] = useState(false);
  usePlayhead(0); // no re-render per frame: click handlers read ph.frame
  const [source, setSource] = useState<Source>("project");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({ whoosh: true, ui: true, click: true, hit: true });
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const fps = project.fps;

  const selClip = sel?.kind === "sfx" ? project.audio.sfx.find((c) => c.id === sel.id) : undefined;
  const nSame = selClip ? project.audio.sfx.filter((c) => c.src === selClip.src).length : 0;
  const used = project.audio.sfx.reduce<Record<string, number>>((m, c) => { m[c.src] = (m[c.src] ?? 0) + 1; return m; }, {});
  const mine = lib.filter((l) => l.set === "user");
  const starred = (l: LibItem) => stars.includes(l.src);
  const match = (l: LibItem) => (!onlyStars || starred(l)) && (!q || (l.label + l.type).toLowerCase().includes(q.toLowerCase()));
  const starsFirst = (a: LibItem, b: LibItem) => Number(!!b.own) - Number(!!a.own) || Number(starred(b)) - Number(starred(a)); // this video's own sounds, then starred, on top of every group (stable sort keeps the rest in order)
  const hear = (it: LibItem) => previewSound(it.src, libGain(it, project));
  const replace = (clipId: string, it: LibItem) => { void replaceSfx(clipId, it).then(() => previewClipId(clipId)); };
  const groups = groupsOf(project);
  const rows = (lane: string) => lib.filter((l) => groupOf(l, project) === lane && (onlyStars || (l.set !== "user" && (all || l.set === "sig" || starred(l)))) && match(l)).sort(starsFirst); // "Starred" shows every starred sound, your imported ones too

  const repTitle = (src: string) => selClip ? (selClip.src === src ? "This clip already uses this sound" : `Replace “${clean(selClip.label)}” with this sound`) : "Select a sound clip on the timeline first, then press ⇄ to replace it with this sound";

  const Row = ({ it, del, noRep }: { it: LibItem; del?: boolean; noRep?: boolean }) => (
    <div key={it.id} className={"lib-row" + (starred(it) ? " starred" : "") + (used[it.src] ? " used" : "") + (findSrc === it.src ? " finding" : "") + (findMode ? " pick" : "")}
      onClick={(e) => { if (findMode && !(e.target as HTMLElement).closest("button")) setFind(it.src); }} draggable title={`${it.pack_file ?? it.label}\n${it.type.replace(/_/g, " ")} · ${it.lane} · ${it.dur.toFixed(2)} s${used[it.src] ? " · used ×" + used[it.src] : ""}`}
      onDragStart={(e) => { e.dataTransfer.setData("text/silky-lib", it.id); e.dataTransfer.effectAllowed = "copy"; }}>
      <button className="play" title="Listen" onClick={() => hear(it)}>▶</button>
      <span className="nm">{it.own && <i className="owndot" title="A sound made for this video" />}{clean(it.label)}</span>
      {used[it.src] ? <em className="uc" title={`used ${used[it.src]} time(s) in the video`}>×{used[it.src]}</em> : null}
      <button className={"star" + (starred(it) ? " on" : "")} title={starred(it) ? "Starred: Claude prefers this sound when it builds a video. Click to remove the star" : "Star this sound: Claude will prefer starred sounds when it builds a video"} onClick={() => toggleStar(it)}>{starred(it) ? "★" : "☆"}</button>
      {!noRep && <button className="rep" disabled={!selClip || selClip.src === it.src} title={repTitle(it.src)} onClick={() => { if (selClip) replace(selClip.id, it); }}>⇄</button>}
      <button className="add" title="Add at the playhead" onClick={() => addSfx(it, ph.frame / fps)}>+</button>
      {del && <button className="del" title="Remove from My sounds" onClick={() => { if (confirm(`Remove “${clean(it.label)}” from My sounds? Clips using it stay in the video.`)) void removeUserSound(it.id); }}>×</button>}
    </div>
  );

  const doFiles = async (files: FileList | File[] | null) => {
    const list = Array.from(files ?? []).filter((f) => /\.(wav|mp3|ogg|flac|m4a|aac|aif|aiff|opus)$/i.test(f.name));
    if (!list.length) { if (files?.length) setState({ importNote: "No sound files in what you chose (wav, mp3, ogg, flac, m4a, aac, aif, opus)." }); return; }
    setBusy(`importing ${list.length} file${list.length > 1 ? "s" : ""}…`);
    try { await importFiles(list); } finally { setBusy(""); }
  };

  /* ------------------------------------------------ browse a folder on this computer */
  const [folder, setFolder] = useState<Browse | null>(null);
  const [pathText, setPathText] = useState(() => { try { return localStorage.getItem("silky.lastFolder") ?? (PACK_DIR || __SILKY_HOME__); } catch { return PACK_DIR || __SILKY_HOME__; } });
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("silky.folders") ?? "[]"); } catch { return []; } });
  const go = async (p: string) => {
    try { const b = await browse(p); setFolder(b); setPathText(b.path); setErr(""); try { localStorage.setItem("silky.lastFolder", b.path); } catch { /* private mode */ } }
    catch (e) { setErr(String((e as Error).message)); }
  };
  useEffect(() => { if (source === "browse" && !folder) go(pathText); }, [source]); // eslint-disable-line react-hooks/exhaustive-deps
  const saveFolder = () => { if (!folder) return; const s = [folder.path, ...saved.filter((x) => x !== folder.path)].slice(0, 8); setSaved(s); try { localStorage.setItem("silky.folders", JSON.stringify(s)); } catch { /* private mode */ } };
  const sep = (p: string) => (p.endsWith("\\") || p.endsWith("/") ? p : p + (p.includes("\\") ? "\\" : "/")); // the folder's own kind of slash

  const useFile = async (name: string, how: "replace" | "add") => {
    if (!folder) return;
    setBusy("importing " + name + "…");
    try {
      const it = await adopt(sep(folder.path) + name);
      if (how === "replace" && selClip) replace(selClip.id, it); else { addSfx(it, ph.frame / fps); hear(it); }
    } catch (e) { setErr(String((e as Error).message)); } finally { setBusy(""); }
  };

  const FileRow = ({ f }: { f: { name: string; size: number } }) => (
    <div key={f.name} className="lib-row" title={`${folder ? sep(folder.path) : ""}${f.name}\n${(f.size / 1024).toFixed(0)} KB`}>
      <button className="play" title="Listen" onClick={() => previewFile(fileUrl(sep(folder!.path) + f.name))}>▶</button>
      <span className="nm">{clean(f.name)}</span>
      <small className="du">{f.size > 1e6 ? (f.size / 1e6).toFixed(1) + "M" : Math.round(f.size / 1024) + "K"}</small>
      <button className="rep" disabled={!selClip} title={selClip ? `Replace “${clean(selClip.label)}” with this file` : "Select a sound clip on the timeline first, then press ⇄"} onClick={() => useFile(f.name, "replace")}>⇄</button>
      <button className="add" title="Add this file at the playhead" onClick={() => useFile(f.name, "add")}>+</button>
    </div>
  );

  const findClips = findSrc ? project.audio.sfx.filter((c) => c.src === findSrc).sort((a, b) => a.t - b.t) : [];
  const findItem = findSrc ? lib.find((l) => l.src === findSrc) : undefined;
  const curIdx = sel?.kind === "sfx" ? findClips.findIndex((c) => c.id === sel.id) : -1;
  /** go to the next / previous use, CYCLIC (after the last comes the first). The playhead lands 0.6 s BEFORE the start of the file (not before its "moment"), and the clip is played once in context so you hear all of it. */
  const jump = (dir: 1 | -1) => {
    const n = findClips.length; if (!n) return;
    let idx: number;
    if (curIdx >= 0) idx = (curIdx + dir + n) % n;
    else { const now = ph.frame / fps; idx = dir > 0 ? findClips.findIndex((c) => c.t > now) : findClips.map((c) => c.t < now).lastIndexOf(true); if (idx < 0) idx = dir > 0 ? 0 : n - 1; }
    const c = findClips[idx];
    const start = c.t - c.anchor / c.rate, lead = 0.6;
    const from = Math.max(0, start - lead);
    seek(from * fps);
    setState({ sel: { kind: "sfx", id: c.id } });
    const pl = playerRef.current;
    if (pl) {
      clearTimeout(segTimer);
      pl.play();
      segTimer = setTimeout(() => pl.pause(), (start + c.dur / c.rate + 0.5 - from) * 1000);
    }
  };
  const findbar = findSrc ? (
    <div className="findbar">
      <span className="ft" title={`${findClips.length} use(s) of ${findItem ? clean(findItem.label) : "this sound"} are lit on the timeline`}>◎ <b>{findClips.length}</b> · {findItem ? clean(findItem.label) : "this sound"}</span>
      <span className="fbtn">
        <button onClick={() => jump(-1)} title="Previous use (after the first comes the last). Plays it once so you hear the whole sound.">◀</button>
        <i>{curIdx >= 0 ? curIdx + 1 : "–"}/{findClips.length}</i>
        <button onClick={() => jump(1)} title="Next use (after the last comes the first). Plays it once so you hear the whole sound.">▶</button>
        <button className="done" onClick={() => setState({ findSrc: null, findMode: false })} title="Finished: turn Show uses off">Done</button>
      </span>
    </div>
  ) : null;

  return (
    <div className="panel lib" onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); }} onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); doFiles(e.dataTransfer.files); setSource("mine"); } }}>
      <div className="tabs">
        <button className={tab === "sounds" ? "on" : ""} onClick={() => setState({ tab: "sounds" })}>Sounds</button>
        {!project.picture && <button className={tab === "windows" ? "on" : ""} onClick={() => setState({ tab: "windows" })}>Windows</button>}
      </div>
      {tab === "sounds" || project.picture ? (
        <>
          <div className="srcseg">
            <button className={source === "project" ? "on" : ""} onClick={() => setSource("project")} title="The sounds used in this video and your pack's alternatives">Project</button>
            <button className={source === "mine" ? "on" : ""} onClick={() => setSource("mine")} title="Sounds you imported from your computer">My sounds{mine.length ? ` (${mine.length})` : ""}</button>
            <button className={source === "browse" ? "on" : ""} onClick={() => setSource("browse")} title="Browse any folder on this computer, listen, and use a file">Browse…</button>
            <button className="gear" onClick={() => setState({ groupsOpen: true })} title="Groups: create, rename, recolour, delete and sort your sounds by hand, or regroup automatically">⚙</button>
          </div>
          <div className="lib-tools">
            <input placeholder={source === "browse" ? "Filter this folder…" : "Search sounds…"} value={q} onChange={(e) => setQ(e.target.value)} />
            {source === "project" && <button className={"chip" + (all ? " on" : "")} onClick={() => setAll(!all)} title="Also show every alternative take from your pack">All takes</button>}
            {source === "mine" && <button className="chip accent" onClick={() => fileInput.current?.click()} title="Choose sound files from your computer">Import…</button>}
          </div>
          <input ref={fileInput} type="file" multiple accept="audio/*,.wav,.mp3,.ogg,.flac,.m4a,.aac,.aif,.aiff,.opus" style={{ display: "none" }} onChange={(e) => { doFiles(e.target.files); e.target.value = ""; }} />
          <div className="modebar">
            <button className={"chip act" + (findMode ? " on" : "")} onClick={toggleFindMode} title="Turn on, then click any sound in the list: every place it is used lights up on the timeline (Esc to stop)">◎ Show uses</button>
            <button className={"chip star" + (onlyStars ? " on" : "")} onClick={() => setOnlyStars(!onlyStars)} title="Show only your starred sounds">{onlyStars ? "★" : "☆"} Starred <small>{stars.length}</small></button>
            {findMode && !findSrc && <span className="dimtxt">click a sound below</span>}
          </div>
          {findbar}
          {busy && <div className="busy">{busy}</div>}
          {importNote && <div className="err" role="alert">{importNote} <button className="chip" onClick={() => setState({ importNote: "" })}>OK</button></div>}

          {source === "project" && (
            <div className="lib-list">
              {groups.map((g) => (
                <div key={g.id}>
                  <div className="lib-h" onClick={() => setOpen({ ...open, [g.id]: !(open[g.id] ?? true) })}><i style={{ background: g.color }} />{g.name}<span>{rows(g.id).length}</span></div>
                  {(open[g.id] ?? true) && rows(g.id).map((it) => Row({ it }))}
                </div>
              ))}
              <p className="hint">Drag onto the timeline, or press + to drop at the playhead. Want other sounds? Use <b>My sounds</b> or <b>Browse…</b>.</p>
            </div>
          )}

          {source === "mine" && (
            <div className="lib-list">
              {mine.length === 0 && (
                <div className="dropzone" onClick={() => fileInput.current?.click()}>
                  <b>Import your own sounds</b>
                  <span>Click here to choose files, or drag sound files onto this panel (wav, mp3, ogg, flac, m4a…).</span>
                  <span>Or use <b>Browse…</b> to look through a whole folder without importing it first.</span>
                </div>
              )}
              {groups.map((g) => {
                const items = mine.filter((m) => groupOf(m, project) === g.id && match(m)).sort(starsFirst);
                return items.length ? (
                  <div key={g.id}>
                    <div className="lib-h"><i style={{ background: g.color }} />{g.name}<span>{items.length}</span></div>
                    {items.map((it) => Row({ it, del: true, noRep: true }))}
                  </div>
                ) : null;
              })}
              {mine.length > 0 && <p className="hint">The group is guessed from the name and the sound. Wrong? Open ⚙ to regroup (automatic or by hand).</p>}
            </div>
          )}

          {source === "browse" && (
            <div className="lib-list">
              <div className="pathbar">
                <input value={pathText} onChange={(e) => setPathText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") go(pathText); }} placeholder={__SILKY_HOME__.startsWith("/") ? "Folder path, e.g. /Users/you/Sounds" : "Folder path, e.g. D:\\Sounds"} />
                <button className="chip" onClick={() => go(pathText)}>Go</button>
              </div>
              {err && <div className="err">{err}</div>}
              <div className="folders">
                {PACK_DIR && <button className="chip" onClick={() => go(PACK_DIR)} title={PACK_DIR}>Ultimate pack</button>}
                {saved.map((s) => <button key={s} className="chip" onClick={() => go(s)} title={s}>{s.split(/[\\/]/).filter(Boolean).pop()}</button>)}
                {folder && !saved.includes(folder.path) && <button className="chip" onClick={saveFolder} title="Remember this folder">★ Save this folder</button>}
              </div>
              {folder && (
                <>
                  <div className="crumb" title={folder.path}>{folder.path}</div>
                  {folder.parent && <div className="dir" onClick={() => go(folder.parent!)}>↩ ..</div>}
                  {folder.dirs.filter((d) => !q || d.toLowerCase().includes(q.toLowerCase())).map((d) => <div key={d} className="dir" onClick={() => go(sep(folder.path) + d)}>📁 {d}</div>)}
                  {folder.files.filter((f) => !q || f.name.toLowerCase().includes(q.toLowerCase())).slice(0, 300).map((f) => FileRow({ f }))}
                  {folder.files.length === 0 && folder.dirs.length === 0 && <p className="hint">No sound files here.</p>}
                  {folder.files.length > 300 && <p className="hint">Showing the first 300 files — use the filter above to narrow down.</p>}
                </>
              )}
              <p className="hint">Press ▶ to listen straight from the folder. ⇄ or + copies the file into your project library automatically.</p>
            </div>
          )}
        </>
      ) : (
        <div className="lib-list">
          {project.windows.map((w) => {
            const b = BOARD.find((x) => x.key === w.key);
            const on = sel?.kind === "window" && sel.id === w.key;
            return (
              <div key={w.key} className={"win-row" + (on ? " on" : "")} onClick={() => { setState({ sel: { kind: "window", id: w.key } }); seek(Math.max(0, w.appear + 0.3) * fps); }}>
                <i style={{ background: laneColor("ui") }} />
                <div className="nm"><b>{w.label}</b><small>{w.title} · appears {w.appear.toFixed(2)} s{b ? "" : ""}</small></div>
              </div>
            );
          })}
          <p className="hint">Click a window to select it, then drag it on the map (right) or set its depth in the inspector.</p>
        </div>
      )}
    </div>
  );
};
