/** Rules for uploaded images, used by the browser before sending and by the server before storing. */
export const IMAGE_BUCKET = "car-images";
export const MAX_STORED = 2 * 1024 * 1024;
export const MAX_SOURCE = 15 * 1024 * 1024;
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

/** What the bytes really are, whatever the file claims. Anything else, SVG included, is refused. */
export function imageType(bytes: Uint8Array): string | null {
  const text = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0x89 && text(1, 8) === "PNG\r\n\x1a\n") return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "image/webp";
  return null;
}
