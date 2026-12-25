import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabasePublishableKey, supabaseUrl } from "@/lib/supabase/env";

/** Refreshes the session cookie and sends signed-out visitors to the login page. */
export async function proxy(request: NextRequest) {
  // `npm run demo` has no login. The first half is false in a build.
  if (process.env.NODE_ENV === "development" && process.env.DEMO === "1") return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (items, headers) => {
        for (const { name, value } of items) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of items) response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers ?? {})) response.headers.set(name, value);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const onLogin = request.nextUrl.pathname === "/login";
  if (signedIn !== onLogin) return response;
  // A redirect would look like a dropped connection to a Server Action. Let it answer "signed out" itself.
  if (request.headers.has("next-action")) return response;

  const redirect = NextResponse.redirect(new URL(signedIn ? "/" : "/login", request.url));
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  // Refreshed sessions must never be cached, on a redirect as much as on a page.
  for (const name of ["cache-control", "expires", "pragma"]) {
    const value = response.headers.get(name);
    if (value) redirect.headers.set(name, value);
  }
  return redirect;
}

export const config = {
  // The ingest route checks its own secret. The UI kit page only exists in development. The sign-in page shows the car.
  // The pictures of cars and helmets are plain artwork, so they skip the session check, which asks Supabase each time.
  matcher: ["/((?!api/ingest|kit|models/|cars/|helmets/|_next/static|_next/image|favicon.ico|icon|apple-icon|manifest).*)"],
};
