# Silky Studio

An editor for videos that are written as code (built on [Remotion](https://www.remotion.dev)). Watch a video play without
rendering it, place and adjust every sound on a timeline, then render once at the end.

- **Live videos:** a folder in `live/` appears in the editor by itself and plays straight from its code.
- **Sound:** every sound is its own clip: move it, set volume, speed and left / right, mute, group, replace.
- **Screen-style videos:** windows on a board with a 3D camera, a frame editor and a graph editor.
- **Render:** from the editor, with test frames, part renders and a list of finished files.

**Installing it as an app (Windows or Mac), for a person or an AI assistant: follow [INSTALL.md](INSTALL.md).**

On a Mac, skip the next three parts and follow [On a Mac](#on-a-mac).

## Requirements (Windows)
| Program | Version it was built with |
|---|---|
| [Node.js](https://nodejs.org) | 22 |
| [Python](https://www.python.org) (tick "Add Python to PATH") | 3.12 |
| [FFmpeg](https://ffmpeg.org/download.html), added to PATH | 8 |
| [Google Chrome](https://www.google.com/chrome) | recent |
| [Git](https://git-scm.com) (or use "Download ZIP") | recent |

## Install (Windows)
```
git clone <address of this repository> silky-studio
cd silky-studio
npm install
python -m pip install -r libraries/python-requirements.txt
```

## Start (Windows)
```
npm run editor
```
Then open http://127.0.0.1:5180. Or double-click `app\Silky Studio.vbs`: Silky Studio opens in its own window and shuts
down when you close it. For a desktop icon, make a shortcut to that file and give it the icon `app\silky.ico`.

## On a Mac

### 1. Programs
Install [Homebrew](https://brew.sh) and [Google Chrome](https://www.google.com/chrome), then in Terminal:
```
brew install git node@22 ffmpeg uv
```

### 2. Silky Studio and its libraries
```
git clone <address of this repository> silky-studio
cd silky-studio
export PATH="$(brew --prefix node@22)/bin:$PATH"
npm install
uv venv --managed-python --python 3.12 --seed .venv
.venv/bin/python -m pip install -r libraries/python-requirements.txt
```
The Python libraries go into `.venv` inside the project. Silky Studio finds them there by itself. `uv` gives the project
its own complete Python 3.12. (Homebrew's `python@3.12` could not create this environment on a Mac with macOS 26.2.)

### 3. Start
**Best: make the Dock app.** Run this once in the project folder (macOS 14 or newer; nothing is downloaded):
```
app/mac/build.sh
```
It makes `~/Applications/Silky Studio.app`. Click it to start without a Terminal window; click again to bring the open
window forward. Right-click its Dock icon and choose **Options > Keep in Dock**. Run the script again if you move the
project folder.

**Or without the app:** double-click `app/Silky Studio.command`. A Terminal window opens, and Silky Studio opens in its
own window. Closing that window stops it. (Running it a second time opens a second window.)

Without the launcher: run `export PATH="$(brew --prefix node@22)/bin:$PATH"`, then `npm run editor`, and open
http://127.0.0.1:5180.

### If something differs
- **Used "Download ZIP" instead of `git clone`:** macOS may refuse to open the launcher. Open System Settings,
  Privacy & Security, and choose **Open Anyway**. If it says you have no permission, run
  `chmod +x "app/Silky Studio.command"`.
- **A guide says `python`:** use `.venv/bin/python` in the project folder (from `live/<video>/`: `../../.venv/bin/python`).
- **Text looks different:** the videos ask for Segoe UI, a Windows font. A Mac uses Arial or its own system font.
- **Keys:** where the editor says Ctrl, Cmd works too.

## First look
The first start opens a short example, a 9 second cartoon test. Press Space to play it. Its sounds, and the starter
sounds in the list, are made by code and free to use. Add your own with **My sounds → Import** or **Browse**.

## Make your own video
See [live/README.md](live/README.md). A new video is written as code; the editor is for watching, sound and rendering.

## Good to know
- A newly opened editor window shows the live video that was built or changed since you last picked a project yourself;
  otherwise it shows the one you had open. A reload never switches.
- Built on Windows. Also works on a Mac (tried on one Apple-chip Mac with macOS 26; Intel Macs have not been tried).
  Linux has not been tried.
- **A Mac renders live videos with one tab.** With two, some single frames came out broken (the top of the picture
  repeated down the screen); with one tab a test render had none. If you ever see it, delete the folder
  `out/_live_cache` (otherwise the same picture is used again) and render once more. The other video kinds were not
  tested for this, so watch a finished file before you use it.
- Your projects are saved in `editor/data/` and your files in `public/`; both stay on your computer (git ignores them).
- Some video code in `src/` belongs to the author's own tutorial; its recordings and voice are not included.
- Optional "Smart regroup" needs an extra tool, see [libraries/README.md](libraries/README.md).

## Help make it better
Silky Studio is open source and welcomes help: bug reports, ideas, fixes, testing on Windows, Intel Macs or Linux.
Start with [CONTRIBUTING.md](CONTRIBUTING.md); the "Help wanted" list there has good first jobs.

## Licences
Silky Studio's own code is under the [MIT licence](LICENSE): use it, change it and share it, also in paid work.

It is built on Remotion, which is **not** covered by that licence and has its own: free for individuals and companies
with up to 3 employees, bigger companies need a paid company licence. Everyone who uses this project has to follow it:
https://www.remotion.dev/license
