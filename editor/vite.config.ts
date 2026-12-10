import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
// @ts-expect-error plain JavaScript module
import { liveDir, readDesign, sourceHash, syncLive } from "./live.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const pilot = path.resolve(here, "..");
// SILKY_DATA / SILKY_OUT / SILKY_USERLIB point a TEST server at copies, so trying features never touches the real projects, renders or sound list
const dataDir = process.env.SILKY_DATA ?? path.join(here, "data");
const outRoot = process.env.SILKY_OUT ?? path.join(pilot, "out");
/* the sound of every finished file: AAC 320k; where ffmpeg has Apple's own AAC encoder (a Mac) that one is used, it is cleaner */
let aacName = "";
const aacBest = () => ["-c:a", (aacName ||= /\saac_at\s/.test(spawnSync("ffmpeg", ["-hide_banner", "-encoders"], { encoding: "utf8", windowsHide: true }).stdout ?? "") ? "aac_at" : "aac"), "-b:a", "320k"];
const projectFile = path.join(dataDir, "project.json");   // the original project = id "main"
const projectsDir = path.join(dataDir, "projects");        // every other project: projects/<id>.json
const trashDir = path.join(dataDir, "trash");              // deleted projects are moved here, never erased
const workFile = path.join(dataDir, "_job_project.json");  // what audio export / render read, so they never overwrite a project file
const starsFile = path.join(dataDir, "stars.json");           // the user's STARRED sounds (favourites). Claude reads this file when it builds a video and prefers these sounds.
const thumbsDir = path.join(dataDir, "thumbs");            // Home page pictures: thumbs/<id>/<visual hash>/<0..7>.jpg (made by thumbs.mjs with Remotion stills)
const cleanId = (id: string) => (id || "main").replace(/[^a-zA-Z0-9_-]/g, "") || "main";
const pfile = (id: string) => (cleanId(id) === "main" ? projectFile : path.join(projectsDir, cleanId(id) + ".json"));
const allIds = () => ["main", ...(fs.existsSync(projectsDir) ? fs.readdirSync(projectsDir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)) : [])].filter((id) => fs.existsSync(pfile(id)));


const AUDIO_EXT = new Set([".wav", ".mp3", ".ogg", ".flac", ".m4a", ".aac", ".aif", ".aiff", ".opus", ".wma"]);
const MIME: Record<string, string> = { ".wav": "audio/wav", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".flac": "audio/flac", ".m4a": "audio/mp4", ".aac": "audio/aac", ".aif": "audio/aiff", ".aiff": "audio/aiff", ".opus": "audio/ogg" };
const userDir = process.env.SILKY_USERLIB ?? path.join(pilot, "public", "sfx", "user");
const userLibFile = path.join(userDir, "library.json");
const readUserLib = (): any[] => { try { return JSON.parse(fs.readFileSync(userLibFile, "utf8")); } catch { return []; } };
const isWin = process.platform === "win32";
/** an argument for a program started with `shell: isWin`: Windows needs the quotes, Mac / Linux gets the text as it is
 *  (without a shell the quote marks would become part of the file name) */
const arg = (s: string) => (isWin ? '"' + s.replace(/"/g, "") + '"' : s);
/** start a program with arguments: Windows through the shell (quoted), Mac / Linux directly */
const launch = (exe: string, args: string[]) =>
  isWin ? spawn([exe, ...args].map(arg).join(" "), { cwd: pilot, shell: true, windowsHide: true }) : spawn(exe, args, { cwd: pilot });
/** stop a program and everything it started */
const killTree = (pid: number) => {
  if (isWin) { spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true }); return; }
  const rows = (spawnSync("ps", ["-A", "-o", "pid=,ppid="], { encoding: "utf8" }).stdout ?? "").trim().split("\n").map((l) => l.trim().split(/\s+/).map(Number));
  const all = [pid];
  for (let i = 0; i < all.length; i++) for (const [p, parent] of rows) if (parent === all[i]) all.push(p);
  // force, like taskkill /F: the renderer catches the polite SIGTERM, closes only its browser and then retries the part
  for (const p of all) try { process.kill(p, "SIGKILL"); } catch { /* already gone */ } // parents first, so nothing is restarted
};
/** Mac: puts the FILE (not its name) on the clipboard, so Cmd+V pastes it into Finder, an upload page or a chat */
const MAC_COPY_FILE = 'ObjC.import("AppKit"); function run(argv) { const pb = $.NSPasteboard.generalPasteboard; pb.clearContents; return pb.writeObjects($([$.NSURL.fileURLWithPath(argv[0])])); }';
let pyCache: string | null = null;
/** Silky's own Python environment on a Mac: `.venv` inside the project (see README), or `silky_venv` two folders above it */
const VENV_PYS = [path.join(pilot, ".venv", "bin", "python3"), path.resolve(pilot, "..", "..", "silky_venv", "bin", "python3")];
/** a python that has numpy + scipy (the plain `python` on PATH can be the Windows Store stub) */
const pickPython = (): string => {
  if (pyCache) return pyCache;
  const cands = (isWin
    ? [process.env.SILKY_PYTHON, "python", String.raw`C:\Python311\python.exe`, path.join(os.homedir(), "AppData", "Local", "Programs", "Python", "Python312", "python.exe"), "py", "python3"]
    : [process.env.SILKY_PYTHON, ...VENV_PYS, "python3", "python"]).filter(Boolean) as string[];
  for (const c of cands) {
    try { if (spawnSync(c, ["-c", "import numpy, scipy"], { timeout: 20000 }).status === 0) return (pyCache = c); } catch { /* try the next */ }
  }
  return (pyCache = isWin ? "python" : "python3");
};
const analyze = (file: string, id: string, label: string, origin?: string) =>
  new Promise<any>((resolve, reject) => {
    const c = launch(pickPython(), [path.join(here, "analyze_sound.py"), file, userDir, id, label, ...(origin ? [origin] : [])]);
    c.on("error", (e) => reject(e));
    let out = "", err = "";
    c.stdout.on("data", (d) => (out += d)); c.stderr.on("data", (d) => (err += d));
    c.on("close", (code) => { if (code !== 0) return reject(new Error((err.slice(-400) || "analysis failed") + " (python: " + pickPython() + ", exit " + code + ")")); try { resolve(JSON.parse(out.trim().split(/\r?\n/).pop() as string)); } catch (e) { reject(e); } });
  });

const contentHash = (b: Buffer) => crypto.createHash("sha1").update(b).digest("hex");
/** analyse one outside sound and put it in My sounds; a file that fails leaves nothing behind */
const addSound = async (file: string, id: string, label: string, origin: string | undefined, hash: string) => {
  const wav = path.join(userDir, id + ".wav"), was = fs.existsSync(wav);
  try { const item = { ...(await analyze(file, id, label, origin)), hash }; addToUserLib(item); return item; }
  catch (e) { if (!was) fs.rmSync(wav, { force: true }); throw e; }
};

