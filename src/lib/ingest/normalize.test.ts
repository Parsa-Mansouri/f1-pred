import { describe, expect, it } from "vitest";
import type { SessionKind } from "@/lib/types";
import { entrantsFrom, f1, jolpicaRows, races } from "./fixtures";
import { carsNamed, fromJolpica, fromOpenF1, incidentKind, lapSeconds, toEvidence, type IngestRow, type Normalized } from "./normalize";
import type { OpenF1Driver, OpenF1Grid, OpenF1Pit, OpenF1Radio, OpenF1RaceControl, OpenF1Result, OpenF1Stint } from "./openf1";

const singapore = entrantsFrom(11388);
const abuDhabi = entrantsFrom(11436);
// Shanghai and Miami have no recorded drivers list, but the line-up matches Singapore's.
const results = (key: number) => f1<OpenF1Result>("session_result", key);
const openf1 = (kind: SessionKind, key: number, entrants = singapore, gridKey?: number) =>
  fromOpenF1(
    kind,
    { results: results(key), drivers: f1("drivers", 11388), grid: gridKey ? f1<OpenF1Grid>("starting_grid", gridKey) : [] },
    entrants,
  );
const rows = (n: Normalized): IngestRow[] => {
  if (!n.ok) throw new Error(n.reason);
  return n.rows;
};
const by = (list: IngestRow[], id: string) => list.find((r) => r.driverId === id)!;

/** Every field on which the two sources disagree, as "CODE.field openf1/jolpica". */
function differences(a: IngestRow[], b: IngestRow[]): string[] {
  return a.flatMap((row) => {
    const other = by(b, row.driverId);
    return (Object.keys(row) as (keyof IngestRow)[])
      .filter((k) => JSON.stringify(row[k]) !== JSON.stringify(other[k]))
      .map((k) => `${row.driverId}.${k} ${JSON.stringify(row[k])}/${JSON.stringify(other[k])}`);
  });
}

describe("OpenF1 and Jolpica agree", () => {
  const cases: [string, SessionKind, number, number | undefined, string, typeof singapore][] = [
    ["Singapore race", "race", 11388, 11384, "results-2026-17", singapore],
    ["Singapore sprint", "sprint", 11383, 11379, "sprint-2026-17", singapore],
    ["Singapore qualifying", "qualifying", 11384, undefined, "qualifying-2026-17", singapore],
    ["Abu Dhabi race", "race", 11436, 11432, "results-2026-last", abuDhabi],
    ["Abu Dhabi qualifying", "qualifying", 11432, undefined, "qualifying-2026-last", abuDhabi],
  ];

  it.each(cases)("%s", (_, kind, key, gridKey, file, entrants) => {
    const drivers = f1<never>("drivers", entrants === singapore ? 11388 : 11436);
    const grid = gridKey ? f1<OpenF1Grid>("starting_grid", gridKey) : [];
    const a = rows(fromOpenF1(kind, { results: results(key), drivers, grid }, entrants));
    const b = rows(fromJolpica(kind, jolpicaRows(file, kind), entrants));
    expect(a).toHaveLength(22);
    expect(differences(a, b)).toEqual([]);
  });
});

describe("Miami sprint, with a DSQ and two DNS", () => {
  it("agrees on everything but the grid, which is not recorded", () => {
    const a = rows(openf1("sprint", 11275));
    const b = rows(fromJolpica("sprint", jolpicaRowsOfRound("4"), singapore));
    expect(differences(a, b).filter((d) => !d.includes(".grid "))).toEqual([]);
  });
});

describe("fromOpenF1", () => {
  it("treats a qualifying position of RT as null", () => {
    const list = rows(openf1("qualifying", 11384));
    expect(by(list, "HAD")).toMatchObject({ position: null, status: "finished", qualifyingTimes: [null, null, null] });
    expect(list.filter((r) => r.position !== null)).toHaveLength(21);
  });

  it("keeps a classified DNF and reads laps down", () => {
    const sprint = rows(openf1("sprint", 11383, singapore, 11379));
    expect(by(sprint, "PIA")).toMatchObject({ position: 14, status: "dnf", grid: 4 });
    const race = rows(openf1("race", 11388, singapore, 11384));
    expect(by(race, "PER")).toMatchObject({ lapsDown: 2, gapSeconds: null });
  });

  it.each([
    ["sprint", 11275, ["HUL", "LIN"], ["BOR"]],
    ["race", 11245, ["PIA", "NOR", "BOR", "ALB"], []],
  ] as const)("gives DNS and DSQ no position (%s %i)", (kind, key, dns, dsq) => {
    const list = rows(openf1(kind, key));
    for (const id of dns) expect(by(list, id)).toMatchObject({ status: "dns", position: null, laps: null });
    for (const id of dsq) expect(by(list, id)).toMatchObject({ status: "dsq", position: null, laps: null });
  });

  it("treats a grid of 0 as null", () => {
    const n = fromOpenF1("race", { results: results(11388), drivers: f1("drivers", 11388), grid: [{ driver_number: 3, position: 0 }] }, singapore);
    expect(by(rows(n), "VER").grid).toBeNull();
  });

  it("names an unknown driver instead of dropping the row", () => {
    const n = openf1("race", 11388, singapore.filter((e) => e.code !== "VER"));
    expect(n).toMatchObject({ ok: false, unknownDrivers: ["VER (car 3)"] });
    expect(n.ok === false && n.reason).toContain("admin_add_driver");
  });
});

