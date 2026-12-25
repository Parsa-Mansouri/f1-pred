import { IMAGE_TYPES, MAX_SOURCE, MAX_STORED } from "@/lib/cars/image";

/** Redraws the image small, which also drops hidden data such as where a photo was taken, then sends it. */
export async function uploadImage(file: File): Promise<string> {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error("Use a PNG, JPG or WebP image.");
  if (file.size > MAX_SOURCE) throw new Error("That image is over 15 MB. Try a smaller one.");
  const picture = await createImageBitmap(file).catch(() => { throw new Error("That file couldn't be opened as an image."); });
  let blob: Blob | null = null;
  for (const longest of [1024, 640, 400]) {
    const scale = Math.min(1, longest / Math.max(picture.width, picture.height)), canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    // Browsers that can't write WebP answer with a PNG, which is fine too.
    blob = await new Promise((done) => canvas.toBlob(done, "image/webp", 0.9));
    if (blob && blob.size <= MAX_STORED) break;
  }
  picture.close();
  if (!blob) throw new Error("That file couldn't be opened as an image.");
  const answer = await fetch("/api/car-image", { method: "POST", body: blob }).catch(() => null);
  const body = (await answer?.json().catch(() => null)) as { id?: string; message?: string } | null;
  if (!answer?.ok || !body?.id) throw new Error(body?.message ?? "That image didn't upload. Check your connection and try again.");
  return body.id;
}
