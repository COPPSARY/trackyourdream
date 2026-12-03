import { del, get, set } from "idb-keyval";
import { downloadRemote, removeRemote, uploadRemote } from "./storage";
import { unzip } from "./unzip";
import type { NoteFile } from "./notes";

/** A non-image attachment. PDFs go to the model as they are (small ones inline, big ones via storage); everything else is turned into text here. */
export type Doc = NoteFile & { blob: Blob; pdf?: string; text?: string };

export const ACCEPT = "image/*,.pdf,.docx,.pptx,.txt,.md,.csv,.json";

const MB = 1024 * 1024;
/** Hosting rejects request bodies over 4.5 MB, and base64 adds a third. Bigger PDFs are uploaded first. */
export const MAX_INLINE = 3 * MB;
/** Per file, and for the PDFs of one message together. */
export const MAX_FILE = 50 * MB;
const MAX_TEXT = 60_000;

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

const unescapeXml = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Word and PowerPoint files are zipped XML: keep the text, one line per paragraph. */
async function officeText(bytes: Uint8Array, kind: "docx" | "pptx") {
  const wanted = kind === "docx" ? /^word\/document\.xml$/ : /^ppt\/slides\/slide\d+\.xml$/;
  const parts = await unzip(bytes, (name) => wanted.test(name));
  const number = (n: string) => Number(n.match(/(\d+)\.xml$/)?.[1] ?? 0);
  return Object.keys(parts)
    .sort((a, b) => number(a) - number(b))
    .map((name) => {
      const lines = parts[name]
        .split(/<\/(?:w|a):p>/)
        .map((p) => unescapeXml([...p.matchAll(/<(?:w|a):t(?:\s[^>]*)?>([^<]*)<\//g)].map((m) => m[1]).join("")))
        .filter((l) => l.trim());
      return (kind === "pptx" ? [`Slide ${number(name)}`, ...lines] : lines).join("\n");
    })
    .join("\n\n");
}

/** Throws an Error whose message can be shown to the user. */
export async function toDoc(file: File): Promise<Doc> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (file.size > MAX_FILE) throw new Error(`${file.name} is over 50 MB.`);
  const base = { id: crypto.randomUUID(), name: file.name, mime: file.type || "application/octet-stream", size: file.size, blob: file as Blob };

  if (ext === "pdf") {
    return { ...base, mime: "application/pdf", pdf: file.size <= MAX_INLINE ? await toBase64(file) : undefined };
  }
  let text: string;
  try {
    if (ext === "docx" || ext === "pptx") text = await officeText(new Uint8Array(await file.arrayBuffer()), ext);
    else if (["txt", "md", "csv", "json"].includes(ext) || file.type.startsWith("text/")) text = await file.text();
    else throw new Error("unsupported");
  } catch {
    throw new Error(`Couldn't read ${file.name}. Try a PDF, Word (.docx), PowerPoint (.pptx), text file or image.`);
  }
  if (!text.trim()) throw new Error(`I found no text in ${file.name}.`);
  return { ...base, text: text.slice(0, MAX_TEXT) };
}

const key = (meta: NoteFile) => `tyd.file.${meta.id}`;

/** Keeps a copy on this device and in cloud storage. Throws only if neither worked. */
export async function saveFile(meta: NoteFile, blob: Blob): Promise<NoteFile> {
  const [local, remote] = await Promise.allSettled([set(key(meta), blob), meta.path ? Promise.resolve(meta.path) : uploadRemote(meta, blob)]);
  if (remote.status === "fulfilled") return { ...meta, path: remote.value };
  if (local.status === "fulfilled") return meta;
  throw remote.reason;
}

export async function removeFiles(files: NoteFile[]) {
  await Promise.allSettled([...files.map((f) => del(key(f))), removeRemote(files.flatMap((f) => (f.path ? [f.path] : [])))]);
}

/** Downloads the original. Never opened as a page, so a hostile file can't run on our origin. */
export async function downloadFile(meta: NoteFile) {
  const blob = (await get<Blob>(key(meta)).catch(() => undefined)) ?? (meta.path ? await downloadRemote(meta.path) : undefined);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = meta.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
