"use client";

import { useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Car, GridBox } from "@/components/reveal/road";
import { LiveRefresh } from "@/components/shell/LiveRefresh";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { MAIN_LINK } from "@/components/ui/links";
import { Notice } from "@/components/ui/Notice";
import { TopBar } from "@/components/ui/PageHeader";
import { carPhoto } from "@/lib/cars/photos";
import { answerRoll, readRolls, startRoll } from "@/lib/data/actions";
import type { ActionResult } from "@/lib/data/errors";
import type { Constructor, Driver, Entry, PWhatGameState } from "@/lib/types";
import { Drum } from "./Drum";
import { Meter } from "./Meter";
import { Pad } from "./Pad";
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
  otherName: string;
  constructors: Constructor[];
  drivers: Driver[];
  entries: Entry[];
  /** The side-by-side answers, once the server has revealed them. */
  comparison: ReactNode;
  weekendName: string;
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

/** A failed request rejects instead of returning, so both end up as one kind of result. */
async function attempt(call: () => Promise<ActionResult<PWhatGameState>>): Promise<ActionResult<PWhatGameState>> {
  try {
    const result = await call();
    // Reloading a signed-out page leads to the login page.
    if (!result.ok && result.code === "signed_out") window.location.reload();
    return result;
  } catch {
    return { ok: false, code: "network", message: "Couldn't reach the server. Check your connection." };
  }
}

