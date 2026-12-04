// Crane short: painted textures, materials and the reusable pieces (tower crane, climbing frame, truck crane, derrick,
// buildings, site props). Everything is built into Batch objects (merged per material) or small groups.
import * as THREE from "three";
import { Batch, boxGeo, quad, V, lam } from "./build";
import { ctex, grassHD } from "./paint";

export const jitter = (n: number, s = 0) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

// ---------------- textures ----------------
const speckle = (g: CanvasRenderingContext2D, r: () => number, w: number, h: number, cols: string[], n: number, sz = 3) => {
  for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.globalAlpha = 0.35 + r() * 0.4; g.fillRect(r() * w, r() * h, 1 + r() * sz, 1 + r() * sz); }
  g.globalAlpha = 1;
};
export const concreteTex = () => ctex("cr_concrete", 512, 512, (g, r) => {
  g.fillStyle = "#c2bfb6"; g.fillRect(0, 0, 512, 512);
  speckle(g, r, 512, 512, ["#b0ada4", "#d2cfc6", "#a8a59c"], 1400);
  g.strokeStyle = "rgba(60,55,60,.5)"; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 509, 509);
});
export const asphaltTex = () => ctex("cr_asphalt", 512, 512, (g, r) => {
  g.fillStyle = "#5a5963"; g.fillRect(0, 0, 512, 512);
  speckle(g, r, 512, 512, ["#6b6a75", "#4b4a54", "#7a7984"], 2600, 2);
});
export const dirtTex = () => ctex("cr_dirt", 512, 512, (g, r) => {
  g.fillStyle = "#b08a5c"; g.fillRect(0, 0, 512, 512);
  speckle(g, r, 512, 512, ["#9a7549", "#c29d6f", "#8a6a44", "#d0ad80"], 2200, 4);
  g.strokeStyle = "rgba(110,80,50,.35)"; g.lineWidth = 12;
  for (const x of [150, 330]) { g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 30, 170, x - 30, 340, x + 10, 512); g.stroke(); }
});
export const glassTex = (tint = 0) => ctex("cr_glass" + tint, 256, 256, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, tint ? "#8fc6e8" : "#9fd0f0"); gr.addColorStop(1, tint ? "#4f8fc4" : "#5aa0d6");
  g.fillStyle = "#dfe6ec"; g.fillRect(0, 0, 256, 256);
  for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128]]) {
    g.fillStyle = gr; g.fillRect(x + 8, y + 8, 112, 112);
    g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.moveTo(x + 8, y + 90); g.lineTo(x + 70, y + 8); g.lineTo(x + 98, y + 8); g.lineTo(x + 8, y + 120); g.fill();
  }
  g.strokeStyle = "rgba(40,45,60,.7)"; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 253, 253);
});
export const plasterTex = (key: string, wall: string, trim: string) => ctex("cr_plaster" + key, 256, 256, (g) => {
  g.fillStyle = wall; g.fillRect(0, 0, 256, 256);
  for (const [x, y] of [[40, 50], [150, 50], [40, 160], [150, 160]]) {
    g.fillStyle = trim; g.fillRect(x - 4, y - 4, 72, 80);
    g.fillStyle = "#6fa6cf"; g.fillRect(x, y, 64, 72);
    g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect(x, y, 64, 18);
    g.fillStyle = trim; g.fillRect(x + 30, y, 4, 72);
  }
  g.strokeStyle = "rgba(60,50,60,.35)"; g.lineWidth = 2; g.strokeRect(1, 1, 254, 254);
});
export const tileTex = () => ctex("cr_tile", 256, 256, (g) => {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? "#e9dfcb" : "#cdbd9f"; g.fillRect(i * 64, j * 64, 64, 64); }
  g.strokeStyle = "rgba(90,70,50,.4)"; g.lineWidth = 2; g.strokeRect(1, 1, 254, 254);
});
export const woodPanelTex = () => ctex("cr_panel", 256, 256, (g, r) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#b9814f" : "#c48b58"; g.fillRect(i * 32, 0, 32, 256); g.fillStyle = "rgba(80,50,30,.4)"; g.fillRect(i * 32, 0, 2, 256); }
  speckle(g, r, 256, 256, ["#a8703f", "#d09a68"], 400, 2);
});
export const stripeTex = () => ctex("cr_stripe", 128, 128, (g) => {
  g.fillStyle = "#f4f1e8"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#e0432c";
  for (let i = -2; i < 6; i++) { g.beginPath(); g.moveTo(i * 32, 128); g.lineTo(i * 32 + 16, 128); g.lineTo(i * 32 + 16 + 128, 0); g.lineTo(i * 32 + 128, 0); g.fill(); }
});
/** crane lattice: transparent cut-out, yellow chords + X braces (one tile = one square panel) */
export const latticeTex = () => ctex("cr_lattice", 128, 128, (g) => {
  g.clearRect(0, 0, 128, 128);
  const draw = (col: string, w: number) => {
    g.strokeStyle = col; g.lineWidth = w; g.lineCap = "square";
    g.beginPath(); g.moveTo(5, 0); g.lineTo(5, 128); g.moveTo(123, 0); g.lineTo(123, 128);
    g.moveTo(0, 3); g.lineTo(128, 3); g.moveTo(0, 125); g.lineTo(128, 125);
    g.moveTo(5, 3); g.lineTo(123, 125); g.moveTo(123, 3); g.lineTo(5, 125); g.stroke();
  };
  draw("#2a1c14", 13); draw("#f5b800", 8);
});

