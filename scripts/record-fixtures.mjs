// Records raw API responses so tests run offline. Existing files are kept, so it can resume.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const UA = { "User-Agent": "f1-predictions/0.1", Accept: "application/json" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function record(file, url) {
  if (existsSync(file)) return false;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
    if (res.ok) {
      const text = JSON.stringify(await res.json());
      writeFileSync(file, text);
      console.log("ok", file, text.length);
      return true;
    }
    console.log(res.status, url);
    if (res.status === 404) return true;
    await sleep(5000 * attempt);
  }
  return true;
}

async function openf1() {
  const base = "https://api.openf1.org/v1/";
  const dir = "fixtures/openf1/";
  const get = async (endpoint, query, name) => {
    if (await record(`${dir}${endpoint}-${name}.json`, `${base}${endpoint}?${query}`)) await sleep(2100);
  };
  await get("sessions", "year=2026", "2026");
  await get("sessions", "year=2027", "2027");
  await get("meetings", "year=2027", "2027");
  const all = JSON.parse(readFileSync(`${dir}sessions-2026.json`, "utf8"));
  const sprintMeeting = all.find((s) => s.session_key === 11383).meeting_key;
  const key = (name) => all.find((s) => s.meeting_key === sprintMeeting && s.session_name === name).session_key;
  console.log("sprint meeting", sprintMeeting);
  for (const k of [11436, 11383, key("Race")])
    for (const e of ["session_result", "drivers", "race_control", "team_radio", "pit", "stints"])
      await get(e, `session_key=${k}`, k);
  for (const k of [11432, key("Qualifying")])
    for (const e of ["session_result", "starting_grid"]) await get(e, `session_key=${k}`, k);
  for (const e of ["drivers", "race_control", "team_radio", "stints"])
    await get(e, `session_key=${key("Qualifying")}`, key("Qualifying"));
  await get("starting_grid", `session_key=${key("Sprint Qualifying")}`, key("Sprint Qualifying"));
  for (const k of [11275, 11245]) await get("session_result", `session_key=${k}`, k);
}

async function jolpica() {
  const base = "https://api.jolpi.ca/ergast/f1/2026/";
  await record("fixtures/jolpica/races-2026.json", `${base}races/?format=json&limit=40`);
  for (const kind of ["results", "qualifying"])
    await record(`fixtures/jolpica/${kind}-2026-last.json`, `${base}last/${kind}/?format=json&limit=40`);
  // Round 17 is Singapore, the sprint weekend used by the replay test.
  for (const kind of ["results", "qualifying", "sprint"])
    await record(`fixtures/jolpica/${kind}-2026-17.json`, `${base}17/${kind}/?format=json&limit=40`);
}

await Promise.all([openf1(), jolpica()]);