describe("completeness gate", () => {
  const source = results(11388);
  const run = (list: OpenF1Result[]) => fromOpenF1("race", { results: list, drivers: f1("drivers", 11388), grid: [] }, singapore);

  it.each([
    ["nothing", [], "No results"],
    ["a missing entrant", source.slice(0, -1), "Missing entrants"],
    ["no winner", source.map((r) => (r.position === 1 ? { ...r, position: null } : r)), "No winner"],
    ["a gap in positions", source.map((r) => (r.position === 2 ? { ...r, position: null } : r)), "contiguous"],
    ["a repeated position", source.map((r) => (r.position === 2 ? { ...r, position: 3 } : r)), "contiguous"],
    ["a driver twice", [...source, source[0]], "twice"],
  ])("rejects %s", (_, list, reason) => {
    const n = run(list);
    expect(n.ok === false && n.reason).toContain(reason);
  });
});

describe("Jolpica details", () => {
  it("takes the position from positionText", () => {
    const list = rows(fromJolpica("race", jolpicaRows("results-2026-17", "race"), singapore));
    expect(by(list, "STR")).toMatchObject({ position: null, status: "dnf" });
  });

  it("reads DNS and DSQ", () => {
    const miami = fromJolpica("sprint", jolpicaRowsOfRound("4"), singapore);
    expect(by(rows(miami), "BOR")).toMatchObject({ status: "dsq", position: null, laps: null });
    expect(by(rows(miami), "HUL")).toMatchObject({ status: "dns", position: null });
  });

  it("parses lap times", () => {
    expect(lapSeconds("1:33.241")).toBe(93.241);
    expect(lapSeconds("59.5")).toBe(59.5);
    expect(lapSeconds("")).toBeNull();
    expect(lapSeconds(undefined)).toBeNull();
  });
});

function jolpicaRowsOfRound(round: string) {
  return races("sprint-2026").find((r) => r.round === round)!.SprintResults!;
}

