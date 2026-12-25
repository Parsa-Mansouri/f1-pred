"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { DriverGrid } from "@/components/pick/DriverGrid";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { cx } from "@/components/ui/cx";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { castVote } from "@/lib/data/actions";
import { CATEGORY_LABEL } from "@/lib/labels";
import type { Constructor, Driver, Entry, RuledCategory, Slot, VerdictCategory, VoteTarget } from "@/lib/types";
import { teamCars, type Car } from "./facts";
import { CarsTable, TeamSummary } from "./TeamDetail";

export interface Pending {
  category: VerdictCategory;
  again: boolean;
}

/** A call this player still has to judge, and the button text for it. */
export interface Owed {
  category: RuledCategory;
  label: string;
}

const Open = createContext<(pending: Pending) => void>(() => {});
const Acted = createContext<() => void>(() => {});
const Play = createContext(0);

/** Call just before saving a ruling, so the player who settles the weekend is shown the result. */
export const useActed = () => useContext(Acted);
/** Changes when the settled board should slide in again. */
export const usePlay = () => useContext(Play);

/** The request never got an answer. */
export const NO_ANSWER = "That didn't save. Check your connection and try again.";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const verb = (category: VerdictCategory) => (category === "flop" ? "flopped" : "surprised");
const voteLabel = ({ category, again }: Pending) =>
  again ? `Vote again on the ${CATEGORY_LABEL[category].toLowerCase()}` : `Vote on the ${CATEGORY_LABEL[category].toLowerCase()}`;

/** The button inside a category's section. */
export function VoteButton(pending: Pending) {
  const open = useContext(Open);
  return (
    <Button variant="quiet" fullWidth onClick={() => open(pending)}>
      {pending.again ? "Vote again" : "Vote"}
    </Button>
  );
}

