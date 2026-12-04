// The small shared vocabulary of the cartoon-3D engine: types, easing curves and how scenes follow each other.
export const D0 = 0;
export type V3 = [number, number, number];
export type Light = "day" | "golden" | "night" | "room" | "gold";
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
export type ShotDef = { id: number; a: number; b: number; light: Light; sunAz?: number; sunEl?: number; name: string };

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * u * (u * (u * 6 - 15) + 10); };
export const ease = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
/** 0 -> 1 with a small overshoot, for things that pop in */
export const pop = (x: number) => { const u = clamp01(x); const c = 1.9; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const cam = (pos: V3, look: V3, fov = 38, roll = 0): Cam => ({ pos, look, fov, roll });

/** one scene: it starts at `at` seconds and runs until the next one */
export type SceneSpec = {
  at: number; name: string; light: Light; sunAz?: number; sunEl?: number;
  /** camera glides from -> to across the scene; lead = share of the move done as a quick ease-out burst at the start */
  from: Cam; to: Cam; lead?: number;
  /** blur-disc radius at infinity (px at 1080x1920) */
  blur?: number;
  /** cross-fade (frames) into this scene; 0 = hard cut */
  fade?: number;
};
export type Timeline = { fps: number; total: number; shots: ShotDef[]; camAt: (id: number, f: number) => Cam; layersAt: (f: number) => { id: number; alpha: number }[]; blurAt: (f: number) => number };

export function timeline(fps: number, duration: number, scenes: SceneSpec[]): Timeline {
  const total = Math.round(duration * fps);
  const shots: ShotDef[] = scenes.map((s, i) => ({ id: i + 1, a: i === 0 ? 0 : Math.round(s.at * fps), b: i === scenes.length - 1 ? total : Math.round(scenes[i + 1].at * fps), light: s.light, sunAz: s.sunAz, sunEl: s.sunEl, name: s.name }));
  const shotAt = (f: number) => shots.find((s) => f >= s.a && f < s.b) ?? shots[shots.length - 1];
  return {
    fps, total, shots,
    camAt: (id, f) => {
      const s = shots[id - 1], d = scenes[id - 1], lead = d.lead ?? 0.35;
      const u = clamp01((f - s.a) / Math.max(1, s.b - s.a - 1));
      const k = lead * ease((f - s.a) / 26) + (1 - lead) * (0.35 * u + 0.65 * smooth(u)); // quick settle, then a creep that never stops
      return { pos: lerp3(d.from.pos, d.to.pos, k), look: lerp3(d.from.look, d.to.look, k), fov: lerp(d.from.fov, d.to.fov, k), roll: lerp(d.from.roll, d.to.roll, k) };
    },
    layersAt: (f) => {
      for (const s of shots) {
        const x = scenes[s.id - 1].fade ?? 0;
        if (x && s.id > 1 && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
      }
      return [{ id: shotAt(f).id, alpha: 1 }];
    },
    blurAt: (f) => scenes[shotAt(f).id - 1].blur ?? 7,
  };
}
