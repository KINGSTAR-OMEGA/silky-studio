# Silky Studio

An editor for videos that are written as code (built on [Remotion](https://www.remotion.dev)). Watch a video play without
rendering it, place and adjust every sound on a timeline, then render once at the end.

- **Live videos:** a folder in `live/` appears in the editor by itself and plays straight from its code.
- **Sound:** every sound is its own clip: move it, set volume, speed and left / right, mute, group, replace.
- **Screen-style videos:** windows on a board with a 3D camera, a frame editor and a graph editor.
- **Render:** from the editor, with test frames, part renders and a list of finished files.

## Requirements (Windows)
| Program | Version it was built with |
|---|---|
| [Node.js](https://nodejs.org) | 22 |
| [Python](https://www.python.org) (tick "Add Python to PATH") | 3.12 |
| [FFmpeg](https://ffmpeg.org/download.html), added to PATH | 8 |
| [Google Chrome](https://www.google.com/chrome) | recent |
| [Git](https://git-scm.com) (or use "Download ZIP") | recent |

## Install
```
git clone <address of this repository> silky-studio
cd silky-studio
npm install
python -m pip install -r libraries/python-requirements.txt
```

## Start
```
npm run editor
```
Then open http://127.0.0.1:5180. Or double-click `app\Silky Studio.vbs`: Silky Studio opens in its own window and shuts
down when you close it. For a desktop icon, make a shortcut to that file and give it the icon `app\silky.ico`.

## First look
The first start opens a short example, a 9 second cartoon test. Press Space to play it. Its sounds, and the starter
sounds in the list, are made by code and free to use. Add your own with **My sounds → Import** or **Browse**.

## Make your own video
See [live/README.md](live/README.md). A new video is written as code; the editor is for watching, sound and rendering.

## Good to know
- Windows only so far. macOS and Linux have not been tried and some parts are written for Windows.
- Your projects are saved in `editor/data/` and your files in `public/`; both stay on your computer (git ignores them).
- Some video code in `src/` belongs to the author's own tutorial; its recordings and voice are not included.
- Optional "Smart regroup" needs an extra tool, see [libraries/README.md](libraries/README.md).

## Licences
Silky Studio is built on Remotion, which has its own licence: free for individuals and companies with up to 3 employees,
bigger companies need a paid company licence. Everyone who uses this project has to follow it:
https://www.remotion.dev/license

No licence has been chosen for Silky Studio's own code yet. Until there is one, all rights are reserved.
