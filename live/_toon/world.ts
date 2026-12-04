// One three.js world for a cartoon-3D video: sets are built lazily, the cast is placed per frame as lit billboard cards.
// update(id, f, camera) poses everything for scene `id` at frame f. The film supplies its timeline and its sets.
import * as THREE from "three";
import { V } from "./build";
import { LIGHTS } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx } from "./castlib";
import type { ShotDef, Timeline } from "./base";
import type { SetInst, Textures, PersonSpec, FxSpec, Ctx } from "./types";

export type Film = { time: Timeline; buildSet: (id: number, tx: Textures) => SetInst; textures?: string[] };
/** how heavy the picture is drawn: FULL is the render; LITE is only for the small editor preview (same picture, fewer texels) */
export type Quality = { cards: number; shadow: number; bloomH: number; bloomLevels: number; msaa: number };
export const FULL: Quality = { cards: 1, shadow: 4096, bloomH: 1920, bloomLevels: 6, msaa: 4 };
export const qualityFor = (dpr: number | undefined): Quality => (dpr === undefined || dpr >= 0.75 ? FULL
  : { cards: Math.max(0.35, Math.min(1, dpr * 1.15)), shadow: 2048, bloomH: 960, bloomLevels: 5, msaa: 2 });

/** card canvas size by apparent distance: [width, height, pen scale] */
const TIER = (d: number): [number, number, number] => (d < 3.4 ? [1440, 2400, 2.4] : d < 6.6 ? [1080, 1800, 1.8] : [600, 1000, 1.0]);

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = []; private fxs: Fx[] = [];
  private sets = new Map<number, SetInst>();
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private fog = new THREE.Fog("#000000", 10, 100);
  private bg = new THREE.Color();
  private sunCache = new Map<number, THREE.Vector3>();

  constructor(private film: Film, private tx: Textures, private q: Quality = FULL) {
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 0.5);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(q.shadow, q.shadow);
    this.root.add(this.hemi, this.sun, this.sun.target);
  }

  /** the sun is camera-relative and frozen per shot (az: 0 = ahead = backlight, +90 = screen right, 180 = behind camera) */
  private shotSun(id: number, s: ShotDef) {
    let v = this.sunCache.get(id);
    if (v) return v;
    const L = LIGHTS[s.light];
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = this.film.time.camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(s.sunAz ?? L.az), el = THREE.MathUtils.degToRad(s.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const s = this.film.time.shots[id - 1], L = LIGHTS[s.light];
    let inst = this.sets.get(id);
    if (!inst) {
      inst = this.film.buildSet(id, this.tx);
      inst.g.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).receiveShadow = true; });
      this.sets.set(id, inst); this.root.add(inst.g);
    }
    for (const [k, v] of this.sets) v.g.visible = k === id;

    const c = this.film.time.camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 200; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);

    const sunDir = this.shotSun(id, s);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const R = THREE.MathUtils.clamp(dist * 1.2 + 2.0, 4.5, s.light === "golden" ? 11 : 8);
    this.sun.position.copy(focus).addScaledVector(sunDir, 30); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 6; sc.far = 70; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(0, 0, 0); TONE.uSat.value = 1.06;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    untone(L.fog, this.bg); scene.fog = this.fog; scene.background = this.bg;

    // ---------------- pose the set and collect the cast ----------------
    const people: PersonSpec[] = [], fxp: FxSpec[] = [];
    const fps = this.film.time.fps;
    const ctx: Ctx = { t: (f - s.a) / fps, R: f / fps, f, cam, person: (p) => people.push(p), fx: (p) => fxp.push(p) };
    inst.update(ctx);

    const used: Actor[] = [];
    people.forEach((p, i) => {
      const a = this.actor(i), k = p.scale ?? 1;
      const d = cam.position.distanceTo(V(p.x, p.y + 1.2, p.z)) / k, [w, h, pk] = TIER(d);
      const c2 = this.q.cards;
      a.r = this.pool.req(p.key, Math.round(w * c2), Math.round(h * c2), pk * c2, p.draw);
      a.mesh.visible = true; a.mesh.position.set(p.x, p.y, p.z); a.mesh.scale.setScalar(k);
      const yaw = p.rz || p.front ? 0 : Math.atan2(cam.position.x - p.x, cam.position.z - p.z);
      a.mesh.rotation.set(0, yaw, p.rz ?? 0);
      a.mesh.castShadow = L.actorShadow && p.shadow !== false;
      used.push(a);
    });
    for (let i = people.length; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    const fused: Fx[] = [];
    fxp.forEach((p, i) => {
      const e = this.fx(i);
      e.r = this.pool.req(p.key, p.w, p.h, 1, p.draw);
      e.use(!!p.soft); e.mesh.visible = true; e.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e.mesh.rotation.set(-Math.PI / 2, 0, p.rz ?? 0); else { e.mesh.quaternion.copy(cam.quaternion); e.mesh.rotateZ(p.rz ?? 0); }
      e.mesh.scale.set(p.sw, p.sh, 1);
      fused.push(e);
    });
    for (let i = fxp.length; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e of fused) { e.bind(); if (e.mesh.material === e.soft) e.mesh.renderOrder = 8; }
    return focus;
  }
}
