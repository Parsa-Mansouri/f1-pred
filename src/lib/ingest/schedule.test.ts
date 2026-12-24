/** Text checks on the migration. Its behaviour needs a database. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (name: string) =>
  readFileSync(new URL(`../../../supabase/migrations/${name}.sql`, import.meta.url), "utf8");
const body = (sql: string, name: string) => sql.split(`function ${name}(`)[1].split("$$;")[0];
const schedule = read("20270101000003_schedule");

describe("schedule migration", () => {
  it("ignores cancelled sessions when deciding what is due, as the claim does", () => {
    const due = body(schedule, "private.ingest_due");
    expect(due).toMatch(/not exists \([\s\S]*s\.cancelled/);
    expect(due).toContain("r.lease_until < now()");
  });

  it("warns when work is due but the secrets are missing", () => {
    const call = body(schedule, "private.call_ingest");
    expect(call.indexOf("ingest_due()")).toBeLessThan(call.indexOf("vault.decrypted_secrets"));
    expect(call).toContain("raise warning");
  });
});
