// Preview pictures for the Home page: renders N still frames of a project with Remotion (server side, once) so Home can show plain images
// instead of running live 3D Players. usage: node thumbs.mjs <project.json> <outDir> [N=8] [scale=0.34]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const here = path.dirname(fileURLToPath(import.meta.url));
const pilot = path.join(here, "..");
const [projectFile, outDir, nArg, scaleArg] = process.argv.slice(2);
const N = Number(nArg || 8), scale = Number(scaleArg || 0.34);
const project = JSON.parse(fs.readFileSync(projectFile, "utf8"));
fs.mkdirSync(outDir, { recursive: true });

// the webpack bundle is cached until a source file changes
const stampOf = (dir) => { let m = 0; for (const f of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, f.name); m = Math.max(m, f.isDirectory() ? stampOf(p) : fs.statSync(p).mtimeMs); } return m; };
const stamp = String(Math.round(stampOf(path.join(pilot, "src"))));
const bundleDir = path.join(process.env.SILKY_DATA ?? path.join(here, "data"), "_bundle"); // a test server keeps its cache with its copies
const stampFile = path.join(bundleDir, ".stamp");
let serveUrl = bundleDir;
if (!(fs.existsSync(stampFile) && fs.readFileSync(stampFile, "utf8") === stamp)) {
  console.log("bundling…");
  fs.rmSync(bundleDir, { recursive: true, force: true });
  const out = await bundle({ entryPoint: path.join(pilot, "src", "index.ts"), publicDir: path.join(pilot, "public"), outDir: bundleDir });
  serveUrl = out; fs.writeFileSync(stampFile, stamp);
}
const inputProps = { project };
const composition = await selectComposition({ serveUrl, id: "Pilot3", inputProps });
const frames = Math.round(project.duration * project.fps);
for (let i = 0; i < N; i++) {
  const frame = Math.min(frames - 1, Math.round(((i + 0.5) / N) * frames));
  const t0 = Date.now();
  await renderStill({ composition, serveUrl, output: path.join(outDir, `${i}.jpg`), frame, inputProps, imageFormat: "jpeg", jpegQuality: 72, scale, overwrite: true });
  console.log(`frame ${i + 1}/${N} (${frame}) ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
fs.writeFileSync(path.join(outDir, "done.json"), JSON.stringify({ n: N, at: Date.now() }));
console.log("done");
