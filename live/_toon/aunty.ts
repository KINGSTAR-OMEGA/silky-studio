// Sunita Mausi (our own character) and her neighbours: flat cartoon cards on the same 600 x 1000 canvas as toon.ts
// (soles at y = 975). Saree + pallu, bun, bindi, bangles; two-bone arms placed by hand targets; face from toon.ts.
import { Pen, INK, headBlob, blobPts, mul, shade, mix, thickAngle, faceFront, bodyFront, Expr, Blob, Outfit } from "./toon";

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
const lerp2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const rot = (q: P2, a: number, c: P2): P2 => [c[0] + (q[0] - c[0]) * Math.cos(a) - (q[1] - c[1]) * Math.sin(a), c[1] + (q[0] - c[0]) * Math.sin(a) + (q[1] - c[1]) * Math.cos(a)];

export type Look = {
  saree: string; border: string; trim: string; blouse: string; hair: string; skin: string; buti: string; grey?: boolean; glasses?: boolean; gajra?: boolean;
};
export const MAUSI: Look = { saree: "#e0386b", border: "#f7b92f", trim: "#8e1f45", blouse: "#168f7c", hair: "#2c1c22", skin: "#eeb98f", buti: "#ffd9a0", gajra: true };
export const PADOSAN: Look = { saree: "#f2a51f", border: "#2f8a4e", trim: "#1d5c34", blouse: "#8e2f4d", hair: "#3a2a2a", skin: "#d9a077", buti: "#fff0c0", glasses: true };
export const DADI: Look = { saree: "#8a6fd0", border: "#f1e6c8", trim: "#5a4596", blouse: "#5a3f7a", hair: "#b9b4bd", skin: "#e2ab84", buti: "#efe6ff", grey: true };

export type Pose = "down" | "hips" | "tiffin" | "hold" | "cheek" | "count" | "phone" | "wave" | "present" | "presentL" | "head" | "namaste" | "crossed" | "register" | "ladle" | "tuck" | "point";

export type AuntyOpts = {
  expr?: Expr; pose?: Pose; mode?: "stand" | "bust"; tilt?: number; headTilt?: number; look?: number; blink?: number | boolean; facing?: -1 | 0 | 1;
  light?: number; fingers?: number; t?: number; phoneGlow?: string; handY?: number; seed?: number;
};

/** [left hand, right hand] targets (screen left/right) and whether the arms pass in front of the body */
const POSES: Record<Pose, { l: P2; r: P2; front: boolean; bend?: [number, number] }> = {
  down: { l: [196, 668], r: [404, 668], front: false },
  hips: { l: [214, 672], r: [386, 672], front: false, bend: [1.9, 1.9] },
  tiffin: { l: [200, 662], r: [438, 626], front: false },
  hold: { l: [252, 636], r: [348, 636], front: true },
  cheek: { l: [262, 628], r: [392, 436], front: true },
  count: { l: [262, 600], r: [402, 478], front: true },
  phone: { l: [262, 604], r: [338, 604], front: true },
  wave: { l: [200, 664], r: [466, 392], front: false },
  present: { l: [222, 668], r: [508, 522], front: false },
  presentL: { l: [92, 522], r: [378, 668], front: false },
  head: { l: [196, 322], r: [404, 322], front: true },
  namaste: { l: [291, 568], r: [309, 568], front: true },
  crossed: { l: [362, 606], r: [238, 592], front: true },
  register: { l: [236, 612], r: [364, 612], front: true },
  ladle: { l: [214, 664], r: [452, 548], front: false },
  tuck: { l: [262, 520], r: [338, 520], front: true },
  point: { l: [220, 668], r: [504, 420], front: false },
};

/** two-bone arm: elbow for shoulder S, hand H, bending away from the body */
const elbow = (S: P2, H: P2, side: number, l1 = 112, l2 = 108, out = 1): P2 => {
  const dx = H[0] - S[0], dy = H[1] - S[1], d = Math.max(1, Math.min(Math.hypot(dx, dy), l1 + l2 - 0.5));
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const base = Math.atan2(dy, dx);
  const e1: P2 = [S[0] + l1 * Math.cos(base + a), S[1] + l1 * Math.sin(base + a)];
  const e2: P2 = [S[0] + l1 * Math.cos(base - a), S[1] + l1 * Math.sin(base - a)];
  const score = (e: P2) => side * (e[0] - 300) * out + (e[1] - S[1]) * 0.25; // outward, slightly down
  return score(e1) > score(e2) ? e1 : e2;
};

