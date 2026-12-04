// Painted textures and 3D props for the Mausi reel (our own; warm Odisha-home look: red-oxide floor, lime walls,
// brass and steel). Everything is built into Batch objects (merged per material) or small groups that sets.ts animates.
import * as THREE from "three";
import { Batch, boxGeo, V, lam } from "./build";
import { ctex, rng } from "./paint";
import { box, cyl, bar, solid, tex } from "./kit";
import { NOINK } from "./ink";
import { untone } from "./shade";

export const rnd = (n: number, s = 0) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const speck = (g: CanvasRenderingContext2D, r: () => number, w: number, h: number, cols: string[], n: number, sz = 3, a = 0.5) => {
  for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.globalAlpha = a * (0.4 + r() * 0.6); g.fillRect(r() * w, r() * h, 1 + r() * sz, 1 + r() * sz); }
  g.globalAlpha = 1;
};
const blotch = (g: CanvasRenderingContext2D, r: () => number, w: number, h: number, col: string, n: number, s: number) => {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, R = s * (0.5 + r());
    const gr = g.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(x - R, y - R, 2 * R, 2 * R);
  }
};

// ---------------- textures ----------------
/** limewashed wall: soft blotches, a painted dado band near the floor and a stencil strip above it.
 *  The texture spans the whole wall height (3.2 m): y=1024 is the floor. */
