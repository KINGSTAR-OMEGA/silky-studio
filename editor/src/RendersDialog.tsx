import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

type RFile = { name: string; size: number; mtime: number; kind: "video" | "image"; fromEditor: boolean };
type Meta = { dur?: number; w?: number; h?: number };
type Filter = "all" | "video" | "image";

const mb = (n: number) => (n >= 1e9 ? (n / 1e9).toFixed(2) + " GB" : n >= 1e6 ? (n / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1e3)) + " KB");
const ago = (ms: number) => {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return "just now"; if (s < 3600) return Math.round(s / 60) + " min ago"; if (s < 86400) return Math.round(s / 3600) + " h ago";
  if (s < 86400 * 30) return Math.round(s / 86400) + " days ago"; return new Date(ms).toLocaleDateString();
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const url = (n: string) => "/api/render-file?name=" + encodeURIComponent(n);
const MAC = /Mac/i.test(navigator.platform);
const PASTE = MAC ? "Cmd+V" : "Ctrl+V";
const MIME: Record<string, string> = { mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", gif: "image/gif", png: "image/png", jpg: "image/jpeg" };
/** DRAG OUT OF THE APP: Chrome / Edge accept a 'DownloadURL' drag, so dropping on the Desktop, an Explorer folder, the YouTube upload page or a chat copies the real file there */
const dragOut = (e: React.DragEvent, name: string) => {
  const ext = name.split(".").pop()?.toLowerCase() ?? "mp4";
  e.dataTransfer.effectAllowed = "copy";
  e.dataTransfer.setData("DownloadURL", `${MIME[ext] ?? "application/octet-stream"}:${name}:${location.origin}${url(name)}`);
  e.dataTransfer.setData("text/uri-list", location.origin + url(name));
};

/** RENDERS: every video / frame in longform/pilot/out, newest first. Click one to play it on the right. Deleted files go to out/_deleted. */
export const RendersDialog: React.FC<{ onClose: () => void; highlight?: string }> = ({ onClose, highlight }) => {
  const [files, setFiles] = useState<RFile[] | null>(null);
  const [dir, setDir] = useState("");
  const [filter, setFilter] = useState<Filter>("video");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(highlight ?? null);
  const [meta, setMeta] = useState<Record<string, Meta>>({});
  const [msg, setMsg] = useState("");

  const load = async () => { try { const j = (await (await fetch("/api/renders")).json()) as { dir: string; files: RFile[] }; setFiles(j.files); setDir(j.dir); } catch { setMsg("The editor server is not reachable."); } };
  useEffect(() => { void load(); }, []);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }; window.addEventListener("keydown", k, true); return () => window.removeEventListener("keydown", k, true); }, [onClose]);

  const shown = useMemo(() => (files ?? []).filter((f) => (filter === "all" || f.kind === filter) && (!q || f.name.toLowerCase().includes(q.toLowerCase()))), [files, filter, q]);
  const cur = (files ?? []).find((f) => f.name === sel) ?? null;
  const reveal = (name?: string) => void fetch("/api/renders/reveal", { method: "POST", body: JSON.stringify({ name }) });
  const del = async (f: RFile) => {
    if (!confirm(`Delete “${f.name}”?\n\nIt is moved to out/_deleted, so you can still get it back.`)) return;
    await fetch("/api/renders/delete", { method: "POST", body: JSON.stringify({ name: f.name }) });
    if (sel === f.name) setSel(null); await load();
  };
  const copyFile = async (f: RFile) => { try { const r = (await (await fetch("/api/renders/copy", { method: "POST", body: JSON.stringify({ name: f.name }) })).json()) as { ok?: boolean }; setMsg(r.ok ? `File copied: press ${PASTE} in a folder, the YouTube upload page or a chat.` : "Could not copy the file."); } catch { setMsg("The editor server is not reachable."); } };
  const copy = async (f: RFile) => { const full = dir + (dir.includes("\\") ? "\\" : "/") + f.name; try { await navigator.clipboard.writeText(full); setMsg("Path copied."); } catch { setMsg(full); } };
  const setM = (n: string, m: Meta) => setMeta((x) => ({ ...x, [n]: { ...x[n], ...m } }));
  const counts = { video: (files ?? []).filter((f) => f.kind === "video").length, image: (files ?? []).filter((f) => f.kind === "image").length };

  return createPortal(
    <div className="gdlg-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="gdlg rn" role="dialog" aria-label="Renders">
        <div className="gdlg-head"><b>Renders</b><span className="dimtxt">{counts.video} video{counts.video === 1 ? "" : "s"} · {counts.image} picture{counts.image === 1 ? "" : "s"} in <code>{dir || "…"}</code></span><span className="sp" /><button className="tb" onClick={() => reveal()} title={MAC ? "Open the folder in Finder" : "Open the folder in Windows Explorer (reuses the window and brings it to the front)"}>Open folder</button><button className="tb" onClick={onClose}>Close ✕</button></div>
        <div className={"rn-body" + (cur ? " has-player" : "")}>
          <div className="rn-left">
            <div className="gd-tools">
              <input placeholder="Search renders…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
              <div className="seg">{(["video", "image", "all"] as const).map((f) => <button key={f} className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>{f === "video" ? `Videos (${counts.video})` : f === "image" ? `Pictures (${counts.image})` : "All"}</button>)}</div>
              <span className="sp" />{msg && <span className="dimtxt">{msg}</span>}
            </div>
            <div className="rn-grid">
              {!files && <p className="hint">Loading…</p>}
              {files && shown.length === 0 && <p className="hint">Nothing here yet. Use <b>Render…</b> to make a video.</p>}
              {shown.map((f) => {
                const m = meta[f.name];
                return (
                  <div key={f.name} draggable onDragStart={(e) => dragOut(e, f.name)} title="Click to play · drag it onto the Desktop, a folder or the YouTube upload page" className={"rn-card" + (sel === f.name ? " on" : "") + (highlight === f.name ? " new" : "")} onClick={() => setSel(f.name)} onDoubleClick={() => setSel(f.name)}>
                    <div className={"rn-pic" + (m?.w && m.h && m.h > m.w ? " vert" : "")}>
                      {f.kind === "video"
                        ? <video src={url(f.name) + "#t=0.5"} preload="metadata" muted playsInline onLoadedMetadata={(e) => setM(f.name, { dur: e.currentTarget.duration, w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight })} />
                        : <img src={url(f.name)} alt="" loading="lazy" onLoad={(e) => setM(f.name, { w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />}
                      {f.kind === "video" && m?.dur !== undefined && <span className="hm-time">{clock(m.dur)}</span>}
                      {highlight === f.name && <span className="hm-badge">just rendered</span>}
                    </div>
                    <div className="rn-info"><b title={f.name}>{f.name}</b><small>{mb(f.size)}{m?.w ? ` · ${m.w}×${m.h}` : ""} · {ago(f.mtime)}{f.fromEditor ? "" : " · older"}</small></div>
                  </div>
                );
              })}
            </div>
          </div>
          {cur && (
            <aside className="rn-player">
              <div className="dh"><b>{cur.kind === "video" ? "Play" : "Picture"}</b><span className="sp" /><button className="tb" onClick={() => setSel(null)}>✕</button></div>
              <div className="rn-drag" draggable onDragStart={(e) => dragOut(e, cur.name)} title="Drag this onto the Desktop, a folder or the YouTube upload page">⠿ Drag this video out of the app — Desktop, folder, YouTube upload</div>
              <div className={"rn-stage" + ((meta[cur.name]?.h ?? 0) > (meta[cur.name]?.w ?? 1) ? " vert" : "")}>
                {cur.kind === "video" ? <video key={cur.name} src={url(cur.name)} controls autoPlay /> : <img key={cur.name} src={url(cur.name)} alt="" />}
              </div>
              <div className="rn-det"><b>{cur.name}</b>
                <small>{mb(cur.size)}{meta[cur.name]?.w ? ` · ${meta[cur.name].w}×${meta[cur.name].h}` : ""}{meta[cur.name]?.dur ? ` · ${clock(meta[cur.name].dur!)}` : ""} · {new Date(cur.mtime).toLocaleString()}</small></div>
              <div className="rn-acts"><button className="chip accent" onClick={() => reveal(cur.name)}>Show in folder</button><button className="chip" onClick={() => void copyFile(cur)} title={`Puts the file itself on the clipboard: ${PASTE} pastes it anywhere`}>Copy file</button><button className="chip" onClick={() => void copy(cur)}>Copy path</button><span className="sp" /><button className="chip del" onClick={() => void del(cur)}>Delete</button></div>
            </aside>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};