// ---------------- materials ----------------
export const solid = (hex: string) => lam("c" + hex, () => ({ color: hex }));
export const tex = (key: string, map: () => THREE.Texture, extra: THREE.MeshLambertMaterialParameters = {}) => lam(key, () => ({ map: map(), ...extra }));
export const M = {
  concrete: () => tex("m_concrete", concreteTex), asphalt: () => tex("m_asphalt", asphaltTex), dirt: () => tex("m_dirt", dirtTex),
  grass: () => tex("m_grass", grassHD), glass: () => tex("m_glass", () => glassTex(0)), glass2: () => tex("m_glass2", () => glassTex(1)),
  tile: () => tex("m_tile", tileTex), panel: () => tex("m_panel", woodPanelTex), stripe: () => tex("m_stripe", stripeTex),
  lattice: () => lam("m_lattice", () => ({ map: latticeTex(), alphaTest: 0.5, side: THREE.DoubleSide })),
  yellow: () => solid("#f5b800"), yellowD: () => solid("#c98a00"), steel: () => solid("#4b5058"), steelL: () => solid("#9aa1ab"),
  red: () => solid("#d6402f"), white: () => solid("#f1eee6"), orange: () => solid("#f2812a"), black: () => solid("#2a2730"),
  cw: () => tex("m_cw", concreteTex), rust: () => solid("#a85c3a"), blue: () => solid("#3f77c4"), green: () => solid("#4f9a4a"),
};

// ---------------- geometry helpers ----------------
export const box = (b: Batch, mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, tile = 0) =>
  b.add(boxGeo(V(x - w / 2, y, z - d / 2), V(x + w / 2, y + h, z + d / 2), tile, true), mat);