export const wallTex = (key: string, base: string, light: string, dark: string, dado: string, stencil: string) => ctex("mw_wall" + key, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  blotch(g, r, 1024, 1024, light, 60, 90); blotch(g, r, 1024, 1024, dark, 40, 70);
  speck(g, r, 1024, 1024, [dark, light], 1800, 2, 0.35);
  const y0 = 1024 - 300; // dado to ~0.94 m
  g.fillStyle = dado; g.fillRect(0, y0, 1024, 300);
  blotch(g, r, 1024, 1024, "rgba(0,0,0,0.05)", 20, 60);
  g.fillStyle = stencil; g.fillRect(0, y0 - 16, 1024, 8); g.fillRect(0, y0 - 42, 1024, 5);
  for (let x = 24; x < 1024; x += 64) {
    g.beginPath(); g.moveTo(x, y0 - 36); g.lineTo(x + 14, y0 - 26); g.lineTo(x, y0 - 18); g.lineTo(x - 14, y0 - 26); g.closePath(); g.fill();
    g.beginPath(); g.arc(x + 32, y0 - 27, 4.5, 0, 7); g.fill();
  }
  g.strokeStyle = "rgba(60,40,50,0.28)"; g.lineWidth = 2;
  for (let i = 0; i < 5; i++) { let x = r() * 1024, y = r() * 600; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 30; y += 8 + r() * 16; g.lineTo(x, y); } g.stroke(); }
});
export const redFloorTex = () => ctex("mw_redfloor", 1024, 1024, (g, r) => {
  g.fillStyle = "#b9533c"; g.fillRect(0, 0, 1024, 1024);
  blotch(g, r, 1024, 1024, "rgba(220,120,90,0.35)", 40, 130); blotch(g, r, 1024, 1024, "rgba(120,40,30,0.28)", 30, 110);
  speck(g, r, 1024, 1024, ["#9c3f2d", "#d77a5e"], 1500, 3, 0.5);
  g.strokeStyle = "rgba(90,30,22,0.55)"; g.lineWidth = 5; for (let i = 0; i <= 1024; i += 512) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
  g.strokeStyle = "rgba(255,225,190,0.55)"; g.lineWidth = 4; g.strokeRect(46, 46, 932, 932);
});
export const kitchenTileTex = () => ctex("mw_ktile", 1024, 1024, (g, r) => {
  g.fillStyle = "#e9efe9"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const c = ["#2fb3a6", "#35bdb0", "#29a89d", "#41c2b2"][Math.floor(r() * 4)];
    g.fillStyle = c; g.fillRect(i * 128 + 5, j * 128 + 5, 118, 118);
    const gr = g.createLinearGradient(i * 128, j * 128, i * 128 + 128, j * 128 + 128); gr.addColorStop(0, "rgba(255,255,255,0.32)"); gr.addColorStop(0.45, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(0,40,40,0.18)");
    g.fillStyle = gr; g.fillRect(i * 128 + 5, j * 128 + 5, 118, 118);
    if ((i + j * 3) % 7 === 0) {
      const cx = i * 128 + 64, cy = j * 128 + 64; g.fillStyle = "#fdf6e2";
      for (let k = 0; k < 8; k++) { g.beginPath(); g.ellipse(cx + 24 * Math.cos(k * 0.785), cy + 24 * Math.sin(k * 0.785), 15, 7, k * 0.785, 0, 7); g.fill(); }
      g.fillStyle = "#f2a51f"; g.beginPath(); g.arc(cx, cy, 11, 0, 7); g.fill();
    }
  }
});
export const graniteTex = () => ctex("mw_granite", 512, 512, (g, r) => {
  g.fillStyle = "#4a4650"; g.fillRect(0, 0, 512, 512); speck(g, r, 512, 512, ["#6d6874", "#2f2c35", "#8c8792", "#a89a8c"], 3200, 3, 0.9);
});
export const woodTex = (key = "a", base = "#9a5b34", dark = "#6e3d22", light = "#b9774a") => ctex("mw_wood" + key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = r() < 0.5 ? dark : light; g.globalAlpha = 0.25 + r() * 0.4; g.lineWidth = 1 + r() * 4;
    const x = r() * 512; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 40, 170, x + (r() - 0.5) * 40, 340, x + (r() - 0.5) * 20, 512); g.stroke();
  }
  g.globalAlpha = 1; g.strokeStyle = "rgba(50,28,16,0.7)"; g.lineWidth = 4; for (let x = 0; x <= 512; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
});
export const kanthaTex = () => ctex("mw_kantha", 1024, 1024, (g, r) => {
  g.fillStyle = "#4458b8"; g.fillRect(0, 0, 1024, 1024); blotch(g, r, 1024, 1024, "rgba(120,140,230,0.3)", 30, 100);
  g.setLineDash([18, 12]); g.lineWidth = 4; g.strokeStyle = "rgba(235,238,255,0.55)";
  for (let y = 30; y < 1024; y += 62) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(340, y + 12, 680, y - 12, 1024, y); g.stroke(); }
  g.setLineDash([]);
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
    const cx = i * 220 + 90 + (j % 2) * 90, cy = j * 215 + 100;
    g.fillStyle = (i + j) % 2 ? "#f6b33a" : "#ef6a8a";
    for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(cx + 26 * Math.cos(k * 1.047), cy + 26 * Math.sin(k * 1.047), 21, 11, k * 1.047, 0, 7); g.fill(); }
    g.fillStyle = "#fff2c8"; g.beginPath(); g.arc(cx, cy, 12, 0, 7); g.fill();
  }
  g.fillStyle = "#f6b33a"; g.fillRect(0, 0, 1024, 30); g.fillRect(0, 994, 1024, 30);
});
export const clothTex = (key: string, base: string, line: string) => ctex("mw_cloth" + key, 256, 256, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 256, 256); speck(g, r, 256, 256, ["rgba(255,255,255,0.35)", "rgba(0,0,0,0.2)"], 500, 2, 0.5);
  g.strokeStyle = line; g.lineWidth = 7; for (let x = 20; x < 256; x += 54) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
});
export const steelTex = () => ctex("mw_steel", 256, 256, (g) => {
  const gr = g.createLinearGradient(0, 0, 256, 0);
  [[0, "#8d99a8"], [0.14, "#eef4fa"], [0.24, "#c6d0da"], [0.46, "#a8b4c2"], [0.62, "#e4ecf4"], [0.7, "#ffffff"], [0.8, "#b9c4d0"], [1, "#8d99a8"]].forEach(([a, c]) => gr.addColorStop(a as number, c as string));
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "rgba(60,70,90,0.35)"; g.fillRect(0, 0, 256, 7); g.fillRect(0, 249, 256, 7);
});
export const brassTex = () => ctex("mw_brass", 256, 256, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 256, 0);
  [[0, "#a8691c"], [0.16, "#ffe08a"], [0.3, "#e2a838"], [0.55, "#c98a24"], [0.7, "#ffd266"], [0.76, "#fff0b8"], [0.88, "#d2952c"], [1, "#a8691c"]].forEach(([a, c]) => gr.addColorStop(a as number, c as string));
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); speck(g, r, 256, 256, ["#8a5412"], 120, 3, 0.4);
});
export const earthTex = () => ctex("mw_earth", 1024, 1024, (g, r) => {
  g.fillStyle = "#cf9f6e"; g.fillRect(0, 0, 1024, 1024);
  blotch(g, r, 1024, 1024, "rgba(236,196,146,0.5)", 40, 120); blotch(g, r, 1024, 1024, "rgba(150,100,66,0.35)", 34, 100);
  speck(g, r, 1024, 1024, ["#a9774c", "#e8c497", "#8c6040"], 3500, 4, 0.8);
  for (let i = 0; i < 80; i++) { const x = r() * 1024, y = r() * 1024; g.fillStyle = ["#b69a7e", "#c9b093", "#a38468"][i % 3]; g.strokeStyle = "rgba(80,55,40,0.55)"; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, 10 + r() * 16, 7 + r() * 10, r() * 3, 0, 7); g.fill(); g.stroke(); }
});
export const courtTex = () => ctex("mw_court", 1024, 1024, (g, r) => {
  g.fillStyle = "#c9a27e"; g.fillRect(0, 0, 1024, 1024);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { g.fillStyle = ["#d3ac86", "#c29a74", "#dcb994", "#bb9270"][Math.floor(r() * 4)]; g.fillRect(i * 171 + 4, j * 171 + 4, 163, 163); }
  speck(g, r, 1024, 1024, ["#9c7653", "#ecd0ae"], 1800, 3, 0.6);
});
/** an Odisha house front, `wm` x `hm` metres: colour wash, white chita motifs, carved door, barred windows, red plinth */
export const houseTex = (key: string, wm: number, hm: number, wall: string, door: string, o: { door?: boolean; win?: number; chita?: boolean } = {}) =>
  ctex("mw_house" + key, Math.round(wm * 256), Math.round(hm * 256), (g, r) => {
    const W = Math.round(wm * 256), H = Math.round(hm * 256), px = (m: number) => m * 256;
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    blotch(g, r, W, H, "rgba(255,255,255,0.16)", 26, 90); blotch(g, r, W, H, "rgba(90,40,30,0.13)", 20, 70); speck(g, r, W, H, ["rgba(80,40,30,0.5)", "rgba(255,255,255,0.6)"], 900, 2, 0.4);
    g.fillStyle = "#a63a2e"; g.fillRect(0, H - px(0.32), W, px(0.32)); g.fillStyle = "#fff4dc"; g.fillRect(0, H - px(0.35), W, px(0.035));
    for (let x = px(0.08); x < W; x += px(0.16)) { g.beginPath(); g.arc(x, H - px(0.22), px(0.022), 0, 7); g.fill(); }
    g.fillStyle = "rgba(255,244,220,0.95)"; g.fillRect(0, px(0.1), W, px(0.06)); g.fillStyle = "rgba(160,55,45,0.9)"; g.fillRect(0, px(0.19), W, px(0.035));
    for (let x = 0; x < W; x += px(0.2)) { g.fillStyle = "rgba(255,244,220,0.95)"; g.beginPath(); g.moveTo(x, px(0.235)); g.lineTo(x + px(0.1), px(0.33)); g.lineTo(x + px(0.2), px(0.235)); g.fill(); }
    const frame = (x: number, y: number, w: number, h: number) => { g.fillStyle = "#fff0d4"; g.fillRect(x - 16, y - 16, w + 32, h + 22); g.strokeStyle = "rgba(70,40,30,0.8)"; g.lineWidth = 5; g.strokeRect(x - 16, y - 16, w + 32, h + 22); };
    if (o.door !== false) {
      const dw = px(0.92), dh = px(1.9), x = W / 2 - dw / 2, y = H - dh - px(0.04);
      frame(x, y, dw, dh);
      g.fillStyle = door; g.fillRect(x, y, dw, dh);
      g.strokeStyle = "rgba(30,20,20,0.75)"; g.lineWidth = 6; g.strokeRect(x, y, dw, dh); g.beginPath(); g.moveTo(W / 2, y); g.lineTo(W / 2, y + dh); g.stroke();
      for (const sx of [x + 22, W / 2 + 18]) for (let k = 0; k < 3; k++) { const yy = y + 28 + k * (dh / 3 - 6); g.strokeStyle = "rgba(255,235,200,0.4)"; g.lineWidth = 5; g.strokeRect(sx, yy, dw / 2 - 40, dh / 3 - 40); g.fillStyle = "#f2c24b"; g.beginPath(); g.arc(sx + (dw / 2 - 40) / 2, yy + (dh / 3 - 40) / 2, 9, 0, 7); g.fill(); }
      if (o.chita !== false) { g.fillStyle = "rgba(255,248,232,0.95)"; for (const sx of [x - 64, x + dw + 64]) for (let k = 0; k < 6; k++) { const yy = y + 30 + k * 76; for (let p = 0; p < 6; p++) { g.beginPath(); g.ellipse(sx + 16 * Math.cos(p * 1.047), yy + 16 * Math.sin(p * 1.047), 11, 5, p * 1.047, 0, 7); g.fill(); } g.beginPath(); g.arc(sx, yy, 6, 0, 7); g.fill(); } }
    }
    const n = o.win ?? 0;
    for (let i = 0; i < n; i++) {
      const ww = px(0.62), wh = px(0.72), x = (i === 0 ? px(0.34) : W - px(0.34) - ww), y = H - px(1.86);
      frame(x, y, ww, wh); g.fillStyle = "#2f3350"; g.fillRect(x, y, ww, wh);
      g.fillStyle = door; g.fillRect(x - 6, y, ww * 0.24, wh); g.fillRect(x + ww * 0.76 + 6, y, ww * 0.24, wh);
      g.strokeStyle = "#d9c7a4"; g.lineWidth = 6; for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(x + (ww * k) / 5, y); g.lineTo(x + (ww * k) / 5, y + wh); g.stroke(); }
      g.beginPath(); g.moveTo(x, y + wh / 2); g.lineTo(x + ww, y + wh / 2); g.stroke();
    }
  });