export function Voting({ weekendId, player, drivers, teams, entries, cars, pending, owed, settled, children }: {
  weekendId: number;
  player: Slot;
  drivers: Driver[];
  teams: Constructor[];
  entries: Entry[];
  cars: Car[];
  /** Votes still owed by this player, first one first. */
  pending: Pending[];
  /** The next ruling owed by this player. */
  owed: Owed | null;
  /** The result in words once everything is judged. */
  settled: string | null;
  children: ReactNode;
}) {
  const [open, setOpen] = useState<Pending | null>(null);
  // Kept after closing so the sheet doesn't empty itself while it slides away.
  const [category, setCategory] = useState<VerdictCategory>("flop");
  const [type, setType] = useState<VoteTarget["type"]>("driver");
  const [driverId, setDriverId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [bothSides, setBothSides] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [play, setPlay] = useState(0);
  const toast = useToast();
  const router = useRouter();
  // When this player last saved something, and whether it was from the sheet.
  const acted = useRef({ at: 0, sheet: false });
  const wasSettled = useRef(settled !== null);

  // Next keeps this page alive when you leave it; the sheet shouldn't be.
  useLayoutEffect(() => () => setOpen(null), []);

  // The last vote or ruling is made far down the page and the result appears at the top. Whoever made it
  // is taken there. The other player may be reading, so they only get a message.
  useEffect(() => {
    const now = settled !== null;
    if (wasSettled.current === now) return;
    wasSettled.current = now;
    if (!settled) return;
    if (Date.now() - acted.current.at > 5_000) {
      toast({ title: settled });
      return;
    }
    window.setTimeout(() => {
      setPlay((n) => n + 1);
      window.scrollTo({ top: 0, behavior: "instant" });
      document.getElementById("settled")?.focus({ preventScroll: true });
    }, acted.current.sheet ? 400 : 0);
  }, [settled, toast]);

  function judge() {
    const group = document.getElementById(`judge-${owed?.category}`);
    group?.scrollIntoView({ block: "center", behavior: calm() ? "instant" : "smooth" });
    group?.querySelector("button")?.focus({ preventScroll: true });
  }

  function start(next: Pending) {
    if (next.category !== category) {
      setType("driver");
      setDriverId("");
      setTeamId("");
    }
    setCategory(next.category);
    setBothSides(false);
    setError("");
    setOpen(next);
  }

  const vote: VoteTarget | null =
    type === "nobody"
      ? { type }
      : type === "driver"
        ? driverId ? { type, driverId } : null
        : teamId && bothSides ? { type, constructorId: teamId } : null;

  async function cast() {
    if (!vote) return;
    setSaving(true);
    setError("");
    acted.current = { at: Date.now(), sheet: true };
    try {
      const result = await castVote(weekendId, category, vote, vote.type === "team");
      if (!result.ok) {
        // Already settled from another phone, so the page needs to show what the server says now.
        if (result.code !== "already_voted" && result.code !== "already_agreed") return setError(result.message);
        toast({ title: result.message, tone: "error" });
        router.refresh();
      }
    } catch {
      return setError(NO_ANSWER);
    } finally {
      setSaving(false);
    }
    setOpen(null);
    // The button that opened the sheet is gone now, so put focus on its section.
    // If this vote settled the weekend, the result takes focus instead.
    window.setTimeout(() => {
      if (!wasSettled.current) document.getElementById(`verdict-${category}`)?.focus();
    }, 400);
  }

  const chosen = teams.filter((t) => entries.some((e) => e.constructorId === t.id)).sort((a, b) => a.name.localeCompare(b.name, "en"));
  const pair = teamCars(cars, teamId);
  const name =
    type === "nobody"
      ? "nobody"
      : type === "driver"
        ? driverId && drivers.find((d) => d.id === driverId)?.lastName
        : teamId && teams.find((t) => t.id === teamId)?.shortName;

  return (
    <Open value={start}>
      <Acted value={() => void (acted.current = { at: Date.now(), sheet: false })}>
        <Play value={play}>{children}</Play>
      </Acted>
      {pending.length > 0 ? (
        <BottomBar>
          <Button player={player} onClick={() => start(pending[0])}>
            {voteLabel(pending[0])}
          </Button>
        </BottomBar>
      ) : (
        owed && (
          <BottomBar>
            <Button player={player} onClick={judge}>
              <span className="min-w-0 wrap-anywhere">{owed.label}</span>
            </Button>
          </BottomBar>
        )
      )}
      <Sheet
        open={open !== null}
        onOpenChange={(next) => !next && !saving && setOpen(null)}
        title={`Who ${verb(category)}?`}
        footer={
          <div className="relative">
            {error && (
              <p role="alert" className="rounded-plate absolute inset-x-0 bottom-full mb-5 bg-lift p-2 text-center text-sm text-flop shadow-[inset_0_0_0_2px_var(--color-flop)]">
                {error}
              </p>
            )}
            <Button player={player} fullWidth disabled={!vote} loading={saving} onClick={cast}>
              <span className="min-w-0">
                <span className="block truncate">{name ? `Vote ${name}` : type === "driver" ? "Choose a driver" : "Choose a team"}</span>
                <span className="block text-xs font-normal">
                  {type === "team" && teamId && !bothSides ? `Tick that both sides ${verb(category)}` : "Final for this round"}
                </span>
              </span>
            </Button>
          </div>
        }
      >
        {/* As tall as the driver grid, so switching doesn't move the switch from under the finger. */}
        <div className="flex min-h-[22.75rem] flex-col gap-2">
          <Segmented
            label="Vote for"
            options={[{ value: "driver", label: "Driver" }, { value: "team", label: "Team" }, { value: "nobody", label: "Nobody" }]}
            value={type}
            onValueChange={(next) => {
              setType(next);
              setError("");
            }}
          />
          {type === "driver" && (
            <DriverGrid
              label={`Who ${verb(category)}`}
              constructors={teams}
              drivers={drivers}
              entries={entries}
              selectedIds={driverId ? [driverId] : []}
              onSelect={setDriverId}
            />
          )}
          {type === "team" && (
            <>
              <div role="group" aria-label="Team" className="grid grid-cols-3 gap-1">
                {chosen.map((team) => (
                  <button
                    key={team.id}
                    type="button"
                    aria-pressed={team.id === teamId}
                    onClick={() => {
                      setTeamId(team.id);
                      setBothSides(false);
                    }}
                    className={cx(
                      "rounded-plate relative min-h-12 min-w-0 overflow-hidden px-1 pb-1 text-sm font-semibold leading-tight transition-transform duration-100 active:scale-95",
                      team.id === teamId ? "bg-chalk text-night" : "bg-lift shadow-[inset_0_0_0_1px_var(--color-rule)]",
                    )}
                  >
                    {team.shortName}
                    <span aria-hidden className="absolute inset-x-0 bottom-0 h-1" style={{ background: team.colour }} />
                  </button>
                ))}
              </div>
              {pair.length > 0 && (
                <>
                  <TeamSummary cars={pair} />
                  <CarsTable cars={pair} session="race" />
                  <Checkbox
                    label={`Both sides of the garage ${verb(category)}`}
                    description={`If only one car ${verb(category)}, vote for that driver.`}
                    checked={bothSides}
                    onCheckedChange={setBothSides}
                  />
                </>
              )}
            </>
          )}
          {type === "nobody" && (
            <p className="py-2 text-sm text-chalk-soft">
              Nobody {verb(category)}. If you both say so, nobody scores from the vote.
            </p>
          )}
        </div>
      </Sheet>
    </Open>
  );
}
