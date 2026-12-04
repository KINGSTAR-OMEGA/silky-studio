import { addSfx, getState, mutate, setState, type LibItem } from "./store";

/** OUTSIDE sounds: files from anywhere on this computer become part of the editor's library (copied into public/sfx/user so renders can use them) */
export type Browse = { path: string; parent: string | null; dirs: string[]; files: { name: string; size: number }[] };

const merge = (items: LibItem[]) => {
  const lib = getState().library.filter((l) => !items.some((i) => i.id === l.id));
  setState({ library: [...lib, ...items] });
};

export async function refreshUserLib(): Promise<void> {
  try {
    const items = (await (await fetch("/api/user-library")).json()) as LibItem[];
    const base = getState().library.filter((l) => l.set !== "user");
    setState({ library: [...base, ...items] });
  } catch { /* server off */ }
}

/** upload files chosen / dropped by the user; returns the analysed library items */
export async function importFiles(files: File[]): Promise<LibItem[]> {
  const out: LibItem[] = [], bad: string[] = [];
  for (const f of files) {
    const r = await fetch("/api/import?name=" + encodeURIComponent(f.name), { method: "POST", body: await f.arrayBuffer() });
    if (!r.ok) { console.warn("import failed", f.name, await r.text()); bad.push(f.name); continue; }
    out.push((await r.json()) as LibItem);
  }
  merge(out);
  setState({ importNote: bad.length ? `Could not be read as a sound: ${bad.join(", ")}` : "" });
  return out;
}

/** a file that lives somewhere on disk: analyse + copy it into the library (once), then use it */
export async function adopt(path: string): Promise<LibItem> {
  const r = await fetch("/api/adopt", { method: "POST", body: JSON.stringify({ path }) });
  if (!r.ok) throw new Error((await r.json()).error ?? "could not import");
  const item = (await r.json()) as LibItem;
  merge([item]);
  return item;
}

export async function browse(path: string): Promise<Browse> {
  const r = await fetch("/api/browse?path=" + encodeURIComponent(path));
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? "folder not found");
  return j as Browse;
}

export async function removeUserSound(id: string): Promise<void> {
  await fetch("/api/user-delete", { method: "POST", body: JSON.stringify({ id }) });
  setState({ library: getState().library.filter((l) => l.id !== id) });
  if (getState().project.libGroups?.[id]) mutate((p) => { delete p.libGroups![id]; });
}

/** files dropped straight on the timeline: import them and put them at the drop time, half a second apart */
export async function importAndAdd(files: File[], t: number): Promise<void> {
  const items = await importFiles(files);
  items.forEach((it, i) => addSfx(it, t + i * 0.5));
}

export const fileUrl = (path: string) => "/api/file?path=" + encodeURIComponent(path);