/** sky dome gradient (stops top -> horizon), unlit */
export const skyTex = (key: string, stops: [number, string][], sun?: { x: number; y: number; r: number; col: string }, stars = 0) => ctex("mw_sky" + key, 1024, 1024, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  stops.forEach(([a, c]) => gr.addColorStop(a, c)); g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < stars; i++) { g.fillStyle = "#ffffff"; g.globalAlpha = 0.35 + r() * 0.65; const s = 1 + r() * 2.6; g.fillRect(r() * 1024, r() * 700, s, s); }
  g.globalAlpha = 1;
  if (sun) { const s = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, sun.r * 4); s.addColorStop(0, sun.col); s.addColorStop(0.25, sun.col); s.addColorStop(0.27, "rgba(255,225,170,0.5)"); s.addColorStop(1, "rgba(255,200,130,0)"); g.fillStyle = s; g.fillRect(0, 0, 1024, 1024); }
});

// ---------------- unlit helpers ----------------
export const unlit = (map: THREE.Texture, o: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ map, fog: false, ...o });
export const flat = (hex: string, o: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color: untone(hex), fog: false, ...o });
export const plane = (parent: THREE.Object3D, mat: THREE.Material, w: number, h: number, x: number, y: number, z: number, ry = 0, ink = false) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z); m.rotation.y = ry; if (!ink) m.layers.set(NOINK); parent.add(m); return m;
};
/** a canvas drawn once, as a texture (cards, labels, bubbles) */
export const cardTex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => ctex("mw_card" + key, w, h, (g) => draw(g));
export const rrect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
export const FNT = "'Segoe UI', 'Segoe UI Emoji', Arial, sans-serif";

