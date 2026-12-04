import type * as THREE from "three";
import type { Pen } from "./toon";
export type PersonSpec = { key: string; draw: (p: Pen) => void; x: number; y: number; z: number; scale?: number; rz?: number; shadow?: boolean; front?: boolean };
export type FxSpec = { key: string; w: number; h: number; draw: (p: Pen) => void; x: number; y: number; z: number; sw: number; sh: number; soft?: boolean; flat?: boolean; rz?: number };
/** t = seconds since the scene started, R = seconds of the video, f = frame */
export type Ctx = { t: number; R: number; f: number; cam: THREE.PerspectiveCamera; person: (s: PersonSpec) => void; fx: (s: FxSpec) => void };
export type SetInst = { g: THREE.Group; update: (c: Ctx) => void };
export type Textures = Record<string, THREE.Texture>;
