"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { setSession } from "@/lib/data/actions";
import type { SessionKind } from "@/lib/types";
import { Confirm, type Wording } from "./Confirm";
import { formatTime, LocalTime } from "./LocalTime";
import { Stepper } from "./Stepper";

const MINUTE = 60_000;
const STEP = 5 * MINUTE;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const WORDING: Wording = {
  too_late: "Refused. A session can't be set to start less than an hour from now.",
  closed: "Refused. A session with results can't be cancelled, and one that has locked can't be brought back.",
  invalid_pick: "That session doesn't exist.",
};

type Ask = "move" | "reset" | "cancel" | "restore" | null;

export function SessionTime({
  weekendId, kind, what, startsAt, calendarStartsAt, adminStartsAt, serverNow, cancelled, closed, started, hasResults,
}: {
  weekendId: number;
  kind: SessionKind;
  what: string;
  startsAt: string;
  calendarStartsAt: string;
  adminStartsAt: string | null;
  serverNow: string;
  cancelled: boolean;
  closed: boolean;
  started: boolean;
  hasResults: boolean;
}) {
  const current = Date.parse(startsAt);
  const earliest = Math.ceil((Date.parse(serverNow) + HOUR + 2 * MINUTE) / STEP) * STEP;
  const movable = !closed && !started && !cancelled && earliest < current;
  const moved = Date.parse(startsAt) < Date.parse(calendarStartsAt);
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState<Ask>(null);
  const [time, setTime] = useState(current);

  // Passing the stored value unchanged keeps a cancel from pinning the time.
  const send = (start: string | null, off: boolean) => setSession(weekendId, kind, start, off);
  const close = (next: boolean) => !next && setAsk(null);
  const shift = (by: number) => {
    const to = time + by;
    return to >= earliest && to <= current ? () => setTime(to) : null;
  };
  const confirmFrom = (next: Ask) => {
    setOpen(false);
    setAsk(next);
  };
  const local = new Date(time);
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <>
      <Button
        variant="quiet"
        className="col-span-2"
        onClick={() => {
          setTime(current);
          setOpen(true);
        }}
      >
        Change time or cancel
      </Button>
      <Sheet open={open} onOpenChange={setOpen} title="Time and cancelling" description={what}>
        <div className="flex flex-col gap-4">
          {movable ? (
            <>
              <p className="text-sm text-chalk-soft">
                You can only bring a session forward, and never to less than an hour from now, because you play too.
                A postponement arrives from the calendar on its own.
              </p>
              <p className="rounded-plate bg-lift p-3 text-center shadow-[inset_0_0_0_1px_var(--color-rule)]">
                <span className="display block text-3xl">{formatTime(time)}</span>
                <span className="block text-sm text-chalk-soft">
                  Your phone&apos;s time. In UTC: {formatTime(time, "UTC")}
                </span>
              </p>
              <Stepper label="Day" value={String(local.getDate())} onLess={shift(-DAY)} onMore={shift(DAY)} />
              <Stepper label="Hour" value={pad(local.getHours())} onLess={shift(-HOUR)} onMore={shift(HOUR)} />
              <Stepper label="Minute" value={pad(local.getMinutes())} onLess={shift(-STEP)} onMore={shift(STEP)} />
              <Button disabled={time === current} onClick={() => confirmFrom("move")}>Bring it forward</Button>
            </>
          ) : (
            <p className="text-sm text-chalk-soft">
              {cancelled
                ? "This session is cancelled."
                : closed || started
                  ? "Picks for this session have locked, so its time can't be changed here. A postponement arrives from the calendar."
                  : "This session is too close to bring forward: it can't start less than an hour from now. A postponement arrives from the calendar."}
            </p>
          )}
          {moved && !cancelled && !closed && !started && (
            <Button variant="quiet" onClick={() => confirmFrom("reset")}>Go back to the calendar time</Button>
          )}
          {cancelled ? (
            closed || Date.parse(calendarStartsAt) < earliest ? (
              <p className="text-sm text-chalk-soft">
                It can&apos;t be brought back: it has locked, or it would start less than an hour from now.
              </p>
            ) : (
              <Button variant="quiet" onClick={() => confirmFrom("restore")}>Bring the session back</Button>
            )
          ) : hasResults ? (
            <p className="text-sm text-chalk-soft">It has results, so it can&apos;t be cancelled.</p>
          ) : (
            <Button variant="danger" onClick={() => confirmFrom("cancel")}>Cancel the session</Button>
          )}
        </div>
      </Sheet>
      <Confirm
        open={ask === "move"}
        onOpenChange={close}
        title="Bring it forward?"
        description={<>Picks for the {what} will lock at <LocalTime iso={new Date(time).toISOString()} />, for both of you.</>}
        confirmLabel="Move it"
        danger
        action={() => send(new Date(time).toISOString(), cancelled)}
        wording={WORDING}
        done="Time changed"
      />
      <Confirm
        open={ask === "reset"}
        onOpenChange={close}
        title="Use the calendar time?"
        description={<>The {what} goes back to <LocalTime iso={calendarStartsAt} />, and picks lock then.</>}
        confirmLabel="Use it"
        action={() => send(null, cancelled)}
        wording={WORDING}
        done="Back to the calendar time"
      />
      <Confirm
        open={ask === "cancel"}
        onOpenChange={close}
        title="Cancel the session?"
        description={`Nobody scores anything for the ${what}, for either of you.`}
        confirmLabel="Cancel it"
        danger
        action={() => send(adminStartsAt, true)}
        wording={WORDING}
        done="Session cancelled"
      />
      <Confirm
        open={ask === "restore"}
        onOpenChange={close}
        title="Bring it back?"
        description={`The ${what} counts again and picks for it reopen until it starts.`}
        confirmLabel="Bring it back"
        action={() => send(adminStartsAt, false)}
        wording={WORDING}
        done="Session is back on"
      />
    </>
  );
}