/** chat bubble with a tail; `from` = sender line, returns an unlit transparent mesh of width wm metres */
export const bubble = (key: string, from: string, msg: string, wm = 0.78, col = "#ffffff", ink = "#241726", tail: "left" | "right" | "down" = "left") => {
  const t = cardTex("bub2" + key, 900, 330, (g) => {
    g.lineWidth = 12; g.strokeStyle = "#241726"; g.fillStyle = col;
    rrect(g, 20, 20, 860, 236, 70); g.fill(); g.stroke();
    g.beginPath();
    if (tail === "left") { g.moveTo(130, 248); g.lineTo(70, 318); g.lineTo(230, 250); }
    else if (tail === "right") { g.moveTo(770, 248); g.lineTo(830, 318); g.lineTo(670, 250); }
    else { g.moveTo(390, 250); g.lineTo(450, 322); g.lineTo(510, 250); }
    g.fill(); g.stroke(); g.fillStyle = col; g.fillRect(140, 232, 620, 20);
    g.textBaseline = "middle"; g.textAlign = "left";
    if (from) { g.fillStyle = "#d1316a"; g.font = `900 62px ${FNT}`; g.fillText(from, 62, 80); }
    g.fillStyle = ink; let px = from ? 98 : 112; g.font = `800 ${px}px ${FNT}`;
    while (g.measureText(msg).width > 796 && px > 30) { px -= 3; g.font = `800 ${px}px ${FNT}`; }
    if (from) g.fillText(msg, 60, 180); else { g.textAlign = "center"; g.fillText(msg, 450, 140); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wm, (wm * 330) / 900), unlit(t, { transparent: true, alphaTest: 0.5 }));
  m.layers.set(NOINK); m.renderOrder = 6; return m;
};
/** a bold paper / metal sign */
export const sign = (key: string, text: string, wm: number, hm: number, bg: string, fg: string, border = "#241726", sub = "") => {
  const W = 800, H = Math.round((800 * hm) / wm);
  const t = cardTex("sign" + key, W, H, (g) => {
    g.fillStyle = bg; g.strokeStyle = border; g.lineWidth = 16; rrect(g, 12, 12, W - 24, H - 24, 46); g.fill(); g.stroke();
    g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
    let px = Math.round(H * (sub ? 0.4 : 0.52)); g.font = `900 ${px}px ${FNT}`;
    while (g.measureText(text).width > W - 90 && px > 20) { px -= 4; g.font = `900 ${px}px ${FNT}`; }
    g.fillText(text, W / 2, sub ? H * 0.38 : H * 0.52);
    if (sub) { let q = Math.round(H * 0.22); g.font = `700 ${q}px ${FNT}`; while (g.measureText(sub).width > W - 90 && q > 16) { q -= 3; g.font = `700 ${q}px ${FNT}`; } g.fillText(sub, W / 2, H * 0.72); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wm, hm), unlit(t, { transparent: true, alphaTest: 0.5 }));
  m.layers.set(NOINK); m.renderOrder = 6; return m;
};
export const glow = (key: string, rgb: string, wm: number, a = 1) => {
  const t = cardTex("glow" + key, 256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, `rgba(${rgb},0.95)`); gr.addColorStop(0.35, `rgba(${rgb},0.42)`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wm, wm), unlit(t, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: a }));
  m.layers.set(NOINK); m.renderOrder = 7; return m;
};

