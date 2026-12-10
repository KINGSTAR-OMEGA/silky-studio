/** The SHARP picture of a paused LIVE VIDEO. While it plays, the preview is drawn live and fast. When it stands still, the
 *  server draws this one frame the way a render does (4K), fits it to the preview's own pixels, and it is shown on top.
 *  Chrome shrinks pictures softly, so the live preview alone makes small text and screenshots look worse than the file. */
import { useEffect, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import { useStore } from "./store";

export type Sharp = { frame: number; url: string };
/** where the picture goes inside the Player's own box (which is what goes full screen): on whole screen pixels */
export type Place = { left: number; top: number; width: number; height: number };
export type SharpState = "playing" | "making" | "ready" | "failed";
/** the Player goes full screen the older "webkit" way, which Chrome reports only under the older name: listen to both */
export const FULL_SCREEN_EVENTS = ["fullscreenchange", "webkitfullscreenchange"];
export const isFullScreen = () => !!(document.fullscreenElement ?? (document as unknown as { webkitFullscreenElement?: Element | null }).webkitFullscreenElement);

export function useSharpFrame(stage: React.RefObject<HTMLDivElement | null>, player: React.RefObject<PlayerRef | null>) {
  const id = useStore((s) => s.project.live?.id);
  const projectId = useStore((s) => s.projectId);
  const compW = useStore((s) => s.project.picture?.width ?? 1920);
  const compH = useStore((s) => s.project.picture?.height ?? 1080);
  const [sharp, setSharp] = useState<Sharp | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [state, setState] = useState<SharpState>("making");
  const [why, setWhy] = useState("");

  useEffect(() => {
    const p = player.current, el = stage.current;
    if (!id || !p || !el) return;
    let alive = true;
    let shown = { what: "", frame: -1, url: "", key: "", w: 0, h: 0 }; // the picture that was made last
    let wish = "";                                       // the picture being asked for
    let timer: ReturnType<typeof setTimeout> | undefined;
    let abort: AbortController | null = null;

    /** how many real screen pixels the video covers: the preview box, or the whole screen when full screen */
    const size = () => {
      const full = isFullScreen(), box = el.getBoundingClientRect(); // the box can be a part of a pixel wide: clientWidth rounds that away
      const s = Math.min((full ? window.innerWidth : box.width) / compW, (full ? window.innerHeight : box.height) / compH) * window.devicePixelRatio;
      return { w: Math.min(4096, Math.round(compW * s)), h: Math.min(4096, Math.round(compH * s)) };
    };
    /* One screen pixel of the picture on one pixel of the screen: a picture that lands a part of a pixel off, or is
       stretched by a part of a pixel, is smoothed by Chrome and soft again (measured: 70 % of the sharpness). */
    const put = () => {
      const root = p.getContainerNode(), video = root?.querySelector(".silky-live");
      if (!root || !video || !shown.url) return;
      const a = root.getBoundingClientRect(), b = video.getBoundingClientRect(), d = window.devicePixelRatio;
      const next = { left: Math.round(b.left * d) / d - a.left, top: Math.round(b.top * d) / d - a.top, width: shown.w / d, height: shown.h / d };
      setPlace((o) => (o && o.left === next.left && o.top === next.top && o.width === next.width && o.height === next.height ? o : next));
    };
    const forget = () => { clearTimeout(timer); abort?.abort(); abort = null; wish = ""; };
    const drop = () => { forget(); if (shown.url) URL.revokeObjectURL(shown.url); shown = { what: "", frame: -1, url: "", key: "", w: 0, h: 0 }; setSharp(null); setPlace(null); };
    const want = () => { const { w, h } = size(); return { frame: p.getCurrentFrame(), w, h, what: `${p.getCurrentFrame()}_${w}x${h}` }; };

    const make = async () => {
      if (!alive || p.isPlaying() || document.hidden) return;
      const q = want();
      if (q.w < 40 || q.h < 40 || q.what === wish) return;
      if (q.what === shown.what) { put(); setState("ready"); return; }
      abort?.abort(); abort = new AbortController(); wish = q.what;
      setState("making");
      try {
        const r = await fetch(`/api/live/sharp?video=${id}&frame=${q.frame}&w=${q.w}&h=${q.h}`, { signal: abort.signal });
        if (!r.ok) {
          const e = (await r.json().catch(() => ({}))) as { error?: string; replaced?: boolean; busy?: boolean };
          if (!alive || wish !== q.what) return;
          wish = "";
          if (e.replaced) return soon(800);
          setWhy(e.error ?? "the server answered " + r.status); setState("failed");
          if (e.busy) soon(5000);
          return;
        }
        const url = URL.createObjectURL(await r.blob());
        const img = new Image(); img.src = url; await img.decode();
        if (!alive || wish !== q.what || p.isPlaying() || p.getCurrentFrame() !== q.frame) { URL.revokeObjectURL(url); if (wish === q.what) wish = ""; return; }
        const old = shown.url;
        shown = { what: q.what, frame: q.frame, url, key: r.headers.get("x-silky-key") ?? "", w: q.w, h: q.h };
        wish = "";
        put(); setSharp({ frame: q.frame, url }); setState("ready");
        if (old) setTimeout(() => URL.revokeObjectURL(old), 1000);
      } catch (e) {
        if ((e as Error).name === "AbortError" || !alive) return;
        wish = ""; setWhy(String((e as Error).message ?? e)); setState("failed");
      }
    };
    function soon(ms: number) { clearTimeout(timer); timer = setTimeout(() => void make(), ms); }

    const moved = () => { // paused and the frame (or the size) is another one: the label must not go on saying "sharp"
      if (p.isPlaying()) return;
      if (want().what === shown.what) { forget(); put(); setState("ready"); return; }
      setState("making"); soon(220);
    };
    const onPlay = () => { drop(); setState("playing"); };
    const onPause = () => { setState("making"); soon(120); };
    const onResize = () => { if (!p.isPlaying()) { if (want().what !== shown.what) setState("making"); else put(); soon(300); } };
    // the video's own code or pictures changed: the sharp picture is old
    const onCode = () => { drop(); if (!p.isPlaying()) { setState("making"); soon(600); } };
    const watch = setInterval(async () => {
      if (p.isPlaying() || document.hidden || !shown.key) return;
      const k = await fetch(`/api/live/sharp?video=${id}&check=1`).then((r) => r.json()).then((j) => j.key as string, () => "");
      if (alive && k && shown.key && k !== shown.key) onCode();
    }, 2500);

    p.addEventListener("play", onPlay); p.addEventListener("pause", onPause); p.addEventListener("frameupdate", moved); p.addEventListener("seeked", moved);
    const ro = new ResizeObserver(onResize); ro.observe(el);
    if (el.parentElement) ro.observe(el.parentElement); // dragging a side panel can move the box without resizing it
    for (const e of FULL_SCREEN_EVENTS) document.addEventListener(e, onResize);
    document.addEventListener("visibilitychange", onResize);
    const hot = (import.meta as unknown as { hot?: { on: (e: string, f: () => void) => void; off?: (e: string, f: () => void) => void } }).hot;
    hot?.on("vite:afterUpdate", onCode);
    if (p.isPlaying()) setState("playing"); else { setState("making"); soon(400); }
    return () => {
      alive = false; clearInterval(watch); drop();
      p.removeEventListener("play", onPlay); p.removeEventListener("pause", onPause); p.removeEventListener("frameupdate", moved); p.removeEventListener("seeked", moved);
      ro.disconnect();
      for (const e of FULL_SCREEN_EVENTS) document.removeEventListener(e, onResize);
      document.removeEventListener("visibilitychange", onResize);
      hot?.off?.("vite:afterUpdate", onCode);
    };
  }, [id, projectId, compW, compH, player, stage]);

  // shown only while it stands for exactly what the preview would draw now
  return { sharp: id && state === "ready" ? sharp : null, place, state, why };
}
