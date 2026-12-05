# Libraries used by this project

The libraries themselves are **not** stored here (they are large and can be downloaded again). This folder only lists them.

## Get them back
```
npm install
pip install -r libraries/python-requirements.txt
```
Optional sound grouping, in its own Python 3.10 environment:
```
pip install -r libraries/python-requirements-sound-grouping.txt
```

## Programs needed on the computer (versions on the computer this was built on)
| Program | Version | Used for |
|---|---|---|
| Node.js | 22.12.0 | runs Silky Studio and the renderer |
| npm | 11.0.0 | installs the JavaScript libraries |
| Python | 3.12.6 | sound tools |
| FFmpeg (with ffprobe) | 8.0.1 (gyan.dev full build) | joins picture and sound |
| Google Chrome | 158.0.8127.89 | draws the video frames |
| Windows 11 with PowerShell | - | desktop launcher and "open folder" (Windows only) |

On a Mac, PowerShell is not needed. The steps are in [../README.md](../README.md#on-a-mac); there it was tried with Node
22.22.2, Python 3.12.12, FFmpeg 8.1 and Chrome 158.

## JavaScript libraries (chosen by us)
| Library | Version | What it does | When | Licence |
|---|---|---|---|---|
| `@remotion/cli` | 4.0.290 | Remotion's command tool and studio | used to run | Remotion's own licence (see below) |
| `@remotion/motion-blur` | 4.0.290 | motion blur | used to run | MIT |
| `react` | 19.0.0 | the screen building blocks | used to run | MIT |
| `react-dom` | 19.0.0 | puts React on the web page | used to run | MIT |
| `remotion` | 4.0.290 | draws videos from code | used to run | Remotion's own licence (see below) |
| `three` | 0.175.0 | 3D graphics | used to run | MIT |
| `@remotion/three` | 4.0.290 | 3D scenes inside Remotion | used to run | MIT |
| `@react-three/fiber` | 9.1.2 | 3D graphics written as React | used to run | MIT |
| `@react-three/postprocessing` | 3.0.4 | 3D picture effects (React) | used to run | MIT |
| `postprocessing` | 6.37.2 | 3D picture effects (glow, blur, colour) | used to run | Zlib |
| `@types/react` | 19.0.0 | code hints for React | used while building | MIT |
| `@types/react-dom` | 19.0.0 | code hints for React DOM | used while building | MIT |
| `@vitejs/plugin-react` | 4.3.4 | React support for Vite | used while building | MIT |
| `typescript` | 5.7.2 | checks the code | used while building | Apache-2.0 |
| `vite` | 5.4.11 | runs the Silky Studio page | used while building | MIT |
| `@types/three` | 0.175.0 | code hints for three | used while building | MIT |

These bring in more packages by themselves: all 245 installed packages are in [all-node-packages.txt](all-node-packages.txt); exact versions are locked in `package-lock.json`.

## Python libraries
| Library | Version | Licence |
|---|---|---|
| pillow | 12.1.1 | MIT-CMU |
| numpy | 2.3.5 | BSD-3-Clause |
| scipy | 1.16.3 | BSD-3-Clause |
| scikit-learn | 1.8.0 | BSD-3-Clause |
| soundfile | 0.14.0 | BSD-3-Clause |

Optional sound grouping: earshot 1.0.0 (MIT, https://github.com/Leonxlnx/earshot), torch 2.14.1, transformers 5.20.2, librosa 0.11.0.
It uses a CLAP sound model, which is not part of this project.

## Remotion licence (important)
Remotion is not a normal open-source licence. It is free for individuals, non-profits and companies with up to 3 employees;
bigger companies need a paid company licence. Selling or relicensing your own changed copy of Remotion is not allowed.
Anyone who uses this project has to follow it: https://www.remotion.dev/license

## Not libraries, and not included
- Sound effects: they come from the owner's own sound effects pack; they are not part of the code.
- Some tools read helper files kept outside this folder (a sound design skill with its signature sounds and starred-sound list).