// ---------------- 3D props ----------------
const mSteel = () => tex("mw_msteel", steelTex);
const mBrass = () => tex("mw_mbrass", brassTex);
const mGreyBox = () => solid("#8b8b94");
export const MAT = { steel: mSteel, brass: mBrass, grey: mGreyBox };

/** 3-tier steel tiffin carrier as one group, base at y = 0, h = height without handle */
export const tiffin3D = (h = 0.3, r = 0.095, grey = false) => {
  const g = new THREE.Group(), b = new Batch(), m = grey ? mGreyBox() : mSteel(), dark = solid(grey ? "#5f5f68" : "#7c8794");
  const th = h / 3;
  for (let i = 0; i < 3; i++) { cyl(b, m, 0, th * (i + 0.48), 0, r, th * 0.92, 22); cyl(b, dark, 0, th * (i + 0.975), 0, r * 1.04, th * 0.07, 22); }
  cyl(b, m, 0, h + h * 0.035, 0, r * 0.92, h * 0.07, 22); cyl(b, dark, 0, h * 1.1, 0, r * 0.16, h * 0.07, 10);
  for (const s of [-1, 1]) { box(b, dark, s * r * 1.1, 0.01, 0, r * 0.16, h * 1.14, r * 0.34); bar(b, dark, V(s * r * 1.1, h * 1.14, 0), V(s * r * 0.55, h * 1.34, 0), r * 0.14); }
  bar(b, dark, V(-r * 0.55, h * 1.34, 0), V(r * 0.55, h * 1.34, 0), r * 0.16);
  b.build(g, true);
  return g;
};
export const lathe = (pts: [number, number][], mat: THREE.Material, x: number, y: number, z: number, b: Batch) => {
  const geo = new THREE.LatheGeometry(pts.map(([r, yy]) => new THREE.Vector2(r, yy)), 24);
  b.add(geo, mat, new THREE.Matrix4().makeTranslation(x, y, z));
};
export const brassPot = (b: Batch, x: number, y: number, z: number, s = 1) =>
  lathe([[0.001, 0], [0.07, 0], [0.13, 0.05], [0.15, 0.11], [0.125, 0.18], [0.07, 0.22], [0.062, 0.25], [0.095, 0.28], [0.08, 0.285]].map(([r, h]) => [r * s, h * s]) as [number, number][], mBrass(), x, y, z, b);
