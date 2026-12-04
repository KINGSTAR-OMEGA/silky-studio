// The picture of a cartoon-3D video: one ThreeCanvas per visible scene (two during a cross-fade) with the post chain of the
// cartoon reels: ink lines -> lens blur -> bloom + neutral tone map + grade, MSAA 4. Text layers go on top as HTML children.
import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, Freeze, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { World, qualityFor, type Film, type Quality } from "./world";
import { InkPass, noInkFallback } from "./ink";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "./grade";
import { useLiveDpr } from "../../src/live/runtime";
import type { Textures } from "./types";

const useTextures = (files: string[]) => {
  const [tx, setTx] = useState<Textures | null>(files.length ? null : {});
  const [h] = useState(() => delayRender("cartoon textures", { timeoutInMilliseconds: 120000 }));
  const key = files.join("|");
  useEffect(() => {
    if (!files.length) return;
    const L = new THREE.TextureLoader();
    Promise.all(files.map((n) => L.loadAsync(staticFile(n)))).then((list) => {
      const out: Textures = {};
      list.forEach((t, i) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; out[files[i].replace(/^.*\/|\.\w+$/g, "")] = t; });
      setTx(out);
    });
  }, [key]);
  useEffect(() => { if (tx) continueRender(h); }, [tx, h]);
  return tx;
};

/** the glow is always built on the same fixed size, so it looks alike at every output size */
const makeBloom = (q: Quality) => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: q.bloomLevels, radius: 0.6 });
  const mip = b.mipmapBlurPass, setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((q.bloomH * w) / Math.max(h, 1)), q.bloomH);
  return b;
};

const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();
const Inner: React.FC<{ film: Film; id: number; tx: Textures; q: Quality }> = ({ film, id, tx, q }) => {
  const f = useCurrentFrame();
  const { camera, scene, invalidate } = useThree();
  useLayoutEffect(() => { invalidate(); });   // preview only draws on demand (see frameloop below): ask after every new pose
  const world = useMemo(() => new World(film, tx, q), [film, tx, q]);
  const target = useMemo(() => new THREE.Vector3(), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(q),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
  }), [camera, scene, q]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={q.msaa}>
      <primitive object={fx.ink} dispose={null} />
      <primitive object={fx.lens.pre} dispose={null} />
      <primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  ), [fx, q]);
  const cam = camera as THREE.PerspectiveCamera;
  target.copy(world.update(id, f, cam, scene));
  noInkFallback(world.root);
  cam.getWorldDirection(fwd);
  fpt.copy(target);
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd));
  fx.lens.cInf = film.time.blurAt(f);
  gradeFor(fx.grade, film.time.shots[id - 1].light);
  return (<><primitive object={world.root} dispose={null} />{post}</>);
};

/** which canvases exist at frame f. RENDER: exactly the visible scenes. EDITOR PREVIEW: two canvases that stay alive and
 *  take turns; the idle one draws the coming scene once, ahead of time, so a scene change does not stall the playback. */
const slotsAt = (film: Film, f: number, preview: boolean) => {
  const vis = film.time.layersAt(f);
  if (!preview || film.time.shots.length < 2) return vis.map((l, i) => ({ key: i ? "over" : "base", id: l.id, alpha: l.alpha, idle: false, frame: f }));
  const newest = vis[vis.length - 1].id;
  return [0, 1].map((n) => {
    const on = vis.find((l) => l.id % 2 === n);
    if (on) return { key: "s" + n, id: on.id, alpha: on.alpha, idle: false, frame: f };
    const coming = film.time.shots[newest] ?? film.time.shots[newest - 2]; // shots[newest] is scene newest + 1
    return { key: "s" + n, id: coming.id, alpha: 0, idle: true, frame: coming.a };
  });
};

export const ToonStage: React.FC<{ film: Film; children?: React.ReactNode }> = ({ film, children }) => {
  const f = useCurrentFrame();
  const tx = useTextures(film.textures ?? []);
  const dpr = useLiveDpr(); // set only by the editor preview; a render leaves it out and draws at full quality
  const q = qualityFor(dpr); // one of FULL or a lite set; changes only when the preview size crosses a step
  const quality = useMemo(() => q, [q.cards, q.shadow, q.msaa]);
  return (
    <AbsoluteFill style={{ background: "#2c2346" }}>
      {tx ? slotsAt(film, f, dpr !== undefined).map((l) => (
        <AbsoluteFill key={l.key + quality.shadow} style={{ opacity: l.alpha, zIndex: l.id, visibility: l.idle ? "hidden" : "visible" }}>
          <Freeze frame={l.frame} active={l.idle}>
            <ThreeCanvas width={1080} height={1920} {...(dpr ? { dpr, frameloop: "demand" as const } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }} camera={{ fov: 40, near: 0.2, far: 200 }}>
              <Inner film={film} id={l.id} tx={tx} q={quality} />
            </ThreeCanvas>
          </Freeze>
        </AbsoluteFill>
      )) : null}
      <AbsoluteFill style={{ zIndex: 1000, pointerEvents: "none" }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
