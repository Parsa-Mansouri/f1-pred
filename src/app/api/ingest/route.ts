import { createHash, timingSafeEqual } from "node:crypto";
import { createIngestDb } from "@/lib/ingest/db";
import { createJolpica } from "@/lib/ingest/jolpica";
import { createOpenF1 } from "@/lib/ingest/openf1";
import { ingest } from "@/lib/ingest/run";
import { createServiceClient } from "@/lib/supabase/service";

export const maxDuration = 60;

/** Leaves room inside maxDuration to save and report after the last request. */
const BUDGET_MS = 45_000;

const digest = (text: string) => createHash("sha256").update(text).digest();

function authorized(request: Request, secret: string | undefined): boolean {
  // Read the header first: it marks the handler as request-time under Cache Components.
  const given = request.headers.get("authorization") ?? "";
  if (!secret) return false;
  return timingSafeEqual(digest(given), digest(`Bearer ${secret}`));
}

async function handle(forceCalendar: boolean): Promise<Response> {
  try {
    const deadline = Date.now() + BUDGET_MS;
    const result = await ingest(
      {
        db: createIngestDb(createServiceClient()),
        openf1: createOpenF1({ deadline }),
        jolpica: createJolpica({ deadline }),
        now: Date.now,
      },
      { forceCalendar },
    );
    return Response.json({ ok: true, ...result });
  } catch (error) {
    console.error("ingest failed:", error instanceof Error ? error.message : "unknown error");
    return Response.json({ ok: false, error: "ingest_failed" }, { status: 500 });
  }
}

const refused = () => Response.json({ ok: false, error: "unauthorized" }, { status: 401 });

/** Supabase's scheduled job. */
export async function POST(request: Request): Promise<Response> {
  return authorized(request, process.env.INGEST_SECRET) ? handle(false) : refused();
}

/** Vercel's daily cron, which also forces a calendar sync. */
export async function GET(request: Request): Promise<Response> {
  return authorized(request, process.env.CRON_SECRET) ? handle(true) : refused();
}
