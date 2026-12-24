/** Test support: reads the recorded API responses. Imported by tests only. */
import { readFileSync } from "node:fs";
import { rowsOf, type JolpicaRace, type JolpicaRow } from "./jolpica";
import type { Entrant } from "./normalize";
import type { OpenF1Driver } from "./openf1";
import type { SessionKind } from "@/lib/types";

const read = (path: string) => JSON.parse(readFileSync(new URL(`../../../fixtures/${path}`, import.meta.url), "utf8"));

export const f1 = <T>(endpoint: string, key: number | string): T[] => read(`openf1/${endpoint}-${key}.json`);

export const races = (name: string): JolpicaRace[] => read(`jolpica/${name}.json`).MRData.RaceTable.Races;

export const jolpicaRows = (name: string, kind: SessionKind): JolpicaRow[] => rowsOf(races(name)[0], kind);

/** The 22 entrants of a weekend, taken from a drivers response. The code doubles as the id. */
export const entrantsFrom = (key: number): Entrant[] =>
  f1<OpenF1Driver>("drivers", key).map((d) => ({
    driverId: d.name_acronym!,
    code: d.name_acronym!,
    constructorId: d.team_name!,
  }));