export const cyl = (b: Batch, mat: THREE.Material, x: number, y: number, z: number, r: number, h: number, seg = 14, rx = 0, rz = 0) => {
  const g = new THREE.CylinderGeometry(r, r, h, seg, 1);
  const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), V(1, 1, 1));
  b.add(g, mat, m);
};
export const bar = (b: Batch, mat: THREE.Material, a: THREE.Vector3, c: THREE.Vector3, th: number) => {
  const g = new THREE.BoxGeometry(th, a.distanceTo(c), th);
  const m = new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), c.clone().sub(a).normalize()), V(1, 1, 1));
  b.add(g, mat, m);
};
export const slab = (b: Batch, mat: THREE.Material, x0: number, x1: number, z0: number, z1: number, y: number, tile = 4) => {
  const g = new THREE.BufferGeometry();
  const u = (x1 - x0) / tile, v = (z1 - z0) / tile;
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  b.add(g, mat);
};
/** four lattice faces of a vertical shaft; one texture tile = `pitch` metres */
export const latticeShaft = (b: Batch, x: number, z: number, w: number, d: number, y0: number, y1: number, pitch = 1.9) => {
  const m = M.lattice(), h = (y1 - y0) / pitch, hw = w / 2, hd = d / 2;
  b.add(quad(V(x - hw, y0, z + hd), V(x + hw, y0, z + hd), V(x + hw, y1, z + hd), V(x - hw, y1, z + hd), w / pitch, h), m);
  b.add(quad(V(x + hw, y0, z - hd), V(x - hw, y0, z - hd), V(x - hw, y1, z - hd), V(x + hw, y1, z - hd), w / pitch, h), m);
  b.add(quad(V(x - hw, y0, z - hd), V(x - hw, y0, z + hd), V(x - hw, y1, z + hd), V(x - hw, y1, z - hd), d / pitch, h), m);
  b.add(quad(V(x + hw, y0, z + hd), V(x + hw, y0, z - hd), V(x + hw, y1, z - hd), V(x + hw, y1, z + hd), d / pitch, h), m);
};
/** horizontal lattice beam along x, cross-section hy tall x hz deep */
export const latticeBeam = (b: Batch, x0: number, x1: number, y: number, z: number, hy: number, hz: number, pitch = 1.3) => {
  const m = M.lattice(), L = (x1 - x0) / pitch, hz2 = hz / 2;
  b.add(quad(V(x0, y, z + hz2), V(x1, y, z + hz2), V(x1, y + hy, z + hz2), V(x0, y + hy, z + hz2), L, hy / pitch), m);
  b.add(quad(V(x1, y, z - hz2), V(x0, y, z - hz2), V(x0, y + hy, z - hz2), V(x1, y + hy, z - hz2), L, hy / pitch), m);
  b.add(quad(V(x0, y + hy, z + hz2), V(x1, y + hy, z + hz2), V(x1, y + hy, z - hz2), V(x0, y + hy, z - hz2), L, hz / pitch), m);
  b.add(quad(V(x0, y, z - hz2), V(x1, y, z - hz2), V(x1, y, z + hz2), V(x0, y, z + hz2), L, hz / pitch), m);
};