export const jar = (b: Batch, x: number, y: number, z: number, col: string, lid: string, s = 1) => {
  cyl(b, solid(col), x, y + 0.075 * s, z, 0.058 * s, 0.15 * s, 16); cyl(b, solid(lid), x, y + 0.165 * s, z, 0.064 * s, 0.035 * s, 16);
};
export const sphere = (b: Batch, mat: THREE.Material, x: number, y: number, z: number, rx: number, ry = rx, rz = rx) => {
  b.add(new THREE.SphereGeometry(1, 16, 12), mat, new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion(), V(rx, ry, rz)));
};
export const plant = (b: Batch, x: number, y: number, z: number, s = 1, seed = 1, potCol = "#c4603a") => {
  lathe([[0.001, 0], [0.085, 0], [0.12, 0.19], [0.135, 0.2], [0.135, 0.23], [0.11, 0.23]].map(([r, h]) => [r * s, h * s]) as [number, number][], solid(potCol), x, y, z, b);
  const greens = ["#4f9e48", "#67b554", "#3f8a40", "#7cc65e"];
  for (let i = 0; i < 22; i++) {
    const a = rnd(i, seed) * 6.28, rr = rnd(i, seed + 1) * 0.15 * s, hh = 0.25 * s + rnd(i, seed + 2) * 0.24 * s;
    sphere(b, solid(greens[i % 4]), x + Math.cos(a) * rr, y + hh, z + Math.sin(a) * rr * 0.8, 0.055 * s, 0.035 * s, 0.05 * s);
  }
};
export const marigolds = (b: Batch, x0: number, x1: number, y: number, z: number, sag: number, n: number) => {
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = x0 + (x1 - x0) * u, yy = y - sag * Math.sin(Math.PI * u);
    sphere(b, solid(i % 2 ? "#ffb21c" : "#ff7d14"), x, yy, z, 0.038);
    if (i % 3 === 1) { sphere(b, solid("#3f9a47"), x, yy - 0.07, z, 0.022, 0.06, 0.01); sphere(b, solid(i % 2 ? "#ff7d14" : "#ffb21c"), x, yy - 0.15, z, 0.03); }
  }
};
export const tulsi = (b: Batch, x: number, z: number, s = 1) => {
  const white = solid("#f4ecd8"), red = solid("#b8432f"), ochre = solid("#e2a23a");
  box(b, red, x, 0, z, 0.55 * s, 0.1 * s, 0.55 * s); box(b, white, x, 0.1 * s, z, 0.42 * s, 0.34 * s, 0.42 * s); box(b, red, x, 0.44 * s, z, 0.52 * s, 0.07 * s, 0.52 * s);
  box(b, ochre, x, 0.51 * s, z, 0.36 * s, 0.16 * s, 0.36 * s); box(b, red, x, 0.67 * s, z, 0.44 * s, 0.06 * s, 0.44 * s);
  box(b, red, x, 0.2 * s, z + 0.215 * s, 0.14 * s, 0.14 * s, 0.01);
  for (let i = 0; i < 34; i++) { const a = rnd(i, 71) * 6.28, rr = rnd(i, 72) * 0.17 * s; sphere(b, solid(i % 3 ? "#4f9a3c" : "#6fb650"), x + Math.cos(a) * rr, 0.8 * s + rnd(i, 73) * 0.3 * s, z + Math.sin(a) * rr, 0.045 * s, 0.03 * s, 0.04 * s); }
  for (let i = 0; i < 5; i++) bar(b, solid("#6b4a2c"), V(x, 0.73 * s, z), V(x + (rnd(i, 74) - 0.5) * 0.24 * s, (0.95 + rnd(i, 75) * 0.15) * s, z + (rnd(i, 76) - 0.5) * 0.2 * s), 0.014 * s);
};
/** window: unlit view + wooden frame + two mullions, on a wall facing +z */
export const windowOn = (g: THREE.Group, b: Batch, view: THREE.Texture, x: number, y: number, z: number, w: number, h: number, frame = "#7a4526") => {
  plane(g, unlit(view), w, h, x, y + h / 2, z + 0.012);
  const m = solid(frame);
  box(b, m, x, y - 0.07, z + 0.05, w + 0.2, 0.07, 0.12); box(b, m, x, y + h, z + 0.05, w + 0.16, 0.08, 0.09);
  for (const s of [-1, 1]) box(b, m, x + s * (w / 2 + 0.035), y, z + 0.04, 0.08, h, 0.08);
  box(b, m, x, y, z + 0.035, 0.035, h, 0.035); box(b, m, x, y + h * 0.55, z + 0.035, w, 0.035, 0.035);
};
export const curtain = (b: Batch, x: number, y0: number, z: number, h: number, w: number, mat: THREE.Material) => {
  const n = 5;
  for (let i = 0; i < n; i++) cyl(b, mat, x - w / 2 + (w * (i + 0.5)) / n, y0 + h / 2, z + (i % 2) * 0.025, (w / n) * 0.62, h, 10);
};
/** wall clock, local time h:m; returns the group (centre at origin) */
export const clock = (r = 0.2) => {
  const g = new THREE.Group(), b = new Batch();
  cyl(b, solid("#7a4526"), 0, 0, 0, r * 1.14, 0.05, 40, Math.PI / 2);
  b.build(g, true);
  const face = cardTex("clockface", 512, 512, (c) => {
    c.fillStyle = "#fff6e0"; c.beginPath(); c.arc(256, 256, 252, 0, 7); c.fill();
    c.fillStyle = "#241726"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `900 62px ${FNT}`;
    for (let i = 1; i <= 12; i++) c.fillText(String(i), 256 + 194 * Math.sin((i / 12) * 6.283), 262 - 194 * Math.cos((i / 12) * 6.283));
    for (let i = 0; i < 60; i++) { if (i % 5 === 0) continue; c.beginPath(); c.arc(256 + 232 * Math.sin((i / 60) * 6.283), 256 - 232 * Math.cos((i / 60) * 6.283), 3, 0, 7); c.fill(); }
  });
  const f = new THREE.Mesh(new THREE.CircleGeometry(r, 48), unlit(face)); f.position.z = 0.028; f.layers.set(NOINK); g.add(f);
  const hand = (len: number, th: number, col: string, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(th, len, 0.006), flat(col)); m.geometry.translate(0, len * 0.42, 0); m.position.z = z; m.layers.set(NOINK); g.add(m); return m; };
  const hh = hand(r * 0.56, r * 0.1, "#241726", 0.036), mm = hand(r * 0.86, r * 0.065, "#241726", 0.042);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(r * 0.08, 20), flat("#e0243c")); dot.position.z = 0.05; dot.layers.set(NOINK); g.add(dot);
  const set = (h: number, min: number) => { hh.rotation.z = -((h % 12) + min / 60) / 12 * Math.PI * 2; mm.rotation.z = -(min / 60) * Math.PI * 2; };
  set(11, 0);
  return { g, set };
};
/** phone: dark rounded slab with a screen texture; centre at origin, width w, height h */
export const phone3D = (w: number, h: number, screen: THREE.Texture, depth = 0.035) => {
  const g = new THREE.Group();
  const shape = (ww: number, hh: number, r: number) => { const s = new THREE.Shape(); const x = -ww / 2, y = -hh / 2; s.moveTo(x + r, y); s.lineTo(x + ww - r, y); s.quadraticCurveTo(x + ww, y, x + ww, y + r); s.lineTo(x + ww, y + hh - r); s.quadraticCurveTo(x + ww, y + hh, x + ww - r, y + hh); s.lineTo(x + r, y + hh); s.quadraticCurveTo(x, y + hh, x, y + hh - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape(w, h, w * 0.14), { depth, bevelEnabled: false }), solid("#2b2e40"));
  body.position.z = -depth; body.castShadow = true; g.add(body);
  const sg = new THREE.ShapeGeometry(shape(w * 0.92, h * 0.95, w * 0.1), 12);
  const pos = sg.attributes.position, uv = sg.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / (w * 0.92) + 0.5, pos.getY(i) / (h * 0.95) + 0.5);
  const mat = unlit(screen);
  const scr = new THREE.Mesh(sg, mat); scr.position.z = 0.004; scr.layers.set(NOINK); g.add(scr);
  const isl = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.26, h * 0.028), flat("#05060a")); isl.position.set(0, h * 0.445, 0.007); isl.layers.set(NOINK); g.add(isl);
  return { g, mat };
};
export const coin = (r = 0.065) => {
  const face = cardTex("coin", 256, 256, (c) => { const gr = c.createRadialGradient(100, 90, 10, 128, 128, 128); gr.addColorStop(0, "#fff0b8"); gr.addColorStop(0.55, "#f4bf3e"); gr.addColorStop(1, "#c78a18"); c.fillStyle = gr; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.strokeStyle = "#241726"; c.lineWidth = 12; c.stroke(); c.lineWidth = 7; c.strokeStyle = "#ffe69a"; c.beginPath(); c.arc(128, 128, 96, 0, 7); c.stroke(); c.fillStyle = "#7a4e06"; c.font = `900 132px ${FNT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("₹", 128, 138); });
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36), unlit(face, { transparent: true, side: THREE.DoubleSide })); m.layers.set(NOINK); m.renderOrder = 6; return m;
};
export const paperTex = (key: string, title: string) => cardTex("paper" + key, 300, 400, (c) => {
  c.fillStyle = "#fbf2da"; c.fillRect(0, 0, 300, 400); c.strokeStyle = "#241726"; c.lineWidth = 8; c.strokeRect(4, 4, 292, 392);
  c.fillStyle = "#a4332a"; c.font = `900 40px ${FNT}`; c.textAlign = "center"; c.fillText(title, 150, 56);
  c.strokeStyle = "#7a8ac0"; c.lineWidth = 3; for (let y = 90; y < 390; y += 40) { c.beginPath(); c.moveTo(20, y); c.lineTo(280, y); c.stroke(); }
  c.strokeStyle = "#3a2a3a"; c.lineWidth = 6; for (let i = 0; i < 7; i++) { const y = 80 + i * 40; c.beginPath(); c.moveTo(28, y); c.lineTo(110 + rng(i + key.length)() * 100, y); c.stroke(); }
  c.strokeStyle = "#d6303c"; c.lineWidth = 7; for (const [x, y] of [[230, 120], [244, 240], [216, 320]]) { c.beginPath(); c.moveTo(x - 20, y - 16); c.lineTo(x + 20, y + 16); c.moveTo(x + 20, y - 16); c.lineTo(x - 20, y + 16); c.stroke(); }
});
export const lam2 = lam;
export const boxMesh = (mat: THREE.Material, w: number, h: number, d: number) => { const m = new THREE.Mesh(boxGeo(V(-w / 2, -h / 2, -d / 2), V(w / 2, h / 2, d / 2), 0, true), mat); m.castShadow = true; m.receiveShadow = true; return m; };