const curve = (a: P2, k: P2, b: P2, n = 14): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]); }
  return out;
};

const text = (p: Pen, s: string, x: number, y: number, px: number, col: string, font = "900 {}px 'Arial Black', Arial") => {
  const g = p.g, [X, Y] = p.P(x, y);
  g.font = font.replace("{}", String(px)); g.fillStyle = col; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s, X, Y);
};

const rr = (x0: number, y0: number, x1: number, y1: number, r: number, n = 6): P2[] => {
  const pts: P2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]])
    for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(rad(a + (90 * i) / n)), cy + r * Math.sin(rad(a + (90 * i) / n))]);
  return pts;
};

/** steel tiffin carrier, top of the handle at (x, y); h = total height */
export const tiffin = (p: Pen, x: number, y: number, w = 92, h = 150, grey = false) => {
  const lid = grey ? "#9a9aa2" : "#e8eef4", body = grey ? "#85858d" : "#cdd6df", dark = grey ? "#5e5e66" : "#8b98a8";
  p.stroke([[x - w * 0.42, y + h * 0.3], [x - w * 0.42, y + h * 0.1], [x - w * 0.2, y], [x + w * 0.2, y], [x + w * 0.42, y + h * 0.1], [x + w * 0.42, y + h * 0.3]], 14);
  p.stroke([[x - w * 0.42, y + h * 0.3], [x - w * 0.42, y + h * 0.1], [x - w * 0.2, y], [x + w * 0.2, y], [x + w * 0.42, y + h * 0.1], [x + w * 0.42, y + h * 0.3]], 6, dark);
  const tier = (h * 0.72) / 3;
  for (let i = 0; i < 3; i++) {
    const y0 = y + h * 0.28 + i * tier, pts = rr(x - w / 2, y0, x + w / 2, y0 + tier + 2, 10);
    p.gradFill(pts, lid, dark, rad(180), 0.18); p.poly(pts, null, 7);
    p.stroke([[x - w * 0.3, y0 + tier * 0.28], [x - w * 0.3, y0 + tier * 0.78]], 7, "#ffffff");
    p.stroke([[x - w / 2 + 5, y0 + 6], [x + w / 2 - 5, y0 + 6]], 3, body);
  }
  p.poly(rr(x - w * 0.46, y + h * 0.22, x + w * 0.46, y + h * 0.31, 6), body, 6);
  p.dot(x, y + h * 0.215, 8, dark);
};

