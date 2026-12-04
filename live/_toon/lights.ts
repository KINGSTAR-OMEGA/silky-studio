// Light presets per time of day. The sun is CAMERA-RELATIVE and frozen per shot (world.ts update()):
// az = degrees from the shot camera's forward axis (0 = sun straight ahead = backlight, +90 = screen right,
// 180 = behind camera), el = elevation. lit/shade/lift are LINEAR RGB multipliers for shade.ts (may exceed 1).
// Field names follow lighting.md 9.1 exactly (the CHAR and POST agents read them); values are tuned on renders.
import type { Light } from "./base";
type C3 = [number, number, number];
export type LightPreset = {
  az: number; el: number;
  lit: C3; shade: C3; lift: C3; lambert: number; sideK: number; term: number;      // world two-tone (shade.ts)
  charTint: C3; charShade: number; charGrad: number; bodyGrad: number; sideTint: C3; // character cards (cast.ts)
  blob: C3; actorShadow: boolean;                                                    // contact blobs / card shadows
  top: string; hor: string; skyCurve: C3; fog: string; fogNear: number; fogFar: number; sunDisc: string; // depth.md 6.5
  sunCol: string; sunI: number; sky: string; ground: string; hemiI: number;         // three lights (unpatched mats only)
  bias: number; normalBias: number;
};
export const LIGHTS: Record<Light, LightPreset> = {
  day: {
    az: 115, el: 44,
    lit: [1.5, 1.43, 1.3], shade: [0.56, 0.53, 0.66], lift: [0.04, 0.05, 0.09], lambert: 0.3, sideK: 0.86, term: 0.2,
    charTint: [1.0, 0.95, 0.92], charShade: 0.9, charGrad: 0.06, bodyGrad: 0.18, sideTint: [0.93, 0.91, 0.97],
    blob: [0.62, 0.58, 0.58], actorShadow: false,
    top: "#3e7fd2", hor: "#b8d0ec", skyCurve: [0.0, 0.5, 0.6], fog: "#cfe3f6", fogNear: 14, fogFar: 90, sunDisc: "#000000",
    sunCol: "#fff3e0", sunI: 2.8, sky: "#dcecff", ground: "#b49a78", hemiI: 0.55,
    bias: -0.0003, normalBias: 0.016,
  },
  golden: {
    az: 118, el: 24,
    lit: [1.56, 1.2, 0.84], shade: [0.52, 0.4, 0.62], lift: [0.05, 0.035, 0.09], lambert: 0.3, sideK: 0.86, term: 0.14,
    charTint: [1.0, 0.89, 0.78], charShade: 0.92, charGrad: 0.08, bodyGrad: 0.2, sideTint: [0.9, 0.84, 0.97],
    blob: [0.75, 0.74, 0.9], actorShadow: false,
    top: "#6a4f8c", hor: "#ffd08a", skyCurve: [0.05, 0.6, 1.0], fog: "#ffcf9c", fogNear: 12, fogFar: 60, sunDisc: "#ffcf9e",
    sunCol: "#ffc98a", sunI: 4.0, sky: "#e8c0b8", ground: "#8a6a60", hemiI: 0.5,
    bias: -0.0006, normalBias: 0.028,
  },
  night: {
    az: 118, el: 40,
    lit: [0.74, 0.8, 1.2], shade: [0.42, 0.42, 0.72], lift: [0.035, 0.045, 0.11], lambert: 0.3, sideK: 0.86, term: 0.2,
    charTint: [0.84, 0.86, 1.0], charShade: 0.88, charGrad: 0.08, bodyGrad: 0.22, sideTint: [0.84, 0.84, 1.0],
    blob: [0.6, 0.6, 0.8], actorShadow: false,
    top: "#16204e", hor: "#3b4a8e", skyCurve: [0.0, 0.5, 0.6], fog: "#2c3470", fogNear: 30, fogFar: 120, sunDisc: "#000000",
    sunCol: "#b8c8ff", sunI: 2.0, sky: "#8899dd", ground: "#303050", hemiI: 0.4,
    bias: -0.0004, normalBias: 0.018,
  },
  room: {
    az: 122, el: 42,
    lit: [1.34, 1.27, 1.14], shade: [0.7, 0.62, 0.72], lift: [0.035, 0.028, 0.045], lambert: 0.3, sideK: 0.87, term: 0.2,
    charTint: [1.0, 0.96, 0.92], charShade: 0.92, charGrad: 0.055, bodyGrad: 0.16, sideTint: [0.95, 0.91, 0.96],
    blob: [0.62, 0.58, 0.58], actorShadow: false,
    top: "#f4cf9a", hor: "#f4cf9a", skyCurve: [0.0, 0.5, 0.6], fog: "#f4cf9a", fogNear: 30, fogFar: 120, sunDisc: "#000000",
    sunCol: "#fff0d6", sunI: 2.6, sky: "#fff0d8", ground: "#a07a60", hemiI: 0.55,
    bias: -0.0003, normalBias: 0.016,
  },
  gold: {
    az: 122, el: 48,
    lit: [1.42, 1.18, 0.92], shade: [0.46, 0.42, 0.76], lift: [0.035, 0.035, 0.1], lambert: 0.3, sideK: 0.86, term: 0.2,
    charTint: [1.0, 0.92, 0.83], charShade: 0.9, charGrad: 0.09, bodyGrad: 0.2, sideTint: [0.87, 0.83, 1.0],
    blob: [0.62, 0.58, 0.7], actorShadow: false,
    top: "#171a46", hor: "#6a55b8", skyCurve: [0.0, 0.5, 0.6], fog: "#2c2e6e", fogNear: 20, fogFar: 80, sunDisc: "#000000",
    sunCol: "#ffd49a", sunI: 2.6, sky: "#a0a0e0", ground: "#403860", hemiI: 0.45,
    bias: -0.0003, normalBias: 0.016,
  },
};

