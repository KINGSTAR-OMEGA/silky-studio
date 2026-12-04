// Reusable places for cartoon-3D videos. lane() = the mohalla lane at golden hour. Taken from the "Sunita Mausi" reel.
import * as THREE from "three";
import { Batch, V } from "./build";
import { box, cyl, bar, slab, solid, tex } from "./kit";
import * as P from "./props";
const { rnd, plane, unlit } = P;

export const sky = (g: THREE.Group, t: THREE.Texture, z = -16, w = 30, h = 20, y = 5.5) => plane(g, unlit(t), w, h, 0, y, z);
export const cloud = (g: THREE.Group, key: string, x: number, y: number, z: number, w: number, col: string) => {
  const t = P.cardTex("cloud" + key, 512, 256, (c) => {
    c.fillStyle = col;
    for (const [cx, cy, rx, ry] of [[150, 160, 120, 60], [260, 120, 110, 82], [370, 165, 110, 58], [256, 180, 200, 50]]) { c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 7); c.fill(); }
  });
  const m = plane(g, unlit(t, { transparent: true, depthWrite: false }), w, w / 2, x, y, z); return m;
};

/** a house block: textured front + sides, a tiled or flat roof with a parapet */
export const house = (g: THREE.Group, b: Batch, key: string, x: number, z: number, w: number, h: number, wall: string, door: string, opt: { door?: boolean; win?: number; roof?: string; ry?: number; d?: number } = {}) => {
  const d = opt.d ?? 0.9, hg = new THREE.Group(), hb = new Batch();
  const front = tex("mw_h" + key, () => P.houseTex(key, w, h, wall, door, { door: opt.door, win: opt.win }));
  hb.add(new THREE.PlaneGeometry(w, h), front, new THREE.Matrix4().makeTranslation(0, h / 2, 0));
  for (const s of [-1, 1]) hb.add(new THREE.PlaneGeometry(d, h), solid(wall), new THREE.Matrix4().compose(V((s * w) / 2, h / 2, -d / 2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (s * Math.PI) / 2, 0)), V(1, 1, 1)));
  const rc = opt.roof ?? "#b4503a";
  if (opt.roof !== "flat") {
    box(hb, solid(rc), 0, h, -d / 2 + 0.1, w + 0.22, 0.09, d + 0.2);
    for (let i = 0; i < Math.floor((w + 0.2) / 0.13); i++) cyl(hb, solid(i % 2 ? "#c75e42" : "#a8452f"), -(w + 0.2) / 2 + 0.065 + i * 0.13, h + 0.13, -d / 2 + 0.28, 0.055, d * 0.95, 8, Math.PI / 2 - 0.35);
  } else { box(hb, solid("#fff0d4"), 0, h, 0.0, w + 0.1, 0.09, 0.14); box(hb, solid(wall), 0, h + 0.09, -0.02, w, 0.22, 0.06); }
  box(hb, solid("#8c6a55"), 0, 0, 0.14, w * 0.6, 0.09, 0.28);
  hb.build(hg, true);
  hg.position.set(x, 0, z); hg.rotation.y = opt.ry ?? 0; g.add(hg);
  void b;
};
/** a serrated leaf blade along a path, double sided */
const blade = (b: Batch, mat: THREE.Material, pts: THREE.Vector3[], wmax: number) => {
  const pos: number[] = [], n = pts.length - 1;
  const w = (u: number) => wmax * Math.sin(Math.PI * Math.min(0.97, u * 0.88 + 0.07)) * (1 - u * 0.3);
  for (let k = 0; k < n; k++) {
    const u0 = k / n, u1 = (k + 1) / n, s0 = k % 2 ? 0.42 : 1, s1 = k % 2 ? 1 : 0.42;
    const a0 = pts[k].clone().add(V(0, w(u0) * 0.3, 0)), b0 = pts[k].clone().add(V(-0.03, -w(u0) * s0, 0)), a1 = pts[k + 1].clone().add(V(0, w(u1) * 0.3, 0)), b1 = pts[k + 1].clone().add(V(-0.03, -w(u1) * s1, 0));
    for (const q of [b0, b1, a1, b0, a1, a0, b0, a1, b1, b0, a0, a1]) pos.push(q.x, q.y, q.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(Array.from({ length: pos.length / 3 }, () => [0, 0.5, 0.86]).flat(), 3));
  b.add(g, mat);
};
export const palm = (g: THREE.Group, x: number, z: number, h: number, seed: number) => {
  const b = new Batch();
  let px = x, py = 0;
  for (let i = 0; i < 9; i++) { const nx = x + Math.pow((i + 1) / 9, 2) * 0.35 * (seed % 2 ? 1 : -1), ny = ((i + 1) / 9) * h; bar(b, solid(i % 2 ? "#8a6444" : "#775437"), V(px, py, z), V(nx, ny, z), 0.17 - i * 0.008); px = nx; py = ny; }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + seed * 0.7, L = 1.25 + rnd(i, seed) * 0.45;
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 9; k++) { const u = k / 9; pts.push(V(px + Math.cos(a) * L * u, py + (0.5 + 0.3 * Math.sin(a * 2 + i)) * Math.sin(u * 2.7) - 0.5 * u * u, z + Math.sin(a) * L * u * 0.45)); }
    blade(b, solid(i % 3 === 0 ? "#3f8a45" : i % 3 === 1 ? "#58a653" : "#4b9a49"), pts, 0.23);
    for (let k = 0; k < 8; k++) bar(b, solid("#a8c96a"), pts[k], pts[k + 1], 0.018 * (1 - k / 10));
  }
  for (let i = 0; i < 5; i++) P.sphere(b, solid("#7a8a2a"), px + (rnd(i, 9) - 0.5) * 0.28, py - 0.12 - rnd(i, 10) * 0.08, z + 0.1, 0.09);
  b.build(g, true);
};
export const bicycle = (g: THREE.Group, x: number, z: number, col = "#2f6fb0") => {
  const b = new Batch(), m = solid(col), blk = solid("#2c2834");
  for (const s of [-1, 1]) { b.add(new THREE.TorusGeometry(0.26, 0.022, 8, 28), blk, new THREE.Matrix4().makeTranslation(x + s * 0.38, 0.28, z)); for (let i = 0; i < 6; i++) bar(b, solid("#b9bcc6"), V(x + s * 0.38, 0.28, z), V(x + s * 0.38 + 0.25 * Math.cos(i * 1.05), 0.28 + 0.25 * Math.sin(i * 1.05), z), 0.006); }
  const a = V(x - 0.38, 0.28, z), c = V(x + 0.38, 0.28, z), s = V(x - 0.1, 0.62, z), h = V(x + 0.26, 0.64, z), p = V(x - 0.02, 0.28, z);
  for (const [u, v] of [[a, s], [a, p], [p, s], [p, h], [s, h], [h, c]]) bar(b, m, u, v, 0.032);
  bar(b, m, h, V(x + 0.22, 0.8, z), 0.03); box(b, blk, x + 0.2, 0.79, z, 0.18, 0.03, 0.05); box(b, blk, x - 0.12, 0.63, z, 0.19, 0.045, 0.08);
  b.build(g, true);
};
/** the mohalla lane at golden hour (scenes 1 and 15) */
export const lane = (): THREE.Group => {
  const g = new THREE.Group(), b = new Batch();
  sky(g, P.skyTex("lane", [[0, "#6b66ad"], [0.35, "#c987a4"], [0.62, "#ffb988"], [0.82, "#ffd99a"], [1, "#ffe7b4"]], { x: 760, y: 560, r: 46, col: "#fff3cc" }), -20, 36, 24, 6.5);
  cloud(g, "a", -4, 6.4, -19, 4.4, "rgba(255,214,206,0.85)"); cloud(g, "b", 3.4, 8.2, -19.4, 5.2, "rgba(255,196,188,0.8)"); cloud(g, "c", 6.8, 5.2, -18.8, 3.2, "rgba(255,226,190,0.9)");
  slab(b, tex("mw_earth", P.earthTex), -9, 9, -12, 7, 0, 2.6);
  slab(b, solid("#b98d66"), -1.0, 1.0, -12, -1.2, 0.004);
  // houses: two near flanks and a far row that closes the lane
  house(g, b, "ochre", -2.2, -2.0, 2.4, 2.5, "#e9a53f", "#2f7f86", { win: 1, ry: 0.28 });
  house(g, b, "teal", 2.15, -2.15, 2.3, 2.75, "#46b0a4", "#8e3b34", { win: 1, ry: -0.3 });
  house(g, b, "pink", -0.75, -5.4, 2.2, 2.35, "#e8788c", "#3a5aa0", { win: 2, roof: "flat" });
  house(g, b, "cream", 1.75, -5.9, 2.2, 2.9, "#f0dcae", "#4e7d3c", { win: 2 });
  house(g, b, "blue", -3.5, -6.3, 2.2, 2.8, "#6f93d8", "#b4503a", { win: 2, roof: "flat" });
  house(g, b, "gold", 4.3, -6.8, 2.4, 2.5, "#e7b45c", "#6a4b9a", { win: 2 });
  for (let i = 0; i < 9; i++) house(g, b, "far" + (i % 4), -9 + i * 2.25, -10.5, 2.0, 1.9 + rnd(i, 4) * 1.2, ["#d98e7a", "#c9b083", "#8fb3a2", "#a99ac4"][i % 4], "#5a4a60", { win: 1, door: false, roof: i % 2 ? "flat" : "#a95a46" });
  palm(g, -3.0, -4.2, 4.1, 3); palm(g, 3.35, -4.6, 4.6, 4); palm(g, 0.35, -9.0, 5.2, 7);
  P.tulsi(b, 1.14, -0.95, 0.95); P.plant(b, -1.25, 0, -1.15, 1.15, 5); P.plant(b, -1.55, 0, -0.55, 0.75, 6, "#a8503a"); P.plant(b, 1.62, 0, -1.4, 0.9, 8);
  for (let i = 0; i < 3; i++) P.brassPot(b, -0.98 - i * 0.17, 0.09, -1.55, 0.72 - i * 0.1);
  P.marigolds(b, -2.2, 2.2, 2.55, -1.9, 0.3, 40);
  // clothes line across the lane
  bar(b, solid("#5a4a50"), V(-1.9, 2.62, -3.6), V(1.9, 2.8, -3.6), 0.012);
  ["#e0386b", "#f7b92f", "#3f9fd0", "#f2f0e6", "#7bbf5a", "#ef7a3c"].forEach((col, i) => box(b, solid(col), -1.45 + i * 0.55, 2.63 + i * 0.03 - 0.5 - rnd(i, 2) * 0.12, -3.6, 0.3, 0.48 + rnd(i, 2) * 0.12, 0.02));
  b.build(g, true);
  bicycle(g, -1.72, -1.3);
  return g;
};