// ---------------- the tower crane ----------------
export type CraneOpts = { jib?: number; cj?: number; trolley?: number; drop?: number; hook?: boolean; noJib?: boolean };
/** head (turntable, cab, apex, jib, counter-jib, counterweights, trolley, rope, hook): local origin = top of the mast */
export const craneHead = (o: CraneOpts = {}) => {
  const { jib = 28, cj = 10, trolley = 18, drop = 12, hook = true, noJib = false } = o;
  const b = new Batch(), g = new THREE.Group();
  box(b, M.steel(), 0, 0, 0, 2.6, 0.9, 2.6);                         // turntable
  box(b, M.yellowD(), 0, 0.9, 0, 2.0, 0.5, 2.0);
  const topY = 0.9 + 0.5;
  latticeShaft(b, 0, 0, 1.3, 1.3, topY, topY + 6.2, 1.3);            // apex tower
  box(b, M.yellowD(), 0, topY + 6.2, 0, 1.5, 0.4, 1.5);
  const jy = topY, jibEnd = noJib ? 0 : jib;
  if (!noJib) {
    latticeBeam(b, 1.0, jibEnd, jy, 0, 1.4, 1.4);
    box(b, M.yellowD(), jibEnd, jy, 0, 0.6, 1.4, 1.5);
    bar(b, M.steel(), V(0, topY + 6.5, 0), V(jibEnd * 0.62, jy + 1.4, 0), 0.09);
    bar(b, M.steel(), V(0, topY + 6.5, 0), V(jibEnd - 0.4, jy + 1.4, 0), 0.09);
  }
  latticeBeam(b, -cj, -1.0, jy, 0, 1.4, 1.4);
  bar(b, M.steel(), V(0, topY + 6.5, 0), V(-cj + 0.4, jy + 1.4, 0), 0.09);
  for (let i = 0; i < 4; i++) box(b, M.cw(), -cj + 1.4 + (i % 2) * 2.5, jy + 1.4 + Math.floor(i / 2) * 1.05, 0, 2.4, 1.0, 2.2, 1.2); // counterweights
  box(b, M.white(), 1.9, 0.9, -1.5, 1.7, 1.8, 1.6);                  // operator cab beside the mast
  box(b, M.glass(), 2.76, 1.35, -1.5, 0.06, 0.9, 1.3);
  if (!noJib && hook) {
    box(b, M.steel(), trolley, jy - 0.45, 0, 1.3, 0.5, 1.5);
    bar(b, M.black(), V(trolley, jy - 0.4, 0), V(trolley, jy - drop, 0), 0.07);
    box(b, M.red(), trolley, jy - drop - 0.9, 0, 0.7, 0.9, 0.7);
  }
  b.build(g, true);
  return g;
};
export const towerCrane = (root: THREE.Object3D, x: number, z: number, y0: number, mastH: number, o: CraneOpts & { yaw?: number } = {}) => {
  const b = new Batch();
  box(b, M.cw(), x, y0 - 1.3, z, 5.6, 1.3, 5.6, 2);                  // ballast block
  latticeShaft(b, x, z, 1.9, 1.9, y0, y0 + mastH, 1.9);
  for (let y = y0 + 6; y < y0 + mastH; y += 6) box(b, M.yellowD(), x, y - 0.18, z, 2.15, 0.36, 2.15); // joints between sections
  b.build(root, true);
  const head = craneHead(o);
  head.position.set(x, y0 + mastH, z); head.rotation.y = o.yaw ?? 0;
  root.add(head);
  return head;
};
/** climbing frame wrapped round the mast top: platform (fixed to the mast), posts + collar (lifted with the head), two hydraulic rams between them */
export const climbFrame = (root: THREE.Object3D, x: number, z: number, yPlat: number, collarY: number) => {
  const b = new Batch(), L = collarY - yPlat - 0.3;
  box(b, M.steel(), x, yPlat, z, 5.2, 0.3, 5.2);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(b, M.yellowD(), x + sx * 1.45, yPlat + 0.3, z + sz * 1.45, 0.3, L, 0.3);
  for (const s of [-1, 1]) {
    box(b, M.steelL(), x + s * 2.5, yPlat + 0.3, z, 0.08, 1.0, 5.0); box(b, M.steelL(), x, yPlat + 0.3, z + s * 2.5, 5.0, 1.0, 0.08);
  }
  for (const s of [-1, 1]) { cyl(b, M.steelL(), x + s * 1.2, yPlat + 0.3 + L * 0.3, z + 1.1, 0.22, L * 0.6); cyl(b, M.steel(), x + s * 1.2, yPlat + 0.3 + L * 0.65, z + 1.1, 0.13, L * 0.7); }
  box(b, M.yellow(), x, collarY, z, 3.6, 0.5, 3.6);
  b.build(root, true);
};
export const truckCrane = (root: THREE.Object3D, x: number, z: number, yaw: number, boomUp = 62, boomLen = 17) => {
  const b = new Batch(), g = new THREE.Group();
  box(b, M.orange(), 0, 0.9, 0, 2.7, 1.1, 8.4);                      // chassis
  box(b, M.orange(), 0, 2.0, 3.4, 2.4, 1.8, 1.9);                    // cab
  box(b, M.glass(), 0, 2.4, 4.37, 1.9, 0.9, 0.06);
  box(b, M.steel(), 0, 2.0, -0.8, 2.3, 1.3, 3.0);                    // slewing deck
  for (const sz of [-3.1, -1.2, 2.6, 3.9]) for (const sx of [-1.25, 1.25]) cyl(b, M.black(), sx, 0.62, sz, 0.62, 0.5, 16, 0, Math.PI / 2);
  for (const sx of [-1, 1]) box(b, M.yellowD(), sx * 2.4, 0.25, -3.4, 0.5, 0.3, 2.4);              // outriggers
  const a = THREE.MathUtils.degToRad(boomUp), px = 0, py = 3.2, pz = -2.2;
  const tip = V(px, py + Math.sin(a) * boomLen, pz - Math.cos(a) * boomLen);
  bar(b, M.yellow(), V(px, py, pz), tip, 0.9);
  bar(b, M.yellowD(), V(px, py, pz).lerp(tip, 0.55), tip, 0.62);
  b.build(g, true);
  g.position.set(x, 0, z); g.rotation.y = yaw; root.add(g);
  return { group: g, tip: tip.clone() };
};
export const derrick = (root: THREE.Object3D, x: number, y: number, z: number, yaw = 0, boomUp = 38) => {
  const b = new Batch(), g = new THREE.Group();
  box(b, M.steel(), 0, 0, 0, 3.2, 0.7, 3.2);
  latticeShaft(b, 0, 0, 1.2, 1.2, 0.7, 7.5, 1.2);
  box(b, M.yellowD(), 0, 7.5, 0, 1.4, 0.4, 1.4);
  const a = THREE.MathUtils.degToRad(boomUp), tip = V(Math.cos(a) * 10, 1.4 + Math.sin(a) * 10, 0);
  bar(b, M.yellow(), V(0.4, 1.4, 0), tip, 0.5);
  bar(b, M.steel(), V(0, 7.9, 0), tip, 0.08);
  for (const sz of [-1, 1]) bar(b, M.steel(), V(0, 7.9, 0), V(-6, 0.7, sz * 4.5), 0.07);
  box(b, M.cw(), -2.5, 0.7, 0, 1.8, 1.0, 1.8, 1.2);
  b.build(g, true);
  g.position.set(x, y, z); g.rotation.y = yaw; root.add(g);
  return { group: g, tip };
};

