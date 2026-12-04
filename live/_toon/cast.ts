// Reusable building blocks for cartoon-3D videos: place the characters of aunty.ts as lit cards, plus pop-up effects.
// Taken from the "Sunita Mausi" reel; c.R = seconds of the video.
import * as THREE from "three";
import { NOINK } from "./ink";
import { aunty, student, neighbour, MAUSI, UNCLE, CHILD, AuntyOpts, Look } from "./aunty";
import { Pen, Expr } from "./toon";
import * as P from "./props";
import type { Ctx, PersonSpec } from "./types";
const { unlit } = P;

export const show = (o: THREE.Object3D, s: number, base = 1) => { o.visible = s > 0.002; o.scale.setScalar(Math.max(0.001, s * base)); };
export const blinkAt = (T: number, seed: number) => (Math.floor(T * 30 + seed * 17) % 83 < 4 ? 1 : 0);

const q = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === "number" ? Math.round(x * 40) / 40 : x));
/** Mausi (or another saree character) as a lit card */
export const woman = (c: Ctx, L: Look, o: AuntyOpts, x: number, y: number, z: number, e: Partial<PersonSpec> = {}) => {
  const opts: AuntyOpts = { t: Math.round(c.R * 10) / 10, blink: blinkAt(c.R, o.seed ?? 4), ...o };
  c.person({ key: "w|" + L.saree + q(opts), draw: (p) => aunty(p, L, opts), x, y, z, ...e });
};
export const mausi = (c: Ctx, o: AuntyOpts, x: number, y: number, z: number, e: Partial<PersonSpec> = {}) => woman(c, MAUSI, o, x, y, z, e);
export const kid = (c: Ctx, expr: Expr, x: number, z: number, wave?: number) => {
  const o = { wave: wave === undefined ? undefined : Math.round(wave * 20) / 20, blink: blinkAt(c.R, 21), seed: 21 };
  c.person({ key: "k|" + expr + q(o), draw: (p) => neighbour(p, CHILD, expr, o), x, y: 0, z, scale: 0.92 });
};
export const uncle = (c: Ctx, expr: Expr, x: number, z: number, headTilt = 0) => {
  const o = { headTilt, blink: blinkAt(c.R, 33), seed: 33 };
  c.person({ key: "u|" + expr + q(o), draw: (p) => neighbour(p, UNCLE, expr, o), x, y: 0, z });
};
export const stud = (c: Ctx, expr: Expr, x: number, z: number, o: { headTilt?: number; wave?: number; tilt?: number } = {}) => {
  const oo = { ...o, blink: blinkAt(c.R, 44) };
  c.person({ key: "s|" + expr + q(oo), draw: (p) => student(p, expr, oo), x, y: 0, z });
};
export const heart = (c: Ctx, k: string, x: number, y: number, z: number, s: number) => {
  if (s <= 0.01) return;
  c.fx({ key: "heart" + k, w: 128, h: 128, x, y, z, sw: 0.13 * s, sh: 0.13 * s, draw: (p) => { const g = p.g; g.fillStyle = "#ff4f7b"; g.strokeStyle = "#241726"; g.lineWidth = 8; g.beginPath(); g.moveTo(64, 112); g.bezierCurveTo(-18, 56, 22, -4, 64, 38); g.bezierCurveTo(106, -4, 146, 56, 64, 112); g.fill(); g.stroke(); } });
};
export const sparkle = (c: Ctx, x: number, y: number, z: number, u: number, size = 0.7, col = "#fff3b0") => {
  if (u <= 0 || u >= 1) return;
  const k = Math.round(u * 20) / 20;
  c.fx({ key: `tw${col}${k}`, w: 256, h: 256, x, y, z, sw: size, sh: size, soft: true, draw: (p) => {
    const g = p.g, out = 1 - Math.pow(1 - k, 2.2), a = 1 - k * k;
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 40 + 60 * out);
    gr.addColorStop(0, `rgba(255,255,255,${0.85 * Math.pow(1 - k, 2)})`); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.globalAlpha = a; g.fillStyle = col; g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const th = (i / 9) * 6.283 + 0.35, r = 26 + 88 * out * (0.72 + 0.28 * ((i * 5) % 3) / 2), s = (i % 2 ? 10 : 17) * (1 - 0.65 * k) + 2;
      const cx = 128 + Math.cos(th) * r, cy = 128 + Math.sin(th) * r;
      g.beginPath(); g.moveTo(cx, cy - s); g.quadraticCurveTo(cx, cy, cx + s * 0.72, cy); g.quadraticCurveTo(cx, cy, cx, cy + s); g.quadraticCurveTo(cx, cy, cx - s * 0.72, cy); g.quadraticCurveTo(cx, cy, cx, cy - s); g.fill(); g.stroke();
    }
    g.globalAlpha = 1;
  } });
};
export const letters = (c: Ctx, text: string, x: number, y: number, z: number, s: number, col = "#ffffff") => {
  if (s <= 0.01) return;
  c.fx({ key: "txt" + text + col, w: 192, h: 192, x, y, z, sw: 0.22 * s, sh: 0.22 * s, draw: (p) => { const g = p.g; g.font = "900 130px 'Arial Black', Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 22; g.lineJoin = "round"; g.strokeStyle = "#241726"; g.strokeText(text, 96, 100); g.fillStyle = col; g.fillText(text, 96, 100); } });
};
/** soft round contact shadow under a standing character */
export const shadowAt = (g: THREE.Group, x: number, y: number, z: number, w = 0.62) => {
  const t = P.cardTex("contact", 128, 128, (c) => { const gr = c.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, "rgba(40,20,40,0.55)"); gr.addColorStop(0.65, "rgba(40,20,40,0.28)"); gr.addColorStop(1, "rgba(40,20,40,0)"); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.55), unlit(t, { transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.006, z); m.layers.set(NOINK); m.renderOrder = 0.5; g.add(m);
  return m;
};
