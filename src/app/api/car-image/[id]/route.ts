import { isImageId } from "@/lib/cars/design";
import { IMAGE_BUCKET, imageType } from "@/lib/cars/image";
import { createPlayerClient } from "@/lib/supabase/server";

/** One car image, for the two players only: storage checks who is asking. */
export async function GET(_request: Request, { params }: RouteContext<"/api/car-image/[id]">) {
  const { id } = await params;
  if (!isImageId(id)) return new Response(null, { status: 404 });
  const { data } = await (await createPlayerClient()).storage.from(IMAGE_BUCKET).download(id);
  const bytes = data && new Uint8Array(await data.arrayBuffer()), type = bytes && imageType(bytes);
  if (!type) return new Response(null, { status: 404 });
  return new Response(bytes, {
    headers: { "content-type": type, "x-content-type-options": "nosniff", "cache-control": "private, max-age=31536000, immutable" },
  });
}
