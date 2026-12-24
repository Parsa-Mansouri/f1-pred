/** Turns race control shouting into sentences, and folds follow-ups into one incident. */
import type { Driver, EvidenceRow } from "@/lib/types";

export interface Incident {
  key: string;
  lap: number | null;
  title: string;
  detail: string;
  /** The latest decision, if the messages give one. */
  outcome: string | null;
  penalty: boolean;
  original: { lap: number | null; text: string }[];
}

const PATTERN =
  /^(?:(q[1-3]) )?(?:update: )?(?:(turn \d+) )?incident involving cars? (.+?) (noted|under investigation|will be investigated after the \w+|reviewed no further investigation|no further action|no further investigation)(?: - (.+))?$/;

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function outcomeWords(status: string): string {
  if (status.startsWith("no further") || status.startsWith("reviewed")) return "No further action";
  if (status.startsWith("will be")) return "To be looked at after the session";
  return capital(status);
}

export function readIncidents(incidents: EvidenceRow["incidents"], drivers: Driver[], selfId: string): Incident[] {
  const byCode = new Map(drivers.map((d) => [d.code.toLowerCase(), d]));
  const names = (s: string) =>
    s.replace(/(?:\bcars? )?\b\d+ \(([a-z]{3})\)/g, (all, code: string) => byCode.get(code)?.lastName ?? all);
  const tidy = (s: string) => capital(names(s)).replace(/\bfia\b/gi, "FIA").replace(/\bdrs\b/g, "DRS").replace(/\bq([1-3])\b/g, "Q$1");

  const found = new Map<string, Incident>();
  for (const message of incidents) {
    const text = message.text
      .toLowerCase()
      .replace(/^fia stewards: /, "")
      .replace(/\s*\(\d{1,2}:\d{2}:\d{2}\)/g, "");
    const match = PATTERN.exec(text);
    const [, segment, turn, cars = "", status, reason] = match ?? [];
    const key = match ? [segment, turn, cars, reason].join("|") : `${message.lap}|${message.text}`;

    let incident = found.get(key);
    if (!incident) {
      const others = [...cars.matchAll(/\(([a-z]{3})\)/g)]
        .flatMap(([, code]) => byCode.get(code) ?? [])
        .filter((d) => d.id !== selfId)
        .map((d) => d.lastName);
      const where = [segment?.toUpperCase(), turn && capital(turn), others.length > 0 && `with ${others.join(", ")}`];
      incident = {
        key,
        lap: message.lap,
        title: match ? tidy(reason ?? "incident") : tidy(text.replace(" - ", ": ")),
        detail: where.filter(Boolean).join(", "),
        outcome: null,
        penalty: false,
        original: [],
      };
      found.set(key, incident);
    }
    if (status) incident.outcome = outcomeWords(status);
    incident.penalty ||= message.kind === "penalty";
    incident.original.push({ lap: message.lap, text: message.text });
  }
  return [...found.values()].sort((a, b) => (a.lap ?? 0) - (b.lap ?? 0));
}