/** run a script, return the last stdout line parsed as json */
const runJson = (exe: string, args: string[]) =>
  new Promise<any>((resolve, reject) => {
    const c = launch(exe, args);
    let out = "", err = "";
    c.stdout.on("data", (d) => (out += d)); c.stderr.on("data", (d) => (err += d));
    c.on("error", reject);
    c.on("close", (code) => { if (code !== 0) return reject(new Error((err.slice(-500) || "failed") + " (exit " + code + ")")); try { resolve(JSON.parse(out.trim().split(/\r?\n/).pop() as string)); } catch (e) { reject(e); } });
  });
const EARSHOT_PY = process.env.SILKY_EARSHOT_PY ?? path.resolve(pilot, "..", "..", "earshot_venv", "Scripts", "python.exe");
/** the owner's sound effects pack, if it is on this computer (two folders above the project, or SILKY_PACK) */
const PACK_DIR = [process.env.SILKY_PACK, path.resolve(pilot, "..", "..", "Chrome downlaods", "The Ultimate Sound Effects Pack")].find((p) => p && fs.existsSync(p)) ?? "";
const bodyBuf = (req: any) => new Promise<Buffer>((res) => { const a: Buffer[] = []; req.on("data", (d: Buffer) => a.push(d)); req.on("end", () => res(Buffer.concat(a))); });
const addToUserLib = (item: any) => { fs.mkdirSync(userDir, { recursive: true }); const lib = readUserLib().filter((x) => x.id !== item.id); lib.push(item); fs.writeFileSync(userLibFile, JSON.stringify(lib, null, 1)); };

/* ---- the SHARP picture of a paused live video: one helper (render_live.mjs serve) stays open for the video being watched ---- */
const sharpDir = path.join(os.tmpdir(), "silky-sharp");
type SharpAsk = { rid: number; vid: string; key: string; frame: number; scale: number; w: number; h: number; out: string; done: (err: string) => void };
type SharpHelper = { child: ChildProcess; vid: string; key: string; busy: SharpAsk | null; waiting: SharpAsk | null };
const sharp: { helper: SharpHelper | null; rid: number } = { helper: null, rid: 0 };
/** close the helper politely (it closes its browser); force it if it does not leave */
const stopSharp = (why: string) => {
  const h = sharp.helper; if (!h) return;
  sharp.helper = null;
  for (const a of [h.busy, h.waiting]) a?.done(why);
  h.child.stdin?.end();
  const t = setTimeout(() => { if (h.child.exitCode === null && h.child.pid) killTree(h.child.pid); }, 8000);
  h.child.once("close", () => clearTimeout(t));
};
const feedSharp = (h: SharpHelper) => {
  if (h.busy || !h.waiting) return;
  h.busy = h.waiting; h.waiting = null;
  const { done: _done, vid: _vid, key: _key, ...q } = h.busy;
  h.child.stdin?.write(JSON.stringify(q) + "\n");
};
const startSharp = (vid: string, key: string): SharpHelper => {
  const child = spawn("node", [path.join(here, "render_live.mjs"), "serve", vid, "-"], { cwd: pilot, windowsHide: true });
  const h: SharpHelper = { child, vid, key, busy: null, waiting: null };
  let buf = "", tail = "";
  child.stdout!.on("data", (d) => {
    buf += d;
    const lines = buf.split("\n"); buf = lines.pop() ?? "";
    for (const l of lines) {
      if (!l.startsWith("@@SHARP ")) { tail = (tail + l + "\n").slice(-600); continue; }
      const m = JSON.parse(l.slice(8)) as { rid?: number; ok?: boolean; error?: string };
      if (h.busy && m.rid === h.busy.rid) { const a = h.busy; h.busy = null; a.done(m.ok ? "" : m.error ?? "failed"); feedSharp(h); }
    }
  });
  child.stderr!.on("data", (d) => { tail = (tail + d).slice(-600); });
  child.stdin!.on("error", () => undefined);
  const gone = (why: string) => { if (sharp.helper === h) sharp.helper = null; for (const a of [h.busy, h.waiting]) a?.done(why); h.busy = h.waiting = null; };
  child.on("error", (e) => gone("could not start the helper: " + e.message));
  child.on("close", (code) => gone(code === 0 ? "closed" : "the helper stopped: " + tail.trim().slice(-300)));
  return h;
};
/** ask for one frame; a newer wish replaces one that has not been started yet */
const askSharp = (a: Omit<SharpAsk, "rid" | "done">) =>
  new Promise<string>((resolve) => {
    if (sharp.helper && (sharp.helper.vid !== a.vid || sharp.helper.key !== a.key || sharp.helper.child.exitCode !== null)) stopSharp("replaced");
    const h = (sharp.helper ??= startSharp(a.vid, a.key));
    h.waiting?.done("replaced");
    h.waiting = { ...a, rid: ++sharp.rid, done: resolve };
    feedSharp(h);
  });
/** keep only the newest pictures */
const trimSharp = () => {
  try {
    const all = fs.readdirSync(sharpDir).map((n) => ({ n, t: fs.statSync(path.join(sharpDir, n)).mtimeMs })).sort((a, b) => b.t - a.t);
    for (const x of all.slice(80)) fs.rmSync(path.join(sharpDir, x.n), { force: true });
  } catch { /* nothing to trim */ }
};

