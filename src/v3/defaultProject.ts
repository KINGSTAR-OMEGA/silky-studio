import { BOARD } from "./Pilot3";
import { DEFAULT_MOVE_SPECS, WIN } from "./cam";
import type { Project, SfxClip, WinSpec } from "./project";
import audio from "./defaultAudio.json";

/** the pilot as a project: windows from the board, camera from the move list, sounds from the signature mix */
export const DEFAULT_PROJECT: Project = {
  name: "Make a video with Claude - pilot",
  fps: 30,
  duration: 56,
  windows: BOARD.map((b): WinSpec => ({ key: b.key, title: b.title, label: b.label, x: WIN[b.key].x, y: WIN[b.key].y, z: b.z, appear: b.appear, light: b.light })),
  moves: DEFAULT_MOVE_SPECS.map((m) => ({ ...m })),
  audio: {
    voice: { src: "v3/voice_only.wav", gain: 0.4 },
    music: { src: "v3/music_placeholder.wav", gain: 0.4, zones: [[0, 5.2, -14], [5.2, 46.5, -30], [46.5, 56, -16]] },
    sfx: (audio as unknown as { sfx: SfxClip[] }).sfx,
  },
};
