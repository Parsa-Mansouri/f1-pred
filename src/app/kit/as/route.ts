import { NextResponse, type NextRequest } from "next/server";
import { createPlayerClient } from "@/lib/supabase/server";

/** Development only: /kit/as?player=one signs in as a local test player. */
export async function GET(request: NextRequest) {
  const player = request.nextUrl.searchParams.get("player");
  if (process.env.NODE_ENV !== "development" || (player !== "one" && player !== "two")) {
    return new NextResponse(null, { status: 404 });
  }
  const supabase = await createPlayerClient();
  const { error } = await supabase.auth.signInWithPassword({ email: `${player}@example.test`, password: "local-test-only" });
  if (error) return new NextResponse(error.message, { status: 500 });
  const host = request.headers.get("host") ?? request.nextUrl.host;
  return NextResponse.redirect(`http://${host}/`);
}
