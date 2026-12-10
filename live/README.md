# Live videos: Silky Studio plays them straight from their code, no render needed

A **live video** is one folder here. Silky Studio finds it by itself (Home page) and creates the project `live-<id>` once.

```
live/<id>/video.tsx    default export = the picture (a Remotion component)
live/<id>/design.py    sound design + scene list; writes video.json
live/<id>/video.json   GENERATED: size, length, sounds (never edit by hand)
public/live/<id>/      this video's files (images, sounds, voice)
live/_*/               shared code (not videos); _toon = the cartoon-3D engine
```

## Make a new one
1. `design.py`: `Video(id, title, duration)`, then `scene`, `caption`, `sfx(id, t, name, ...)`, `voice`, `music`, `save()`
   (see `tools/live_build.py` and `sample-cartoon/design.py`). Run it: `python design.py`.
2. `video.tsx`: import `./video.json` and time the picture from it. Cartoon 3D: `ToonStage` + `timeline()` + `buildSet(id)`
   (see `sample-cartoon/video.tsx`). Any other Remotion picture works too.
3. Open the Silky Studio Home page: the new project is there.

## Rules
- **Every sound has something to see at the same moment** (a typing sound needs letters appearing: read the key times
  from `video.json`). Check consecutive frames before showing it.
- Give every sound an **id that stays the same** between runs of `design.py`: the editor matches by id. What the user
  changed in Silky Studio is kept; untouched things follow the new design; deleted clips stay deleted.
- The picture is timed from `video.json`. Moving a sound **in the editor** moves only the sound, not the picture.
- Sounds from the user's pack only; the user's starred sounds first (`tools/starred.py` of the video-sound-design skill).
- Use only files under `public/live/<id>/` or `public/live/_*/` (the render copies just those).

## Watch, then render
- Preview: while it plays it is drawn fast (fewer pixels, lighter shadows and glow). When it stands still, the frame is drawn
  again like the render (4K, fitted to the preview box) and shown after a moment: "Sharp picture" above the video.
- Render… in Silky Studio makes the final file: silent picture (cached, `out/_live_cache/`) + the sound as set in the
  editor. If only sounds changed, the cached picture is used again.
- Without the editor: `node editor/render_live.mjs video|still <id> <out>`.
