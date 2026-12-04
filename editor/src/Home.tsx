import React, { useEffect, useMemo, useRef, useState } from "react";
import { Logo } from "./Logo";
import { forgetOpenProject, getState, holds, mutate, openProject, save, takeProject, useStore } from "./store";

type Card = { id: string; name: string; duration: number; fps: number; updated: number; windows: { x: number; y: number; label: string }[]; glides: number; clips: number; picture?: { width: number; height: number }; live?: boolean };
type Trashed = { file: string; name: string; deleted: number };
type Sort = "recent" | "name" | "length";

const ago = (ms: number) => {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return Math.round(s / 60) + " min ago";
  if (s < 86400) return Math.round(s / 3600) + " h ago";
  if (s < 86400 * 30) return Math.round(s / 86400) + " days ago";
  return new Date(ms).toLocaleDateString();
};
const len = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")} min` : `${Math.round(s)} s`);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
type ThumbInfo = { ready: boolean; hash?: string; n?: number; failed?: boolean };

/** A plain PICTURE of the video (rendered once in the background with Remotion, cached on disk), not a live 3D player: Home stays instant even with many projects.
 *  Moving the mouse across it skims through 8 stored frames. While the pictures are being made a placeholder shows and the page checks every few seconds. */
const Preview: React.FC<{ id: string; duration: number; big?: boolean; vert?: boolean }> = ({ id, duration, big, vert }) => {
  const [info, setInfo] = useState<ThumbInfo | null>(null);
  const [i, setI] = useState<number | null>(null);
  const [seen, setSeen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setSeen(true); io.disconnect(); } }, { rootMargin: "300px" });
    io.observe(el); return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!seen) return;
    let stop = false, timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try { const r = (await (await fetch("/api/projects/thumbs?id=" + encodeURIComponent(id))).json()) as ThumbInfo; if (stop) return; setInfo(r); if (!r.ready && !r.failed) timer = setTimeout(poll, 3500); } catch { if (!stop) timer = setTimeout(poll, 6000); }
    };
    void poll(); return () => { stop = true; clearTimeout(timer); };
  }, [seen, id, duration]);
  const n = info?.n ?? 8, poster = 3;
  const url = (k: number) => `/api/thumb?id=${encodeURIComponent(id)}&h=${info?.hash}&i=${k}`;
  useEffect(() => { if (info?.ready) for (let k = 0; k < n; k++) { const im = new Image(); im.src = url(k); } }, [info?.ready, info?.hash]); // eslint-disable-line react-hooks/exhaustive-deps
  const skim = (e: React.PointerEvent) => {
    if (!info?.ready) return;
    const r = e.currentTarget.getBoundingClientRect();
    setI(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n))));
  };
  return (
    <div ref={box} className={"hm-pic" + (big ? " big" : "") + (vert ? " vert" : "")} onPointerMove={skim} onPointerLeave={() => setI(null)}>
      {info?.ready
        ? <img src={url(i ?? poster)} alt="" draggable={false} />
        : <div className="hm-ph"><Logo size={big ? 56 : 34} /><small>{info?.failed ? "No preview picture" : "Preparing preview…"}</small></div>}
      {i !== null && info?.ready && <><div className="hm-skim" style={{ width: ((i + 1) / n) * 100 + "%" }} /><span className="hm-time">{clock(((i + 0.5) / n) * duration)} / {clock(duration)}</span></>}
    </div>
  );
};

