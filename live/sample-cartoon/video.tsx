// Live test sample: three short cartoon scenes in the mohalla lane, with an end card that types a handle on the key sounds.
// All times come from video.json (written by design.py), so picture and sound share one clock.
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import design from "./video.json";
import { ToonStage } from "../_toon/Stage";
import { cam, timeline, clamp01, ease, pop } from "../_toon/base";
import type { Film } from "../_toon/world";
import type { SetInst } from "../_toon/types";
import { lane } from "../_toon/places";
import { woman, kid, uncle, heart, sparkle, show, shadowAt } from "../_toon/cast";
import { PADOSAN } from "../_toon/aunty";
import * as P from "../_toon/props";

const FPS = design.fps;
const at = (id: string) => design.sfx.find((c) => c.id === id)!.t;
/** pop-in: 0 before the moment, then 0 -> 1 with a small overshoot */
const popIn = (t: number, t0: number, d = 0.45) => (t < t0 ? 0 : pop((t - t0) / d));
const TYPE = design.sfx.filter((c) => c.id.startsWith("type-")).map((c) => c.t);
const HANDLE = "@your_kitchen";

const time = timeline(FPS, design.duration, [
  { at: 0, name: "lane", light: "golden", sunAz: 118, sunEl: 26, blur: 6, lead: 0.55, from: cam([0.4, 1.13, 4.75], [0.0, 1.12, 0], 41), to: cam([0.0, 1.4, 5.3], [0.0, 1.1, 0], 41) },
  { at: design.scenes[1].t, name: "phone", light: "golden", sunAz: 120, sunEl: 24, blur: 8, lead: 0.4, fade: 8, from: cam([0.55, 1.4, 4.0], [0.08, 1.2, 0], 40), to: cam([0.2, 1.42, 3.45], [0.08, 1.22, 0], 40) },
  { at: design.scenes[2].t, name: "end", light: "golden", sunAz: 118, sunEl: 26, blur: 7, lead: 0.4, fade: 8, from: cam([0.0, 1.32, 5.0], [0.0, 1.5, 0], 41), to: cam([0.0, 1.42, 5.7], [0.0, 1.55, 0], 41) },
]);

const buildSet = (id: number): SetInst => {
  const g = lane();
  if (id === 1) {
    shadowAt(g, 0.5, 0, 0.2, 0.45); shadowAt(g, -0.5, 0, -0.4);
    const hi = P.bubble("live1", "", "Dekho! Live 👀", 0.78, "#ffffff", "#241726", "down"); g.add(hi);
    return { g, update: (c) => {
      const saw = c.R > at("kid-bubble"), love = c.R > at("uncle-heart");
      uncle(c, love ? "grin" : "smile", -0.5, -0.4, love ? 6 : 0);
      kid(c, saw ? "laugh" : "smile", 0.5, 0.2, saw ? 0.5 + 0.5 * Math.sin(c.R * 12) : undefined);
      show(hi, popIn(c.R, at("kid-bubble"))); hi.position.set(0.36, 1.62 + Math.sin(c.R * 3) * 0.012, 0.25); hi.quaternion.copy(c.cam.quaternion); hi.rotateZ(-0.05);
      for (let i = 0; i < 3; i++) {
        const t0 = at("uncle-heart") + i * 0.09, u = Math.max(0, c.R - t0);
        heart(c, String(i % 2), -0.62 + i * 0.2, 1.82 + u * 0.24 + (i % 2) * 0.1, 0.15, popIn(c.R, t0) * (0.85 + 0.25 * (i % 2)));
      }
    } };
  }
  if (id === 2) {
    shadowAt(g, 0.05, 0, 0);
    const say = P.bubble("live2", "", "Bina render ✅", 0.76, "#fff3c8", "#241726", "down"); g.add(say);
    return { g, update: (c) => {
      const said = c.R > at("phone-bubble"), lit = c.R > at("phone-spark");
      woman(c, PADOSAN, { pose: "phone", expr: lit ? "grin" : said ? "laugh" : "smile", facing: 0, headTilt: said ? Math.sin(c.R * 3) * 3 : -4, seed: 12, phoneGlow: lit ? "#fff2b8" : "#ffe9b8" }, 0.05, 0, 0);
      show(say, popIn(c.R, at("phone-bubble"))); say.position.set(0.22, 1.9 + Math.sin(c.R * 3) * 0.012, 0.2); say.quaternion.copy(c.cam.quaternion); say.rotateZ(0.05);
      sparkle(c, 0.06, 0.98, 0.12, (c.R - at("phone-spark")) / 0.6, 0.85);
    } };
  }
  shadowAt(g, -0.55, 0, 0); shadowAt(g, 0.55, 0, -0.15, 0.45);
  return { g, update: (c) => {
    const sent = c.R > at("sent");
    woman(c, PADOSAN, { pose: "wave", expr: sent ? "laugh" : "smile", facing: 1, headTilt: Math.sin(c.R * 4) * 4, seed: 12 }, -0.55, 0, 0);
    kid(c, sent ? "laugh" : "smile", 0.55, -0.15, 0.5 + 0.5 * Math.sin(c.R * 11));
    if (sent) for (let i = 0; i < 5; i++) {
      const u = c.R - at("sent") - i * 0.07;
      heart(c, String(i % 2), -0.7 + i * 0.35, 1.55 + Math.max(0, u) * 0.4 + (i % 2) * 0.16, 0.3, popIn(c.R, at("sent") + i * 0.07, 0.35));
    }
  } };
};

