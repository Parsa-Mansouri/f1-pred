import type { AuditRow } from "@/app/admin/data";
import { CATEGORY_LABEL, SESSION_LABEL } from "@/lib/labels";
import type { Category, ResultStatus, SeasonBundle, SessionKind, Slot } from "@/lib/types";

const STATUS: Record<ResultStatus, string> = {
  finished: "finished", dnf: "retired", dns: "did not start", dsq: "disqualified",
};

interface Detail {
  kind?: SessionKind;
  reason?: string;
  rows?: { driverId: string; position: number | null; grid: number | null; status: ResultStatus }[];
  driverId?: string | null;
  constructorId?: string | null;
  carNumber?: number;
  startsAt?: string | null;
  cancelled?: boolean | null;
  code?: string;
  on?: boolean;
  category?: Category;
  predictorId?: string;
  cameTrue?: boolean;
}

export interface LogEntry {
  id: number;
  at: string;
  /** Null when the system did it. */
  slot: Slot | null;
  text: string;
  /** A new start time, to be shown after the text in the reader's zone. */
  startsAt: string | null;
  /** One line per corrected driver. */
  lines: string[] | null;
}

/** Each row of the change log as a sentence. Only these strings leave the server. */
export function logEntries(rows: AuditRow[], season: SeasonBundle): LogEntry[] {
  const driver = (id?: string | null) => {
    const d = season.drivers.find((x) => x.id === id);
    return d ? `${d.firstName} ${d.lastName}` : (id ?? "nobody");
  };
  const team = (id?: string | null) => season.constructors.find((c) => c.id === id)?.name ?? id ?? "no team";
  const player = (id?: string | null) => season.players.find((p) => p.id === id)?.name ?? "The system";

  return rows.map((row) => {
    const d = row.detail as Detail;
    const who = player(row.actor);
    const weekend = season.weekends.find((w) => w.id === row.weekend_id)?.name;
    const session = `${weekend ?? ""} ${d.kind ? SESSION_LABEL[d.kind].toLowerCase() : ""}`.trim();
    let text: string;
    switch (row.action) {
      case "override_result":
        text = `${who} corrected the ${session} result. Reason: ${d.reason}`;
        break;
      case "clear_override":
        text = `${who} removed the correction for ${driver(d.driverId)} in the ${session}.`;
        break;
      case "set_session":
        text = d.cancelled === true ? `${who} cancelled the ${session}.`
          : d.cancelled === false ? `${who} brought back the ${session}.`
          : d.startsAt ? `${who} set a new start time for the ${session}:`
          : `${who} put the ${session} back to the calendar time.`;
        break;
      case "requeue":
        text = `${who} asked for the ${session} to be fetched again.`;
        break;
      case "add_driver":
        text = `${who} created the driver ${driver(d.driverId)} (${d.code}).`;
        break;
      case "set_entry":
        text = `${who} entered ${driver(d.driverId)} for ${team(d.constructorId)}, number ${d.carNumber}, at the ${weekend}.`;
        break;
      case "remove_entry":
        text = `${who} took ${driver(d.driverId)} off the ${weekend}.`;
        break;
      case "set_champions":
        text = `${who} set the champions: ${driver(d.driverId)} and ${team(d.constructorId)}.`;
        break;
      case "set_double":
        text = `${who} ${d.on ? "put their double points on" : "took their double points off"} the ${weekend}.`;
        break;
      case "ruling_changed":
        text = `${who} changed the ruling on ${player(d.predictorId)}'s ${CATEGORY_LABEL[d.category!].toLowerCase()} at the ${weekend} to ${d.cameTrue ? "it came true" : "it didn't come true"}.`;
        break;
      default:
        text = `${who} made a change (${row.action.replace(/_/g, " ")}).`;
    }
    return {
      id: row.id,
      at: row.at,
      slot: season.players.find((p) => p.id === row.actor)?.slot ?? null,
      text,
      startsAt: row.action === "set_session" && d.cancelled == null && d.startsAt ? d.startsAt : null,
      lines: d.rows?.map((r) =>
        `${driver(r.driverId)}: ${r.position ? `P${r.position}` : "no position"}, ${STATUS[r.status]}${r.grid ? `, grid ${r.grid}` : ""}`) ?? null,
    };
  });
}