// ---------------- buildings ----------------
/** finished glass tower */
export const glassTower = (b: Batch, x: number, z: number, w: number, d: number, h: number, y0 = 0, tint = 0) => {
  const m = tint ? M.glass2() : M.glass(), flo = 3.6;
  b.add(boxGeo(V(x - w / 2, y0, z - d / 2), V(x + w / 2, y0 + h, z + d / 2), flo * 2), m);
  box(b, M.concrete(), x, y0 + h, z, w + 0.4, 0.8, d + 0.4, 3);
};
export const plasterBlock = (b: Batch, x: number, z: number, w: number, d: number, h: number, wall: string, trim: string, key: string, y0 = 0) => {
  b.add(boxGeo(V(x - w / 2, y0, z - d / 2), V(x + w / 2, y0 + h, z + d / 2), 4, true), tex("m_pl" + key, () => plasterTex(key, wall, trim)));
  box(b, M.concrete(), x, y0 + h, z, w + 0.5, 0.5, d + 0.5, 3);
};
/** concrete frame under construction: slabs every floor, columns, glass cladding up to `clad` floors */
export const skeleton = (b: Batch, x: number, z: number, w: number, d: number, floors: number, clad: number, y0 = 0, flo = 3.6) => {
  for (let i = 0; i <= floors; i++) slab3(b, x, z, w, d, y0 + i * flo);
  for (const sx of [-1, -0.33, 0.33, 1]) for (const sz of [-1, 0, 1]) box(b, M.concrete(), x + sx * (w / 2 - 0.4), y0, z + sz * (d / 2 - 0.4), 0.8, floors * flo, 0.8, 3);
  if (clad > 0) b.add(boxGeo(V(x - w / 2 + 0.05, y0, z - d / 2 + 0.05), V(x + w / 2 - 0.05, y0 + clad * flo, z + d / 2 - 0.05), flo * 2), M.glass());
};
const slab3 = (b: Batch, x: number, z: number, w: number, d: number, y: number) => box(b, M.concrete(), x, y - 0.18, z, w + 0.5, 0.36, d + 0.5, 3);

