# Install Silky Studio as an app (Windows and Mac)

For a person or an AI assistant. Do the part for your system, top to bottom, and run every check.
What was tried and what was not is listed at the end.

## Rules for an AI assistant
- Find out the system first (`uname` prints `Darwin` on a Mac; on Windows use PowerShell) and follow only that part.
- Ask the person before installing programs or libraries: say what, from where, and roughly how big.
- Passwords and sign-ins (GitHub, Homebrew, system prompts) are typed by the person. Never ask for them in chat.
- Never delete or overwrite `editor/data/` (their projects) or their files in `public/`.
- Do not commit or push their videos or media.
- A step is done only when its check passes. If a check fails, show the real output.

## Get the code (both systems)
The repository may be private. The person must be signed in to GitHub on this computer with an account that may read it.
```
git clone https://github.com/KINGSTAR-OMEGA/silky-studio.git
cd silky-studio
```
Put the folder where it will stay. The app or shortcut you make below remembers that place.

---

## Mac (macOS 14 or newer)

### 1. Programs
- [Google Chrome](https://www.google.com/chrome)
- [Homebrew](https://brew.sh) (its installer asks for the person's password; it also installs Apple's command line tools)

```bash
brew install git node@22 ffmpeg uv
```
Check that the Swift compiler is there (it builds the app). If this prints nothing, run `xcode-select --install`
and let the person click **Install**.
```bash
command -v swiftc
```

### 2. Libraries (inside the project folder)
```bash
export PATH="$(brew --prefix node@22)/bin:$PATH"
npm install
uv venv --managed-python --python 3.12 --seed .venv
.venv/bin/python -m pip install -r libraries/python-requirements.txt
```
Check: this must print `server up` (it starts the editor, tests it and stops it).
```bash
"app/Silky Studio.command" --test
```

### 3. Make the app
```bash
app/mac/build.sh
```
Check: it prints `Built: .../Applications/Silky Studio.app`. Nothing is downloaded in this step.

### 4. Open it
```bash
open "$HOME/Applications/Silky Studio.app"
```
Check (after a few seconds): this prints `{"open":1}`, which means one editor window is open.
```bash
curl -s http://127.0.0.1:5180/api/pages
```
Then the person right-clicks the Silky Studio icon in the Dock and chooses **Options → Keep in Dock**.

**How the app behaves:** a click starts the studio without a Terminal window. A second click brings the same window
forward. Quit (from the Dock) or closing the studio window stops it. A Chrome icon also shows while the window is open.

**If something is wrong**
- Logs: `~/Library/Logs/SilkyStudio/server.log` and `app.log`.
- You moved the project folder: run `app/mac/build.sh` again.
- macOS asks to let Silky Studio read a folder: that is for the person to allow or refuse.
- You used "Download ZIP": see [README, If something differs](README.md#if-something-differs).

---

## Windows

### 1. Programs
| Program | Version |
|---|---|
| [Node.js](https://nodejs.org) | 22 |
| [Python](https://www.python.org) (tick **Add Python to PATH**) | 3.12 |
| [FFmpeg](https://ffmpeg.org/download.html), added to PATH | 8 |
| [Google Chrome](https://www.google.com/chrome) | recent |
| [Git](https://git-scm.com) | recent |

Check in a **new** PowerShell window: each line must print a version.
```powershell
node --version
python --version
ffmpeg -version
git --version
```

### 2. Libraries (inside the project folder)
```powershell
npm install
python -m pip install -r libraries/python-requirements.txt
```
Check: this must print `server up`, then `server stopped`.
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File app\launch.ps1 -Test
```

### 3. Make the app shortcuts
Run this in PowerShell **inside the project folder**. It puts "Silky Studio" with its icon on the Desktop and in the
Start menu.
```powershell
$project = (Get-Location).Path
$shell = New-Object -ComObject WScript.Shell
foreach ($folder in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
  $link = $shell.CreateShortcut((Join-Path $folder 'Silky Studio.lnk'))
  $link.TargetPath = "$env:SystemRoot\System32\wscript.exe"
  $link.Arguments = "`"$project\app\Silky Studio.vbs`""
  $link.WorkingDirectory = $project
  $link.IconLocation = "$project\app\silky.ico"
  $link.Save()
}
```
Then the person finds **Silky Studio** in the Start menu, right-clicks it and chooses **Pin to taskbar** or
**Pin to Start**.

Check: open the shortcut. The studio appears in its own window with no black console window. Closing the window
stops it.

**If something is wrong**
- Log: `%LOCALAPPDATA%\SilkyStudio\server.log`.
- Nothing happens on a click: Windows may have VBScript turned off. Set the shortcut's target to
  `powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "<project>\app\launch.ps1"`.
- You moved the project folder: run step 3 again.

---

## Start without an app (both systems)
```
npm run editor
```
Then open http://127.0.0.1:5180. On a Mac first run `export PATH="$(brew --prefix node@22)/bin:$PATH"`.

## What was tried
- **Mac:** the app was built and used on one Apple-chip Mac with macOS 27: start, second click, Quit, and a click while
  the studio was already running (closing the window with its red button was not tried with the app). Intel Macs: not
  tried.
- **Mac, fresh clone (2026-12-10):** on the same Mac, a new clone from GitHub went through steps 2 and 3 with no errors:
  the libraries (`npm ci`, `uv venv`, pip), the `--test` check, the editor with the sample video open (no errors in the
  page), the sharp picture on pause, a Full quality render (1080 × 1920, 264 frames, AAC sound) and `app/mac/build.sh`
  into a test folder. That built app was not opened.
- **Windows:** the editor and its launcher come from a Windows computer. The shortcut commands in step 3 and the checks
  written here have **not** been run on Windows.
- **Linux:** not tried.
