import { IMAGE_BUCKET, imageType, MAX_STORED } from "@/lib/cars/image";
import { createPlayerClient } from "@/lib/supabase/server";

const refuse = (status: number, message: string) => Response.json({ message }, { status });

/** Stores one image for the garage and answers with its id. The bucket's own rules decide who may add. */
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== (request.headers.get("x-forwarded-host") ?? request.headers.get("host"))) {
    return refuse(403, "Upload images from the garage.");
  }
  const supabase = await createPlayerClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return refuse(401, "You've been signed out. Sign in again to add images.");
  if (!(Number(request.headers.get("content-length")) <= MAX_STORED)) return refuse(413, "That image is too big. Try a smaller one.");

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX_STORED) return refuse(413, "That image is too big. Try a smaller one.");
  const contentType = imageType(bytes);
  if (!contentType) return refuse(415, "Use a PNG, JPG or WebP image.");

  const id = crypto.randomUUID();
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(id, bytes, { contentType });
  if (error) {
    console.error("Car image upload failed", error.name);
    return refuse(502, "That image didn't upload. Try again.");
  }
  return Response.json({ id });
}