/** world-only look per light (sky stops by elevation in degrees, river colours, cloud palette). All colours are
 *  ON-SCREEN targets under the current PBR-Neutral tone map; world.ts pre-inverts the tone map (shade.ts untone). */
export type WorldLook = {
  sky: { c: string[]; e: number[] };                         // 5 stops: c[i] at elevation e[i] (deg), smoothstep between
  water: { near: string; mid: string; far: string; crest: string; trough: string; glint: string; shade: C3 };
  bounce: C3;                                                 // shade.ts uBounce: albedo x bounce on shaded faces turned to the lens
  sat: number;                                                // shade.ts uSat: world albedo saturation (1 = as painted)
  cloud: { lit: string; mid: string; shade: string };
};
export const LOOK: Record<"day" | "golden", WorldLook> = {
  day: {
    // depth.md 2.2: horizon #9fb6e6 just above the skyline, upper sky #5e93d9 at ~20 deg (grade: frame top #5997e2)
    sky: { c: ["#b8d0ec", "#9cbfea", "#6a9fe0", "#4f8cdb", "#3373cc"], e: [0, 3, 8, 16, 40] },
    water: { near: "#22a7b6", mid: "#167fb2", far: "#1a5596", crest: "#7ddfe8", trough: "#0e4a80", glint: "#ffffff", shade: [0.5, 0.56, 0.72] },
    cloud: { lit: "#fbf8f1", mid: "#e1e5f3", shade: "#c3cbe9" },
    bounce: [0, 0, 0],
    sat: 1.08,
  },
  golden: {
    // sunset, not dusk: #ffd08a horizon, peach/orange through ~10 deg, warm rose at 20, muted warm mauve only near the top
    // (the golden grade adds ~+11/255 blue to shadows/mids, so these lean warm)
    sky: { c: ["#ffc47c", "#f7ae78", "#e8967c", "#c4848e", "#8a6f8a"], e: [0, 4, 10, 20, 40] },
    water: { near: "#1e3a6e", mid: "#355f96", far: "#d4a48e", crest: "#d9a088", trough: "#16294f", glint: "#ffe2b0", shade: [0.42, 0.46, 0.72] },
    cloud: { lit: "#ffd2a8", mid: "#f2a08f", shade: "#a98fc4" },
    bounce: [0.04, 0.02, 0.0],
    sat: 1.1,
  },
};