export const aunty = (p: Pen, L: Look, o: AuntyOpts = {}) => {
  const { expr = "smile", pose = "down", mode = "stand", tilt = 0, headTilt = 0, look = 0, blink = 0, facing = 0, light = rad(-120), fingers = 3, t = 0, seed = 4 } = o;
  const H: Blob = { ...headBlob(seed, 126, facing), nTop: 1.95, nBot: 2.35, egg: -0.06, asym: 0.035 * (facing || 1), rot: rad(0) };
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, ow = 5 * u, thick = thickAngle(light), sole = 975;
  const waist = sole - 1.18 * HH, chin = waist - 0.9 * HH, hc = chin - H.b, crown = hc - H.b;
  const skin = L.skin, skinSh = mul(skin, [0.9, 0.8, 0.78]), sareeSh = mul(L.saree, [0.68, 0.6, 0.72]), blSh = mul(L.blouse, [0.66, 0.68, 0.75]);
  const hipPivot: P2 = [300, waist];
  const lid = blink === true ? 1 : Number(blink) || 0;

  // ---- feet + saree skirt (stay planted) ----
  p.rot = null;
  if (mode === "stand") {
    for (const side of [-1, 1]) {
      const fx = 300 + side * 40, fy = sole - 14;
      p.ell(fx + side * 8, fy, 34, 14, skin, 6);
      p.stroke([[fx - 6, fy - 9], [fx + side * 12, fy + 2], [fx + side * 24, fy - 8]], 6, L.trim);
      p.ell(fx + side * 8, fy + 11, 38, 7, "#6b3f2a", 4);
    }
    const hem = sole - 34;
    const sk: P2[] = [[300 - 90, waist - 8], [300 + 90, waist - 8], ...curve([300 + 90, waist - 8], [300 + 108, waist + 90], [300 + 122, hem - 4]),
      ...curve([300 + 122, hem - 4], [300, hem + 22], [300 - 122, hem - 4]), ...curve([300 - 122, hem - 4], [300 - 108, waist + 90], [300 - 90, waist - 8])];
    p.gradFill(sk, L.saree, sareeSh, light, 0.28);
    p.clip(sk, () => {
      // border at the hem + a thin second stripe
      p.stroke(curve([160, hem - 22], [300, hem + 4], [440, hem - 22]), 30, L.border);
      p.stroke(curve([160, hem - 45], [300, hem - 19], [440, hem - 45]), 7, L.border);
      for (let i = 0; i < 9; i++) { const q = curve([170, hem - 22], [300, hem + 4], [430, hem - 22], 8)[i]; p.dot(q[0], q[1], 5, L.trim); }
      // pleats down the front
      for (let i = -2; i <= 2; i++) p.stroke(curve([300 + i * 11, waist + 6], [300 + i * 17 - 4, waist + 100], [300 + i * 25, hem - 24]), 3.5, sareeSh);
      // buti dots
      for (const [bx, by] of [[222, waist + 40], [206, waist + 105], [236, waist + 160], [384, waist + 55], [398, waist + 128], [368, waist + 178], [214, waist + 200], [392, waist + 205]]) {
        p.dot(bx, by, 4.5, L.buti); p.dot(bx - 8, by + 6, 3, L.buti); p.dot(bx + 8, by + 6, 3, L.buti);
      }
    });
    p.poly(sk, null, ow * 0.9);
  }

  // ---- upper body (tilts about the waist) ----
  p.rot = tilt ? [rad(tilt), hipPivot[0], hipPivot[1]] : null;
  const P = POSES[pose];
  const sway = Math.sin(t * 2.1 + seed) * 1.4;
  const SL: P2 = [300 - 74, chin + 38], SR: P2 = [300 + 74, chin + 38];
  const HL: P2 = [P.l[0], P.l[1] + sway * 0.6 + (o.handY ?? 0)], HR: P2 = [P.r[0], P.r[1] - sway + (o.handY ?? 0)];
  const arm = (S: P2, Hd: P2, side: number, withFingers: boolean) => {
    const E = elbow(S, Hd, side, 108, 106, P.bend ? P.bend[side < 0 ? 0 : 1] : 1);
    p.line(curve(S, E, Hd), skin, 24);
    p.line(curve(S, lerp2(S, E, 0.42), lerp2(S, E, 0.8)), L.blouse, 33);
    p.stroke([lerp2(S, E, 0.8), lerp2(S, E, 0.801)], 33, L.border);
    // bangles: short strokes across the forearm near the wrist
    const fx = Hd[0] - E[0], fy = Hd[1] - E[1], n = Math.hypot(fx, fy) || 1, nx = -fy / n, ny = fx / n;
    [0.68, 0.74, 0.8].forEach((k, i) => { const c = lerp2(E, Hd, k); p.stroke([[c[0] + nx * 14, c[1] + ny * 14], [c[0] - nx * 14, c[1] - ny * 14]], 6.5, i === 1 ? "#f7c948" : "#c91f3c"); });
    if (withFingers) for (let i = 0; i < fingers; i++) {
      const a = rad(-118 + i * 22);
      p.line([[Hd[0] + 10 * Math.cos(a), Hd[1] + 10 * Math.sin(a)], [Hd[0] + 42 * Math.cos(a), Hd[1] + 42 * Math.sin(a)]], skin, 11);
    }
    p.ell(Hd[0], Hd[1], 18, 18, skin, 5.5);
  };
  // bun sits behind the head
  const bunSide = facing ? -facing : 1;
  const headRot = () => { p.rot = [rad(tilt + headTilt), 300, chin, ...(() => { const c = rot([300, chin], rad(tilt), hipPivot); return [c[0] - 300, c[1] - chin]; })()]; };
  const bodyRot = () => { p.rot = tilt ? [rad(tilt), hipPivot[0], hipPivot[1]] : null; };
  // pallu tail behind the left shoulder (screen right)
  const tail: P2[] = [[352, chin + 22], [398, chin + 40], ...curve([398, chin + 40], [438 + sway * 3, chin + 150], [430 + sway * 4, waist + 56]), [382 + sway * 3, waist + 66], [374, chin + 120]];
  p.gradFill(tail, L.saree, sareeSh, light, 0.3); p.clip(tail, () => { p.stroke([[430 + sway * 4, waist + 40], [380 + sway * 3, waist + 52]], 24, L.border); }); p.poly(tail, null, ow * 0.8);
  headRot();
  const bx = 300 + bunSide * H.a * 0.86, by = hc + H.b * 0.34;
  p.ell(bx, by, 46, 44, L.hair, 6);
  p.arc(bx, by, 26, 24, 40, 250, 4, mix(L.hair, "#ffffff", 0.22));
  if (L.gajra) for (let i = 0; i < 9; i++) { const a = rad(-35 + i * 22); p.dot(bx + bunSide * 45 * Math.cos(a), by + 43 * Math.sin(a), 10, INK); p.dot(bx + bunSide * 45 * Math.cos(a), by + 43 * Math.sin(a), 7.5, "#fff8ea"); }
  bodyRot();
  if (!P.front) { arm(SL, HL, -1, false); arm(SR, HR, 1, pose === "count"); }
  // neck + blouse torso
  p.poly(rr(274, chin - 24, 326, chin + 34, 14), skinSh, 6);
  const T: Blob = { a: 88, b: 0.5 * (waist + 16 - (chin - 4)), nTop: 2.3, nBot: 2.8, egg: 0.12, asym: 0, rot: 0, noise: 0.004, seed: seed + 7 };
  const tp = blobPts(300, waist + 16 - T.b, T);
  p.gradFill(tp, L.blouse, blSh, light, 0.3);
  p.clip(tp, () => {
    // saree wrapped over the lower torso
    p.poly([[190, waist - 52], [410, waist - 70], [410, waist + 40], [190, waist + 40]], L.saree, 0);
    p.stroke([[190, waist - 52], [410, waist - 70]], 6, L.trim);
    // neckline
    p.ell(300, chin + 6, 36, 26, skin, 5);
  });
  p.inkRing(tp, ow, thick);
  // mangalsutra
  p.stroke(curve([270, chin + 10], [300, chin + 70], [330, chin + 10]), 6, INK);
  p.ell(300, chin + 62, 9, 11, "#f7c948", 4);
  // pallu across the body: from the right hip up over the left shoulder (screen right)
  const pallu: P2[] = [...curve([212, waist - 26], [276, chin + 108], [352, chin + 20]), [392, chin + 34], ...curve([392, chin + 34], [378, chin + 130], [300, waist + 4]), [230, waist + 6]];
  p.gradFill(pallu, L.saree, sareeSh, light, 0.42);
  p.clip(pallu, () => {
    p.stroke(curve([212, waist - 26], [276, chin + 108], [352, chin + 20]), 34, L.border);
    p.stroke(curve([232, waist - 4], [296, chin + 130], [372, chin + 40]), 6, L.border);
    p.stroke(curve([262, waist + 2], [322, chin + 150], [386, chin + 52]), 3.5, sareeSh);
    for (const [qx, qy] of [[318, waist - 62], [350, chin + 100], [300, waist - 20], [366, chin + 72]]) p.dot(qx, qy, 4, L.buti);
  });
  p.poly(pallu, null, ow * 0.75);
  // waist band
  p.stroke(curve([212, waist - 4], [300, waist + 12], [388, waist - 4]), 13, L.border);
  p.stroke(curve([212, waist + 3], [300, waist + 19], [388, waist + 3]), 3.5, INK);

  // ---- head ----
  headRot();
  const hp = blobPts(300, hc, H);
  // ears + jhumka behind the face outline
  for (const s of [-1, 1]) p.ell(300 + s * H.a * 0.985, hc + 8, 17, 23, skin, 6);
  p.shadedFill(hp, skin, skinSh, light, H.a);
  p.inkRing(hp, ow, thick);
  for (const s of [-1, 1]) {
    const ex = 300 + s * H.a * 1.0, ey = hc + 26;
    p.dot(ex, ey, 9.5, INK); p.dot(ex, ey, 6.5, "#f7c948");
    p.ell(ex, ey + 18 + Math.sin(t * 3 + s) * 1.2, 12, 11, "#f7c948", 4.5, 180, 360);
    p.dot(ex, ey + 22, 4, "#f7c948");
  }
  // hair: cap with a middle parting and two wings down to the ears
  const hair: P2[] = [];
  const top = hp.filter(([x, y]) => y < hc - H.b * 0.12 || (Math.abs(x - 300) > H.a * 0.86 && y < hc + H.b * 0.04));
  const left = top.filter(([x]) => x < 300).sort((a, b) => b[1] - a[1]);
  const right = top.filter(([x]) => x >= 300).sort((a, b) => a[1] - b[1]);
  const grow = ([x, y]: P2): P2 => [300 + (x - 300) * 1.055, hc + (y - hc) * 1.07];
  hair.push(...left.map(grow), ...right.map(grow));
  const eL: P2 = [300 - H.a * 0.9, hc + 2], eR: P2 = [300 + H.a * 0.9, hc + 2], part: P2 = [300 + facing * 8, crown + HH * 0.14];
  hair.push(eR, ...curve(eR, [300 + H.a * 0.66, crown + HH * 0.235], part), ...curve(part, [300 - H.a * 0.66, crown + HH * 0.235], eL), eL);
  p.shadedFill(hair, L.hair, mul(L.hair, [0.7, 0.7, 0.8]), light, H.a * 1.1, 0.4);
  p.poly(hair, null, ow * 0.8);
  const gloss = mix(L.hair, "#ffffff", L.grey ? 0.4 : 0.2);
  p.stroke(curve([part[0] - 14, part[1] - 12], [300 - H.a * 0.52, crown + 20], [300 - H.a * 0.8, hc - H.b * 0.34]), 5, gloss);
  p.stroke(curve([part[0] + 22, part[1] - 8], [300 + H.a * 0.4, crown + 26], [300 + H.a * 0.66, hc - H.b * 0.42]), 3.5, gloss);
  p.stroke([[part[0], crown - 4], [part[0] + 1, part[1] - 2]], 7.5, L.grey ? "#e9e4ee" : "#e0243c");
  // face
  faceFront(p, 300, hc + 6, W * 0.97, expr, facing, look, lid, false, skin);
  const fx = 300 + 7 * u * 0.97 * facing;
  p.dot(fx, hc + 6 - 19 * u, 4.6 * u * 0.8, INK); p.dot(fx, hc + 6 - 19 * u, 3.4 * u * 0.8, "#e0243c");
  p.arc(fx + 2 * u, hc + 6 + 8 * u, 4 * u, 3.4 * u, 20, 130, 2.4 * u, mix(skin, INK, 0.45));
  p.dot(fx + 6.6 * u, hc + 6 + 9.4 * u, 1.9 * u, "#f7c948");
  if (L.glasses) {
    for (const s of [-1, 1]) p.ell(fx + s * 13 * u, hc + 6, 10.5 * u, 9.5 * u, null, 2.2 * u);
    p.stroke([[fx - 3 * u, hc + 5], [fx + 3 * u, hc + 5]], 2 * u);
  }
  bodyRot();
  if (P.front) { arm(SL, HL, -1, false); arm(SR, HR, 1, pose === "count"); }

  // ---- hand props ----
  if (pose === "tiffin") { tiffin(p, HR[0] + 6, HR[1] + 4, 94, 148); p.ell(HR[0], HR[1], 17, 17, skin, 5.5); }
  if (pose === "hold") { tiffin(p, 300, HL[1] - 66, 112, 166); p.ell(HL[0] - 6, HL[1] + 56, 18, 17, skin, 5.5); p.ell(HR[0] + 6, HR[1] + 56, 18, 17, skin, 5.5); }
  if (pose === "phone") {
    const ph = rr(260, HL[1] - 98, 340, HL[1] + 40, 14);
    p.poly(ph, "#1a1c28", 6);
    p.poly(rr(268, HL[1] - 88, 332, HL[1] + 26, 8), o.phoneGlow ?? "#bfe0ff", 0);
    for (let i = 0; i < 4; i++) p.stroke([[278, HL[1] - 70 + i * 24], [312 - (i % 2) * 12, HL[1] - 70 + i * 24]], 6, "#6a7bd0");
    p.ell(HL[0] - 4, HL[1] + 14, 16, 18, skin, 5.5); p.ell(HR[0] + 4, HR[1] + 14, 16, 18, skin, 5.5);
  }
  if (pose === "register") {
    const bk = rr(218, HL[1] - 74, 382, HL[1] + 46, 8);
    p.poly(bk, "#a43d2e", 7);
    p.poly(rr(228, HL[1] - 66, 372, HL[1] + 38, 5), "#f6ecd2", 3);
    text(p, "UDHAAR", 300, HL[1] - 46, 24, "#a43d2e");
    for (let i = 0; i < 4; i++) { const y = HL[1] - 22 + i * 16; p.stroke([[240, y], [318 - (i % 2) * 18, y]], 5, "#4a3a4a"); p.stroke([[334, y], [360, y]], 5, "#d6303c"); }
    p.ell(HL[0] - 12, HL[1] + 20, 17, 17, skin, 5.5); p.ell(HR[0] + 12, HR[1] + 20, 17, 17, skin, 5.5);
  }
  if (pose === "ladle") {
    p.line([[HR[0] - 4, HR[1] + 6], [HR[0] + 30, HR[1] - 88]], "#aeb8c4", 10);
    p.ell(HR[0] + 36, HR[1] - 104, 24, 18, "#cfd8e2", 5.5);
    p.ell(HR[0], HR[1], 17, 17, skin, 5.5);
  }
  p.rot = null;
};

