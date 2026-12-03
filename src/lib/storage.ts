import { createClient } from "@/utils/supabase/client";
import { BUCKET } from "./bucket";
import type { NoteFile } from "./notes";

/** Uploads straight from the browser, so hosting's request limit doesn't apply. Returns the stored path. */
export async function uploadRemote(meta: NoteFile, blob: Blob) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("signed out");
  const ext = meta.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const path = `${meta.mime.startsWith("image/") ? "images" : "files"}/${user.id}/${meta.id}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: meta.mime });
  if (error) throw error;
  return path;
}

export async function downloadRemote(path: string) {
  const { data, error } = await createClient().storage.from(BUCKET).download(path);
  if (error) throw error;
  return data;
}

export async function removeRemote(paths: string[]) {
  if (paths.length) await createClient().storage.from(BUCKET).remove(paths);
}
