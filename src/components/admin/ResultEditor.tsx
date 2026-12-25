"use client";

import { useRef, useState } from "react";
import { DriverGrid } from "@/components/pick/DriverGrid";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { Notice } from "@/components/ui/Notice";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { TextField } from "@/components/ui/TextField";
import { clearOverride, overrideResult, type OverrideRow } from "@/lib/data/actions";
import type { Constructor, Driver, Entry, ResultStatus, SessionKind } from "@/lib/types";
import { Confirm, type Wording } from "./Confirm";
import { Stepper } from "./Stepper";
import { ROW } from "./styles";

export interface EditorRow {
  driverId: string;
  constructorId: string;
  position: number | null;
  grid: number | null;
  /** Null when there is no result for this driver yet. */
  status: ResultStatus | null;
  overridden: boolean;
  source: "openf1" | "jolpica" | null;
  reason: string | null;
  entered: boolean;
}

type Change = Pick<OverrideRow, "position" | "grid" | "status">;

const STATUS: Record<ResultStatus, string> = {
  finished: "Finished", dnf: "Retired", dns: "Did not start", dsq: "Disqualified",
};
const STATUS_OPTIONS: { value: ResultStatus; label: string }[] = [
  { value: "finished", label: "Finished" },
  { value: "dnf", label: "Retired" },
  { value: "dns", label: "No start" },
  { value: "dsq", label: "DSQ" },
];
const SOURCE = { openf1: "OpenF1", jolpica: "Jolpica" };
const unplacedStatus = (s: ResultStatus) => s === "dns" || s === "dsq";

const WORDING: Wording = {
  not_started: "The session hasn't started, so it has no result yet.",
  invalid_pick: "The database refused these rows. The reason needs 3 to 280 characters, and a driver who did not start or was disqualified can't have a position.",
  duplicate_position: "Two drivers would share a finishing position. Change the other one in the same save.",
};