/** HOME: every project as a live preview card. Reached by clicking "Silky Studio" in the toolbar. */
export const Home: React.FC = () => {
  const current = useStore((s) => s.projectId);
  const [cards, setCards] = useState<Card[] | null>(null);
  const [trash, setTrash] = useState<Trashed[]>([]);
  const [trashOpen, setTrashOpen] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null); // "<place>/<id>": the last opened project is on the page TWICE and only one name box may open
  const [rname, setRname] = useState("");
  const [making, setMaking] = useState(false);
  const [nname, setNname] = useState("");
  const [nfrom, setNfrom] = useState(current);
  const [keep, setKeep] = useState(true);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("recent");
  const search = useRef<HTMLInputElement>(null);
  const nameClick = useRef<ReturnType<typeof setTimeout> | undefined>(undefined); // a name waits a moment before opening, so a double-click can rename it instead
  useEffect(() => () => clearTimeout(nameClick.current), []);

  const load = async () => {
    try {
      const list = (await (await fetch("/api/projects")).json()) as Card[];
      setCards(list); setErr("");
      setTrash((await (await fetch("/api/projects/trash")).json()) as Trashed[]);
    } catch { setErr("The editor server is not reachable."); }
  };
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; const typing = t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
      if (e.key === "Escape") { if (making) setMaking(false); else if (typing) (t as HTMLInputElement).blur(); else if (renaming === null && getState().home) void openProject(current); }
      else if (!typing && e.key === "/") { e.preventDefault(); search.current?.focus(); }
      else if (!typing && e.key.toLowerCase() === "n") { e.preventDefault(); setMaking(true); setNfrom(current); }
    };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, [current, making, renaming]);

  const post = async (url: string, body: unknown) => {
    const r = await fetch(url, { method: "POST", body: JSON.stringify(body) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error ?? "failed"); return j;
  };
  const open = async (id: string) => { setBusy("Opening…"); if (!(await openProject(id))) { setErr("That project could not be opened."); setBusy(""); void load(); } };
  const dup = async (c: Card) => { setBusy("Copying…"); try { await post("/api/projects/new", { name: c.name + " copy", from: c.id }); await load(); } catch (e) { setErr(String((e as Error).message)); } setBusy(""); };
  const del = async (c: Card) => {
    if (!confirm(`Delete “${c.name}”?\n\nIt moves to Trash at the bottom of this page, so you can restore it.`)) return;
    try {
      await post("/api/projects/delete", { id: c.id });
      if (c.id === current) { // the project that was open is gone: load the newest remaining one, and "Continue" points at it
        forgetOpenProject();
        const rest = ((await (await fetch("/api/projects")).json()) as Card[])[0];
        if (rest && !(await takeProject(rest.id))) setErr("The next project could not be loaded: open one from the list.");
      }
      await load(); setTrashOpen(true);
    } catch (e) { setErr(String((e as Error).message)); }
  };
  const restore = async (t: Trashed) => { try { await post("/api/projects/restore", { file: t.file }); await load(); } catch (e) { setErr(String((e as Error).message)); } };
  const doRename = async (c: Card) => {
    const n = rname.trim(); setRenaming(null);
    if (!n || n === c.name) return;
    try {
      if (c.id === current && holds(c.id)) { mutate((p) => { p.name = n; }); await save(); } // the open project lives in memory: rename it there so autosave keeps the new name
      else await post("/api/projects/rename", { id: c.id, name: n });
      await load();
    } catch (e) { setErr(String((e as Error).message)); }
  };
  const create = async () => {
    setBusy("Creating…");
    try { const { id } = await post("/api/projects/new", { name: nname.trim() || "Untitled project", from: nfrom, keepSounds: keep }); setMaking(false); setNname(""); await open(id); }
    catch (e) { setErr(String((e as Error).message)); setBusy(""); }
  };

  const shown = useMemo(() => {
    const l = (cards ?? []).filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()));
    return [...l].sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : sort === "length" ? b.duration - a.duration : b.updated - a.updated);
  }, [cards, q, sort]);
  const last = (cards ?? []).find((c) => c.id === current) ?? (cards ?? [])[0];

  const tall = (c: Card) => !!c.picture && c.picture.height > c.picture.width;
  const meta = (c: Card) => <div className="hm-meta"><span>{len(c.duration)}</span>{c.picture ? <><span>{c.live ? "live " : ""}{tall(c) ? "vertical video" : "video"} {c.picture.width} × {c.picture.height}</span></> : <><span>{c.windows.length} windows</span><span>{c.glides} camera moves</span></>}<span>{c.clips} sounds</span></div>;
  const nameOf = (c: Card, cls?: string, place = "card") => renaming === place + "/" + c.id
    ? <input className="hm-ren" autoFocus value={rname} onChange={(e) => setRname(e.target.value)} onBlur={() => void doRename(c)} onKeyDown={(e) => { if (e.key === "Enter") void doRename(c); if (e.key === "Escape") setRenaming(null); }} />
    : <b className={"hm-name " + (cls ?? "")} onClick={() => { clearTimeout(nameClick.current); nameClick.current = setTimeout(() => void open(c.id), 320); }} onDoubleClick={(e) => { e.stopPropagation(); clearTimeout(nameClick.current); setRenaming(place + "/" + c.id); setRname(c.name); }} title="Open · double-click to rename">{c.name}</b>;

  return (
    <div className="home">
      <div className="hm-top">
        <div className="brand lg"><Logo size={30} />Silky Studio</div>
        <span className="sp" />
        <input ref={search} className="hm-search" placeholder="Search projects   ( / )" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="hm-sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)} title="Sort">
          <option value="recent">Recently edited</option><option value="name">Name A–Z</option><option value="length">Longest first</option>
        </select>
        <button className="chip accent big" onClick={() => { setMaking(true); setNfrom(current); }} title="New project (N)">＋ New project</button>
      </div>

      <div className="hm-body">
        {err && <div className="hm-err">{err}</div>}
        {busy && <div className="hm-busy">{busy}</div>}

        {last && !q && (
          <section className="hm-hero">
            <Preview id={last.id} duration={last.duration} vert={tall(last)} big />
            <div className="hm-hinfo">
              <span className="hm-eyebrow">Continue where you left off</span>
              {nameOf(last, "lgname", "hero")}
              {meta(last)}
              <small className="dimtxt">Edited {ago(last.updated)} · move the mouse over the picture to skim through the video</small>
              <div className="hm-hbtns">
                <button className="chip accent big" onClick={() => void open(last.id)}>▶ Continue editing</button>
                <button className="chip big" onClick={() => void dup(last)}>Duplicate</button>
              </div>
            </div>
          </section>
        )}

        <div className="hm-sec"><h2>{q ? "Search results" : "All projects"}</h2><span className="dimtxt">{shown.length} of {cards?.length ?? 0}</span></div>
        {!cards && !err && <p className="hint">Loading…</p>}
        {cards && shown.length === 0 && <p className="hint">{q ? `No project matches “${q}”.` : "No projects yet."}</p>}
        <div className="hm-grid">
          {shown.map((c) => (
            <div key={c.id} className={"hm-card" + (c.id === current ? " cur" : "")}>
              <div className="hm-clk" onClick={() => void open(c.id)}><Preview id={c.id} duration={c.duration} vert={tall(c)} />{c.id === current && <span className="hm-badge">last opened</span>}</div>
              <div className="hm-info">
                {nameOf(c)}
                {meta(c)}
                <small>Edited {ago(c.updated)}</small>
              </div>
              <div className="hm-acts">
                <button className="chip accent" onClick={() => void open(c.id)}>Open</button>
                <button className="chip" onClick={() => void dup(c)} title="Make a copy to try things on">Duplicate</button>
                <button className="chip" onClick={() => { setRenaming("card/" + c.id); setRname(c.name); }}>Rename</button>
                <span className="sp" />
                <button className="chip del" onClick={() => void del(c)} title="Move to Trash">Delete</button>
              </div>
            </div>
          ))}
          <button className="hm-card hm-add" onClick={() => { setMaking(true); setNfrom(current); }}><span>＋</span>New project<small>copy an existing one and change it</small></button>
        </div>

        <div className="hm-sec trash"><button className="hm-tg" onClick={() => setTrashOpen(!trashOpen)}>{trashOpen ? "▾" : "▸"} Trash <small>({trash.length})</small></button></div>
        {trashOpen && (trash.length === 0 ? <p className="hint">Nothing in the trash.</p> : (
          <div className="hm-trash">
            {trash.map((t) => (
              <div key={t.file} className="hm-tr"><b>{t.name}</b><small>deleted {ago(t.deleted)}</small><span className="sp" /><button className="chip" onClick={() => void restore(t)}>Restore</button></div>
            ))}
          </div>
        ))}

        <p className="hint hm-foot">Projects autosave while you edit. Click “Silky Studio” in the editor to come back here. Shortcuts: <kbd>N</kbd> new project · <kbd>/</kbd> search · <kbd>Esc</kbd> back to the editor.</p>
      </div>

      {making && (
        <div className="hm-modalback" onMouseDown={(e) => { if (e.target === e.currentTarget) setMaking(false); }}>
          <div className="hm-modal">
            <h3>New project</h3>
            <label>Name<input autoFocus placeholder="for example: Why the sky is blue" value={nname} onChange={(e) => setNname(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void create(); }} /></label>
            <label>Start from<select value={nfrom} onChange={(e) => setNfrom(e.target.value)}>{(cards ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label className="chk"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> {(cards ?? []).find((c) => c.id === nfrom)?.picture ? <>Keep its sound effects and volume keyframes <small>(untick for only the picture, voice and music)</small></> : <>Keep its sounds and camera keyframes <small>(untick for a clean start with the same windows)</small></>}</label>
            <div className="hm-mb"><span className="sp" /><button className="chip" onClick={() => setMaking(false)}>Cancel</button><button className="chip accent big" onClick={() => void create()}>Create and open</button></div>
          </div>
        </div>
      )}
    </div>
  );
};
