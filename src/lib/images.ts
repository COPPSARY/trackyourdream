export type Attachment = { data: string; mime: "image/jpeg"; preview: string; thumb: string; name: string };

function draw(img: ImageBitmap, max: number, quality: number) {
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", quality);
}

/** Shrinks in the browser: fast to upload, still sharp enough to read text. */
export async function toAttachment(file: File): Promise<Attachment> {
  const img = await createImageBitmap(file);
  const preview = draw(img, 1800, 0.85);
  const thumb = draw(img, 180, 0.7);
  img.close();
  return { data: preview.split(",")[1], mime: "image/jpeg", preview, thumb, name: file.name || "pasted image" };
}
