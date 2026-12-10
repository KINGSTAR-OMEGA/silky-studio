import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ph, useStore } from "./store";

export type RenderOpts = { scale: number; blur: boolean; crf: number; from?: number; to?: number; still?: number; label: string };
type Mode = "video" | "frame";
type Cfg = { mode: Mode; scale: number; blur: boolean; crf: number; range: boolean; from: number; to: number; label: string };

const SIZES: { scale: number; name: string; dim: string }[] = [{ scale: 0.25, name: "480p", dim: "480 × 270" }, { scale: 0.5, name: "540p", dim: "960 × 540" }, { scale: 1, name: "1080p", dim: "1920 × 1080" }, { scale: 4 / 3, name: "2K", dim: "2560 × 1440" }, { scale: 2, name: "4K", dim: "3840 × 2160" }];
const QUAL: { crf: number; name: string; note: string }[] = [{ crf: 28, name: "Small file", note: "lowest size, softer" }, { crf: 22, name: "Standard", note: "good for sharing" }, { crf: 18, name: "High", note: "clean, recommended" }, { crf: 12, name: "Maximum", note: "huge file, for editing" }];
const PRESETS: { id: string; name: string; sub: string; cfg: Partial<Cfg> }[] = [
  { id: "frame", name: "Test frame", sub: "one picture of the playhead · seconds", cfg: { mode: "frame", scale: 1, blur: true, label: "frame" } },
  { id: "fast", name: "Fast preview", sub: "540p · no motion blur", cfg: { mode: "video", scale: 0.5, blur: false, crf: 28, label: "preview" } },
  { id: "draft", name: "Draft", sub: "540p · motion blur", cfg: { mode: "video", scale: 0.5, blur: true, crf: 22, label: "draft" } },
  { id: "hdfast", name: "Full HD, fast", sub: "1080p · no motion blur", cfg: { mode: "video", scale: 1, blur: false, crf: 18, label: "1080p-noblur" } },
  { id: "hd", name: "Full HD", sub: "1080p · real motion blur", cfg: { mode: "video", scale: 1, blur: true, crf: 18, label: "1080p" } },
  { id: "2k", name: "2K", sub: "1440p · real motion blur · slow", cfg: { mode: "video", scale: 4 / 3, blur: true, crf: 18, label: "2k" } },
  { id: "4k", name: "4K", sub: "2160p · real motion blur · very slow", cfg: { mode: "video", scale: 2, blur: true, crf: 18, label: "4k" } },
];
const DEFAULT: Cfg = { mode: "video", scale: 1, blur: true, crf: 18, range: false, from: 0, to: 0, label: "1080p" };
/* a PICTURE project (finished video): nothing is drawn again; the new sound is put under the picture */
const VIDEO_PRESETS: typeof PRESETS = [
  { id: "frame", name: "Test frame", sub: "one picture of the playhead · a second", cfg: { mode: "frame", scale: 1, label: "frame" } },
  { id: "full", name: "Full quality", sub: "picture untouched, your new sound · plus a small share copy", cfg: { mode: "video", scale: 1, crf: 18, label: "full" } },
  { id: "small", name: "Small preview", sub: "half size, quick to send", cfg: { mode: "video", scale: 0.5, crf: 28, label: "small" } },
];
/* a LIVE video (code, not yet a file): the picture is drawn at render time; a drawn picture is reused while the code is unchanged */
const LIVE_PRESETS: typeof PRESETS = [
  { id: "frame", name: "Test frame", sub: "one picture of the playhead · about 15 s", cfg: { mode: "frame", scale: 1, label: "frame" } },
  { id: "draft", name: "Draft", sub: "half size · smaller file, only a little faster", cfg: { mode: "video", scale: 0.5, crf: 22, label: "draft" } },
  { id: "full", name: "Full quality", sub: "the final video · your sound included", cfg: { mode: "video", scale: 1, crf: 17, label: "full" } },
  { id: "2k", name: "2K", sub: "drawn 1.33× bigger · slower, bigger file", cfg: { mode: "video", scale: 4 / 3, crf: 17, label: "2k" } },
  { id: "4k", name: "4K", sub: "drawn twice as wide and tall · slowest, biggest file", cfg: { mode: "video", scale: 2, crf: 17, label: "4k" } },
];
/** measured on this PC 2026-12-04 with the 3D cartoon sample (264 frames): one test frame 12 s; a video: ~8 s of preparing and
 *  mixing, then 1.32 s per frame at full size and ~1.2 s at half size (the 3D scene is the cost, not the pixels). Heavier videos take longer. */
const LIVE_FRAME = 12, LIVE_SETUP = 8, livePerFrame = (scale: number) => 1.05 + 0.3 * scale;
/** the low figure: a flat video (shapes, text, screenshots) timed on a Mac 2026-12-08: about 0.06 s a frame at full size, 0.11 s at 4K */
const flatPerFrame = (scale: number) => 0.045 + 0.016 * scale * scale;
const KEY = "silky.render";