/** tiny local API: save/load the project, export the audio mix, render the video. Everything stays on this computer. */
const silkyApi = (): Plugin => {
  let job: { kind: string; status: string; log: string[]; out?: string; progress?: number; child?: ChildProcess; report?: unknown; projectId?: string } | null = null;
  const run = (cmd: string, args: string[], cwd: string, onLine: (l: string) => void) =>
    new Promise<number>((resolve) => {
      const c = spawn(cmd, args, { cwd, shell: process.platform === "win32" });
      const feed = (d: Buffer) => d.toString().replace(/\x1b\[[0-9;]*m/g, "").split(/[\r\n]+/).filter(Boolean).forEach(onLine);
      c.stdout.on("data", feed); c.stderr.on("data", feed);
      c.on("error", (e) => onLine(`could not start ${cmd}: ${e.message} (is it installed?)`)); // without this a missing program stops Silky
      c.on("close", (code) => resolve(code ?? 1));
      if (job) job.child = c;
    });
  /** never write over an earlier render: add -2, -3 ... to the name (two renders in one minute used to share a name) */
  const fresh = (f: string) => { let g = f; for (let i = 2; fs.existsSync(g); i++) g = f.replace(/(\.[a-z0-9]+)$/i, `-${i}$1`); return g; };
  /** a finished job: a cancelled one stays cancelled */
  const end = (ok: boolean) => { if (job && job.status !== "cancelled") job.status = ok ? "done" : "failed"; };
  /** mix the sound of the job's project snapshot into outWav; keeps the loudness report (last line of the script) */
  const mixAudio = (outWav: string) => run(pickPython(), [path.join(here, "export_mix.py"), workFile, outWav], pilot, (l) => {
    if (l.startsWith("{")) { try { job!.report = JSON.parse(l); return; } catch { /* not the report */ } }
    job!.log.push(l);
  });
  /* ---- Home thumbnails: a background queue, one at a time, never while a video render / audio export is running ---- */
  const visualHash = (id: string) => {
    const p = JSON.parse(fs.readFileSync(pfile(id), "utf8")); // only what changes the PICTURE (not sounds), so sound edits don't trigger new renders
    return crypto.createHash("md5").update(JSON.stringify({ w: p.windows, m: p.moves, c: p.picture ? undefined : p.channels, f: p.fps, d: p.duration, v: p.live ? sourceHash(pilot, p.live.id) : p.picture?.src })).digest("hex").slice(0, 10);
  };
  const thumbQueue: string[] = []; const thumbFailed = new Set<string>(); let thumbBusy: string | null = null;
  const pumpThumbs = () => {
    if (thumbBusy || !thumbQueue.length) return;
    if (job && job.status === "running") { setTimeout(pumpThumbs, 15000); return; }
    const id = thumbQueue.shift()!; let h: string; try { h = visualHash(id); } catch { return pumpThumbs(); }
    const dir = path.join(thumbsDir, id, h), snap = path.join(dataDir, `_thumb_${id}.json`);
    thumbBusy = id; fs.mkdirSync(dir, { recursive: true }); fs.copyFileSync(pfile(id), snap);
    const proj = JSON.parse(fs.readFileSync(snap, "utf8"));
    const c = proj.live // a live video: its code draws the 8 pictures
      ? spawn("node", [arg(path.join(here, "render_live.mjs")), "thumbs", String(proj.live.id).replace(/[^a-z0-9-]/g, ""), arg(dir)], { cwd: pilot, shell: isWin, windowsHide: true })
      : proj.picture // a finished video: its pictures are simply cut out of the file (8 evenly spaced frames)
      ? spawn("ffmpeg", ["-y", "-v", "error", "-ss", (proj.duration / 16).toFixed(3), "-i", arg(path.join(pilot, "public", proj.picture.src)), "-vf", `fps=8/${proj.duration},scale=360:-2`, "-frames:v", "8", "-start_number", "0", "-q:v", "4", arg(path.join(dir, "%d.jpg"))], { cwd: pilot, shell: isWin, windowsHide: true })
      : spawn("node", [arg(path.join(here, "thumbs.mjs")), arg(snap), arg(dir), "8"], { cwd: pilot, shell: isWin, windowsHide: true });
    c.stdout.on("data", () => undefined); c.stderr.on("data", () => undefined);
    c.on("error", (e) => console.warn("[preview pictures] " + e.message)); // 'close' follows and marks them as failed
    c.on("close", (code) => {
      thumbBusy = null; try { fs.rmSync(snap); } catch { /* gone */ }
      if (code === 0 && proj.picture && !proj.live) fs.writeFileSync(path.join(dir, "done.json"), JSON.stringify({ n: 8, at: Date.now() }));
      if (code === 0) { for (const d of fs.readdirSync(path.join(thumbsDir, id))) if (d !== h) fs.rmSync(path.join(thumbsDir, id, d), { recursive: true, force: true }); }
      else { thumbFailed.add(id + h); fs.rmSync(dir, { recursive: true, force: true }); }
      pumpThumbs();
    });
  };
  const body = (req: any) => new Promise<string>((res) => { let s = ""; req.on("data", (d: Buffer) => (s += d)); req.on("end", () => res(s)); });
  return {
    name: "silky-api",
    configureServer(server) {
      // LIVE VIDEOS: a folder added to pilot/live/ becomes a project by itself (see live.mjs)
      const sync = () => { try { for (const p of syncLive(pilot, dataDir) as string[]) console.warn("[live video] " + p); } catch (e) { console.warn("[live video] " + String(e)); } };
      fs.mkdirSync(liveDir(pilot), { recursive: true });
      sync();
      let syncTimer: ReturnType<typeof setTimeout> | undefined;
      server.watcher.add(liveDir(pilot));
      server.watcher.on("all", (_e: string, f: string) => { if (path.resolve(f).startsWith(liveDir(pilot) + path.sep) && /video\.(tsx|json)$/.test(f)) { clearTimeout(syncTimer); syncTimer = setTimeout(sync, 700); } });
      // when a live video's own files last changed: a new editor window opens a video built after you last picked one
      const builtAt = (id: string): number => {
        let t = 0;
        const walk = (d: string) => {
          for (const e of fs.readdirSync(d, { withFileTypes: true })) {
            if (e.name.startsWith(".") || e.name === "__pycache__") continue;
            const p = path.join(d, e.name);
            if (e.isDirectory()) walk(p); else t = Math.max(t, fs.statSync(p).mtimeMs);
          }
        };
        try { walk(path.join(liveDir(pilot), cleanId(id))); } catch { /* the video's folder is gone */ }
        return t;
      };
      // A restart of this server (this file changed, for example by an update) drops every open window, and a window in the
      // background comes back only when you look at it. Until one is back the count is "not known", NOT "none": the Mac
      // launcher closed the whole app for "none" (happened 2026-12-08).
      const g = globalThis as { __silkyServed?: boolean };
      let windowsAway = !!g.__silkyServed;
      g.__silkyServed = true;
      server.ws.on("connection", () => { windowsAway = false; });
      const gs = globalThis as { __silkyStopSharp?: () => void };
      gs.__silkyStopSharp?.(); // a restart of this server: the old helper goes
      gs.__silkyStopSharp = () => stopSharp("the editor restarted");
      server.httpServer?.once("close", () => stopSharp("the editor closed"));
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ?? "";
        if (!url.startsWith("/api/")) return next();
        const json = (o: unknown, code = 200) => { res.statusCode = code; res.setHeader("content-type", "application/json"); res.end(JSON.stringify(o)); };
        try {
          const [pathname, qs] = url.split("?");
          const pid = cleanId(new URLSearchParams(qs ?? "").get("id") ?? "main");
          // how many editor pages are open: the Mac launcher stops the server when its window is gone
          if (pathname === "/api/pages" && req.method === "GET") return json({ open: windowsAway && server.ws.clients.size === 0 ? null : server.ws.clients.size });
          if (pathname === "/api/project" && req.method === "GET") {
            if (!fs.existsSync(pfile(pid))) return json(null);
            return json(JSON.parse(fs.readFileSync(pfile(pid), "utf8")));
          }
          if (pathname === "/api/project" && req.method === "POST") {
            fs.mkdirSync(path.dirname(pfile(pid)), { recursive: true });
            const text = await body(req);
            JSON.parse(text); // validate
            fs.writeFileSync(pfile(pid), text);
            return json({ ok: true });
          }
          // SHARP picture on pause. ?video=&check=1 -> the stamp of the video's files; ?video=&frame=&w=&h= -> a PNG of w x h
          if (pathname === "/api/live/sharp" && req.method === "GET") {
            const p = new URLSearchParams(qs ?? "");
            const vid = String(p.get("video") ?? "").replace(/[^a-z0-9-]/g, "");
            let d: any; try { d = (readDesign(pilot, vid) as any).design; } catch (e) { return json({ error: String((e as Error).message ?? e) }, 400); }
            const key = sourceHash(pilot, vid) as string;
            if (p.get("check")) return json({ key });
            const w = Math.round(Number(p.get("w"))), h = Math.round(Number(p.get("h")));
            const frame = Math.max(0, Math.min(Math.round(d.duration * d.fps) - 1, Math.round(Number(p.get("frame")) || 0)));
            if (!(w >= 40 && h >= 40 && w <= 4096 && h <= 4096)) return json({ error: "bad size" }, 400);
            const out = path.join(sharpDir, `${vid}_${key}_${frame}_${w}x${h}.png`);
            if (!fs.existsSync(out)) {
              if (job && job.status === "running") return json({ error: "paused while a render is running", busy: true }, 409);
              fs.mkdirSync(sharpDir, { recursive: true });
              // 4K for a 1080p design (twice its size), never more than 3840 on the long side, never less than what is shown
              const scale = Math.max(w / d.width, Math.min(2, 3840 / Math.max(d.width, d.height)));
              const err = await askSharp({ vid, key, frame, scale, w, h, out });
              if (err) return json({ error: err, replaced: err === "replaced" }, err === "replaced" ? 409 : 500);
              trimSharp();
            }
            res.statusCode = 200; res.setHeader("content-type", "image/png"); res.setHeader("cache-control", "no-store"); res.setHeader("x-silky-key", key);
            return res.end(fs.readFileSync(out));
          }
          /* ---- the HOME page: all projects ---- */
          if (pathname === "/api/live/design" && req.method === "GET") { // the video's current sound design and size (the editor merges changes into the open project)
            try { return json(readDesign(pilot, new URLSearchParams(qs ?? "").get("video") ?? "")); } catch (e) { return json({ error: String((e as Error).message ?? e) }); }
          }
          if (pathname === "/api/projects" && req.method === "GET") {
            sync();
            const list = allIds().map((id) => {
              try {
                const f = pfile(id), p = JSON.parse(fs.readFileSync(f, "utf8"));
                return { id, name: p.name ?? id, duration: p.duration, fps: p.fps, updated: fs.statSync(f).mtimeMs,
                  windows: (p.windows ?? []).map((w: any) => ({ x: w.x, y: w.y, label: w.label })), glides: (p.moves ?? []).filter((m: any) => m.kind === "go").length, clips: (p.audio?.sfx ?? []).length,
                  picture: p.picture ? { width: p.picture.width, height: p.picture.height } : undefined, live: !!p.live, built: p.live ? builtAt(p.live.id) : 0 };
              } catch { return null; }
            }).filter(Boolean) as { updated: number }[];
            return json(list.sort((a, b) => b.updated - a.updated));
          }
          if (pathname === "/api/projects/new" && req.method === "POST") {
            const { name, from, keepSounds } = JSON.parse((await body(req)) || "{}");
            const src = pfile(from ?? "main");
            if (!fs.existsSync(src)) return json({ error: "the project to copy was not found" }, 404);
            const p = JSON.parse(fs.readFileSync(src, "utf8"));
            p.name = String(name || "Untitled project").slice(0, 80);
            if (keepSounds === false) { p.audio.sfx = []; p.channels = {}; }
            const id = (p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "project") + "-" + crypto.randomBytes(2).toString("hex");
            fs.mkdirSync(projectsDir, { recursive: true });
            fs.writeFileSync(pfile(id), JSON.stringify(p, null, 1));
            return json({ id });
          }
          if (pathname === "/api/projects/rename" && req.method === "POST") {
            const { id, name } = JSON.parse(await body(req)); const f = pfile(id);
            if (!fs.existsSync(f)) return json({ error: "not found" }, 404);
            const p = JSON.parse(fs.readFileSync(f, "utf8")); p.name = String(name || "").trim().slice(0, 80) || p.name;
            fs.writeFileSync(f, JSON.stringify(p, null, 1));
            return json({ ok: true });
          }
          if (pathname === "/api/projects/thumbs" && req.method === "GET") {
            if (!fs.existsSync(pfile(pid))) return json({ ready: false, failed: true });
            const h = visualHash(pid), ready = fs.existsSync(path.join(thumbsDir, pid, h, "done.json"));
            if (!ready && !thumbFailed.has(pid + h) && thumbBusy !== pid && !thumbQueue.includes(pid)) { thumbQueue.push(pid); pumpThumbs(); }
            return json({ ready, hash: h, n: 8, building: !ready && !thumbFailed.has(pid + h), failed: thumbFailed.has(pid + h) });
          }
          if (pathname === "/api/thumb" && req.method === "GET") {
            const q = new URLSearchParams(qs ?? ""); const f = path.join(thumbsDir, pid, cleanId(q.get("h") ?? ""), String(Number(q.get("i") ?? 0) | 0) + ".jpg");
            if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
            res.setHeader("content-type", "image/jpeg"); res.setHeader("cache-control", "public, max-age=31536000, immutable"); return res.end(fs.readFileSync(f));
          }
          if (pathname === "/api/stars" && req.method === "GET") return json(fs.existsSync(starsFile) ? JSON.parse(fs.readFileSync(starsFile, "utf8")) : []);
          if (pathname === "/api/stars" && req.method === "POST") {
            const list = JSON.parse(await body(req)); if (!Array.isArray(list)) return json({ error: "list expected" }, 400);
            fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(starsFile, JSON.stringify(list, null, 1)); return json({ ok: true });
          }
          if (pathname === "/api/projects/trash" && req.method === "GET") {
            const list = fs.existsSync(trashDir) ? fs.readdirSync(trashDir).filter((f) => f.endsWith(".json")).map((f) => {
              try { const p = JSON.parse(fs.readFileSync(path.join(trashDir, f), "utf8")); return { file: f, name: p.name ?? f, deleted: fs.statSync(path.join(trashDir, f)).mtimeMs }; } catch { return null; }
            }).filter(Boolean) as { deleted: number }[] : [];
            return json(list.sort((a, b) => b.deleted - a.deleted));
          }
          if (pathname === "/api/projects/restore" && req.method === "POST") {
            const { file } = JSON.parse(await body(req)); const from = path.join(trashDir, path.basename(String(file)));
            if (!fs.existsSync(from)) return json({ error: "not found" }, 404);
            const base = path.basename(from, ".json").replace(/-\d{10,}$/, ""); // <id>-<timestamp>
            let id = cleanId(base);
            if (fs.existsSync(pfile(id))) id = id + "-" + crypto.randomBytes(2).toString("hex"); // never overwrite a live project
            fs.mkdirSync(path.dirname(pfile(id)), { recursive: true });
            fs.renameSync(from, pfile(id));
            return json({ id });
          }
          if (pathname === "/api/projects/delete" && req.method === "POST") {
            const { id } = JSON.parse(await body(req)); const f = pfile(id);
            if (!fs.existsSync(f)) return json({ error: "not found" }, 404);
            if (allIds().length <= 1) return json({ error: "the last project cannot be deleted" }, 400);
            fs.mkdirSync(trashDir, { recursive: true });
            fs.renameSync(f, path.join(trashDir, `${cleanId(id)}-${Date.now()}.json`)); // recoverable: data/trash
            return json({ ok: true });
          }
          if (url === "/api/job" && req.method === "GET") return json(job ? { kind: job.kind, status: job.status, progress: job.progress, out: job.out, log: job.log.slice(-6), report: job.report, projectId: job.projectId } : null);
          if (pathname === "/api/export-mix" && req.method === "POST") {
            if (job && job.status === "running") return json({ error: "a job is already running" }, 409);
            const text = await body(req);
            fs.mkdirSync(dataDir, { recursive: true });
            fs.writeFileSync(workFile, text);
            job = { kind: "audio mix", status: "running", log: [], progress: 0, projectId: pid };
            const outWav = path.join(outRoot, "silky_mix.wav");
            mixAudio(outWav).then((code) => {
              end(code === 0); job!.out = outWav; job!.progress = 1;
            });
            return json({ ok: true });
          }
          if (pathname === "/api/render" && req.method === "POST") {
            if (job && job.status === "running") return json({ error: "a job is already running" }, 409);
            const text = await body(req);
            fs.mkdirSync(dataDir, { recursive: true });
            fs.writeFileSync(workFile, text);
            // options from the Render window: { scale 0.25|0.5|1|4/3 (2K)|2 (4K), blur, crf, from, to (seconds, optional), still (frame number, optional), label }
            const o = JSON.parse(req.headers["x-render-options"] ? String(req.headers["x-render-options"]) : "{}") as { scale?: number; blur?: boolean; crf?: number; from?: number; to?: number; still?: number; label?: string; quality?: string };
            const sReq = Number(o.scale);
            const scale = [0.25, 0.5, 1, 4 / 3, 2].find((v) => Math.abs(v - sReq) < 1e-6) ?? (o.quality === "draft" ? 0.5 : 1);
            const blur = o.blur !== false, crf = Math.min(35, Math.max(10, Math.round(o.crf ?? 18)));
            const proj = JSON.parse(text); const fps: number = proj.fps ?? 30, total = Math.round(proj.duration * fps);
            proj.renderBlur = blur;
            const tag = String(o.label ?? "render").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24) || "render";
            const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, "");
            const propsFile = path.join(dataDir, "render_props.json");
            fs.writeFileSync(propsFile, JSON.stringify({ project: proj }));
            const outDir = outRoot; fs.mkdirSync(outDir, { recursive: true });
            if (proj.live) { // a live video: the picture is drawn from its code (reused when nothing changed), then the project's sound goes under it
              const vid = String(proj.live.id).replace(/[^a-z0-9-]/g, "");
              let d: any; try { d = (readDesign(pilot, vid) as any).design; } catch (e) { return json({ error: String((e as Error).message ?? e) }, 400); }
              const lfps: number = d.fps, ltotal = Math.round(d.duration * lfps);
              // 2K / 4K draw the same video bigger; only when both sides come out as whole, even pixel numbers
              const bigOk = (v: number) => [d.width, d.height].every((n: number) => Math.abs((n * v) / 2 - Math.round((n * v) / 2)) < 1e-6);
              const ls = [0.25, 0.5, 1, 4 / 3, 2].find((v) => Math.abs(v - scale) < 1e-6 && (v <= 1 || bigOk(v))) ?? 1;
              const script = arg(path.join(here, "render_live.mjs")), q = arg;
              const read = (l: string) => { const m = l.match(/Rendered (\d+)\/(\d+)/); if (m) job!.progress = (Number(m[1]) / Number(m[2])) * 0.97; job!.log.push(l); };
              if (o.still !== undefined) {
                const fr = Math.min(ltotal - 1, Math.max(0, Math.round(Number(o.still))));
                const png = fresh(path.join(outDir, `silky_frame_${fr}_${stamp}.png`));
                job = { kind: "still frame " + fr, status: "running", log: [], progress: 0, projectId: pid };
                run("node", [script, "still", vid, q(png), "--frame", String(fr), "--scale", String(ls)], pilot, (l) => job!.log.push(l)).then((code) => { if (job!.status !== "cancelled") job!.status = code === 0 ? "done" : "failed"; job!.out = png; job!.progress = 1; });
                return json({ ok: true });
              }
              const f0 = o.from !== undefined ? Math.max(0, Math.round(o.from * lfps)) : 0;
              const f1 = o.to !== undefined ? Math.min(ltotal - 1, Math.round(o.to * lfps) - 1) : ltotal - 1;
              const len = (f1 - f0 + 1) / lfps, whole = f0 === 0 && f1 === ltotal - 1;
              const quality = o.crf === undefined ? 17 : crf;
              job = { kind: "video render", status: "running", log: [], progress: 0, projectId: pid };
              const outWav = path.join(outDir, "silky_mix.wav");
              const finalMp4 = fresh(path.join(outDir, `silky_${tag}_${stamp}.mp4`));
              const cache = path.join(outDir, "_live_cache", vid);
              const silent = path.join(cache, `${sourceHash(pilot, vid)}_s${Math.round(ls * 100)}_c${quality}${quality <= 17 ? "p" : ""}_${f0}-${f1}.mp4`); // p: drawn with PNG frames
              // parseInt, not Number: on a Mac the picture carries a colour profile and ffprobe then prints "75," instead of "75"
              const frameCount = (f: string) => (fs.existsSync(f) ? parseInt(spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=nb_frames", "-of", "csv=p=0", f], { encoding: "utf8", windowsHide: true }).stdout ?? "", 10) || 0 : 0);
              const watchF = (l: string) => { const m = l.match(/time=(\d+):(\d+):([\d.]+)/); if (m) job!.progress = Math.min(1, (Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])) / len); job!.log.push(l); };
              (async () => {
                const fail = () => { if (job!.status !== "cancelled") job!.status = "failed"; };
                job!.log.push("1/3 mixing audio");
                if ((await mixAudio(outWav)) !== 0) return fail();
                if (frameCount(silent) === f1 - f0 + 1) job!.log.push("2/3 the picture has not changed since the last render: using it again");
                else {
                  job!.log.push(`2/3 drawing the picture (${f1 - f0 + 1} frames)`);
                  fs.mkdirSync(cache, { recursive: true });
                  const tmp = silent.replace(/\.mp4$/, ".new.mp4");
                  if ((await run("node", [script, "video", vid, q(tmp), "--scale", String(ls), "--crf", String(quality), "--from", String(f0), "--to", String(f1)], pilot, read)) !== 0) {
                    // cancelled or failed: do not leave half-drawn parts behind
                    for (const x of [tmp, tmp + ".parts"]) try { fs.rmSync(x, { recursive: true, force: true, maxRetries: 6, retryDelay: 500 }); } catch (e) { job!.log.push("could not remove " + x + ": " + String(e)); }
                    return fail();
                  }
                  fs.renameSync(tmp, silent);
                  const old = fs.readdirSync(cache).filter((n) => n.endsWith(".mp4")).map((n) => ({ n, t: fs.statSync(path.join(cache, n)).mtimeMs })).sort((a, b) => b.t - a.t).slice(4);
                  for (const x of old) fs.rmSync(path.join(cache, x.n), { force: true });
                }
                job!.log.push("3/3 putting your sound under the picture");
                if ((await run("ffmpeg", ["-y", "-v", "error", "-stats", "-i", q(silent), "-ss", (f0 / lfps).toFixed(4), "-i", q(outWav), "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", ...aacBest(), "-ar", "48000", "-t", len.toFixed(4), "-movflags", "+faststart", q(finalMp4)], pilot, watchF)) !== 0) return fail();
                if (whole && ls >= 1 && fs.statSync(finalMp4).size > 30e6) { // after a 2K / 4K render the share copy is at the video's own size
                  const shrink = ls > 1 ? ["-vf", `scale=${d.width}:${d.height}:flags=lanczos`] : [];
                  job!.log.push("making the smaller share copy"); job!.progress = 0; job!.kind = "full file ready, now the smaller share copy";
                  await run("ffmpeg", ["-y", "-v", "error", "-stats", "-i", q(finalMp4), ...shrink, "-c:v", "libx264", "-preset", "medium", "-b:v", "3300k", "-maxrate", "4950k", "-bufsize", "6600k", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", q(finalMp4.replace(/\.mp4$/, "_share.mp4"))], pilot, watchF);
                }
                if (job!.status !== "cancelled") { job!.status = "done"; job!.out = finalMp4; job!.progress = 1; }
              })().catch((e) => { job!.log.push(String(e)); job!.status = "failed"; });
              return json({ ok: true });
            }
            if (proj.picture) { // a finished video: nothing is drawn again, the new sound goes under the picture (ffmpeg only)
              const full = path.join(pilot, "public", proj.picture.full);
              const even = (n: number) => Math.round((n * Math.min(1, scale)) / 2) * 2;
              const vf = scale < 1 ? ["-vf", `scale=${even(proj.picture.width)}:${even(proj.picture.height)}`] : [];
              if (o.still !== undefined) {
                const fr = Math.min(total - 1, Math.max(0, Math.round(Number(o.still))));
                const png = fresh(path.join(outDir, `silky_frame_${fr}_${stamp}.png`));
                job = { kind: "still frame " + fr, status: "running", log: [], progress: 0, projectId: pid };
                run("ffmpeg", ["-y", "-v", "error", "-ss", Math.max(0, fr / fps - 0.002).toFixed(4), "-i", full, ...vf, "-frames:v", "1", png], pilot, (l) => job!.log.push(l)).then((code) => { end(code === 0); job!.out = png; job!.progress = 1; });
                return json({ ok: true });
              }
              const f0 = o.from !== undefined ? Math.max(0, Math.round(o.from * fps)) : 0;
              const f1 = o.to !== undefined ? Math.min(total - 1, Math.round(o.to * fps) - 1) : total - 1;
              const copy = scale >= 1 && f0 === 0 && f1 === total - 1;
              const len = (f1 - f0 + 1) / fps, from = (f0 / fps).toFixed(4);
              job = { kind: "video render", status: "running", log: [], progress: 0, projectId: pid };
              const outWav = path.join(outDir, "silky_mix.wav");
              const finalMp4 = fresh(path.join(outDir, `silky_${tag}_${stamp}.mp4`));
              const sound = ["-map", "0:v:0", "-map", "1:a:0", ...aacBest(), "-ar", "48000", "-t", len.toFixed(4), "-movflags", "+faststart"];
              const watch = (l: string) => { const m = l.match(/time=(\d+):(\d+):([\d.]+)/); if (m) job!.progress = Math.min(1, (Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])) / len); job!.log.push(l); };
              (async () => {
                job!.log.push("1/2 mixing audio");
                if ((await mixAudio(outWav)) !== 0) return end(false);
                job!.log.push(copy ? "2/2 putting the new sound under the picture (picture copied, not re-encoded)" : "2/2 making the video");
                const args = copy
                  ? ["-y", "-v", "error", "-stats", "-i", full, "-i", outWav, "-c:v", "copy", ...sound, finalMp4]
                  : ["-y", "-v", "error", "-stats", "-ss", from, "-i", full, "-ss", from, "-i", outWav, ...vf, "-c:v", "libx264", "-preset", "medium", "-crf", String(crf), "-pix_fmt", "yuv420p", ...sound, finalMp4];
                if ((await run("ffmpeg", args, pilot, watch)) !== 0) return end(false);
                if (copy && fs.statSync(finalMp4).size > 30e6) { // a smaller copy for phones and chats (about 3.3 Mbit/s)
                  job!.log.push("making the smaller share copy"); job!.progress = 0; job!.kind = "full file ready, now the smaller share copy";
                  await run("ffmpeg", ["-y", "-v", "error", "-stats", "-i", finalMp4, "-c:v", "libx264", "-preset", "medium", "-b:v", "3300k", "-maxrate", "4950k", "-bufsize", "6600k", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", finalMp4.replace(/\.mp4$/, "_share.mp4")], pilot, watch);
                }
                end(true); job!.out = finalMp4; job!.progress = 1;
              })();
              return json({ ok: true });
            }
            if (o.still !== undefined) { // one picture of one frame: seconds, not minutes
              const fr = Math.min(total - 1, Math.max(0, Math.round(Number(o.still))));
              const png = fresh(path.join(outDir, `silky_frame_${fr}_${stamp}.png`));
              job = { kind: "still frame " + fr, status: "running", log: [], progress: 0, projectId: pid };
              run("npx", ["remotion", "still", "src/index.ts", "Pilot3", png, `--frame=${fr}`, `--props=${propsFile}`, ...(scale !== 1 ? ["--scale", String(scale)] : []), "--timeout", "240000"], pilot, (l) => job!.log.push(l)).then((code) => { end(code === 0); job!.out = png; job!.progress = 1; });
              return json({ ok: true });
            }
            const f0 = o.from !== undefined ? Math.max(0, Math.round(o.from * fps)) : 0;
            const f1 = o.to !== undefined ? Math.min(total - 1, Math.round(o.to * fps) - 1) : total - 1;
            const partial = f0 > 0 || f1 < total - 1;
            job = { kind: "video render", status: "running", log: [], progress: 0, projectId: pid };
            const outWav = path.join(outDir, "silky_mix.wav");
            const silent = path.join(outDir, `silky_silent_${tag}.mp4`);
            const finalMp4 = fresh(path.join(outDir, `silky_${tag}_${stamp}.mp4`));
            (async () => {
              job!.log.push("1/3 mixing audio");
              if ((await mixAudio(outWav)) !== 0) return end(false);
              job!.log.push(`2/3 rendering picture (${blur ? "with" : "without"} motion blur, ${Math.round(1920 * scale)}x${Math.round(1080 * scale)}${partial ? `, frames ${f0}-${f1}` : ""})`);
              const args = ["remotion", "render", "src/index.ts", "Pilot3", silent, "--muted", "--codec", "h264", "--crf", String(crf), "--concurrency", "3", "--timeout", "240000", `--props=${propsFile}`];
              if (scale !== 1) args.push("--scale", String(scale));
              if (partial) args.push(`--frames=${f0}-${f1}`);
              const code = await run("npx", args, pilot, (l) => { const m = l.match(/Rendered (\d+)\/(\d+)/); if (m) job!.progress = Number(m[1]) / Number(m[2]); job!.log.push(l); });
              if (code !== 0) return end(false);
              job!.log.push("3/3 adding the audio");
              const aIn = partial ? ["-ss", (f0 / fps).toFixed(3), "-t", ((f1 - f0 + 1) / fps).toFixed(3), "-i", outWav] : ["-i", outWav];
              const c2 = await run("ffmpeg", ["-y", "-i", silent, ...aIn, "-c:v", "copy", ...aacBest(), "-shortest", finalMp4], pilot, (l) => job!.log.push(l));
              end(c2 === 0); job!.out = finalMp4; job!.progress = 1;
            })().catch((e) => { job!.log.push(String(e)); end(false); })
              .finally(() => { try { fs.rmSync(silent, { force: true, maxRetries: 6, retryDelay: 500 }); } catch { /* still held by a program */ } });
            return json({ ok: true });
          }

          const u = new URL(url, "http://localhost");
          if (u.pathname === "/api/user-library" && req.method === "GET") return json(readUserLib());
          if (u.pathname === "/api/import" && req.method === "POST") {
            const name = (u.searchParams.get("name") ?? "sound.wav").replace(/[^\w.\- ()]/g, "_");
            if (!AUDIO_EXT.has(path.extname(name).toLowerCase())) return json({ error: "not an audio file: " + name }, 400);
            const buf = await bodyBuf(req);
            const hash = contentHash(buf), id = "u_" + hash.slice(0, 8);
            const have = readUserLib().find((x) => x.id === id || x.hash === hash);
            if (have) return json(have);
            fs.mkdirSync(path.join(dataDir, "uploads"), { recursive: true });
            const tmp = path.join(dataDir, "uploads", id + path.extname(name));
            fs.writeFileSync(tmp, buf);
            try { return json(await addSound(tmp, id, name, undefined, hash)); }
            catch (e) { console.warn("[import] " + String(e)); fs.rmSync(tmp, { force: true }); return json({ error: `"${name}" could not be read as a sound file` }, 400); }
          }
          if (u.pathname === "/api/browse" && req.method === "GET") {
            const dir = path.resolve(u.searchParams.get("path") ?? "");
            if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return json({ error: "folder not found: " + dir }, 404);
            const ents = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => !e.name.startsWith(".")).slice(0, 4000);
            return json({
              path: dir, parent: path.dirname(dir) === dir ? null : path.dirname(dir),
              dirs: ents.filter((e) => e.isDirectory()).map((e) => e.name).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
              files: ents.filter((e) => e.isFile() && AUDIO_EXT.has(path.extname(e.name).toLowerCase())).map((e) => ({ name: e.name, size: fs.statSync(path.join(dir, e.name)).size })).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
            });
          }
          if (u.pathname === "/api/file" && req.method === "GET") {
            const f = path.resolve(u.searchParams.get("path") ?? "");
            const ext = path.extname(f).toLowerCase();
            if (!AUDIO_EXT.has(ext) || !fs.existsSync(f)) { res.statusCode = 404; return res.end("not found"); }
            res.setHeader("content-type", MIME[ext] ?? "application/octet-stream");
            res.setHeader("content-length", fs.statSync(f).size);
            return fs.createReadStream(f).pipe(res);
          }
          /* ---- all rendered videos / frames in longform/pilot/out ---- */
          const outAbs = outRoot, RENDER_EXT = new Set([".mp4", ".mov", ".webm", ".gif", ".png", ".jpg"]);
          const renderPath = (n: string | null) => { const name = path.basename(n ?? ""); const f = path.join(outAbs, name); return name && fs.existsSync(f) && fs.statSync(f).isFile() && RENDER_EXT.has(path.extname(f).toLowerCase()) ? f : null; };
          if (u.pathname === "/api/renders" && req.method === "GET") {
            const list = fs.existsSync(outAbs) ? fs.readdirSync(outAbs).filter((n) => RENDER_EXT.has(path.extname(n).toLowerCase()) && !/_silent/i.test(n) && fs.statSync(path.join(outAbs, n)).isFile()).map((n) => {
              const st = fs.statSync(path.join(outAbs, n)); const ext = path.extname(n).toLowerCase();
              return { name: n, size: st.size, mtime: st.mtimeMs, kind: [".png", ".jpg"].includes(ext) ? "image" : "video", fromEditor: n.startsWith("silky_") };
            }) : [];
            return json({ dir: outAbs, files: list.sort((a, b) => b.mtime - a.mtime) });
          }
          if (u.pathname === "/api/render-file" && req.method === "GET") {
            const f = renderPath(u.searchParams.get("name")); if (!f) { res.statusCode = 404; return res.end("not found"); }
            const size = fs.statSync(f).size, ext = path.extname(f).toLowerCase();
            const type = ({ ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".gif": "image/gif", ".png": "image/png", ".jpg": "image/jpeg" } as Record<string, string>)[ext];
            res.setHeader("content-type", type); res.setHeader("accept-ranges", "bytes");
            const m = /bytes=(\d*)-(\d*)/.exec(String(req.headers.range ?? ""));
            if (m) { const start = m[1] ? Number(m[1]) : 0, end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1; res.statusCode = 206; res.setHeader("content-range", `bytes ${start}-${end}/${size}`); res.setHeader("content-length", end - start + 1); return fs.createReadStream(f, { start, end }).pipe(res); }
            res.setHeader("content-length", size); return fs.createReadStream(f).pipe(res);
          }
          if (u.pathname === "/api/renders/reveal" && req.method === "POST") { // show the file (or the whole folder) in Explorer / Finder
            const { name } = JSON.parse((await body(req)) || "{}"); const f = name ? renderPath(name) : null;
            if (!isWin) { // Mac: Finder comes to the front with the file selected
              fs.mkdirSync(outAbs, { recursive: true });
              return json({ ok: spawnSync("open", f ? ["-R", f] : [outAbs]).status === 0 });
            }
            // reveal.ps1 reuses an open Explorer window for the folder and brings it to the FRONT (a plain spawn opened new windows behind the app)
            // one reveal at a time: a click while the previous one is still running replaces it (clicks used to pile up and fight over the window)
            try { if ((globalThis as any).__revealProc?.pid) spawn("taskkill", ["/PID", String((globalThis as any).__revealProc.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true }); } catch {}
            const rp = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(path.dirname(fileURLToPath(import.meta.url)), "reveal.ps1"), "-Dir", outAbs, ...(f ? ["-Pick", f] : [])], { stdio: "ignore", windowsHide: true }); // NOT detached: a detached hidden PowerShell exits after ~100 ms without running the script (that was the real reason for 'Open folder does nothing')
            (globalThis as any).__revealProc = rp; rp.on("exit", () => { if ((globalThis as any).__revealProc === rp) (globalThis as any).__revealProc = null; }); 
            return json({ ok: true });
          }
          if (u.pathname === "/api/renders/copy" && req.method === "POST") { // put the FILE on the clipboard: Ctrl+V / Cmd+V pastes it into a folder, the YouTube upload page, a chat...
            const { name } = JSON.parse((await body(req)) || "{}"); const f = renderPath(name); if (!f) return json({ error: "not found" }, 404);
            const r = isWin
              ? spawnSync("powershell.exe", ["-NoProfile", "-Command", `Set-Clipboard -Path '${f.replace(/'/g, "''")}'`], { windowsHide: true })
              : spawnSync("osascript", ["-l", "JavaScript", "-e", MAC_COPY_FILE, f]);
            return json({ ok: r.status === 0 });
          }
          if (u.pathname === "/api/renders/delete" && req.method === "POST") { // never erased: moved to out/_deleted
            const { name } = JSON.parse(await body(req)); const f = renderPath(name); if (!f) return json({ error: "not found" }, 404);
            const td = path.join(outAbs, "_deleted"); fs.mkdirSync(td, { recursive: true });
            fs.renameSync(f, path.join(td, `${Date.now()}_${path.basename(f)}`)); return json({ ok: true });
          }
          if (u.pathname === "/api/adopt" && req.method === "POST") {
            const { path: fp } = JSON.parse(await body(req));
            const f = path.resolve(fp);
            const ext = path.extname(f).toLowerCase();
            if (!AUDIO_EXT.has(ext) || !fs.existsSync(f)) return json({ error: "file not found" }, 404);
            const st = fs.statSync(f);
            const hash = contentHash(fs.readFileSync(f)), id = "u_" + hash.slice(0, 8);
            const byPath = "u_" + crypto.createHash("sha1").update(f + "|" + st.size + "|" + st.mtimeMs).digest("hex").slice(0, 8); // how Browse named sounds until 2026-12-04
            const have = readUserLib().find((x) => x.id === id || x.id === byPath || x.hash === hash);
            if (have) return json(have);
            try { return json(await addSound(f, id, path.basename(f), f, hash)); }
            catch (e) { console.warn("[browse] " + String(e)); return json({ error: `"${path.basename(f)}" could not be read as a sound file` }, 400); }
          }

          if (u.pathname === "/api/user-regroup" && req.method === "POST") {
            const { mode } = JSON.parse(await body(req));
            if (mode === "smart") {
              if (!fs.existsSync(EARSHOT_PY)) return json({ error: "earshot is not installed at " + EARSHOT_PY }, 400);
              return json(await runJson(EARSHOT_PY, [path.join(here, "smart_group.py"), path.join(pilot, "public")]));
            }
            return json(await runJson(pickPython(), [path.join(here, "regroup.py"), path.join(pilot, "public")]));
          }
          if (u.pathname === "/api/user-delete" && req.method === "POST") {
            const { id } = JSON.parse(await body(req));
            const lib = readUserLib();
            fs.writeFileSync(userLibFile, JSON.stringify(lib.filter((x) => x.id !== id), null, 1));
            // the audio file STAYS: clips in this or another project (or an undo) may still play it; deleting it made them silent and broke the export
            return json({ ok: true });
          }
          if (url === "/api/cancel" && req.method === "POST") { // the whole process tree: killing only the shell left the render running
            if (job) job.status = "cancelled";
            const c = job?.child; if (c?.pid) killTree(c.pid);
            return json({ ok: true });
          }
        } catch (e) { return json({ error: String(e) }, 500); }
        json({ error: "not found" }, 404);
      });
    },
  };
};

export default defineConfig({
  root: here,
  publicDir: path.join(pilot, "public"),
  define: { __SILKY_PACK__: JSON.stringify(PACK_DIR), __SILKY_HOME__: JSON.stringify(os.homedir()) }, // folders of THIS computer, never written into the code
  plugins: [react(), silkyApi()],
  server: { port: 5180, strictPort: true, fs: { allow: [pilot] } },
  resolve: { dedupe: ["react", "react-dom", "remotion", "three"] },
  // the 3D libraries are prepared when the server starts, so opening the first 3D video does not reload the page halfway
  optimizeDeps: { include: ["three", "three/examples/jsm/utils/BufferGeometryUtils.js", "@remotion/three", "@react-three/fiber", "@react-three/postprocessing", "postprocessing"] },
});