const film: Film = { time, buildSet };

const F = "'Segoe UI Black', 'Arial Black', 'Segoe UI', sans-serif";
const F2 = "'Segoe UI', 'Segoe UI Emoji', Arial, sans-serif";

const Tag: React.FC = () => (
  <div style={{ position: "absolute", left: 58, top: 142, display: "flex", alignItems: "center", gap: 12, background: "rgba(29,18,48,0.62)", borderRadius: 999, padding: "10px 24px 12px" }}>
    <div style={{ width: 16, height: 16, borderRadius: 16, background: "#ffc933" }} />
    <span style={{ fontFamily: F2, fontWeight: 800, fontSize: 30, color: "#fff" }}>Test sample</span>
  </div>
);

const Title: React.FC<{ t: number }> = ({ t }) => {
  const out = clamp01((t - (design.scenes[1].t - 0.35)) / 0.25);
  if (out >= 1) return null;
  const k = 0.82 + 0.18 * popIn(t, at("title-pop") - 0.1, 0.5);
  return (
    <div style={{ position: "absolute", left: 0, width: 1080, top: 262, display: "flex", justifyContent: "center", opacity: 1 - out, transform: `translateY(${-out * 40}px) scale(${k})`, transformOrigin: "540px 90px" }}>
      <div style={{ background: "#fffaf0", border: "7px solid #1d1230", borderRadius: 30, padding: "16px 44px 22px", boxShadow: "0 14px 0 rgba(29,18,48,0.35)", transform: "rotate(-1.6deg)", textAlign: "center" }}>
        <div style={{ fontFamily: F, fontWeight: 900, fontSize: 70, color: "#1d1230", lineHeight: 1.08 }}>Live video test</div>
        <div style={{ fontFamily: F, fontWeight: 900, fontSize: 46, color: "#d6246a", lineHeight: 1.2, marginTop: 4 }}>drawn while you watch</div>
      </div>
    </div>
  );
};

const EndCard: React.FC<{ f: number }> = ({ f }) => {
  const t = f / FPS, t0 = at("card") - 0.12;
  if (t < t0) return null;
  const k = pop((t - t0) / 0.5);
  const n = TYPE.filter((s) => f >= Math.round(s * FPS)).length;      // a letter appears on the frame of its key sound
  const typing = n > 0 && n < HANDLE.length;
  const cursorOn = typing || Math.floor(t * 2.2) % 2 === 0;
  const press = clamp01(1 - Math.abs(t - at("send") - 0.04) / 0.12);
  const sent = f >= Math.round(at("sent") * FPS);
  const sk = sent ? pop((t - at("sent")) / 0.4) : 0;
  return (
    <div style={{ position: "absolute", left: 90, width: 900, top: 218, borderRadius: 54, background: "linear-gradient(165deg, rgba(34,36,84,0.97), rgba(17,16,42,0.97))", border: "5px solid #E8B048", boxShadow: "0 24px 0 rgba(20,12,36,0.32), 0 40px 90px rgba(0,0,0,0.45)", display: "flex", flexDirection: "column", alignItems: "center", padding: "34px 30px 38px", opacity: clamp01((t - t0) / 0.16), transform: `scale(${0.86 + 0.14 * k})`, transformOrigin: "450px 230px" }}>
      <div style={{ fontFamily: F, fontWeight: 900, fontSize: 60, color: "#fff", textAlign: "center", lineHeight: 1.14 }}>Send a message to</div>
      <div style={{ display: "flex", alignItems: "center", gap: 20, background: "#ffffff", borderRadius: 999, padding: "14px 40px 18px 18px", marginTop: 26, boxShadow: "0 0 40px rgba(232,176,72,0.55)" }}>
        <span style={{ fontFamily: F, fontWeight: 900, fontSize: 40, color: "#221601", background: "#ffc933", borderRadius: 999, padding: "6px 28px 10px" }}>DM</span>
        <span style={{ position: "relative", fontFamily: F, fontWeight: 900, fontSize: 56, color: "#17153a", whiteSpace: "pre" }}>
          <span style={{ visibility: "hidden" }}>{HANDLE}</span>
          <span style={{ position: "absolute", left: 0, top: 0 }}>
            {HANDLE.slice(0, n)}
            <span style={{ display: "inline-block", width: 6, height: 56, marginLeft: 4, verticalAlign: "-8px", background: "#d6246a", opacity: !sent && cursorOn ? 1 : 0 }} />
          </span>
        </span>
      </div>
      <div style={{ marginTop: 28, fontFamily: F, fontWeight: 900, fontSize: 46, color: sent ? "#ffffff" : "#221601", background: sent ? "#2bb673" : "#ffc933", borderRadius: 999, padding: "12px 0 18px", width: 330, textAlign: "center", transform: `scale(${1 - 0.1 * press + (sent ? 0.06 * (sk - 1) : 0)})`, boxShadow: `0 ${10 - 8 * press}px 0 rgba(0,0,0,0.35)` }}>{sent ? "Sent ✓" : "Send ➤"}</div>
      <div style={{ fontFamily: F2, fontWeight: 700, fontSize: 32, color: "#ffe6a8", marginTop: 22, opacity: ease((t - t0 - 0.4) / 0.4) }}>Made up handle · only for this test</div>
    </div>
  );
};

const Video: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <ToonStage film={film}>
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <Tag />
        <Title t={f / FPS} />
        <EndCard f={f} />
      </AbsoluteFill>
    </ToonStage>
  );
};
export default Video;
