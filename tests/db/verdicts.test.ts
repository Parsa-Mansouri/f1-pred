/** Flop and surprise votes, and rulings on Bold and Other picks. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ONE, TWO, clients, lock, makeWeekend, outcome, refuses, resultRows, rpc, sql, vote, weekend, wipe,
} from "./helpers";

let c: Awaited<ReturnType<typeof clients>>;
beforeAll(async () => {
  wipe();
  c = await clients();
});
afterAll(wipe);

const lec = { type: "driver", driverId: "leclerc" };
const ham = { type: "driver", driverId: "hamilton" };
const ferrari = { type: "team", constructorId: "ferrari" };

const results = (w: number) =>
  rpc(c.service, "ingest_save_results",
    { p_weekend: w, p_kind: "race", p_rows: resultRows(), p_source: "openf1", p_final: false });
const flop = async (w: number) => (await weekend(c.one, w)).verdicts[0];

describe("voting", () => {
  it("needs race results", async () => {
    const w = makeWeekend();
    expect(await vote(c.one, w, "flop", lec)).toBe("no_results");
    expect((await flop(w)).status).toBe("waiting");
    await results(w);
    expect(await flop(w)).toEqual({
      category: "flop", status: "voting", round: 1, rounds: [{ round: 1, votes: {}, votedBy: [] }], agreed: null,
    });
  });

  it("goes to another round when the votes differ, until they agree", async () => {
    const w = makeWeekend();
    await results(w);
    expect(await vote(c.one, w, "flop", lec)).toBe("ok");
    expect(await vote(c.one, w, "flop", ham)).toBe("already_voted");
    expect(await vote(c.two, w, "flop", ham)).toBe("ok");
    expect(await flop(w)).toMatchObject({
      status: "voting", round: 2, agreed: null,
      rounds: [{ round: 1, votes: { [ONE]: lec, [TWO]: ham } }, { round: 2, votes: {}, votedBy: [] }],
    });
    await vote(c.two, w, "flop", { type: "nobody" });
    await vote(c.one, w, "flop", { type: "nobody" });
    expect(await flop(w)).toMatchObject({ status: "agreed", round: 2, agreed: { type: "nobody" } });
    expect(await vote(c.one, w, "flop", lec)).toBe("already_agreed");
  });

  it("takes a team only with both sides of the garage", async () => {
    const w = makeWeekend();
    await results(w);
    expect(await vote(c.one, w, "flop", ferrari)).toBe("invalid_pick");
    for (const bad of [{ type: "driver", driverId: "ocon" }, { type: "team", constructorId: "x" }, { type: "other" }]) {
      expect(await vote(c.one, w, "flop", bad, true)).toBe("invalid_pick");
    }
    expect(await vote(c.one, w, "bold", lec)).toBe("invalid_pick");
    expect(await vote(c.one, w, "flop", ferrari, true)).toBe("ok");
    expect(await vote(c.two, w, "flop", ferrari, true)).toBe("ok");
    expect(await flop(w)).toMatchObject({ status: "agreed", agreed: ferrari });
  });

  it("resolves simultaneous votes exactly once", async () => {
    const w = makeWeekend();
    await results(w);
    for (let i = 0; i < 20; i++) {
      sql(`delete from public.votes where weekend_id = ${w};
        update public.vote_state set round = 1, agreed_at = null where weekend_id = ${w};`);
      const same = i % 2 === 0;
      expect(await Promise.all([vote(c.one, w, "flop", lec), vote(c.two, w, "flop", same ? lec : ham)]))
        .toEqual(["ok", "ok"]);
      expect(sql(`select round || ',' || (agreed_at is not null) from public.vote_state
        where weekend_id = ${w} and category = 'flop';`)).toBe(same ? "1,true" : "2,false");
    }
  }, 60000);
});

describe("rulings", () => {
  const rule = (client: typeof c.one, w: number, cat: string, cameTrue: boolean) =>
    outcome(client, "rule_pick", { p_weekend: w, p_category: cat, p_came_true: cameTrue });

  it("rules only on the other player's Bold or Other pick, after results and the reveal", async () => {
    const w = makeWeekend();
    await lock(c.one, w, "bold", { text: "rain at the end" });
    await lock(c.one, w, "flop", { target: { type: "other", text: "all Mercedes engines" } });
    await lock(c.one, w, "surprise", { target: lec });
    expect(await rule(c.two, w, "bold", true)).toBe("no_results");
    await results(w);
    expect(await rule(c.two, w, "bold", true)).toBe("not_revealed");
    await lock(c.two, w, "bold", { text: "no rain at all" });
    await lock(c.two, w, "surprise", { target: ham });
    expect(await rule(c.two, w, "surprise", true)).toBe("nothing_to_rule"); // A driver pick is voted on.
    await lock(c.two, w, "flop", { target: ham });
    expect(await rule(c.one, w, "flop", true)).toBe("nothing_to_rule"); // Only player one wrote an Other.
    expect(await rule(c.two, w, "race_top5", true)).toBe("nothing_to_rule");

    expect(await rule(c.two, w, "flop", true)).toBe("ok");
    expect(await rule(c.two, w, "bold", true)).toBe("ok");
    expect(await rule(c.two, w, "bold", false)).toBe("ok");
    expect((await weekend(c.one, w)).rulings).toEqual([
      { category: "flop", predictorId: ONE, ruledBy: TWO, cameTrue: true },
      { category: "bold", predictorId: ONE, ruledBy: TWO, cameTrue: false },
    ]);
    const { data } = await c.one.from("audit_log").select("action, detail").eq("weekend_id", w);
    expect(data).toEqual([{ action: "ruling_changed", detail: { category: "bold", predictorId: ONE, cameTrue: false } }]);
    await refuses(c.one, "rule_pick", { p_weekend: -1, p_category: "bold", p_came_true: true }, "no_results");
  });
});
