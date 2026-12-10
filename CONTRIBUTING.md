# Helping with Silky Studio

Thank you for wanting to help. Bug reports, ideas, tests on other computers, fixes and clearer docs are all welcome.
You do not have to be an expert: a clear bug report helps as much as code.

## Ways to help
- **Report a bug:** [open an issue](https://github.com/KINGSTAR-OMEGA/silky-studio/issues/new/choose) and pick "Bug report". Say what you did, what happened and
  which system you use. The log helps a lot (where it is: see the form).
- **Suggest an idea:** open an issue and pick "Idea".
- **Test on another computer:** Windows, an Intel Mac or Linux have not been tried much yet. See [Help wanted](#help-wanted).
- **Fix or add something:** send a pull request (below). For a big change, open an issue first so we can agree on
  the way before you spend time on it.

## Set it up
Follow [INSTALL.md](INSTALL.md) for your system, then start the editor without the app:
```
npm run editor
```
and open http://127.0.0.1:5180.

**Trying changes without touching your own projects:** start a second editor on another port with its own folders.
```bash
SILKY_DATA=/tmp/silky-test/data SILKY_OUT=/tmp/silky-test/out SILKY_USERLIB=/tmp/silky-test/userlib \
  npm run editor -- --port 5391 --strictPort
```
(On Windows, set the same variables in PowerShell with `$env:SILKY_DATA = "..."` and so on.)

## Checks before you send a change
Every pull request is checked by GitHub on a Mac and on Windows: it installs everything, starts the editor and checks
the code. You can run the same checks yourself first:
```
npx tsc -p tsconfig.json --noEmit
npx tsc -p editor/tsconfig.json --noEmit
```
The second one needs `src/live/registry.gen.ts`, which the editor writes when it starts: start the editor once first.
Then start Silky Studio, open the sample video, press play, and if your change touches rendering, render a Test frame
and a Draft.

## Sending a pull request
1. Fork the repository (the **Fork** button on GitHub) and clone your fork.
2. Make a branch for your change: `git checkout -b fix-render-progress`.
3. Change, test, commit. Keep one topic per pull request; small ones are reviewed faster.
4. Push the branch to your fork and open a pull request to `main`. The form asks what you changed and how you tested it.
5. The automatic check runs. If it shows a red cross, open it to see why, fix it and push again.

The maintainer reads every pull request, may ask for changes, and merges it when it is ready.

## House rules
- **Never commit videos, media or projects.** `editor/data/`, `out/` and your files in `public/` stay on your computer
  (git already ignores them). Only the example video and the code-made starter sounds are in the repository.
- **Keep each file's line endings.** Git stores files exactly as they are (`.gitattributes` says `* -text`). Many code
  files use Windows line endings (CRLF), the docs use LF. If your editor changes them, the whole file shows as changed.
  Check with `git diff --stat` against `git diff --ignore-cr-at-eol --stat`: the two must show the same numbers.
- **Windows and Mac both.** Build paths with `path.join`, never write a fixed folder like `C:\...` or `/Users/...`,
  and start programs with `windowsHide: true`.
- **A render makes only what the person chose.** No extra files, copies or sizes they did not ask for.
- **New libraries:** say in the pull request why it is needed and what its licence is.
- **Style:** match the code around your change. Comments say *why*, in plain words.
- **Using an AI assistant is fine.** [AGENTS.md](AGENTS.md) has notes for it. You are responsible for what you send:
  run it and test it before you open the pull request.

## Help wanted
Good first jobs. Comment on an issue (or open one) before you start, so two people do not do the same work.
- **Windows:** follow [INSTALL.md](INSTALL.md) on a Windows PC and report each check. The Windows shortcut steps have
  never been run.
- **Intel Mac:** install and render the sample video; report what happens.
- **Linux:** the editor may already run with `npm run editor`; a launcher script and install steps are missing.
- **Starter sounds:** more short sounds made by code, in `tools/starter_sounds/`, free for anyone to use.
- **Docs:** anything in the README or INSTALL.md that confused you is worth a fix.

## Licence of your work
Silky Studio is under the [MIT licence](LICENSE). By sending a pull request you agree that your work is shared under
the same licence. Silky Studio is built on Remotion, which has [its own licence](https://www.remotion.dev/license).

## Be kind
Everyone here follows the [code of conduct](CODE_OF_CONDUCT.md).
