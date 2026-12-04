import React, { useEffect, useState } from "react";
import { addGroup, assignSounds, replaceSfx, deleteGroup, editGroup, groupOf, groupsOf, libGain, moveGroup, setState, useStore, type LibItem } from "./store";
import { previewSound } from "./util";
import { importFiles, removeUserSound } from "./userLib";

type Result = Record<string, { lane: string; why: string; old: string }>;
const AUDIO = /\.(wav|mp3|ogg|flac|m4a|aac|aif|aiff|opus)$/i;
const clean = (s: string) => s.replace(/\.(wav|mp3|ogg|flac|m4a|aac|aif|aiff|opus)$/i, "");

/** ⚙ Groups — a big window over the editor (Esc or × closes it).
 *  Left: the groups (create / rename / recolour / reorder / delete) and the automatic regroup buttons.
 *  Right: every sound with its group; change one with the menu in its row, or tick several and move them together. */
export const GroupManager: React.FC = () => {
  const project = useStore((s) => s.project);
  const lib = useStore((s) => s.library);
  const groups = groupsOf(project);
  const [sel, setSel] = useState<string>("all"); // group filter on the right: "all" or a group id
  const [q, setQ] = useState("");
  const [src, setSrc] = useState<"all" | "used" | "spare" | "mine">("all");
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const close = () => setState({ groupsOpen: false });

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);

  const nameOf = (id: string) => groups.find((g) => g.id === id)?.name ?? id;
  const colorOf = (id: string) => groups.find((g) => g.id === id)?.color ?? "#888";
  const count = (id: string) => lib.filter((l) => groupOf(l, project) === id).length;
  const uses = (it: LibItem) => project.audio.sfx.filter((c) => c.src === it.src).length;
  const clipCount = (id: string) => project.audio.sfx.filter((c) => c.lane === id).length;
  const shown = lib.filter((l) => (sel === "all" || groupOf(l, project) === sel) && (src === "all" || (src === "mine" ? l.set === "user" : src === "used" ? uses(l) > 0 : l.set !== "user" && uses(l) === 0)) && (!q || (l.label + " " + (l.pack_file ?? "")).toLowerCase().includes(q.toLowerCase())));

  const del = (id: string) => {
    const n = count(id), c = clipCount(id);
    if (groups.length <= 1) { setMsg("At least one group must stay."); return; }
    if ((n || c) && !confirm(`Delete “${nameOf(id)}”? Its ${n} sound(s) and ${c} clip(s) move to “${groups.find((g) => g.id !== id)?.name}”.`)) return;
    deleteGroup(id);
    if (sel === id) setSel("all");
  };

  const regroup = async (mode: "fast" | "smart") => {
    setBusy(mode === "smart" ? "Listening to your sounds… (about a minute)" : "Regrouping…"); setMsg("");
    try {
      const r = await fetch("/api/user-regroup", { method: "POST", body: JSON.stringify({ mode }) });
      const j = (await r.json()) as Result;
      if (!r.ok) throw new Error((j as unknown as { error?: string }).error ?? "failed");
      const byGroup: Record<string, LibItem[]> = {}; let changed = 0; const lines: string[] = [];
      for (const [id, v] of Object.entries(j)) {
        const it = lib.find((l) => l.id === id); if (!it) continue;
        if (!groups.some((g) => g.id === v.lane)) continue; // that default group was deleted: leave the sound where it is
        if (groupOf(it, project) !== v.lane) { (byGroup[v.lane] ??= []).push(it); changed++; lines.push(`${it.label} → ${nameOf(v.lane)} (${v.why})`); }
      }
      for (const [g, items] of Object.entries(byGroup)) assignSounds(items, g);
      setMsg(changed ? `Moved ${changed} sound(s): ` + lines.slice(0, 5).join(" · ") + (lines.length > 5 ? " …" : "") : "Everything was already in the right group.");
    } catch (e) { setMsg(String((e as Error).message)); } finally { setBusy(""); }
  };

  // ---- import sounds from this computer (buttons or drag & drop). They land in the group selected on the left, or the automatic guess when "All sounds" is selected.
  const [drag, setDrag] = useState(false);
  const doImport = async (files: File[]) => {
    const list = files.filter((f) => AUDIO.test(f.name));
    if (!list.length) { setMsg("No sound files found (wav, mp3, ogg, flac, m4a, aac, aif, opus)."); return; }
    setBusy(`Importing ${list.length} sound(s)…`); setMsg("");
    try {
      const items = await importFiles(list);
      if (sel !== "all" && items.length) assignSounds(items, sel);
      setSrc(src === "used" || src === "spare" ? "all" : src);
      setMsg(`Imported ${items.length} of ${list.length} sound(s)` + (sel !== "all" ? ` into “${nameOf(sel)}”.` : ", grouped automatically (change any in the list).") + (items.length < list.length ? " Some files could not be read." : ""));
    } catch (e) { setMsg(String((e as Error).message)); } finally { setBusy(""); }
  };
  const removeOne = async (it: LibItem) => { if (confirm(`Remove “${clean(it.label)}” from My sounds? Clips using it stay in the video.`)) await removeUserSound(it.id); };

  // ---- replace a used sound: only YOUR imported sounds are offered; the default here is "replace every use" (this default exists only in this window)
  const [repl, setRepl] = useState<string | null>(null); // library id of the row whose picker is open
  const [replAllUses, setReplAllUses] = useState(true);
  const [rq, setRq] = useState("");
  const stars = useStore((s) => s.stars);
  const mine = lib.filter((l) => l.set === "user").sort((a, b) => Number(stars.includes(b.src)) - Number(stars.includes(a.src))); // starred first
  const replOld = repl ? lib.find((l) => l.id === repl) ?? null : null;
  const doReplace = (old: LibItem, nu: LibItem) => {
    const clips = project.audio.sfx.filter((c) => c.src === old.src).sort((a, b) => a.t - b.t);
    if (!clips.length) return;
    void replaceSfx(clips[0].id, nu, replAllUses);
    setMsg(`Replaced ${replAllUses ? clips.length : 1} use${replAllUses && clips.length !== 1 ? "s" : ""} of “${clean(old.label)}” with “${clean(nu.label)}”. Undo with Ctrl+Z.`);
    setRepl(null); setRq("");
  };

  const move = (items: LibItem[], gid: string) => { if (items.length && gid) assignSounds(items, gid); };
  const togglePick = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const pickedItems = lib.filter((l) => picked.has(l.id));
  const allShownPicked = shown.length > 0 && shown.every((l) => picked.has(l.id));

  return (
    <div className="gdlg-back" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="gdlg" role="dialog" aria-label="Groups">
        <div className="gdlg-head">
          <b>⚙ Groups</b>
          <span className="dimtxt">Each group is one lane on the timeline. Sort your sounds into groups here.</span>
          <span className="sp" />
          <button className="tb" onClick={close} title="Close (Esc)">Close ✕</button>
        </div>
        <div className={"gdlg-body" + (replOld ? " has-drawer" : "")} onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDrag(true); } }} onDragLeave={(e) => { if (e.currentTarget === e.target) setDrag(false); }} onDrop={(e) => { e.preventDefault(); setDrag(false); void doImport([...e.dataTransfer.files]); }}>
          {drag && <div className="gd-drop">Drop sound files to import{sel !== "all" ? ` into “${nameOf(sel)}”` : ""}</div>}
          {/* ------------------------------------------------ left: groups */}
          <div className="gdlg-left">
            <div className="sub">Groups</div>
            <div className={"gd-row all" + (sel === "all" ? " on" : "")} onClick={() => setSel("all")}>
              <i style={{ background: "#7c859b" }} /><span className="gn">All sounds</span><small>{lib.length}</small>
            </div>
            {groups.map((g, i) => (
              <div key={g.id} className={"gd-row" + (g.id === sel ? " on" : "")} onClick={() => setSel(g.id)}>
                <input type="color" value={g.color} onChange={(e) => editGroup(g.id, { color: e.target.value })} title="Colour" onClick={(e) => e.stopPropagation()} />
                <input className="gn" value={g.name} onChange={(e) => editGroup(g.id, { name: e.target.value })} onClick={(e) => e.stopPropagation()} title="Click to rename" />
                <small title="sounds in this group · clips in the video">{count(g.id)} · {clipCount(g.id)}</small>
                <button disabled={i === 0} onClick={(e) => { e.stopPropagation(); moveGroup(g.id, -1); }} title="Move the lane up">▲</button>
                <button disabled={i === groups.length - 1} onClick={(e) => { e.stopPropagation(); moveGroup(g.id, 1); }} title="Move the lane down">▼</button>
                <button className="x" onClick={(e) => { e.stopPropagation(); del(g.id); }} title="Delete this group">✕</button>
              </div>
            ))}
            <div className="gd-new">
              <input placeholder="New group name…" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && newName.trim()) { setSel(addGroup(newName)); setNewName(""); } }} />
              <button className="chip accent" disabled={!newName.trim()} onClick={() => { setSel(addGroup(newName)); setNewName(""); }}>＋ Add group</button>
            </div>

            <div className="sub" style={{ marginTop: 16 }}>Import</div>
            <label className="gd-auto gd-imp" title="Pick sound files from anywhere on this computer">
              <b>＋ Import sounds…</b><small>{sel === "all" ? "choose files, they are grouped automatically" : `choose files, they go into “${nameOf(sel)}”`} · or drop files anywhere in this window</small>
              <input type="file" multiple accept="audio/*,.wav,.mp3,.ogg,.flac,.m4a,.aac,.aif,.aiff,.opus" hidden onChange={(e) => { void doImport([...(e.target.files ?? [])]); e.target.value = ""; }} />
            </label>
            <label className="gd-auto gd-imp" title="Import every sound file inside a folder">
              <b>📁 Import a whole folder…</b><small>every sound file inside it (and its sub-folders)</small>
              <input type="file" hidden {...({ webkitdirectory: "", directory: "" } as object)} onChange={(e) => { void doImport([...(e.target.files ?? [])]); e.target.value = ""; }} />
            </label>

            <div className="sub" style={{ marginTop: 16 }}>Automatic</div>
            <button className="gd-auto" onClick={() => regroup("fast")} disabled={!!busy}><b>Regroup my sounds</b><small>uses the file name, its folder and the shape of the sound</small></button>
            <button className="gd-auto" onClick={() => regroup("smart")} disabled={!!busy}><b>🎧 Smart regroup (listens)</b><small>listens to each sound with earshot; slower (about a minute)</small></button>
            {busy && <div className="busy">{busy}</div>}
            {msg && <div className="gmmsg">{msg}</div>}
          </div>

          {replOld && (
            <aside className="gd-drawer" onMouseDown={(e) => e.stopPropagation()}>
              <div className="dh">
                <b>Replace sound</b><span className="sp" />
                <button className="tb" onClick={() => setRepl(null)} title="Close">✕</button>
              </div>
              <div className="dsub">“{clean(replOld.label)}” <small>· used ×{uses(replOld)}</small></div>
              <label className="chk dchk"><input type="checkbox" checked={replAllUses} onChange={(e) => setReplAllUses(e.target.checked)} /> Replace all {uses(replOld)} use{uses(replOld) === 1 ? "" : "s"}{!replAllUses && <small> — off: only the first one</small>}</label>
              <div className="dsub2">Pick one of My sounds:</div>
              <input className="dsearch" placeholder="Search my sounds…" value={rq} onChange={(e) => setRq(e.target.value)} />
              <div className="dlist">
                {mine.length === 0 && <p className="hint" style={{ padding: 10 }}>You have no imported sounds yet. Use “＋ Import sounds…” on the left, then come back here.</p>}
                {mine.filter((m) => !rq || m.label.toLowerCase().includes(rq.toLowerCase())).map((m) => (
                  <div key={m.id} className="rrow">
                    <button className="play" onClick={() => previewSound(m.src, libGain(m, project))} title="Listen">▶</button>
                    <span className="nm" title={m.label}>{stars.includes(m.src) && <span className="starmark">★ </span>}{clean(m.label)}<small>{m.dur.toFixed(2)} s · {nameOf(groupOf(m, project))}</small></span>
                    <button className="chip accent" onClick={() => doReplace(replOld, m)}>Use this</button>
                  </div>
                ))}
              </div>
            </aside>
          )}
          {/* ------------------------------------------------ right: sounds */}
          <div className="gdlg-right">
            <div className="gd-tools">
              <input placeholder="Search sounds…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
              <div className="seg">
                {(["all", "used", "spare", "mine"] as const).map((s) => <button key={s} className={src === s ? "on" : ""} onClick={() => setSrc(s)} title={s === "used" ? "Sounds that have at least one clip in this video" : s === "spare" ? "Pack takes that are in the library but NOT used in this video" : s === "mine" ? "Sounds you imported" : "Everything"}>{s === "all" ? "All" : s === "used" ? `Used in video (${lib.filter((l) => uses(l) > 0).length})` : s === "spare" ? "Not used" : "My sounds"}</button>)}
              </div>
              <span className="sp" />
              <span className="dimtxt">{shown.length} sound{shown.length === 1 ? "" : "s"}{sel !== "all" ? ` in “${nameOf(sel)}”` : ""}</span>
            </div>
            <div className="gd-bulk">
              <label className="chk"><input type="checkbox" checked={allShownPicked} onChange={() => setPicked(allShownPicked ? new Set() : new Set(shown.map((l) => l.id)))} /> Select all shown</label>
              <span className="sp" />
              <span className="dimtxt">{pickedItems.length ? `${pickedItems.length} selected →` : "tick sounds to move several at once"}</span>
              <select disabled={!pickedItems.length} value="" onChange={(e) => { move(pickedItems, e.target.value); setPicked(new Set()); }}>
                <option value="">Move to group…</option>
                {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
            <div className="gd-list">
              <div className={"gd-head" + (src === "used" ? " rp" : "")}><span /><span>Sound</span><span>Group</span><span>Length</span><span>In the video</span>{src === "used" && <span>Replace</span>}</div>
              {shown.map((it) => {
                const g = groupOf(it, project);
                const n = uses(it);
                const open = repl === it.id;
                return (
                  <React.Fragment key={it.id}>
                  <div className={"gd-item" + (src === "used" ? " rp" : "") + (picked.has(it.id) ? " picked" : "") + (open ? " opened" : "")} title={it.pack_file ?? it.label}>
                    <input type="checkbox" checked={picked.has(it.id)} onChange={() => togglePick(it.id)} />
                    <span className="nm"><button className="play" onClick={() => previewSound(it.src, libGain(it, project))} title="Listen">▶</button>{clean(it.label)}</span>
                    <span className="gsel" style={{ borderLeftColor: colorOf(g) }}>
                      <select value={g} onChange={(e) => move([it], e.target.value)}>{groups.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
                    </span>
                    <small>{it.dur.toFixed(2)} s</small>
                    <small className={"frm" + (uses(it) ? " usedtxt" : "")}>{uses(it) ? `used ×${uses(it)}` : it.set === "user" ? "mine · not used" : "not used"}{it.set === "user" && <button className="x" onClick={() => void removeOne(it)} title="Remove this imported sound">✕</button>}</small>
                    {src === "used" && <button className={"rbtn" + (open ? " on" : "")} onClick={() => { setRepl(open ? null : it.id); setRq(""); }} title="Replace this sound in the video with one of your own sounds">{open ? "Cancel" : "⇄ Replace"}</button>}
                  </div>
                  </React.Fragment>
                );
              })}
              {shown.length === 0 && <p className="hint" style={{ padding: 16 }}>No sounds match.</p>}
            </div>
            <p className="hint gd-foot">Changing a sound’s group also moves its clips already placed in the video to that lane. The group is guessed first from the file name and folder, then from how the sound is shaped.</p>
          </div>
        </div>
      </div>
    </div>
  );
};