// ---------------- neighbours ----------------
export const STUDENT: Outfit = { jacket: "#3f7fd0", pants: "#3b3f55", boots: "#f2efe8", hat: "hair", hair: "#2a1c18", skin: "#e5ab80" };
export const UNCLE: Outfit = { jacket: "#f3ead2", pants: "#d8cfb8", boots: "#6b3f2a", hat: "hair", hair: "#4a4148", skin: "#d89c72", moustache: "#3a2c2c", build: "stout" };
export const CHILD: Outfit = { jacket: "#f08a2c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#2fa36b", skin: "#e9b289", build: "kid" };
export const student = (p: Pen, expr: Expr, o: { headTilt?: number; wave?: number; blink?: number; facing?: -1 | 0 | 1; tilt?: number } = {}) => {
  // backpack peeks out behind the shoulders
  p.poly(rr(196, 520, 404, 690, 60), "#c8442f", 8);
  bodyFront(p, STUDENT, { mode: "stand", expr, headTilt: o.headTilt, wave: o.wave, blink: o.blink, facing: o.facing, tilt: o.tilt, seed: 11 });
  p.rot = null;
  for (const s of [-1, 1]) p.band([[300 + s * 52, 548], [300 + s * 62, 656]], "#8f2f22", 15, 5, "round");
};
export const neighbour = (p: Pen, o: Outfit, expr: Expr, opt: { wave?: number; headTilt?: number; blink?: number; facing?: -1 | 0 | 1; seed?: number } = {}) =>
  bodyFront(p, o, { mode: "stand", expr, wave: opt.wave, headTilt: opt.headTilt, blink: opt.blink, facing: opt.facing, seed: opt.seed ?? 9 });
void shade; void text;
