import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabasePublishableKey, supabaseUrl } from "./env";

/** Acts as the signed-in player, so row-level security applies. */
export async function createPlayerClient() {
  // `npm run demo`. The first half is false in a build, so none of this ships.
  if (process.env.NODE_ENV === "development" && process.env.DEMO === "1") return (await import("./demo")).createDemoClient();
  const store = await cookies();
  return createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (items) => {
        try {
          for (const { name, value, options } of items) store.set(name, value, options);
        } catch {
          // Server Components cannot write cookies. The proxy refreshes the session instead.
        }
      },
    },
  });
}
