"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { DriverGrid } from "@/components/pick/DriverGrid";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { cx } from "@/components/ui/cx";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { castVote } from "@/lib/data/actions";
import { CATEGORY_LABEL } from "@/lib/labels";
import type { Constructor, Driver, Entry, Slot, VerdictCategory, VoteTarget } from "@/lib/types";
import { teamCars, type Car } from "./facts";
import { CarsTable, TeamSummary } from "./TeamDetail";

export interface Pending {
  category: VerdictCategory;
  again: boolean;
}

const Open = createContext<(pending: Pending) => void>(() => {});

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

export function Voting({ weekendId, player, drivers, teams, entries, cars, pending, children }: {
  weekendId: number;
  player: Slot;
  drivers: Driver[];
  teams: Constructor[];
  entries: Entry[];
  cars: Car[];
  /** Votes still owed by this player, first one first. */
  pending: Pending[];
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
    const result = await castVote(weekendId, category, vote, vote.type === "team");
    setSaving(false);
    if (!result.ok) return setError(result.message);
    setOpen(null);
    // The button that opened the sheet is gone now, so put focus on its section.
    window.setTimeout(() => document.getElementById(`verdict-${category}`)?.focus(), 400);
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
      {children}
      {pending.length > 0 && (
        <BottomBar>
          <Button player={player} onClick={() => start(pending[0])}>
            {voteLabel(pending[0])}
          </Button>
        </BottomBar>
      )}
      <Sheet
        open={open !== null}
        onOpenChange={(next) => !next && !saving && setOpen(null)}
        title={`Who ${verb(category)}?`}
        footer={
          <div className="relative">
            {error && (
              <p role="alert" className="rounded-plate absolute inset-x-0 bottom-full mb-5 bg-white p-2 text-center text-sm text-flop shadow-[inset_0_0_0_2px_var(--color-flop)]">
                {error}
              </p>
            )}
            <Button player={player} fullWidth disabled={!vote} loading={saving} onClick={cast}>
              <span className="min-w-0">
                <span className="block truncate">{name ? `Vote ${name}` : type === "driver" ? "Choose a driver" : "Choose a team"}</span>
                <span className="block text-xs font-normal">Final for this round</span>
              </span>
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-2">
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
                      team.id === teamId ? "bg-ink text-white" : "bg-white shadow-[inset_0_0_0_1px_var(--color-edge)]",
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
            <p className="py-2 text-sm text-ink-soft">
              Nobody {verb(category)}. If you both say so, nobody scores from the vote.
            </p>
          )}
        </div>
      </Sheet>
    </Open>
  );
}
