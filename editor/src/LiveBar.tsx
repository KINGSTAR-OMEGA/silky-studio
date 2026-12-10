/** The controls above the preview of a LIVE VIDEO: which picture is on the screen (fast while playing, sharp when it stands
 *  still), how smoothly it is playing right now, and the check for a changed sound design (the picture itself updates by itself when its code changes). */
import React, { useEffect, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import { syncLive, useStore } from "./store";
import { FULL_SCREEN_EVENTS, isFullScreen, useSharpFrame, type Place, type Sharp, type SharpState } from "./sharpFrame";

export type LivePreview = { dpr: number | undefined; sharp: Sharp | null; place: Place | null; picture: SharpState; why: string; shown: { got: number; of: number } | null; note: string };

export function useLivePreview(stage: React.RefObject<HTMLDivElement | null>, player: React.RefObject<PlayerRef | null>): LivePreview {
  const link = useStore((s) => s.project.live?.id);
  const projectId = useStore((s) => s.projectId);
  const compH = useStore((s) => s.project.picture?.height ?? 1080);
  const fps = useStore((s) => s.project.fps);
  const still = useSharpFrame(stage, player);
  const [auto, setAuto] = useState(0.5);
  const [shown, setShown] = useState<{ got: number; of: number } | null>(null);
  const [note, setNote] = useState("");

  /* draw only as many pixels as the preview shows (a 3D canvas at full size is several times more work than needed) */
  useEffect(() => {
    const el = stage.current; if (!link || !el) return;
    const measure = () => {
      const full = isFullScreen();
      const h = full ? window.screen.height : el.clientHeight;
      if (h > 0) setAuto(Math.round(Math.max(0.25, Math.min(1, (h * window.devicePixelRatio) / compH)) * 20) / 20);
    };
    const ro = new ResizeObserver(measure); ro.observe(el);
    for (const e of FULL_SCREEN_EVENTS) document.addEventListener(e, measure);
    measure();
    return () => { ro.disconnect(); for (const e of FULL_SCREEN_EVENTS) document.removeEventListener(e, measure); };
  }, [link, compH, stage]);

  /* how many different pictures reached the screen in the last second of playing */
  useEffect(() => {
    const p = player.current; if (!link || !p) return;
    let frames = 0, since = performance.now();
    const onFrame = () => { if (performance.now() >= since) frames++; };
    // counting starts a moment after Play: the first part-second used to be judged as a whole one and showed "choppy"
    const onPlay = () => { frames = 0; since = performance.now() + 400; setShown(null); };
    const timer = setInterval(() => {
      const now = performance.now(), secs = (now - since) / 1000;
      if (!p.isPlaying() || document.hidden) { setShown(null); frames = 0; since = now; return; }
      if (secs < 0.9) return;
      setShown({ got: Math.min(fps, Math.round(frames / secs)), of: fps });
      frames = 0; since = now;
    }, 1000);
    p.addEventListener("frameupdate", onFrame); p.addEventListener("play", onPlay);
    return () => { clearInterval(timer); p.removeEventListener("frameupdate", onFrame); p.removeEventListener("play", onPlay); setShown(null); };
  }, [link, projectId, fps, player]);

  /* the sound design of the video may change while it is open */
  useEffect(() => {
    if (!link) return;
    let on = true, hide: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => { const n = await syncLive(); if (on && n) { setNote(n); clearTimeout(hide); hide = setTimeout(() => setNote(""), 9000); } };
    void tick();
    const timer = setInterval(() => { void tick(); }, 2500);
    return () => { on = false; clearInterval(timer); clearTimeout(hide); setNote(""); };
  }, [link, projectId]);

  return { dpr: link ? auto : undefined, sharp: still.sharp, place: still.place, picture: still.state, why: still.why, shown, note };
}

export const LiveBar: React.FC<{ live: LivePreview; save: () => Promise<void> }> = ({ live, save }) => (
  <>
    <span className="dimtxt" title="The picture is drawn live from the video's code. Nothing has to be rendered to watch it; Render… makes the final file.">Live video · not rendered yet</span>
    <span className={"vp-sharp " + live.picture} role="status"
      title={live.picture === "failed" ? "No sharp picture: " + live.why : "While it plays, the preview is drawn fast. When it stands still, Silky draws this frame again the way the final render does and shows it here after a moment. The final render is always full quality."}>
      {live.picture === "playing" ? "Playing: fast preview" : live.picture === "making" ? "Making sharp picture…" : live.picture === "ready" ? "✓ Sharp picture" : "Fast preview only"}
    </span>
    <button className="chip" onClick={() => void save().then(() => location.reload())} title="Load the video again from its code (use it if the picture looks stuck after a change)">↻ Reload video</button>
    {(live.shown || live.note) && (   // laid OVER the picture's corner: text that comes and goes in the bar made the preview jump on narrow windows
      <div className="vp-status">
        {live.shown && <span title="Pictures that reached the screen in the last second, out of the video's pictures per second. Sound stays in time either way.">{live.shown.got >= live.shown.of - 2 ? "playing smoothly" : "playing choppy"} · {live.shown.got} of {live.shown.of} pictures/s</span>}
        {live.note && <span role="status">{live.note}</span>}
      </div>
    )}
  </>
);