describe("race control", () => {
  it("reads every car named in the text", () => {
    expect(carsNamed("CAR 10 (GAS)")).toEqual([{ number: 10, code: "GAS" }]);
    expect(carsNamed("TURN 6 INCIDENT INVOLVING CARS 41 (LIN) AND 10 (GAS) NOTED (17:04:14)").map((c) => c.code)).toEqual(["LIN", "GAS"]);
    expect(carsNamed("CARS 1 (NOR), 81 (PIA) AND 16 (LEC)").map((c) => c.code)).toEqual(["NOR", "PIA", "LEC"]);
    expect(carsNamed("CAR 6 (HAD) LAP DELETED 20:57:43 (PIT)").map((c) => c.code)).toEqual(["HAD"]);
  });

  it("classifies messages and drops noise", () => {
    expect(incidentKind("FIA STEWARDS: 5 SECOND TIME PENALTY FOR CAR 10 (GAS)", null)).toBe("penalty");
    expect(incidentKind("FIA STEWARDS: PENALTY SERVED - 5 SECOND TIME PENALTY FOR CAR 10 (GAS)", null)).toBeNull();
    expect(incidentKind("FIA STEWARDS: INCIDENT INVOLVING CAR 1 (NOR) UNDER INVESTIGATION", null)).toBe("investigation");
    expect(incidentKind("TURN 6 INCIDENT INVOLVING CAR 1 (NOR) NOTED", null)).toBe("incident");
    expect(incidentKind("BLACK AND WHITE FLAG FOR CAR 18 (STR) - TRACK LIMITS", "BLACK AND WHITE")).toBe("flag");
    expect(incidentKind("WAVED BLUE FLAG FOR CAR 77 (BOT)", "BLUE")).toBeNull();
    expect(incidentKind("CAR 3 (VER) TIME 1:29.220 DELETED - TRACK LIMITS", null)).toBeNull();
  });

  it("builds evidence for Abu Dhabi", () => {
    const { rows: list, unknownDrivers } = toEvidence(
      {
        drivers: f1("drivers", 11436),
        raceControl: f1<OpenF1RaceControl>("race_control", 11436),
        radio: f1<OpenF1Radio>("team_radio", 11436),
        pits: f1<OpenF1Pit>("pit", 11436),
        stints: f1<OpenF1Stint>("stints", 11436),
      },
      abuDhabi,
    );
    expect(unknownDrivers).toEqual([]);
    expect(list).toHaveLength(22);
    const of = (id: string) => list.find((r) => r.driverId === id)!;
    expect(of("GAS").incidents.filter((i) => i.kind === "penalty")).toHaveLength(1);
    expect(of("LIN").incidents.map((i) => i.kind)).toEqual(["incident", "investigation"]);
    expect(of("VER").radio.length).toBeGreaterThan(0);
    expect(of("VER").pits[0]).toEqual({ lap: 14, laneSeconds: 21.464, stopSeconds: 2.5 });
    expect(of("LEC").stints[0]).toEqual({ compound: "SOFT", lapStart: 1, lapEnd: 21, ageAtStart: 0 });
  });

  it("builds evidence for the Singapore sprint weekend and reports unknown drivers", () => {
    for (const key of [11383, 11388]) {
      const data = {
        drivers: f1<never>("drivers", key),
        raceControl: f1<OpenF1RaceControl>("race_control", key),
        radio: f1<OpenF1Radio>("team_radio", key),
        pits: f1<OpenF1Pit>("pit", key),
        stints: f1<OpenF1Stint>("stints", key),
      };
      expect(toEvidence(data, singapore).unknownDrivers).toEqual([]);
      expect(toEvidence(data, singapore.filter((e) => e.code !== "BEA")).unknownDrivers).toEqual(["BEA (car 87)"]);
    }
  });
});

describe("withdrawn drivers", () => {
  const drivers = f1<OpenF1Driver>("drivers", 11388);
  const noStroll = drivers.filter((d) => d.name_acronym !== "STR");
  const raced = results(11388).filter((r) => r.driver_number !== 18);
  const run = (list: OpenF1Driver[]) => fromOpenF1("race", { results: raced, drivers: list, grid: [] }, singapore);

  it("adds a DNS row for an entrant absent from results and driver list", () => {
    expect(by(rows(run(noStroll)), "STR")).toMatchObject({ status: "dns", position: null });
  });

  it("waits while the driver is still listed", () => {
    expect(run(drivers)).toMatchObject({ ok: false, reason: "Missing entrants: STR" });
  });

  it("does the same for Jolpica, given OpenF1's list", () => {
    const source = jolpicaRows("results-2026-17", "race").filter((r) => r.Driver.code !== "STR");
    expect(by(rows(fromJolpica("race", source, singapore, noStroll)), "STR").status).toBe("dns");
    expect(fromJolpica("race", source, singapore).ok).toBe(false);
  });

  it("does not take a half-published list for mass withdrawal", () => {
    const top = results(11388).slice(0, 10);
    const listed = drivers.filter((d) => top.some((r) => r.driver_number === d.driver_number));
    expect(fromOpenF1("race", { results: top, drivers: listed, grid: [] }, singapore).ok).toBe(false);
  });
});

describe("driver list problems", () => {
  const drivers = f1<OpenF1Driver>("drivers", 11388);

  it.each([
    ["an empty list", []],
    ["a null code", drivers.map((d) => (d.driver_number === 3 ? { ...d, name_acronym: null } : d))],
  ])("treats %s as incomplete, not unknown", (_, list) => {
    const n = fromOpenF1("race", { results: results(11388), drivers: list, grid: [] }, singapore);
    expect(n).toMatchObject({ ok: false, unknownDrivers: [] });
    expect(n.ok === false && n.reason).toContain("no code");
  });

  it("notes a team that differs, keeping the entered one", () => {
    const entrants = singapore.map((e) => ({
      ...e,
      constructorId: e.code === "VER" ? "rb" : e.constructorId,
      openf1Names: e.code === "VER" ? ["Racing Bulls"] : [e.constructorId],
    }));
    const n = openf1("race", 11388, entrants);
    expect(n.ok && n.notes).toEqual(["Team mismatch: VER is Red Bull Racing at OpenF1 but entered for rb"]);
    expect(by(rows(n), "VER").constructorId).toBe("rb");
  });
});