/** rough guess: seconds per frame measured on this PC (draft with blur ~0.9 s, 1080p with blur ~2.2 s); the no-blur figure is an UNMEASURED guess */
const estimate = (c: Cfg, frames: number) => {
  if (c.mode === "frame") return c.blur ? 12 * c.scale : 6 * c.scale;
  return frames * (c.blur ? 2.2 : 0.55) * Math.pow(c.scale, 1.3);
};
const human = (s: number) => (s < 90 ? `${Math.max(1, Math.round(s))} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);

/** RENDER window: pick size, motion blur, quality and range, or one test frame. Replaces the old 2-item menu. */
export const RenderDialog: React.FC<{ onClose: () => void; onStart: (o: RenderOpts) => void }> = ({ onClose, onStart }) => {
  const dur = useStore((s) => s.project.duration);
  const fps = useStore((s) => s.project.fps);
  const pic = useStore((s) => s.project.picture);
  const live = useStore((s) => !!s.project.live);
  // a live video remembers its own choice: its default is Full quality, and a setting picked for a screen video must not leak into it
  const key = live ? KEY + ".live" : KEY, first: Cfg = live ? { ...DEFAULT, crf: 17, label: "full", to: dur } : { ...DEFAULT, to: dur };
  const [c, setC] = useState<Cfg>(() => { try { return { ...first, ...(JSON.parse(localStorage.getItem(key) ?? "{}") as Partial<Cfg>) }; } catch { return first; } });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(c)); } catch { /* private mode */ } }, [c, key]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }; window.addEventListener("keydown", k, true); return () => window.removeEventListener("keydown", k, true); }, [onClose]);
  const set = (p: Partial<Cfg>) => setC((x) => ({ ...x, ...p }));
  const from = Math.max(0, Math.min(c.from, dur - 0.1)), to = Math.max(from + 0.1, Math.min(c.to || dur, dur));
  const secs = c.range && c.mode === "video" ? to - from : dur;
  const frames = Math.round(secs * fps);
  // a live video is drawn from code, so it can also be drawn BIGGER than itself (a finished picture can not)
  const bigOk = (k: number) => !!pic && [pic.width, pic.height].every((n) => Math.abs((n * k) / 2 - Math.round((n * k) / 2)) < 1e-6);
  const sizeName = (k: number) => { if (k <= 1) return k === 1 ? "Full" : k === 0.5 ? "Half" : "Quarter"; const short = Math.round(Math.min(pic!.width, pic!.height) * k); return short >= 2160 ? "4K" : short >= 1440 ? "2K" : k === 2 ? "2×" : "1.33×"; };
  const sizes = pic ? (live ? [0.25, 0.5, 1, 4 / 3, 2].filter((k) => k <= 1 || bigOk(k)) : [0.25, 0.5, 1]).map((k) => ({ scale: k, name: sizeName(k), dim: `${Math.round(pic.width * k)} × ${Math.round(pic.height * k)}` })) : SIZES;
  const scale = pic ? (sizes.some((s) => s.scale === c.scale) ? c.scale : 1) : c.scale;
  const size = sizes.find((s) => s.scale === scale) ?? sizes[2];
  const presets = live ? LIVE_PRESETS.filter((p) => (p.id !== "2k" && p.id !== "4k") || sizes.some((s) => s.scale === p.cfg.scale && s.name === p.name)) : pic ? VIDEO_PRESETS : PRESETS;
  const presetOn = (p: (typeof PRESETS)[number]) => p.cfg.mode === c.mode && (c.mode === "frame" || (p.cfg.scale === scale && (pic ? true : p.cfg.blur === c.blur)));
  const copies = !!pic && !live && scale === 1 && !c.range; // the picture is only copied: no quality loss
  const quals = live ? QUAL.map((q) => (q.crf === 18 ? { ...q, crf: 17 } : q)) : QUAL; // live videos' "High" is 17, as the reels were made
  const quality = quals.find((q) => q.crf === c.crf)?.name ?? "custom";
  const liveSecs = c.mode === "frame" ? LIVE_FRAME : LIVE_SETUP + frames * livePerFrame(scale);

  const go = () => {
    const base = { scale, blur: pic ? false : c.blur, crf: c.crf, label: c.label };
    if (c.mode === "frame") onStart({ ...base, still: ph.frame, label: "frame" });
    else onStart({ ...base, ...(c.range ? { from, to } : {}), label: `${size.name.toLowerCase()}${pic || c.blur ? "" : "-noblur"}${c.range ? "-part" : ""}` });
  };

  return createPortal(
    <div className="gdlg-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="rdlg" role="dialog" aria-label="Render">
        <div className="gdlg-head"><b>Render</b><span className="dimtxt">Pick a ready-made option, or change the settings below it.</span><span className="sp" /><button className="tb" onClick={onClose}>Close ✕</button></div>
        <div className="rd-body">
          <div className="rd-sub">Ready-made</div>
          <div className="rd-presets">
            {presets.map((p) => (
              <button key={p.id} className={"rd-card" + (presetOn(p) ? " on" : "")} onClick={() => set({ ...p.cfg, label: p.cfg.label ?? c.label })}><b>{p.name}</b><small>{p.sub}</small></button>
            ))}
          </div>

          <div className="rd-grid">
            <div className="rd-col">
              <div className="rd-sub">What to render</div>
              <div className="seg"><button className={c.mode === "video" ? "on" : ""} onClick={() => set({ mode: "video" })}>Video (MP4)</button><button className={c.mode === "frame" ? "on" : ""} onClick={() => set({ mode: "frame" })}>One frame (PNG)</button></div>
              {c.mode === "frame" && <p className="hint">The frame at the playhead ({(ph.frame / fps).toFixed(2)} s). Good to check a look before a long render.</p>}

              <div className="rd-sub">Size</div>
              <div className="seg">{sizes.map((s) => <button key={s.scale} className={scale === s.scale ? "on" : ""} onClick={() => set({ scale: s.scale })} title={s.dim}>{s.name}</button>)}</div>
              <small className="dimtxt">{size.dim}{live && scale > 1 ? " · slower to draw, bigger file" : ""}{!pic && c.scale === 2 ? " · about 4× the time of 1080p" : !pic && c.scale === 4 / 3 ? " · about 1.8× the time of 1080p" : ""}</small>

              {!pic && <label className="chk rd-blur"><input type="checkbox" checked={c.blur} onChange={(e) => set({ blur: e.target.checked })} /> Real motion blur <small>(smoother camera moves, a lot slower)</small></label>}
              {live && <p className="hint">The picture is drawn from the video's code now: this is the slow part. If you only changed sounds since the last render of the same size and quality, the drawn picture is used again and it is much faster.</p>}
              {pic && !live && <p className="hint">The picture is already rendered. Only the sound is mixed again{copies ? "; the picture is copied without any quality loss. If the file is over 30 MB a smaller share copy (…_share.mp4) is made after it" : "; this size / range encodes the picture again"}.</p>}
            </div>

            <div className="rd-col">
              {c.mode === "video" && (<>
                {!copies && <><div className="rd-sub">Quality</div>
                <div className="rd-qual">{quals.map((q) =><button key={q.crf} className={c.crf === q.crf ? "on" : ""} onClick={() => set({ crf: q.crf })}><b>{q.name}</b><small>{q.note}</small></button>)}</div></>}

                <div className="rd-sub">Range</div>
                <div className="seg"><button className={!c.range ? "on" : ""} onClick={() => set({ range: false })}>Whole video</button><button className={c.range ? "on" : ""} onClick={() => set({ range: true, to: c.to || dur })}>Part of it</button></div>
                {c.range && (
                  <div className="rd-range">
                    <label>From <input type="number" min={0} max={dur} step={0.1} value={from} onChange={(e) => set({ from: Number(e.target.value) })} /> s</label>
                    <button className="chip" onClick={() => set({ from: +(ph.frame / fps).toFixed(2) })} title="Start at the playhead">⟵ playhead</button>
                    <label>To <input type="number" min={0} max={dur} step={0.1} value={to} onChange={(e) => set({ to: Number(e.target.value) })} /> s</label>
                    <button className="chip" onClick={() => set({ to: +(ph.frame / fps).toFixed(2) })} title="End at the playhead">⟵ playhead</button>
                  </div>
                )}
              </>)}
              <div className="rd-sum">
                <b>{c.mode === "frame" ? "PNG picture" : `MP4 · H.264 · ${secs.toFixed(1)} s · ${frames} frames`}</b>
                <span>{size.dim}{pic ? (c.mode === "video" ? (copies ? " · picture copied" : ` · ${quality}`) : "") : ` · ${c.blur ? "with" : "no"} motion blur${c.mode === "video" ? ` · ${quality}` : ""}`}</span>
                <span className="rd-est">about <b>{live && c.mode === "video" ? `${human(LIVE_SETUP + frames * flatPerFrame(scale))} to ` : ""}{human(live ? liveSecs : pic ? (c.mode === "frame" ? 2 : copies ? 20 + (secs > 30 ? secs * 0.95 : 0) : 20 + secs * scale) : estimate(c, frames))}</b> <small>(rough guess{live ? ": a flat video is near the first figure, a heavy 3D video near the second" : pic || c.blur ? " from earlier runs on this PC" : ", the no-blur speed is not measured yet"})</small></span>
              </div>
            </div>
          </div>
        </div>
        <div className="rd-foot">
          <small className="dimtxt">Files go to the <code>out</code> folder inside Silky Studio. Only one render runs at a time; you can keep editing meanwhile.</small>
          <span className="sp" />
          <button className="chip" onClick={onClose}>Cancel</button>
          <button className="chip accent big" onClick={go}>{c.mode === "frame" ? "Render this frame" : "Start render"}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