export function PWhatGame({
  weekendId, backHref, game, open, otherName, constructors, drivers, entries, comparison, weekendName, lockTimer,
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

  /** The car from above. The same pictures are on every phone, so they give nothing away. */
  const photoOf = (driverId: string) => {
    const entry = entries.find((e) => e.driverId === driverId);
    return entry ? carPhoto("grid", entry.constructorId, entry.carNumber) : null;
  };
  // Ready before they are chosen, so the car is in the box the moment you tap.
  useEffect(() => {
    const timer = window.setTimeout(() => entries.forEach((e) => {
      const src = carPhoto("grid", e.constructorId, e.carNumber);
      if (src) new window.Image().src = src;
    }), 600);
    return () => window.clearTimeout(timer);
  }, [entries]);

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
      src: driver && photoOf(driver.id),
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

  // The roll takes over the screen, so it has to start at the top of it.
  useEffect(() => {
    if (running) window.scrollTo(0, 0);
  }, [running]);

  const announcer = <p aria-live="assertive" className="sr-only">{spoken}</p>;

  if (running) {
    const shown = position ?? state.live?.position ?? null;
    const chosen = picked ? driverById.get(picked) : undefined;
    return (
      <>
        {announcer}
        <h1 className="sr-only">P-What, roll {rollNo} of 3</h1>
        <div data-fits className="flex h-svh min-h-[34rem] flex-col lg:min-h-[38rem]">
          <div className="asphalt grid min-h-0 flex-1 grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] pt-[env(safe-area-inset-top)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <p className={cx("gutter col-span-full truncate pt-2 leading-6 lg:col-span-1 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-center lg:text-[clamp(2rem,3vw,4.5rem)] lg:leading-tight lg:whitespace-normal", problem ? "text-flop" : "lg:title")}>
              {problem ?? (chosen ? `Sending ${chosen.lastName}` : active ? `Roll ${rollNo} of 3. Who finishes here?` : `Roll ${rollNo} of 3. Rolling`)}
            </p>
            {/* The grid box: the rolled place painted on the road, and the car once you have named it. */}
            <div className="relative col-start-1 row-start-2 my-2 ml-3 grid min-h-0 place-items-center [container-type:size] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:my-[3svh] lg:ml-0">
              <GridBox className="inset-x-0 h-[76%] border-4 border-chalk lg:border-8 lg:border-b-0" />
              <span className={cx("ease-out-strong transition-transform duration-200", chosen && "-translate-x-[14cqw]")}>
                <Drum
                  key={rollNo}
                  position={phase === "live" ? (clock?.position ?? null) : null}
                  landMs={clock ? clock.opensAt - clock.receivedAt : 0}
                  animate={!reduced}
                  className="text-[min(36cqw,68cqh)]"
                />
              </span>
              <span className="sr-only">{active && shown ? `Position ${shown}` : "Rolling"}</span>
              {chosen && (
                <span key={chosen.id} className="roll-in absolute top-[10%] right-[2%] h-[86%] w-[26cqw]">
                  <Car src={photoOf(chosen.id)} colour={teamOfDriver(chosen.id)?.colour} className="size-full" />
                </span>
              )}
            </div>
            <Meter clock={active ? clock : null} stepped={reduced} />
          </div>
          {/* On paper at the foot of the phone, where the thumb already is. */}
          <div
            className="shrink-0 bg-night px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:px-6 lg:pt-[1.8svh] lg:pb-[2.2svh]"
            onClickCapture={(event) => {
              tapped.current = (event.target as HTMLElement).closest("button")?.getBoundingClientRect() ?? null;
            }}
          >
            <Pad
              label={active ? `Who finishes in position ${shown}?` : "Drivers, waiting for the roll"}
              constructors={constructors}
              drivers={drivers}
              entries={entries}
              onSelect={answer}
              selectedId={picked}
              disabledIds={active ? usedIds : entries.map((e) => e.driverId)}
              notes={Object.fromEntries(used.map((r) => [r.driverId as string, `Roll ${r.rollNo}`]))}
              focusRef={firstCell}
            />
          </div>
        </div>
      </>
    );
  }

  const rules = "3 points if you're right, 1 if you're one place off. Each driver can be used once.";

  const notices = (!online || problem) && (
    <div className="gutter flex flex-col gap-2 pt-3">
      {!online && <Notice kind="offline" title="You're offline">Rolls need a connection. Nothing has been used up.</Notice>}
      {problem && <Notice kind="error" title={problem} />}
    </div>
  );
  const home = (
    <BottomBar>
      <Link href={backHref} className={MAIN_LINK}>
        Back to the weekend
      </Link>
    </BottomBar>
  );
  const heading = "big text-2xl lg:text-[clamp(2rem,2.6vw,4rem)]";

  return (
    <>
      {announcer}
      <LiveRefresh waiting={waiting && settleAt === null} />
      <div data-fits className="flex flex-1 flex-col lg:h-svh lg:min-h-[40rem] lg:flex-none">
        <header className="pt-[env(safe-area-inset-top)]">
          <TopBar backHref={backHref} backLabel="Back to the weekend" />
        </header>
        {notices}

        {comparison ? (
          <>
            <div className="asphalt flex flex-1 flex-col pt-4 pb-4 lg:min-h-0 lg:overflow-hidden lg:pt-[3svh] lg:pb-[2svh]">
              {done < 3 && !open && (
                <p className="gutter pb-2 text-center font-medium">
                  {done === 0 ? "P-What closed before you played." : `P-What closed after ${done} of your 3 rolls.`}
                </p>
              )}
              {comparison}
            </div>
            {home}
          </>
        ) : (
          <>
            <div className="asphalt flex flex-col pt-5 pb-5 lg:min-h-0 lg:flex-1 lg:pt-[4svh] lg:pb-[3svh]">
              <div className="gutter flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="title text-[1.75rem] lg:text-[clamp(2.25rem,3.3vw,4.5rem)]">P-What</h1>
                  <p className="mt-1 text-chalk-soft lg:text-xl">{weekendName}</p>
                </div>
                {canStart && (
                  <div className="shrink-0 text-right">
                    <p aria-hidden className="text-sm lg:text-base">Locks in</p>
                    {lockTimer}
                  </div>
                )}
              </div>
              <Slots slots={slots} plateRef={plateRef} />
            </div>

            <div className="contents lg:flex lg:shrink-0 lg:items-center lg:justify-between lg:gap-8 lg:py-[2svh]">
              <div className="gutter py-6 wrap-break-word lg:py-2">
                {done === 3 ? (
                  <>
                    <h2 className={heading}>Waiting for {otherName}</h2>
                    <p className="mt-2 max-w-[60ch] text-chalk-soft lg:text-lg">Your three rolls are in. Both sets of answers show here once {otherName} finishes or P-What closes.</p>
                  </>
                ) : !open ? (
                  <>
                    <h2 className={heading}>P-What is closed</h2>
                    <p className="mt-2 max-w-[60ch] text-chalk-soft lg:text-lg">
                      {done === 0 ? "It closed before you played." : `It closed after ${done} of your 3 rolls.`} The answers show here in a moment.
                    </p>
                  </>
                ) : done === 0 ? (
                  <>
                    <h2 className={heading}>Who finishes where?</h2>
                    <p className="mt-2 max-w-[60ch] lg:text-lg">Three rolls. Each shows a finishing position, and you have five seconds to tap the driver who will finish there.</p>
                    <p className="mt-1 max-w-[60ch] text-chalk-soft">{rules}</p>
                    <p className="mt-1 font-medium">The clock can&apos;t be paused or restarted.</p>
                  </>
                ) : (
                  <>
                    <h2 className={heading}>
                      {last?.state === "missed" ? `Roll ${last.rollNo} missed` : `Roll ${last?.rollNo} is in`}
                    </h2>
                    <p className="mt-2 max-w-[60ch] text-chalk-soft lg:text-lg">
                      {last?.driver
                        ? `${last.driver.firstName} ${last.driver.lastName} to finish P${last.position}.`
                        : "Time ran out before a driver was picked."}{" "}
                      {3 - done === 1 ? "One roll left." : `${3 - done} rolls left.`}
                    </p>
                  </>
                )}
              </div>
              {canStart ? (
                <BottomBar>
                  <Button ref={nextButton} size="lg" onClick={start} loading={settleAt !== null} disabled={!online}>
                    Start roll {done + 1}
                  </Button>
                </BottomBar>
              ) : (
                (done === 3 || !open) && home
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