export function ResultEditor({ weekendId, kind, started, rows, entries, drivers, constructors }: {
  weekendId: number;
  kind: SessionKind;
  started: boolean;
  rows: EditorRow[];
  entries: Entry[];
  drivers: Driver[];
  constructors: Constructor[];
}) {
  const hasResult = rows.some((r) => r.status);
  const [mode, setMode] = useState<"correct" | "whole">(hasResult ? "correct" : "whole");
  const [changes, setChanges] = useState<Record<string, Change>>({});
  // Whole result: finishing order, then what happened to everyone.
  const [order, setOrder] = useState<string[]>([]);
  const [step, setStep] = useState<"order" | "check">("order");
  const [statuses, setStatuses] = useState<Record<string, ResultStatus>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Change>({ position: null, grid: null, status: "finished" });
  const [ask, setAsk] = useState<"save" | "clear" | null>(null);
  const [clearing, setClearing] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);

  const top = useRef<HTMLDivElement>(null);
  // The button just pressed is gone in the next step, so the keyboard would be left nowhere.
  const toTop = () => {
    window.scrollTo(0, 0);
    top.current?.focus({ preventScroll: true });
  };

  const driverOf = (id: string) => drivers.find((d) => d.id === id)!;
  const teamOf = (id: string) => constructors.find((c) => c.id === rows.find((r) => r.driverId === id)?.constructorId);
  const nameOf = (id: string) => `${driverOf(id).firstName} ${driverOf(id).lastName}`;
  const entered = rows.filter((r) => r.entered);
  const unplaced = entered.filter((r) => !order.includes(r.driverId));

  const wholeRow = (r: EditorRow): OverrideRow => {
    const at = order.indexOf(r.driverId);
    const status = statuses[r.driverId] ?? (at >= 0 ? "finished" : "dnf");
    return {
      driverId: r.driverId,
      constructorId: r.constructorId,
      position: at >= 0 && !unplacedStatus(status) ? at + 1 : null,
      grid: changes[r.driverId]?.grid ?? r.grid,
      status,
    };
  };
  const outgoing: OverrideRow[] =
    mode === "whole"
      ? entered.map(wholeRow)
      : Object.entries(changes).map(([driverId, c]) => ({
          driverId,
          constructorId: rows.find((r) => r.driverId === driverId)!.constructorId,
          ...c,
        }));

  // What the classification would read after saving.
  const after = new Map(rows.filter((r) => r.status).map((r) => [r.driverId, r.position]));
  for (const r of outgoing) after.set(r.driverId, r.position);
  const taken = new Map<number, string[]>();
  for (const [id, position] of after) if (position !== null) taken.set(position, [...(taken.get(position) ?? []), id]);
  const clashes = [...taken]
    .filter(([, ids]) => ids.length > 1)
    .sort(([a], [b]) => a - b)
    .map(([position, ids]) => `P${position}: ${ids.map((id) => driverOf(id).code).join(" and ")}`);

  function open(id: string) {
    const row = rows.find((r) => r.driverId === id)!;
    const current =
      mode === "whole"
        ? wholeRow(row)
        : (changes[id] ?? { position: row.position, grid: row.grid, status: row.status ?? "finished" });
    setDraft({ position: current.position, grid: current.grid, status: current.status });
    setEditing(id);
  }

  function keep() {
    const id = editing!;
    const next = unplacedStatus(draft.status) ? { ...draft, position: null } : draft;
    if (mode === "whole") {
      setStatuses((s) => ({ ...s, [id]: next.status }));
      setChanges((c) => ({ ...c, [id]: next }));
      // Someone who didn't start has no place, so everyone behind moves up.
      if (unplacedStatus(next.status)) setOrder((o) => o.filter((x) => x !== id));
    } else {
      const row = rows.find((r) => r.driverId === id)!;
      setChanges((c) => {
        const rest = { ...c };
        delete rest[id];
        const same = row.status === next.status && row.position === next.position && row.grid === next.grid;
        return same ? rest : { ...rest, [id]: next };
      });
    }
    setEditing(null);
  }

  function line(r: EditorRow, value: OverrideRow | EditorRow, changed: boolean, look: "podium" | "row" | "out" = "row") {
    const driver = driverOf(r.driverId);
    const note = [
      value.status ? STATUS[value.status] : "No result",
      value.grid ? `grid ${value.grid}` : "",
      mode === "correct" && !changed && !r.overridden && r.source ? `from ${SOURCE[r.source]}` : "",
    ].filter(Boolean).join(", ");
    const flag = changed ? "Not saved" : mode === "correct" && r.overridden ? "Overridden" : null;
    const ring = changed && "shadow-[inset_0_0_0_3px_var(--color-chalk)]";
    const bar = { background: teamOf(r.driverId)?.colour };
    return (
      <li key={r.driverId} className={cx("min-w-0", look === "row" && "mb-1.5 break-inside-avoid")}>
        {look === "podium" ? (
          <button type="button" className={cx(ROW, "h-full flex-col items-start! justify-start gap-1! px-2! py-3! lg:p-6!", ring)} onClick={() => open(r.driverId)}>
            <span className="big tabular text-4xl lg:text-6xl">{value.position ?? "–"}</span>
            <span aria-hidden className="mt-1 h-1.5 w-10 rounded-full" style={bar} />
            <span className="block w-full truncate text-[0.9375rem] font-medium lg:text-2xl">{driver.lastName}</span>
            <span className="block text-sm text-chalk-soft">{driver.code}<span className="max-lg:hidden">, {note}</span></span>
            {flag && <span className="text-sm font-medium">{flag}</span>}
          </button>
        ) : (
          <button type="button" className={cx(ROW, look === "out" && "bg-transparent! shadow-[inset_0_0_0_1px_var(--color-rule)] hover:bg-lift-2!", ring)} onClick={() => open(r.driverId)}>
            <span className="big tabular w-8 shrink-0 text-center text-2xl">{value.position ?? "–"}</span>
            <span aria-hidden className="h-9 w-1.5 shrink-0 rounded-full" style={bar} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">
                {driver.lastName}
                <span className="ml-2 text-sm font-normal text-chalk-soft">{driver.code}</span>
              </span>
              <span className="block truncate text-sm text-chalk-soft">{note}</span>
            </span>
            {flag && <span className="shrink-0 text-sm font-medium">{flag}</span>}
          </button>
        )}
      </li>
    );
  }

  /** The podium large, the rest of the order in columns, and the unplaced apart. */
  function board(list: EditorRow[], shown: (r: EditorRow) => [OverrideRow | EditorRow, boolean], place: (r: EditorRow) => number | null) {
    const podium = list.filter((r) => (place(r) ?? 99) <= 3);
    const rest = list.filter((r) => (place(r) ?? 0) > 3);
    const out = list.filter((r) => place(r) === null);
    const draw = (r: EditorRow, look: "podium" | "row" | "out") => line(r, ...shown(r), look);
    return (
      <>
        {podium.length > 0 && <ul className="grid grid-cols-3 gap-2 lg:gap-3">{podium.map((r) => draw(r, "podium"))}</ul>}
        {rest.length > 0 && (
          <ul className="mt-3 gap-3 sm:columns-2 lg:columns-3 min-[100rem]:columns-4">{rest.map((r) => draw(r, "row"))}</ul>
        )}
        {out.length > 0 && (
          <section aria-labelledby="unplaced" className={cx(podium.length + rest.length > 0 && "mt-8")}>
            <h2 id="unplaced" className="big pb-3 text-2xl">No position</h2>
            <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3 min-[100rem]:grid-cols-4">{out.map((r) => draw(r, "out"))}</ul>
          </section>
        )}
      </>
    );
  }

  const editingRow = editing ? rows.find((r) => r.driverId === editing)! : null;

  if (!started) {
    return (
      <div className="max-w-xl px-5 pb-10 lg:px-8">
        <Notice title="Not started yet">A result can be entered once the session has started.</Notice>
      </div>
    );
  }

  return (
    <>
      <div ref={top} tabIndex={-1} role="group" aria-label="Result" className="px-5 pb-5 shadow-none! outline-none! lg:px-8">
        <div className="max-w-md">
          <Segmented
            label="What to do"
            options={[{ value: "correct", label: "Correct drivers" }, { value: "whole", label: "Enter whole result" }]}
            value={mode}
            onValueChange={(next) => {
              setMode(next);
              setChanges({});
              setOrder([]);
              setStatuses({});
              setStep("order");
            }}
          />
        </div>
      </div>

      {mode === "correct" && (
        <div className="px-5 pb-10 lg:px-8">
          {!hasResult && <p className="pb-4 text-chalk-soft">No result yet. Enter the whole result, or add drivers one by one.</p>}
          {board(rows, (r) => (changes[r.driverId] ? [{ ...r, ...changes[r.driverId] }, true] : [r, false]), (r) => r.position)}
        </div>
      )}

      {mode === "whole" && step === "order" && (
        <div className="grid gap-8 px-5 pb-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12 lg:px-8">
          <div className="min-w-0">
            <div className="flex min-h-14 items-center justify-between gap-3 pb-2">
              <p role="status" className="big text-2xl lg:text-4xl">
                {order.length === entered.length ? "Everyone is placed" : `Tap who finished P${order.length + 1}`}
              </p>
              <Button variant="quiet" disabled={!order.length} onClick={() => setOrder((o) => o.slice(0, -1))}>Undo</Button>
            </div>
            <DriverGrid
              label="Finishing order"
              constructors={constructors}
              drivers={drivers}
              entries={entries}
              selectedIds={order}
              notes={Object.fromEntries(order.map((id, i) => [id, `P${i + 1}`]))}
              onSelect={(id) => setOrder((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))}
            />
            <p className="max-w-[60ch] pt-3 text-sm text-chalk-soft">
              Place every classified driver, then check the rest. Tap a placed driver again to take them out.
            </p>
          </div>
          <section aria-labelledby="so-far" className="min-w-0 self-start rounded-2xl bg-lift p-5 max-lg:hidden">
            <h2 id="so-far" className="big text-2xl">Order so far</h2>
            {order.length === 0 && <p className="mt-2 text-chalk-soft">Nobody placed yet.</p>}
            <ol className="mt-3 columns-2 gap-6">
              {order.map((id, i) => (
                <li key={id} className="flex min-h-8 min-w-0 break-inside-avoid items-center gap-3">
                  <span className="tabular w-6 text-right text-sm text-chalk-soft">{i + 1}</span>
                  <span aria-hidden className="h-5 w-1 shrink-0 rounded-full" style={{ background: teamOf(id)?.colour }} />
                  <span className="truncate">{driverOf(id).lastName}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}

      {mode === "whole" && step === "check" && (
        <div className="px-5 pb-10 lg:px-8">
          <p className="pb-4 text-chalk-soft">Tap a driver to change their status or grid place.</p>
          {board(
            [...order.map((id) => rows.find((x) => x.driverId === id)!), ...unplaced],
            (r) => [wholeRow(r), false],
            (r) => wholeRow(r).position,
          )}
        </div>
      )}

      {mode === "correct" && Object.keys(changes).length > 0 && (
        <BottomBar note={clashes.length ? <span className="font-semibold text-flop">Same position twice. {clashes.join(", ")}</span> : ""}>
          <Button variant="quiet" onClick={() => setChanges({})}>Discard</Button>
          <Button disabled={clashes.length > 0} onClick={() => setAsk("save")}>
            Save {outgoing.length} {outgoing.length === 1 ? "change" : "changes"}
          </Button>
        </BottomBar>
      )}
      {mode === "whole" &&
        (step === "order" ? (
          <BottomBar>
            <Button size="lg" disabled={!order.length} onClick={() => {
              setStep("check");
              toTop();
            }}>
              Check {order.length} of {entered.length} placed
            </Button>
          </BottomBar>
        ) : (
          <BottomBar note={clashes.length ? <span className="font-semibold text-flop">Same position twice. {clashes.join(", ")}</span> : ""}>
            <Button variant="quiet" onClick={() => {
              setStep("order");
              toTop();
            }}>Change order</Button>
            <Button disabled={clashes.length > 0 || !order.length} onClick={() => setAsk("save")}>Save result</Button>
          </BottomBar>
        ))}

      <Sheet
        open={editing !== null}
        onOpenChange={(next) => !next && setEditing(null)}
        title={editing ? nameOf(editing) : ""}
        description={editingRow?.overridden && mode === "correct" ? `Overridden: ${editingRow.reason}` : undefined}
        footer={<Button fullWidth onClick={keep}>{mode === "correct" ? "Add to changes" : "Done"}</Button>}
      >
        <div className="flex flex-col gap-4">
          <Segmented
            label="Status"
            options={STATUS_OPTIONS}
            value={draft.status}
            onValueChange={(status) => setDraft((d) => ({ ...d, status }))}
          />
          {mode === "correct" &&
            (unplacedStatus(draft.status) ? (
              <p className="text-sm text-chalk-soft">{STATUS[draft.status]} means no finishing position.</p>
            ) : (
              <div role="group" aria-label="Finishing position">
                <p className="pb-1 text-sm font-medium">Finishing position</p>
                <div className="grid grid-cols-6 gap-1">
                  {[null, ...Array.from({ length: Math.max(entries.length, rows.length) }, (_, i) => i + 1)].map((n) => (
                    <button
                      key={n ?? "none"}
                      type="button"
                      aria-pressed={draft.position === n}
                      onClick={() => setDraft((d) => ({ ...d, position: n }))}
                      className={cx(
                        "rounded-plate tabular h-11 text-lg font-medium",
                        n === null && "col-span-2 text-base",
                        draft.position === n ? "bg-chalk text-night" : "bg-lift-2 hover:bg-white/18",
                      )}
                    >
                      {n ?? "None"}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          <Stepper
            label="Grid place"
            value={draft.grid ? String(draft.grid) : "–"}
            onLess={draft.grid ? () => setDraft((d) => ({ ...d, grid: d.grid! > 1 ? d.grid! - 1 : null })) : null}
            onMore={(draft.grid ?? 0) < 30 ? () => setDraft((d) => ({ ...d, grid: (d.grid ?? 0) + 1 })) : null}
          />
          {mode === "correct" && editingRow?.overridden && (
            <Button
              variant="danger"
              onClick={() => {
                setClearing(editing);
                setEditing(null);
                setAsk("clear");
              }}
            >
              Remove override
            </Button>
          )}
        </div>
      </Sheet>

      <Confirm
        open={ask === "save"}
        onOpenChange={(next) => !next && setAsk(null)}
        title="Save result?"
        description={`Overrides ${outgoing.length} ${outgoing.length === 1 ? "driver" : "drivers"} and changes both players' scores. Both of you can read it and the reason in the change log.`}
        confirmLabel="Save"
        action={() => {
          setTried(true);
          return reason.trim().length < 3 ? null : overrideResult(weekendId, kind, outgoing, reason);
        }}
        wording={WORDING}
        done="Result saved"
        onDone={() => {
          setChanges({});
          setOrder([]);
          setStatuses({});
          setStep("order");
          setReason("");
          setTried(false);
          setMode("correct");
          setTimeout(toTop, 400); // once the dialog has closed and handed focus back
        }}
      >
        {mode === "whole" && unplaced.length > 0 && (
          <p className="font-semibold">
            Saved as not classified: {unplaced.map((r) => driverOf(r.driverId).code).join(", ")}.
          </p>
        )}
        <TextField
          label="Reason"
          value={reason}
          onValueChange={setReason}
          maxLength={280}
          autoComplete="off"
          error={tried && reason.trim().length < 3 ? "Say why, in at least 3 characters." : null}
        />
      </Confirm>

      <Confirm
        open={ask === "clear"}
        onOpenChange={(next) => !next && setAsk(null)}
        title="Remove override?"
        description={
          clearing
            ? `${nameOf(clearing)} goes back to the fetched result${rows.find((r) => r.driverId === clearing)?.source ? "" : ", and there is none, so they will have no result"}. Scores can change.`
            : ""
        }
        confirmLabel="Remove"
        danger
        action={() => clearOverride(weekendId, kind, clearing!)}
        wording={{
          invalid_pick: "There is no override for that driver any more.",
          duplicate_position: "The fetched position is now taken by another override. Change that driver first.",
        }}
        done="Override removed"
      />
    </>
  );
}
