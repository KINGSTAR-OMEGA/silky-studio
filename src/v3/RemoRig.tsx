import React from "react";

/* Remo the fox: layered puppet. Everything that moves is its own group:
 * tail, ears, head (tilt), eyes (look + blink), mouth (talk), brows (expression), two arms (point / wave / IK to a target), small symbols (sweat, ?, !, bulb, zzz, sparkle, notes, hearts).
 * 2026-11-26: 17 expressions, bent arms (two-bone IK) so a hand can reach the face (facepalm, shh, chin), breathing, ear twitch. Old props and the 3 old expressions render exactly as before. */

export type Expr = "happy" | "think" | "wow" | "joy" | "proud" | "shock" | "worried" | "confused" | "sleepy" | "cheer" | "facepalm" | "sly" | "love" | "deadpan" | "panic" | "shh" | "oops";
export type Extra = "sweat" | "q" | "bang" | "bulb" | "zzz" | "sparkle" | "note" | "heart" | "blush";
export type Hand = { x: number; y: number; p: number }; // target in svg px, p = 0 (normal arm pose) .. 1 (hand on the target)

export type RemoProps = {
  id: string;
  expr?: Expr;
  look?: [number, number]; // eye offset in svg px
  blink?: number; // 0 open .. 1 closed
  mouth?: number; // 0 closed .. 1 wide open (talking)
  pointA?: number; // degrees for the front arm (0 hangs down, -135 raised up-and-out)
  waveB?: number; // degrees for the rear arm (0 hangs down, 140 raised up-and-out)
  tail?: number; // degrees
  bob?: number; // px
  tilt?: number; // head tilt degrees
  t?: number; // seconds (animates the small symbols)
  ear?: number; // ear twitch degrees
  breath?: number; // 0..1 breathing amount
  frontHand?: Hand; // front arm (svg right shoulder) goes to this point
  rearHand?: Hand; // rear arm (svg left shoulder)
  extras?: Extra[]; // override the symbols that belong to the expression
  pop?: number; // 0..1 how far the symbols are popped in (default 1)
  mouthRound?: number; // 0..1 lips pushed forward (oo, oh)
  mouthWide?: number; // 0..1 lips spread (ee, s)
  talk?: boolean; // true while the voice is sounding: the viseme mouth replaces the expression's resting mouth
  armStyle?: 0 | 1 | 2 | 3 | 4 | 5; // elbow look (round 2): 0 = old tube arm, 1 angular sleeve, 2 fox glove, 3 teal patch, 4 flat facets, 5 soft organic
};

const INK = "#10131c", BROW = "#7A3E14", FUR = "#E87F30", DARK = "#4A2F22";

type Look = { eye: "open" | "wide" | "arc" | "lid" | "line" | "dot" | "star" | "droop" | "wink" | "big"; brow: [number, number, number, number, number, number]; mouth: "smile" | "grin" | "smirk" | "o" | "wavy" | "flat" | "frown" | "tongue" | "teeth" | "sigh"; tilt: number; dy: number; extras: Extra[] };
// brow tuple: [dy1L, dy2L, midL, dy1R, dy2R, midR]  (left brow x 216->258, right brow x 302->344, y = 168 + dy, control y = mid)
const L: Record<Expr, Look> = {
  happy: { eye: "open", brow: [0, 0, 156, 0, 0, 156], mouth: "smile", tilt: 0, dy: 0, extras: [] },
  think: { eye: "open", brow: [2, 4, 162, -12, -14, 142], mouth: "flat", tilt: 7, dy: 0, extras: [] },
  wow: { eye: "big", brow: [-10, -12, 144, -12, -10, 144], mouth: "o", tilt: 0, dy: 0, extras: [] },
  joy: { eye: "arc", brow: [-8, -8, 144, -8, -8, 144], mouth: "grin", tilt: -3, dy: 0, extras: ["blush", "sparkle"] },
  proud: { eye: "lid", brow: [4, 6, 168, -12, -14, 138], mouth: "smirk", tilt: -6, dy: -4, extras: ["sparkle"] },
  shock: { eye: "wide", brow: [-20, -22, 128, -22, -20, 128], mouth: "o", tilt: 0, dy: -4, extras: ["bang", "sweat"] },
  worried: { eye: "open", brow: [6, -10, 150, -10, 6, 150], mouth: "frown", tilt: 3, dy: 2, extras: ["sweat"] },
  confused: { eye: "open", brow: [-12, -12, 142, 4, -6, 166], mouth: "wavy", tilt: 9, dy: 0, extras: ["q"] },
  sleepy: { eye: "droop", brow: [6, 6, 172, 6, 6, 172], mouth: "sigh", tilt: 10, dy: 12, extras: ["zzz"] },
  cheer: { eye: "arc", brow: [-10, -10, 140, -10, -10, 140], mouth: "grin", tilt: -4, dy: -6, extras: ["sparkle", "blush"] },
  facepalm: { eye: "line", brow: [-2, 8, 170, 8, -2, 170], mouth: "sigh", tilt: 8, dy: 10, extras: ["sweat"] },
  sly: { eye: "wink", brow: [-10, -10, 142, 2, 2, 164], mouth: "tongue", tilt: -5, dy: 0, extras: [] },
  love: { eye: "star", brow: [-8, -8, 146, -8, -8, 146], mouth: "grin", tilt: 0, dy: 0, extras: ["heart", "blush"] },
  deadpan: { eye: "dot", brow: [2, 2, 170, 2, 2, 170], mouth: "flat", tilt: 0, dy: 0, extras: [] },
  panic: { eye: "wide", brow: [4, -14, 146, -14, 4, 146], mouth: "teeth", tilt: 0, dy: -2, extras: ["sweat", "bang"] },
  shh: { eye: "lid", brow: [0, 0, 160, -4, -6, 150], mouth: "flat", tilt: 2, dy: 0, extras: [] },
  oops: { eye: "open", brow: [4, -6, 152, -6, 4, 152], mouth: "teeth", tilt: 5, dy: 0, extras: ["sweat", "blush"] },
};