// ---------------- site props ----------------
export const cone = (b: Batch, x: number, z: number) => {
  box(b, M.orange(), x, 0, z, 0.55, 0.06, 0.55);
  b.add(new THREE.ConeGeometry(0.2, 0.7, 10), M.orange(), new THREE.Matrix4().makeTranslation(x, 0.41, z));
  cyl(b, M.white(), x, 0.34, z, 0.13, 0.12);
};
export const crate = (b: Batch, x: number, y: number, z: number, s = 1, col = "#a87a4a") => box(b, solid(col), x, y, z, s, s, s);
export const container = (b: Batch, x: number, z: number, col: string, yaw = 0, y = 0) => {
  const g = boxGeo(V(-3, 0, -1.2), V(3, 2.6, 1.2), 0, true);
  b.add(g, solid(col), new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), V(1, 1, 1)));
  for (let i = -2; i <= 2; i++) b.add(boxGeo(V(-0.05, 0.1, -1.24), V(0.05, 2.5, 1.24), 0, true), solid("#2c2b33"), new THREE.Matrix4().compose(V(x, y, z).add(V(Math.cos(yaw) * i * 1.2, 0, -Math.sin(yaw) * i * 1.2)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), V(1, 1, 1)));
};
export const fence = (b: Batch, x0: number, x1: number, z: number) => {
  for (let x = x0; x <= x1; x += 2.4) {
    box(b, M.stripe(), x + 1.2, 0, z, 2.3, 1.1, 0.12, 1.1);
  }
};
export const tree = (b: Batch, x: number, z: number, h = 5, col = "#5aa84a") => {
  cyl(b, solid("#7a5636"), x, h * 0.2, z, 0.18, h * 0.4, 8);
  b.add(new THREE.IcosahedronGeometry(h * 0.34, 1), solid(col), new THREE.Matrix4().makeTranslation(x, h * 0.62, z));
  b.add(new THREE.IcosahedronGeometry(h * 0.24, 1), solid("#68b954"), new THREE.Matrix4().makeTranslation(x + h * 0.18, h * 0.82, z - h * 0.05));
};
export const car = (b: Batch, x: number, z: number, col: string, yaw = 0) => {
  const m = new THREE.Matrix4().compose(V(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), V(1, 1, 1));
  b.add(boxGeo(V(-1.0, 0.35, -2.1), V(1.0, 1.0, 2.1), 0, true), solid(col), m);
  b.add(boxGeo(V(-0.9, 1.0, -1.1), V(0.9, 1.6, 1.0), 0, true), M.glass2(), m);
  for (const sz of [-1.3, 1.3]) for (const sx of [-0.95, 0.95]) b.add(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 12).rotateZ(Math.PI / 2), M.black(), new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(sx, 0.38, sz)));
};
export const pipes = (b: Batch, x: number, z: number, n = 6) => {
  for (let i = 0; i < n; i++) cyl(b, M.steelL(), x + (i % 3) * 0.55 - 0.55, 0.28 + Math.floor(i / 3) * 0.45, z, 0.26, 3.2, 10, Math.PI / 2, 0);
};
export const hay = (b: Batch, x: number, z: number) => { b.add(new THREE.BoxGeometry(1.4, 0.9, 0.9), solid("#d8b45a"), new THREE.Matrix4().makeTranslation(x, 0.45, z)); };
export const lamp = (b: Batch, x: number, z: number, h = 5) => { cyl(b, M.steel(), x, h / 2, z, 0.08, h, 8); box(b, M.white(), x, h, z, 0.5, 0.2, 0.5); };
export const groundPlane = (b: Batch, mat: THREE.Material, x0: number, x1: number, z0: number, z1: number, y = 0, tile = 6) => slab(b, mat, x0, x1, z0, z1, y, tile);
