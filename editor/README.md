# Silky Studio (editor)

A Premiere / DaVinci / After Effects-inspired editor for the faceless "silky" tutorial videos, built on Remotion's Player.

Start:  `npm run editor`  (in the project folder)  ->  http://127.0.0.1:5180/
Remotion Studio (the original) still works:  `npm start`  ->  http://localhost:3010/Pilot3

## What it does
- **Project file** (`editor/data/project.json`, autosaved): windows, camera moves, music, voice and every sound clip. The video (`Pilot3Data` in `src/v3/Pilot3.tsx`) reads it, so the editor preview = the render.
- **Timeline**: Camera / Windows / Voice (waveform) / Music (waveform + level zones) / four sound lanes. Drag clips, drag edges of camera moves, snap to spoken words, zoom (Ctrl+wheel), mute per track, undo/redo (Ctrl+Z / Y), duplicate (Ctrl+D), delete.
- **Sounds panel**: your curated pack sounds; listen, drag onto the timeline or press +. Select a clip -> "Swap for another take". "All takes" shows every alternative.
- **3D view**: orbit (drag), pan (Shift+drag), zoom (wheel), presets (Overview / Tilt / From above / Side). "Key camera here" adds a camera glide that ends in that view.
- **Board map**: drag windows around (snap 50 px); the blue frame is the live camera view. Depth (z) per window in the inspector.
- **Export audio**: mixes voice + music + clips (python, -14 LUFS) to `out/silky_mix.wav`. **Render**: quick draft (half size) or full quality -> `out/silky_final.mp4` (picture rendered muted, then the mix is added).

## Files
`src/v3/project.ts` (types), `src/v3/cam.ts` (camera from data), `src/v3/defaultProject.ts` + `defaultAudio.json` (the pilot as data), `public/sfx/` (sound library, built by a helper script of the owner's sound design skill), `editor/src/*` (the app), `editor/vite.config.ts` (also the small local API), `editor/export_mix.py`.

## Limits (v0.1)
Captions, Remo's choreography, tracker and the click pop are still scripted in `Pilot3.tsx` (not yet editable in the UI). Orbit angles are not keyframed (only position + zoom). The browser preview approximates motion blur; the render uses the real one. Volume in the browser is capped at 1, so project gains are x0.4 and the exporter re-normalises.