/** two-bone IK: shoulder S, hand target T, bone lengths; the elbow bends outwards (side +1 = svg right, -1 = svg left) */
function ik(S: [number, number], T: [number, number], l1: number, l2: number, side: 1 | -1) {
  const dx = T[0] - S[0], dy = T[1] - S[1];
  const d = Math.min(l1 + l2 - 1, Math.max(Math.abs(l1 - l2) + 1, Math.hypot(dx, dy)));
  const base = Math.atan2(dy, dx), a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const c = [base + a, base - a].map((g) => [S[0] + l1 * Math.cos(g), S[1] + l1 * Math.sin(g)] as [number, number]);
  const E = side > 0 ? (c[0][0] > c[1][0] ? c[0] : c[1]) : c[0][0] < c[1][0] ? c[0] : c[1];
  return { E, H: [S[0] + d * Math.cos(base), S[1] + d * Math.sin(base)] as [number, number] };
}

const Star: React.FC<{ cx: number; cy: number; r: number; fill: string; rot?: number }> = ({ cx, cy, r, fill, rot = 0 }) => (
  <path transform={`translate(${cx} ${cy}) rotate(${rot})`} d={`M0 ${-r} L${r * 0.28} ${-r * 0.28} L${r} 0 L${r * 0.28} ${r * 0.28} L0 ${r} L${-r * 0.28} ${r * 0.28} L${-r} 0 L${-r * 0.28} ${-r * 0.28}Z`} fill={fill} />
);

