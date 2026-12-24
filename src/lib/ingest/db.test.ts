import { describe, expect, it } from "vitest";
import { toClaimed } from "./db";

describe("toClaimed", () => {
  // The jsonb_build_object in ingest_claim(), 20270101000002_functions.sql.
  const json = {
    id: 7,
    job: "results",
    weekendId: 1,
    kind: "race",
    season: 2027,
    round: 1,
    sessionKey: 92713105,
    gridSessionKey: 92713104,
    startsAt: "2027-03-14T15:00:00+00:00",
    endsAt: "2027-03-14T17:00:00+00:00",
    attempts: 3,
  };

  it("reads the camelCase JSON", () => {
    expect(toClaimed(json)).toEqual({ id: 7, job: "results", weekendId: 1, kind: "race", attempts: 3 });
  });

  it("is null when nothing is due", () => expect(toClaimed(null)).toBeNull());
});
