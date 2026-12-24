"use client";

import { useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { DriverGrid } from "@/components/pick/DriverGrid";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { answerRoll, readRolls, startRoll } from "@/lib/data/actions";
import type { ActionResult } from "@/lib/data/errors";
import type { Constructor, Driver, Entry, PWhatGameState, Slot as PlayerSlot } from "@/lib/types";
import { Drum } from "./Drum";
import { Meter } from "./Meter";
import { Slots, type Slot } from "./Slots";
import { planRoll, resyncRoll, secondsLeft, msLeft, type RollClock } from "./timing";

const ROLLS = [1, 2, 3] as const;

export interface PWhatGameProps {
  weekendId: number;
  backHref: `/weekend/${number}`;
  /** The caller's own game as the server rendered it. */
  game: PWhatGameState;
  /** Still before the deadline, by database time. */
  open: boolean;
  player: PlayerSlot;
  otherName: string;
  constructors: Constructor[];
  drivers: Driver[];
  entries: Entry[];
  /** The side-by-side answers, once the server has revealed them. */
  comparison: ReactNode;
  /** Counts down to the P-What deadline. */
  lockTimer: ReactNode;
}

const subscribeOnline = (notify: () => void) => {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
};

// Chrome refuses, and logs an error, before the first tap on the page.
const buzz = (ms: number) => navigator.userActivation?.hasBeenActive !== false && navigator.vibrate?.(ms);

/** The proxy redirects a signed-out request, which also makes an action fail like a dropped connection. */
async function leaveIfSignedOut() {
  try {
    const reply = await fetch(window.location.pathname, { method: "HEAD", redirect: "manual" });
    if (reply.type === "opaqueredirect") window.location.reload();
  } catch {
    // Really offline.
  }
}

/** A failed request rejects instead of returning, so both end up as one kind of result. */
async function attempt(call: () => Promise<ActionResult<PWhatGameState>>): Promise<ActionResult<PWhatGameState>> {
  try {
    return await call();
  } catch {
    void leaveIfSignedOut();
    return { ok: false, code: "network", message: "Couldn't reach the server. Check your connection." };
  }
}

export function PWhatGame({
  weekendId, backHref, game, open, player, otherName, constructors, drivers, entries, comparison, lockTimer,
}: PWhatGameProps) {
  const router = useRouter();
  const reduced = Boolean(useReducedMotion());
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);

  const [reply, setReply] = useState<PWhatGameState | null>(null);
  const [phase, setPhase] = useState<"rest" | "starting" | "live">("rest");
  const [clock, setClock] = useState<RollClock | null>(null);
  const [active, setActive] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  /** Rolls that ran out here and that the server hasn't closed yet. */
  const [lost, setLost] = useState<{ rollNo: 1 | 2 | 3; position: number }[]>([]);
  const [settleAt, setSettleAt] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [spoken, setSpoken] = useState("");

  const busy = useRef(false);
  const travel = useRef<{ rollNo: number; from: DOMRect } | null>(null);
  const tapped = useRef<DOMRect | null>(null);
  const firstCell = useRef<HTMLButtonElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const played = useRef(false);

  // Whichever reading of the game the database took last.
  const state = reply && Date.parse(reply.serverNow) > Date.parse(game.serverNow) ? reply : game;
  const driverById = useMemo(() => new Map(drivers.map((d) => [d.id, d])), [drivers]);
  const teamOfDriver = (id: string) => {
    const teamId = entries.find((e) => e.driverId === id)?.constructorId;
    return constructors.find((c) => c.id === teamId);
  };

  const taken = ROLLS.filter((n) => state.completed.some((r) => r.rollNo === n) || lost.some((r) => r.rollNo === n));
  const done = taken.length;
  const rollNo = clock && phase === "live" ? clock.rollNo : ((done + 1) as 1 | 2 | 3);
  const position = phase === "live" ? (clock?.position ?? null) : (state.live && !taken.includes(state.live.rollNo) ? state.live.position : null);

  /* ---------- Moving between phases ---------- */

  const enter = useCallback(
    (data: PWhatGameState, sentAt: number, spin: boolean) => {
      setReply(data);
      setActive(false);
      setPicked(null);
      if (!data.live) return setPhase("rest");
      played.current = true;
      setClock(planRoll(data.live, data.serverNow, sentAt, performance.now(), { spin: spin && !reduced }));
      setPhase("live");
    },
    [reduced],
  );

  const miss = useCallback((roll: RollClock) => {
    busy.current = false;
    setLost((old) => [...old.filter((r) => r.rollNo !== roll.rollNo), { rollNo: roll.rollNo, position: roll.position }]);
    setSettleAt(roll.settleAt);
    setPhase("rest");
    setSpoken(`Time ran out. Roll ${roll.rollNo} missed.`);
  }, []);

  async function start() {
    if (busy.current) return;
    busy.current = true;
    played.current = true;
    setProblem(null);
    setSpoken("");
    setClock(null);
    setActive(false);
    setPicked(null);
    setPhase("starting");
    const sentAt = performance.now();
    const result = await attempt(() => startRoll(weekendId));
    busy.current = false;
    if (result.ok) return enter(result.data, sentAt, true);
    setPhase("rest");
    setProblem(result.message);
    // Picks up a closed game, or sends a signed-out player to the login page.
    // Not after a failed request: refreshing with no network reloads the whole page.
    if (result.code !== "network") router.refresh();
  }

  // A roll that is already running, after a reload or from another tab: ask again to time it properly.
  const resumable = phase === "rest" && online && state.live !== null && !taken.includes(state.live.rollNo);
  useEffect(() => {
    if (!resumable || busy.current) return;
    busy.current = true;
    const sentAt = performance.now();
    attempt(() => readRolls(weekendId)).then((result) => {
      busy.current = false;
      if (result.ok) enter(result.data, sentAt, false);
      else setProblem(result.message);
    });
  }, [resumable, weekendId, enter]);

  /* ---------- The five seconds ---------- */

  useEffect(() => {
    if (phase !== "live" || !clock) return;
    const timers: number[] = [];
    const at = (when: number, run: () => void) =>
      timers.push(window.setTimeout(run, Math.max(0, when - performance.now())));
    if (!active && msLeft(clock, performance.now()) > 0) {
      at(clock.opensAt, () => {
        setActive(true);
        buzz(25);
        setSpoken(`Position ${clock.position}. ${secondsLeft(msLeft(clock, performance.now()))} seconds.`);
      });
    }
    if (clock.endsAt - 2000 > Math.max(clock.opensAt, performance.now())) at(clock.endsAt - 2000, () => setSpoken("2 seconds."));
    // A moment past zero, so a finger already on the pad still counts.
    at(clock.endsAt + 250, () => {
      if (!busy.current) miss(clock);
    });
    return () => timers.forEach(window.clearTimeout);
  }, [phase, clock, active, miss]);

  useEffect(() => {
    if (active) firstCell.current?.focus({ preventScroll: true });
  }, [active]);

  // The phone may have slept, so read the time again on the way back.
  useEffect(() => {
    if (phase !== "live") return;
    const resync = () => {
      if (document.visibilityState !== "visible" || busy.current) return;
      const sentAt = performance.now();
      attempt(() => readRolls(weekendId)).then((result) => {
        if (!result.ok) return;
        const { live, serverNow } = result.data;
        setReply(result.data);
        setClock((old) => {
          if (!old) return old;
          if (live?.rollNo !== old.rollNo) return { ...old, endsAt: performance.now() };
          return resyncRoll(old, planRoll(live, serverNow, sentAt, performance.now(), { spin: false }));
        });
      });
    };
    document.addEventListener("visibilitychange", resync);
    return () => document.removeEventListener("visibilitychange", resync);
  }, [phase, weekendId]);

  // Ask the server to close a roll that ran out, which also records a finished game.
  useEffect(() => {
    if (settleAt === null) return;
    const timer = window.setTimeout(async () => {
      const result = await attempt(() => readRolls(weekendId));
      if (result.ok) {
        setReply(result.data);
        setSettleAt(null);
      } else setSettleAt(performance.now() + 3000);
    }, Math.max(0, settleAt - performance.now()));
    return () => window.clearTimeout(timer);
  }, [settleAt, weekendId]);

  async function answer(driverId: string) {
    if (!clock || busy.current || !active) return;
    busy.current = true;
    const roll = clock;
    setPicked(driverId);
    setProblem(null);
    buzz(15);
    if (tapped.current && !reduced) travel.current = { rollNo: roll.rollNo, from: tapped.current };

    const result = await attempt(() => answerRoll(weekendId, roll.rollNo, driverId));
    const landed = (data: PWhatGameState) => {
      busy.current = false;
      setReply(data);
      setPhase("rest");
      setSpoken(`${driverById.get(driverId)?.lastName} saved for position ${roll.position}.`);
    };
    if (result.ok) return landed(result.data);

    let { code, message } = result;
    if (code === "unknown" || code === "network" || code === "already_locked") {
      // It may or may not have arrived. The server knows.
      const check = await attempt(() => readRolls(weekendId));
      if (check.ok) {
        if (check.data.completed.some((r) => r.rollNo === roll.rollNo && r.driverId)) return landed(check.data);
        setReply(check.data);
        if (check.data.live?.rollNo !== roll.rollNo) [code, message] = ["too_late", "Time ran out before that pick arrived."];
        else message = "That pick didn't save. Tap again.";
      } else if (check.code !== "network") router.refresh();
    }
    travel.current = null;
    busy.current = false;
    setPicked(null);
    setProblem(message);
    setSpoken(message);
    if (code === "too_late" || code === "closed" || msLeft(roll, performance.now()) === 0) miss(roll);
  }

  /* ---------- What the board shows ---------- */

  const slots: Slot[] = ROLLS.map((n) => {
    const completed = state.completed.find((r) => r.rollNo === n);
    const gone = lost.find((r) => r.rollNo === n);
    const current = phase !== "rest" && n === rollNo;
    const driver = completed?.driverId ? driverById.get(completed.driverId) : undefined;
    return {
      rollNo: n,
      position: completed?.position ?? gone?.position ?? (current && active ? position : null),
      driver,
      team: driver && teamOfDriver(driver.id),
      state: completed ? (driver ? "done" : "missed") : gone ? "missed" : current ? "current" : "waiting",
    };
  });

  const plateRef = (n: number, node: HTMLElement | null) => {
    const trip = travel.current;
    if (!node || trip?.rollNo !== n) return;
    travel.current = null;
    const to = node.getBoundingClientRect();
    node.animate(
      [
        { transform: `translate(${trip.from.left - to.left}px, ${trip.from.top - to.top}px) scale(${trip.from.width / to.width}, ${trip.from.height / to.height})`, transformOrigin: "0 0" },
        { transform: "none", transformOrigin: "0 0" },
      ],
      { duration: 380, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
    );
  };

  const used = state.completed.filter((r) => r.driverId);
  const usedIds = used.map((r) => r.driverId as string);
  const running = phase !== "rest" || resumable;
  const last = slots.filter((s) => s.state === "done" || s.state === "missed").at(-1);
  const waiting = !running && !comparison && (done === 3 || !open);
  const canStart = !running && !comparison && done < 3 && open;

  useEffect(() => {
    if (canStart && played.current && settleAt === null) nextButton.current?.focus({ preventScroll: true });
  }, [canStart, settleAt]);

  const announcer = <p aria-live="assertive" className="sr-only">{spoken}</p>;

  if (running) {
    const shown = position ?? state.live?.position ?? null;
    return (
      <>
        {announcer}
        <Slots slots={slots} plateRef={plateRef} />
        <div className="grid grid-cols-[1fr_auto] items-end gap-x-3 px-4 pt-1">
          <p className={`col-span-2 h-5 truncate text-sm ${problem ? "font-bold text-flop" : "text-ink-soft"}`}>
            {problem ?? (picked ? `Sending ${driverById.get(picked)?.lastName}` : active ? "Who finishes here?" : "Rolling")}
          </p>
          <span>
            <Drum
              key={rollNo}
              position={phase === "live" ? (clock?.position ?? null) : null}
              landMs={clock ? clock.opensAt - clock.receivedAt : 0}
              animate={!reduced}
            />
            <span className="sr-only">{active && shown ? `Position ${shown}` : "Rolling"}</span>
          </span>
          <Meter clock={active ? clock : null} stepped={reduced} />
        </div>
        <div
          className="px-2 pt-2"
          onClickCapture={(event) => {
            tapped.current = (event.target as HTMLElement).closest("button")?.getBoundingClientRect() ?? null;
          }}
        >
          <DriverGrid
            label={active ? `Who finishes in position ${shown}?` : "Drivers, waiting for the roll"}
            constructors={constructors}
            drivers={drivers}
            entries={entries}
            onSelect={answer}
            selectedIds={picked ? [picked] : []}
            disabledIds={active ? usedIds : entries.map((e) => e.driverId)}
            notes={Object.fromEntries(used.map((r) => [r.driverId as string, `Roll ${r.rollNo}`]))}
            focusRef={firstCell}
          />
        </div>
      </>
    );
  }

  return (
    <>
      {announcer}
      <LiveRefresh waiting={waiting && settleAt === null} />
      {!online && (
        <div className="px-4 pb-3">
          <Notice kind="offline" title="You're offline">Rolls need a connection. Nothing has been used up.</Notice>
        </div>
      )}
      {problem && (
        <div className="px-4 pb-3">
          <Notice kind="error" title={problem} />
        </div>
      )}

      {comparison ? (
        <>
          {done < 3 && !open && (
            <p className="px-4 pb-3 font-semibold">
              {done === 0 ? "P-What closed before you played." : `P-What closed after ${done} of your 3 rolls.`}
            </p>
          )}
          {comparison}
          <div className="h-4" />
        </>
      ) : (
        <>
          <Slots slots={slots} plateRef={plateRef} />
          <div className="flex flex-col gap-3 px-4 py-6 wrap-break-word">
            {done === 3 ? (
              <>
                <h2 className="display text-4xl">Waiting for {otherName}</h2>
                <p>Your three rolls are in. Both sets of answers show here once {otherName} finishes or P-What closes.</p>
              </>
            ) : !open ? (
              <>
                <h2 className="display text-4xl">P-What is closed</h2>
                <p>
                  {done === 0 ? "It closed before you played." : `It closed after ${done} of your 3 rolls.`} The answers show here in a moment.
                </p>
              </>
            ) : done === 0 ? (
              <>
                <h2 className="display text-4xl">Who finishes where?</h2>
                <p>Three rolls. Each shows a finishing position, and you have five seconds to tap the driver who will finish there.</p>
                <p>3 points if you&apos;re right, 1 if you&apos;re one place off. Each driver can be used once.</p>
                <p className="font-bold">The clock can&apos;t be paused or restarted.</p>
              </>
            ) : (
              <>
                <h2 className="display text-4xl">
                  {last?.state === "missed" ? `Roll ${last.rollNo} missed` : `Roll ${last?.rollNo} is in`}
                </h2>
                <p>
                  {last?.driver
                    ? `${last.driver.firstName} ${last.driver.lastName} to finish P${last.position}.`
                    : "Time ran out before a driver was picked."}{" "}
                  {3 - done === 1 ? "One roll left." : `${3 - done} rolls left.`}
                </p>
              </>
            )}
            {canStart && <p className="flex items-baseline gap-2 text-sm text-ink-soft">Locks in {lockTimer}</p>}
          </div>
        </>
      )}

      {canStart ? (
        <BottomBar>
          <Button
            ref={nextButton}
            size="lg"
            player={player}
            onClick={start}
            loading={settleAt !== null}
            disabled={!online}
          >
            Start roll {done + 1}
          </Button>
        </BottomBar>
      ) : (
        (done === 3 || !open) && (
          <BottomBar>
            <Link
              href={backHref}
              className="rounded-plate inline-flex min-h-14 items-center justify-center bg-ink px-5 text-lg font-bold text-white transition-transform duration-100 active:scale-[0.97]"
            >
              Back to the weekend
            </Link>
          </BottomBar>
        )
      )}
    </>
  );
}