export const RemoRig: React.FC<RemoProps> = ({ id, expr = "happy", look = [0, 0], blink = 0, mouth = 0, pointA = 8, waveB = -8, tail = 0, bob = 0, tilt = 0, t = 0, ear = 0, breath = 0, frontHand, rearHand, extras, pop = 1, armStyle = 0, mouthRound = 0, mouthWide = 0, talk = false }) => {
  const Lk = L[expr];
  const [lx, ly] = look;
  const m = Math.max(0, Math.min(1, mouth));
  const mouthPath = `M252 254 Q280 ${256 + 6 + 22 * m} 308 254 Q280 ${254 + 4 * m} 252 254Z`;
  const brow = (x1: number, x2: number, dy1: number, dy2: number, mid: number) => `M${x1} ${168 + dy1} Q${(x1 + x2) / 2} ${mid} ${x2} ${168 + dy2}`;
  const ex = extras ?? Lk.extras;
  const has = (e: Extra) => ex.includes(e);
  const bk = Lk.brow;
  // ------------------------------------------------------------ eyes
  const eyeEl = (x: number, idx: 0 | 1) => {
    const px = x + lx * 0.6, py = 198 + ly * 0.6;
    const open = (rx: number, ry: number, hi = true) => {
      const r = Math.max(1.5, ry * (1 - blink));
      return (<g key={x}><ellipse cx={px} cy={py} rx={rx} ry={r} fill={INK} />{hi && r > 8 && <circle cx={px + 4} cy={py - 6} r={5.5 * (rx / 15)} fill="#fff" />}{hi && r > 12 && <circle cx={px - 4} cy={py + 8} r={2.5} fill="#fff" opacity={0.8} />}</g>);
    };
    const arc = (up: boolean) => <path key={x} d={up ? `M${x - 17} 206 Q${x} 180 ${x + 17} 206` : `M${x - 15} 198 Q${x} 210 ${x + 15} 198`} stroke={INK} strokeWidth={8} strokeLinecap="round" fill="none" />;
    switch (Lk.eye) {
      case "open": return open(15, 19);
      case "big": return open(15 * 1.18, 19 * 1.18);
      case "wide": return (<g key={x}><ellipse cx={px} cy={py} rx={21} ry={26 * (1 - blink * 0.9)} fill="#fff" stroke={INK} strokeWidth={5} /><circle cx={px + lx * 0.3} cy={py + ly * 0.3} r={7} fill={INK} /></g>);
      case "arc": return arc(true);
      case "line": return arc(false);
      case "lid": return (<g key={x}><ellipse cx={px} cy={py + 4} rx={15} ry={Math.max(1.5, 10 * (1 - blink))} fill={INK} /><path d={`M${x - 19} ${py - 6} L${x + 19} ${py - 6}`} stroke="#B65A1C" strokeWidth={6} strokeLinecap="round" /></g>);
      case "droop": return (<g key={x}><ellipse cx={px} cy={py + 5} rx={15} ry={Math.max(1.5, 7 * (1 - blink * 0.8))} fill={INK} /><path d={`M${x - 18} ${py - 3} Q${x} ${py - 9} ${x + 18} ${py - 3}`} stroke="#B65A1C" strokeWidth={6} strokeLinecap="round" fill="none" /></g>);
      case "dot": return <ellipse key={x} cx={px} cy={py + 2} rx={7} ry={Math.max(1.5, 8 * (1 - blink))} fill={INK} />;
      case "star": return (<g key={x}><ellipse cx={x} cy={198} rx={22} ry={24} fill={INK} /><Star cx={x} cy={198} r={17 + Math.sin(t * 6 + idx) * 1.5} fill="#FFD84A" /><circle cx={x + 5} cy={191} r={4} fill="#fff" /></g>);
      case "wink": return idx === 1 ? arc(true) : open(15, 19);
    }
  };
  // ------------------------------------------------------------ mouth
  const talkOpen = m > 0.2;
  const LIFT: Partial<Record<Expr, number>> = { happy: 4, joy: 8, cheer: 8, love: 7, proud: 3, sly: 5, worried: -5, oops: -2, facepalm: -4, confused: 0 };
  const AMP: Partial<Record<Expr, number>> = { deadpan: 0.75, sleepy: 0.6, proud: 0.9, shh: 0.5 };
  const talkMouth = (() => {
    const amp = AMP[expr] ?? 1, o = Math.min(1, m * amp), rd = mouthRound, wd = mouthWide, lift = LIFT[expr] ?? 0;
    const cx = 280, cy = 259, W = 54 * (1 + 0.3 * wd - 0.4 * rd), x0 = cx - W / 2, x1 = cx + W / 2;
    const hOpen = 2 + 32 * o * (1 - 0.22 * wd) * (1 + 0.18 * rd);
    const up = cy - 2 - lift * 0.25 - o * 3;
    return (
      <>
        <path d={`M${x0} ${cy - lift * 0.5} Q${cx} ${up} ${x1} ${cy - lift * 0.5} Q${cx} ${cy + hOpen + 4 + lift * 0.2} ${x0} ${cy - lift * 0.5}Z`} fill="#7A2E2E" stroke="#7A2E2E" strokeWidth={4} strokeLinejoin="round" />
        {wd > 0.55 && o < 0.5 && <path d={`M${x0 + 7} ${cy - 1 - lift * 0.4} Q${cx} ${up + 1} ${x1 - 7} ${cy - 1 - lift * 0.4} L${x1 - 9} ${cy + 5} Q${cx} ${up + 6} ${x0 + 9} ${cy + 5}Z`} fill="#fff" opacity={0.95} />}
        {o > 0.42 && <ellipse cx={cx} cy={cy + hOpen * 0.62 + 2} rx={Math.min(16, W * 0.3)} ry={Math.max(3, hOpen * 0.22)} fill="#E8737A" />}
      </>
    );
  })();
  const mouthEl = (() => {
    const tongue = (cy: number, w = 12) => <ellipse cx={280} cy={cy} rx={w} ry={5 + 4 * m} fill="#E8737A" />;
    switch (Lk.mouth) {
      case "smile": return (<><path d={mouthPath} fill="#7A2E2E" stroke="#7A2E2E" strokeWidth={4} strokeLinejoin="round" />{m > 0.45 && tongue(262 + 6 * m, 14)}</>);
      case "grin": { const o = 8 + 16 * m; return (<><path d={`M246 250 Q280 ${268 + o} 314 250 Q280 ${258 + 2 * m} 246 250Z`} fill="#7A2E2E" stroke="#7A2E2E" strokeWidth={4} strokeLinejoin="round" />{tongue(266 + o * 0.5, 16)}</>); }
      case "smirk": return talkOpen ? <ellipse cx={288} cy={260} rx={13} ry={4 + 9 * m} fill="#7A2E2E" /> : <path d="M258 262 Q284 266 308 248" stroke="#7A3E14" strokeWidth={7} strokeLinecap="round" fill="none" />;
      case "o": return <ellipse cx={280} cy={262} rx={11 + 2 * m} ry={14 + 8 * m} fill="#7A2E2E" />;
      case "wavy": return <path d={`M256 262 q8 ${-9 - 4 * m} 16 0 t16 0 t16 0 t16 0`} stroke="#7A3E14" strokeWidth={6} strokeLinecap="round" fill="none" />;
      case "flat": return talkOpen ? <ellipse cx={282} cy={260} rx={13} ry={3 + 9 * m} fill="#7A2E2E" /> : <path d="M262 260 L300 259" stroke="#7A3E14" strokeWidth={6} strokeLinecap="round" fill="none" />;
      case "frown": return talkOpen ? <ellipse cx={280} cy={262} rx={14} ry={4 + 10 * m} fill="#7A2E2E" /> : <path d="M260 268 Q280 250 304 268" stroke="#7A3E14" strokeWidth={6} strokeLinecap="round" fill="none" />;
      case "tongue": return (<><path d="M258 254 Q282 270 306 252" stroke="#7A3E14" strokeWidth={6} strokeLinecap="round" fill="none" /><path d="M278 262 Q284 290 298 262Z" fill="#E8737A" stroke="#B9484F" strokeWidth={3} strokeLinejoin="round" /></>);
      case "teeth": return (<><rect x={254} y={252} width={52} height={20 + 6 * m} rx={8} fill="#fff" stroke="#7A2E2E" strokeWidth={4} /><path d={`M254 ${262 + 3 * m} L306 ${262 + 3 * m} M267 252 L267 ${272 + 6 * m} M280 252 L280 ${272 + 6 * m} M293 252 L293 ${272 + 6 * m}`} stroke="#7A2E2E" strokeWidth={2.5} /></>);
      case "sigh": return (<><ellipse cx={280} cy={262} rx={9} ry={7 + 3 * m} fill="#7A2E2E" />{(expr === "facepalm" || expr === "sleepy") && <circle cx={Math.max(300, 300 + ((t * 18) % 40))} cy={258 - ((t * 10) % 14)} r={4} fill="#fff" opacity={Math.max(0, 1 - ((t * 0.9) % 1))} />}</>);
    }
  })();
  // ------------------------------------------------------------ arms (old curved arm when no target, two-bone IK when a hand target is given)
  const S_F: [number, number] = [360, 332], S_R: [number, number] = [200, 332];
  const armV0 = (S: [number, number], ang: number, hand: Hand | undefined, side: 1 | -1, finger: boolean) => {
    // every arm is a two-bone chain with a VISIBLE elbow: tapered upper arm + forearm, shaded underside, elbow cap with a fold shadow when bent, dark "fox sock" forearm, hand with a thumb and finger grooves
    const dflt: [number, number] = [S[0] - 158 * Math.sin((ang * Math.PI) / 180), S[1] + 158 * Math.cos((ang * Math.PI) / 180)];
    const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
    const useHand = !!hand && hand.p > 0.01;
    const T0: [number, number] = useHand ? [lerp(dflt[0], hand!.x, hand!.p), lerp(dflt[1], hand!.y, hand!.p)] : [S[0] + (dflt[0] - S[0]) * 0.93, S[1] + (dflt[1] - S[1]) * 0.93];   // a relaxed arm hangs with a slight natural bend
    const { E, H } = ik(S, T0, 80, 78, side);
    const nrm = (a: [number, number], b: [number, number]) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return { d: [dx / l, dy / l] as [number, number], n: [-dy / l, dx / l] as [number, number], l }; };
    const poly = (A: [number, number], B: [number, number], w1: number, w2: number, fill: string, op = 1, k1 = 0, k2 = 0) => {
      const { n } = nrm(A, B);
      const q = (P: [number, number], w: number, k: number) => [P[0] + n[0] * w * k, P[1] + n[1] * w * k];
      const a1 = q(A, w1, 0.5), b1 = q(B, w2, 0.5), b2 = q(B, w2, -0.5), a2 = q(A, w1, -0.5);
      return <path d={`M${a1[0]} ${a1[1]} L${b1[0]} ${b1[1]} L${b2[0]} ${b2[1]} L${a2[0]} ${a2[1]}Z`} fill={fill} stroke={fill} strokeWidth={6} strokeLinejoin="round" opacity={op} />;
    };
    const shade = (A: [number, number], B: [number, number], w1: number, w2: number) => {
      const { n } = nrm(A, B); const sg = n[1] >= 0 ? 1 : -1;               // the lower side of the limb is the shadow side
      const q = (P: [number, number], w: number, k: number) => [P[0] + sg * n[0] * w * k, P[1] + sg * n[1] * w * k];
      const a1 = q(A, w1, 0.5), b1 = q(B, w2, 0.5), b2 = q(B, w2, 0.14), a2 = q(A, w1, 0.14);
      return <path d={`M${a1[0]} ${a1[1]} L${b1[0]} ${b1[1]} L${b2[0]} ${b2[1]} L${a2[0]} ${a2[1]}Z`} fill="#8A3F0C" opacity={0.28} />;
    };
    const hi = (A: [number, number], B: [number, number], w1: number, w2: number) => {
      const { n } = nrm(A, B); const sg = n[1] >= 0 ? -1 : 1;
      const q = (P: [number, number], w: number, k: number) => [P[0] + sg * n[0] * w * k, P[1] + sg * n[1] * w * k];
      const a1 = q(A, w1, 0.34), b1 = q(B, w2, 0.34), b2 = q(B, w2, 0.18), a2 = q(A, w1, 0.18);
      return <path d={`M${a1[0]} ${a1[1]} L${b1[0]} ${b1[1]} L${b2[0]} ${b2[1]} L${a2[0]} ${a2[1]}Z`} fill="#FFC27D" opacity={0.45} />;
    };
    const u = nrm(S, E), v = nrm(E, H);
    const bend = (Math.acos(Math.max(-1, Math.min(1, u.d[0] * v.d[0] + u.d[1] * v.d[1]))) * 180) / Math.PI;
    const inner = nrm(E, [E[0] + (S[0] - E[0]) / u.l + (H[0] - E[0]) / v.l, E[1] + (S[1] - E[1]) / u.l + (H[1] - E[1]) / v.l]);   // points into the fold
    const sock0: [number, number] = [E[0] + (H[0] - E[0]) * 0.42, E[1] + (H[1] - E[1]) * 0.42];
    const WU1 = 48, WU2 = 42, WF1 = 40, WF2 = 32;
    const dir = v.d, nn = v.n;
    const fingerEl = finger && !useHand ? <rect x={-6.5} y={10} width={13} height={42} rx={6.5} fill={DARK} transform={`translate(${H[0]} ${H[1]}) rotate(${(Math.atan2(dir[1], dir[0]) * 180) / Math.PI - 90})`} /> : null;
    return (
      <g>
        {poly(S, E, WU1, WU2, FUR)}{shade(S, E, WU1, WU2)}{hi(S, E, WU1, WU2)}
        <circle cx={S[0]} cy={S[1]} r={25} fill={FUR} />
        {poly(E, H, WF1, WF2, FUR)}{shade(E, H, WF1, WF2)}
        {poly(sock0, H, WF1 * 0.84, WF2 * 0.96, DARK)}
        {/* elbow: cap + fold shadow when bent + highlight on the outside */}
        <circle cx={E[0]} cy={E[1]} r={22} fill={FUR} />
        <path d={`M${E[0] - nn[0] * 20} ${E[1] - nn[1] * 20} A22 22 0 0 ${nn[1] * dir[0] - nn[0] * dir[1] > 0 ? 1 : 0} ${E[0] + nn[0] * 20} ${E[1] + nn[1] * 20}`} fill="none" stroke="#8A3F0C" strokeWidth={5} opacity={0.32} strokeLinecap="round" />
        {bend > 18 && <path d={`M${E[0] + inner.d[0] * 6} ${E[1] + inner.d[1] * 6} L${E[0] + inner.d[0] * 30 + inner.n[0] * 13} ${E[1] + inner.d[1] * 30 + inner.n[1] * 13} L${E[0] + inner.d[0] * 30 - inner.n[0] * 13} ${E[1] + inner.d[1] * 30 - inner.n[1] * 13}Z`} fill="#8A3F0C" opacity={Math.min(0.42, 0.12 + bend / 260)} />}
        {bend > 18 && [-1, 1].map((k) => <path key={k} d={`M${E[0] + inner.d[0] * 18 + inner.n[0] * 7 * k} ${E[1] + inner.d[1] * 18 + inner.n[1] * 7 * k} q${inner.d[0] * 8 + inner.n[0] * 3 * k} ${inner.d[1] * 8 + inner.n[1] * 3 * k} ${inner.d[0] * 14} ${inner.d[1] * 14}`} fill="none" stroke="#6E300A" strokeWidth={3} strokeLinecap="round" opacity={0.5} />)}
        <circle cx={E[0] - inner.d[0] * 9} cy={E[1] - inner.d[1] * 9} r={7} fill="#FFC27D" opacity={0.5} />
        {/* hand: palm + thumb + finger grooves */}
        <ellipse cx={H[0]} cy={H[1]} rx={27} ry={30} fill={DARK} transform={`rotate(${(Math.atan2(dir[1], dir[0]) * 180) / Math.PI - 90} ${H[0]} ${H[1]})`} />
        <ellipse cx={H[0] + nn[0] * side * 22 - dir[0] * 4} cy={H[1] + nn[1] * side * 22 - dir[1] * 4} rx={10} ry={15} fill="#5A3A2A" transform={`rotate(${(Math.atan2(dir[1], dir[0]) * 180) / Math.PI - 90 + side * 28} ${H[0] + nn[0] * side * 22} ${H[1] + nn[1] * side * 22})`} />
        {[-1, 0, 1].map((k) => <path key={k} d={`M${H[0] + dir[0] * 12 + nn[0] * 9 * k} ${H[1] + dir[1] * 12 + nn[1] * 9 * k} L${H[0] + dir[0] * 28 + nn[0] * 9 * k} ${H[1] + dir[1] * 28 + nn[1] * 9 * k}`} stroke="#2A1A12" strokeWidth={3} strokeLinecap="round" opacity={0.7} />)}
        {fingerEl}
      </g>
    );
  };
  const armN = (S: [number, number], ang: number, hand: Hand | undefined, side: 1 | -1, finger: boolean) => {
    if (armStyle === 0) return armV0(S, ang, hand, side, finger);
    /* SILH2: one outline for the whole bent limb (tapered, mitered elbow point), then a surface treatment per style */
    type V = [number, number];
    const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
    const dflt: V = [S[0] - 158 * Math.sin((ang * Math.PI) / 180), S[1] + 158 * Math.cos((ang * Math.PI) / 180)];
    const useHand = !!hand && hand.p > 0.01;
    const T0: V = useHand ? [lerp(dflt[0], hand!.x, hand!.p), lerp(dflt[1], hand!.y, hand!.p)] : [S[0] + (dflt[0] - S[0]) * 0.93, S[1] + (dflt[1] - S[1]) * 0.93];
    const { E, H } = ik(S, T0, 80, 78, side);
    const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1]], add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1]], mul = (a: V, k: number): V => [a[0] * k, a[1] * k];
    const unit = (a: V): V => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
    const d1 = unit(sub(E, S)), d2 = unit(sub(H, E)), n1: V = [-d1[1], d1[0]], n2: V = [-d2[1], d2[0]];
    const wS = 50, wE = 43, wH = 33;
    const cross = d1[0] * d2[1] - d1[1] * d2[0];
    const bend = (Math.acos(Math.max(-1, Math.min(1, d1[0] * d2[0] + d1[1] * d2[1]))) * 180) / Math.PI;
    // intersection of the two offset lines on one side (inner corner or outer miter point)
    const joint = (sg: number): { P: V[]; J: V; outer: boolean } => {
      const A1 = add(S, mul(n1, (sg * wS) / 2)), A2 = add(E, mul(n1, (sg * wE) / 2)), B1 = add(E, mul(n2, (sg * wE) / 2)), B2 = add(H, mul(n2, (sg * wH) / 2));
      const r = sub(A2, A1), q = sub(B2, B1), den = r[0] * q[1] - r[1] * q[0];
      const mid = mul(add(A2, B1), 0.5);
      if (Math.abs(den) < 1e-3) return { P: [mid], J: mid, outer: false };
      const w = sub(B1, A1), t = (w[0] * q[1] - w[1] * q[0]) / den;
      const J = add(A1, mul(r, t));
      const outer = t > 1.0, dist = Math.hypot(J[0] - E[0], J[1] - E[1]);
      if (outer) return dist > wE * 1.15 || bend > 95 ? { P: [A2, B1], J: mid, outer: true } : { P: [J], J, outer: true };   // very sharp bends: bevel instead of a long miter spike
      return dist > wE * 1.1 ? { P: [mid], J: mid, outer: false } : { P: [J], J, outer: false };
    };
    const JL = joint(1), JR = joint(-1);
    const A1 = add(S, mul(n1, wS / 2)), B2 = add(H, mul(n2, wH / 2)), C1 = add(S, mul(n1, -wS / 2)), D2 = add(H, mul(n2, -wH / 2));
    const pl = (P: V[]) => P.map((p) => `L${p[0]} ${p[1]}`).join(" ");
    const silh = `M${A1[0]} ${A1[1]} ${pl(JL.P)} L${B2[0]} ${B2[1]} L${D2[0]} ${D2[1]} ${pl(JR.P)} L${C1[0]} ${C1[1]}Z`;
    const outerP: V = JL.outer ? JL.J : JR.J, innerP: V = JL.outer ? JR.J : JL.J;
    const cid = `${id}-c${side > 0 ? "F" : "R"}`;
    const ang2 = (Math.atan2(d2[1], d2[0]) * 180) / Math.PI - 90;
    // shade side = the lower side of each segment, light side = the upper side
    const lowN = (n: V): V => (n[1] >= 0 ? n : [-n[0], -n[1]]);
    const seg = (A: V, B: V, off: number, w: number, color: string, op: number, cap: "butt" | "round" = "butt") => {
      const n = lowN(unit([-(B[1] - A[1]), B[0] - A[0]])); const o = mul(n, off);
      return <path d={`M${A[0] + o[0]} ${A[1] + o[1]} L${B[0] + o[0]} ${B[1] + o[1]}`} stroke={color} strokeWidth={w} strokeLinecap={cap} opacity={op} fill="none" />;
    };
    const both = (off: number, w: number, color: string, op: number) => <g>{seg(S, E, off, w, color, op)}{seg(E, H, off, w, color, op)}</g>;
    const pt = (A: V, B: V, k: number): V => [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k];
    // ---------------------------------------------------------------- paw: palm + three fingers + thumb + pad (dark fox paw)
    const paw = (light = false) => {
      const c = [H[0] + d2[0] * 2, H[1] + d2[1] * 2] as V, nn = n2;
      const tip = (k: number): V => [c[0] + d2[0] * 24 + nn[0] * 13 * k, c[1] + d2[1] * 24 + nn[1] * 13 * k];
      const rot = (k: number) => ang2 + k * 14;
      return (
        <g>
          <ellipse cx={c[0]} cy={c[1]} rx={24} ry={25} fill={DARK} transform={`rotate(${ang2} ${c[0]} ${c[1]})`} />
          <ellipse cx={c[0] + nn[0] * side * 21 + d2[0] * 3} cy={c[1] + nn[1] * side * 21 + d2[1] * 3} rx={9} ry={14} fill="#5A3A2A" transform={`rotate(${ang2 + side * 32} ${c[0] + nn[0] * side * 21} ${c[1] + nn[1] * side * 21})`} />
          {[-1, 0, 1].map((k) => <ellipse key={k} cx={tip(k)[0]} cy={tip(k)[1]} rx={8.5} ry={13} fill={DARK} transform={`rotate(${rot(k)} ${tip(k)[0]} ${tip(k)[1]})`} />)}
          {[-1, 0, 1].map((k) => <path key={k} d={`M${tip(k)[0] - d2[0] * 4 + nn[0] * k * 4.2} ${tip(k)[1] - d2[1] * 4 + nn[1] * k * 4.2} L${c[0] + d2[0] * 8 + nn[0] * k * 6} ${c[1] + d2[1] * 8 + nn[1] * k * 6}`} stroke="#2A1A12" strokeWidth={2.6} strokeLinecap="round" opacity={0.55} />)}
          <ellipse cx={c[0] - d2[0] * 3} cy={c[1] - d2[1] * 3} rx={10} ry={8} fill={light ? "#7A4F3E" : "#6A4434"} transform={`rotate(${ang2} ${c[0]} ${c[1]})`} opacity={0.8} />
        </g>
      );
    };
    const fingerEl = finger && !useHand ? <rect x={-6.5} y={10} width={13} height={42} rx={6.5} fill={DARK} transform={`translate(${H[0]} ${H[1]}) rotate(${ang2})`} /> : null;
    const base = <path d={silh} fill={`url(#${id}f)`} stroke="#E8873A" strokeWidth={7} strokeLinejoin="round" />;
    const clip = <clipPath id={cid}><path d={silh} /></clipPath>;
    const cuff = (col: string, op = 1) => <g>{seg(pt(E, H, 0.7), pt(E, H, 0.84), 0, 50, col, op)}</g>;
    if (armStyle === 1) {
      // 1: ANGULAR SLEEVE - same language as his body: flat gradient, one darker side, a cream cuff, one crease at the inner corner
      return (
        <g>{clip}{base}
          <g clipPath={`url(#${cid})`}>{both(11, 22, "#8A3F0C", 0.2)}{both(-12, 8, "#FFC98F", 0.45)}{cuff("#FFF1DE")}</g>
          <path d={`M${innerP[0]} ${innerP[1]} L${E[0] + (innerP[0] - E[0]) * 0.2} ${E[1] + (innerP[1] - E[1]) * 0.2}`} stroke="#A94F14" strokeWidth={4} strokeLinecap="round" opacity={0.6} />
          {paw()}{fingerEl}
        </g>
      );
    }
    if (armStyle === 2) {
      // 2: FOX GLOVE - upper arm orange, forearm dark brown starting exactly at the elbow with a zigzag fur edge (the colour break IS the elbow), orange elbow nub
      const spikes = [-2, -1, 0, 1, 2].map((k) => { const b = add(E, mul(n2, k * 9)); return `M${b[0] + n2[0] * -4.5} ${b[1] + n2[1] * -4.5} L${b[0] - d2[0] * 15} ${b[1] - d2[1] * 15} L${b[0] + n2[0] * 4.5} ${b[1] + n2[1] * 4.5}Z`; }).join(" ");
      return (
        <g>{clip}{base}
          <g clipPath={`url(#${cid})`}>{both(11, 22, "#8A3F0C", 0.2)}{both(-12, 8, "#FFC98F", 0.4)}
            <path d={`M${E[0]} ${E[1]} L${H[0]} ${H[1]}`} stroke={DARK} strokeWidth={60} strokeLinecap="butt" fill="none" />
            <path d={spikes} fill={DARK} />
            {seg(pt(E, H, 0.1), H, -9, 9, "#7A5442", 0.5)}
          </g>
          <circle cx={E[0] - d2[0] * 4 + (outerP[0] - E[0]) * 0.25} cy={E[1] - d2[1] * 4 + (outerP[1] - E[1]) * 0.25} r={9} fill="#F2923A" opacity={0.0} />
          {paw(true)}{fingerEl}
        </g>
      );
    }
    if (armStyle === 3) {
      // 3: TEAL ELBOW PATCH + wrist band (his brand colour) on the same angular limb
      const O = outerP, P1 = pt(O, S, 0.3), P2 = pt(O, H, 0.3), C = pt(O, E, 1.12);
      return (
        <g>{clip}{base}
          <g clipPath={`url(#${cid})`}>{both(11, 22, "#8A3F0C", 0.18)}{both(-12, 8, "#FFC98F", 0.4)}
            <path d={`M${P1[0]} ${P1[1]} L${O[0]} ${O[1]} L${P2[0]} ${P2[1]} L${C[0]} ${C[1]}Z`} fill={`url(#${id}t)`} stroke="#139686" strokeWidth={4} strokeLinejoin="round" />
            {cuff("#139686")}{seg(pt(E, H, 0.73), pt(E, H, 0.81), 0, 34, "#25C4B1", 0.8)}
          </g>
          {paw()}{fingerEl}
        </g>
      );
    }
    if (armStyle === 4) {
      // 4: FLAT FACETS (low-poly) - hard light and shade facets, a dark fold triangle inside the bend, a light triangle on the outer corner
      const T1 = add(innerP, mul(unit(sub(S, innerP)), 30)), T2 = add(innerP, mul(unit(sub(H, innerP)), 30));
      const U1 = add(outerP, mul(unit(sub(S, outerP)), 20)), U2 = add(outerP, mul(unit(sub(H, outerP)), 20));
      return (
        <g>{clip}{base}
          <g clipPath={`url(#${cid})`}>{both(13, 26, "#8A3F0C", 0.3)}{both(-14, 14, "#FFD2A0", 0.5)}
            <path d={`M${innerP[0]} ${innerP[1]} L${T1[0]} ${T1[1]} L${T2[0]} ${T2[1]}Z`} fill="#6E300A" opacity={0.38} />
            <path d={`M${outerP[0]} ${outerP[1]} L${U1[0]} ${U1[1]} L${U2[0]} ${U2[1]}Z`} fill="#FFE2BE" opacity={0.5} />
          </g>
          {paw()}{fingerEl}
        </g>
      );
    }
    // 5: SOFT ORGANIC - rounded corners, a soft radial fold shadow inside the bend, a soft highlight on the outer elbow, no hard edges
    return (
      <g>
        <defs>
          <radialGradient id={`${cid}r`}><stop offset="0" stopColor="#6E300A" stopOpacity={0.55} /><stop offset="1" stopColor="#6E300A" stopOpacity={0} /></radialGradient>
          <radialGradient id={`${cid}h`}><stop offset="0" stopColor="#FFE2BE" stopOpacity={0.75} /><stop offset="1" stopColor="#FFE2BE" stopOpacity={0} /></radialGradient>
        </defs>
        {clip}
        <path d={silh} fill={`url(#${id}f)`} stroke={`url(#${id}f)`} strokeWidth={22} strokeLinejoin="round" />
        <g clipPath={`url(#${cid})`}>{both(12, 22, "#8A3F0C", 0.16)}
          <circle cx={innerP[0]} cy={innerP[1]} r={Math.min(46, 16 + bend / 2.2)} fill={`url(#${cid}r)`} />
          <circle cx={outerP[0]} cy={outerP[1]} r={30} fill={`url(#${cid}h)`} />
        </g>
        {paw()}{fingerEl}
      </g>
    );
  };
  const frontUp = !!frontHand && frontHand.p > 0.3, rearUp = !!rearHand && rearHand.p > 0.3;
  const sc = (v: number, a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));
  const popS = pop * pop * (3 - 2 * pop);
  const hy = Lk.dy;
  return (
    <svg viewBox="0 0 560 760" width={560} height={760} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`${id}f`} x1="0" x2="1"><stop offset="0" stopColor="#F89A46" /><stop offset="1" stopColor="#E27A2A" /></linearGradient>
        <linearGradient id={`${id}t`} x1="0" x2="1"><stop offset="0" stopColor="#25C4B1" /><stop offset="1" stopColor="#139686" /></linearGradient>
      </defs>
      <g transform={`translate(0 ${bob}) translate(280 706) scale(${1 + 0.012 * breath} ${1 + 0.018 * breath}) translate(-280 -706)`}>
        {/* tail */}
        <g transform={`rotate(${tail} 372 590)`}>
          <path d="M370 600 Q520 600 500 430 Q490 380 450 420 Q470 520 360 540Z" fill={`url(#${id}f)`} />
          <path d="M500 430 Q490 380 450 420 Q462 450 470 470 Q500 460 500 430Z" fill="#FFF1DE" />
        </g>
        {/* legs */}
        <rect x={214} y={560} width={52} height={140} rx={24} fill="#4A2F22" />
        <rect x={294} y={560} width={52} height={140} rx={24} fill="#3B261B" />
        <ellipse cx={240} cy={706} rx={42} ry={20} fill="#4A2F22" /><ellipse cx={320} cy={706} rx={42} ry={20} fill="#3B261B" />
        {/* rear arm (viewer-left shoulder) */}
        {!rearUp && armN(S_R, waveB, rearHand, -1, false)}
        {/* body */}
        <path d="M186 336 Q184 296 232 284 L328 284 Q376 296 374 336 L388 570 Q280 596 172 570Z" fill={`url(#${id}f)`} />
        <path d="M232 300 Q280 330 328 300 L340 470 Q280 500 220 470Z" fill="#FFF1DE" />
        <path d="M300 288 L328 284 Q376 296 374 336 L388 570 Q350 580 326 582 Q346 440 300 288Z" fill="#8A3F0C" opacity={0.18} />
        {/* front arm: pointing */}
        {!frontUp && armN(S_F, pointA, frontHand, 1, true)}
        {/* scarf */}
        <path d="M206 290 Q280 330 354 290 L362 322 Q280 366 198 322Z" fill={`url(#${id}t)`} />
        <path d="M326 318 L352 394 L322 388 L306 332Z" fill="#139686" />
        {/* head */}
        <g transform={`translate(0 ${hy}) rotate(${tilt + Lk.tilt} 280 290)`}>
          <g transform={`rotate(${ear} 214 112)`}><path d="M186 130 L168 36 L248 98Z" fill="#E87F30" /><path d="M182 110 L172 56 L226 98Z" fill="#3B261B" /><path d="M196 116 L188 76 L224 100Z" fill="#FFF1DE" opacity={0.9} /></g>
          <g transform={`rotate(${-ear * 0.7} 346 112)`}><path d="M374 130 L392 36 L312 98Z" fill="#E87F30" /><path d="M378 110 L388 56 L334 98Z" fill="#3B261B" /><path d="M364 116 L372 76 L336 100Z" fill="#FFF1DE" opacity={0.9} /></g>
          <path d="M166 204 Q166 112 280 106 Q394 112 394 204 Q404 252 360 282 Q320 304 280 304 Q240 304 200 282 Q156 252 166 204Z" fill={`url(#${id}f)`} />
          <path d="M300 110 Q394 116 394 204 Q404 252 360 282 Q340 294 316 300 Q372 246 352 170 Q344 130 300 110Z" fill="#8A3F0C" opacity={0.16} />
          <path d="M166 214 Q200 240 232 232 Q256 262 280 262 Q304 262 328 232 Q360 240 394 214 Q396 262 352 288 Q316 308 280 308 Q244 308 208 288 Q164 262 166 214Z" fill="#FFF1DE" />
          {has("blush") && <><ellipse cx={206} cy={244} rx={20} ry={11} fill="#FF6B7A" opacity={0.38} /><ellipse cx={354} cy={244} rx={20} ry={11} fill="#FF6B7A" opacity={0.38} /></>}
          {/* headset */}
          <path d="M172 188 Q168 70 280 66 Q392 70 388 188" stroke="#141A27" strokeWidth={14} strokeLinecap="round" fill="none" />
          <rect x={152} y={158} width={36} height={72} rx={18} fill="#141A27" /><rect x={372} y={158} width={36} height={72} rx={18} fill="#141A27" />
          <rect x={159} y={170} width={22} height={48} rx={11} fill="none" stroke="#25C4B1" strokeWidth={5 + (has("note") ? 1.5 * Math.sin(t * 10) : 0)} /><rect x={379} y={170} width={22} height={48} rx={11} fill="none" stroke="#25C4B1" strokeWidth={5 + (has("note") ? 1.5 * Math.sin(t * 10) : 0)} />
          <path d="M170 222 Q190 280 236 276" stroke="#141A27" strokeWidth={7} strokeLinecap="round" fill="none" />
          <circle cx={240} cy={277} r={9} fill="#141A27" />
          {/* eyes */}
          {eyeEl(238, 0)}{eyeEl(322, 1)}
          {/* brows */}
          <path d={brow(216, 258, bk[0], bk[1], bk[2])} stroke={BROW} strokeWidth={7} strokeLinecap="round" fill="none" />
          <path d={brow(302, 344, bk[3], bk[4], bk[5])} stroke={BROW} strokeWidth={7} strokeLinecap="round" fill="none" />
          {/* nose + mouth */}
          <path d="M266 232 Q280 224 294 232 Q290 244 280 246 Q270 244 266 232Z" fill={INK} />
          {talk ? talkMouth : mouthEl}
          {/* symbols (small, they pop in) */}
          <g transform={`translate(0 0)`} opacity={popS}>
            {has("sweat") && <path transform={`translate(392 ${150 + ((t * 40) % 46)}) scale(${0.9 * popS})`} d="M0 -18 Q-13 6 0 16 Q13 6 0 -18Z" fill="#8FD4FF" stroke="#4FA3D6" strokeWidth={3} />}
            {has("q") && <text x={404} y={70 - Math.sin(t * 5) * 4} fontSize={96} fontWeight={800} fontFamily="Arial, sans-serif" fill="#fff" stroke={INK} strokeWidth={7} paintOrder="stroke" transform={`rotate(14 404 70) scale(${popS})`} style={{ transformOrigin: "404px 70px" }}>?</text>}
            {has("bang") && <text x={404} y={78 + Math.sin(t * 14) * 3} fontSize={104} fontWeight={800} fontFamily="Arial, sans-serif" fill="#FFD84A" stroke={INK} strokeWidth={7} paintOrder="stroke" transform={`rotate(10 404 78)`}>!</text>}
            {has("bulb") && <g transform={`translate(280 -6) scale(${popS})`}><circle r={26} fill="#FFD84A" stroke={INK} strokeWidth={5} /><rect x={-12} y={24} width={24} height={14} rx={4} fill="#8a8f9c" stroke={INK} strokeWidth={4} />{[-60, -30, 0, 30, 60].map((a) => <line key={a} x1={0} y1={-38} x2={0} y2={-54} stroke="#FFD84A" strokeWidth={6} strokeLinecap="round" transform={`rotate(${a})`} />)}</g>}
            {has("zzz") && [0, 1, 2].map((i) => <text key={i} x={398 + i * 30} y={96 - i * 36 - ((t * 20 + i * 13) % 26)} fontSize={36 + i * 12} fontWeight={800} fontFamily="Arial, sans-serif" fill="#fff" stroke={INK} strokeWidth={5} paintOrder="stroke" opacity={0.95 - i * 0.15}>z</text>)}
            {has("sparkle") && <><Star cx={150} cy={78} r={16 + Math.sin(t * 7) * 4} fill="#FFD84A" rot={15} /><Star cx={418} cy={96} r={12 + Math.sin(t * 7 + 2) * 4} fill="#fff" rot={-10} /></>}
            {has("note") && [0, 1].map((i) => <text key={i} x={i ? 418 : 130} y={150 - ((t * 30 + i * 20) % 50)} fontSize={50} fontWeight={800} fontFamily="Arial, sans-serif" fill="#25C4B1" stroke={INK} strokeWidth={4} paintOrder="stroke" opacity={1 - ((t * 30 + i * 20) % 50) / 60}>♪</text>)}
            {has("heart") && [0, 1].map((i) => <path key={i} transform={`translate(${i ? 410 : 140} ${100 - ((t * 24 + i * 18) % 44)}) scale(${0.8 + 0.2 * i})`} d="M0 10 C-26 -8 -14 -30 0 -16 C14 -30 26 -8 0 10Z" fill="#FF5C7A" stroke={INK} strokeWidth={3} opacity={1 - ((t * 24 + i * 18) % 44) / 52} />)}
          </g>
        </g>
        {/* an arm that reaches the face is drawn IN FRONT of the head */}
        {rearUp && armN(S_R, waveB, rearHand, -1, false)}
        {frontUp && armN(S_F, pointA, frontHand, 1, true)}
      </g>
    </svg>
  );
};

/** where the hands go for the arm poses (svg px, face is at x 166-394, y 110-310) */
export const HANDS = {
  facepalmFront: { x: 296, y: 214 }, // front hand covers the eyes
  shhFront: { x: 286, y: 270 }, // finger on the lips
  chinFront: { x: 304, y: 270 }, // hand under the chin (thinking) - a looser pose than before so the elbow can open
  headScratchFront: { x: 346, y: 112 },
  cheerFront: { x: 470, y: 150 }, cheerRear: { x: 90, y: 150 }, // both arms up
  hipsFront: { x: 420, y: 470 }, hipsRear: { x: 140, y: 470 },
  chestFront: { x: 316, y: 420 }, // proud hand on the chest
  mouthFront: { x: 300, y: 262 }, // hand over the mouth (oops / gasp)
};
