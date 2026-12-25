"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { DriverGrid } from "@/components/pick/DriverGrid";
import { PickLayout } from "@/components/pick/PickLayout";
import { TeamGrid } from "@/components/pick/TeamGrid";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { Plate } from "@/components/ui/Plate";
import { useToast } from "@/components/ui/Toast";
import { lockSeasonPicks } from "@/lib/data/actions";
import type { Constructor, Driver, Entry, Slot } from "@/lib/types";

export interface TitlePickerProps {
  constructors: Constructor[];
  drivers: Driver[];
  entries: Entry[];
  player: Slot;
}

/** One of your two champions: the name big, under its team's edge. */
function Champion({ title, name, about, colour }: { title: string; name?: string; about?: string; colour?: string }) {
  return (
    <div className="relative min-w-0 py-1 pl-3.5 lg:py-3 lg:pl-6">
      <span aria-hidden className="absolute inset-y-1 left-0 w-1 rounded-full bg-rule lg:w-1.5" style={{ background: colour }} />
      <p className="truncate text-sm text-chalk-soft lg:text-base">{title}</p>
      <p className={cx("big truncate text-2xl lg:mt-2 lg:whitespace-normal lg:wrap-break-word lg:text-5xl", !name && "text-chalk-soft")}>
        {name ?? "Nobody yet"}
      </p>
      <p className="hidden min-h-6 text-chalk-soft lg:block">{about}</p>
    </div>
  );
}

export function TitlePicker({ constructors, drivers, entries, player }: TitlePickerProps) {
  const [driverId, setDriverId] = useState<string | null>(null);
  const [teamId, setTeamId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const saved = useRef(false);

  // The button that opened the dialog goes away with the picker, so focus would be lost.
  useEffect(
    () => () => {
      if (saved.current) requestAnimationFrame(() => document.querySelector<HTMLElement>("main header a")?.focus());
    },
    [],
  );

  const driver = drivers.find((d) => d.id === driverId);
  const team = constructors.find((c) => c.id === teamId);
  const driverTeam = constructors.find((c) => c.id === entries.find((e) => e.driverId === driverId)?.constructorId);

  function lock() {
    if (!driverId || !teamId) return;
    setError(null);
    // Set before saving: the refreshed page can replace the picker before the action resolves.
    saved.current = true;
    startSaving(async () => {
      // A lost connection throws instead of returning a message.
      const result = await lockSeasonPicks(driverId, teamId).catch(() => ({
        ok: false as const,
        code: "unknown",
        message: "That didn't save. Check your connection and try again.",
      }));
      if (result.ok) return setOpen(false);
      saved.current = false;
      if (result.code === "closed" || result.code === "already_locked") {
        setOpen(false);
        toast({ title: result.message, tone: "error" });
        router.refresh();
        return;
      }
      setError(result.message);
    });
  }

  return (
    <>
      <PickLayout
        lead={
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1 lg:gap-6">
            <Champion title="Drivers' champion" name={driver?.lastName} about={driver && `${driver.firstName}, ${driverTeam?.name}`} colour={driverTeam?.colour} />
            <Champion title="Constructors' champion" name={team?.shortName} about={team?.name} colour={team?.colour} />
          </div>
        }
        lock={
          <div className="sticky bottom-0 z-30 mt-auto bg-night px-5 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:mt-0 lg:px-0 lg:pt-4 lg:pb-8">
            <p className="min-h-5 pb-1 text-center text-sm text-chalk-soft">
              {driver && team
                ? "Not locked yet."
                : !driver && !team
                  ? "Choose a driver and a team."
                  : driver
                    ? "Now choose a team."
                    : "Now choose a driver."}
            </p>
            <Button
              player={player}
              size="lg"
              fullWidth
              disabled={!driver || !team}
              onClick={() => {
                setError(null);
                setOpen(true);
              }}
            >
              Lock title picks
            </Button>
          </div>
        }
      >
        <section aria-labelledby="title-driver">
          <h2 id="title-driver" className="big px-2.5 pt-2 pb-3 text-2xl lg:px-0 lg:pt-0 lg:text-4xl">Who wins the drivers&apos; title?</h2>
          <DriverGrid
            roomy
            label="Drivers' champion"
            constructors={constructors}
            drivers={drivers}
            entries={entries}
            selectedIds={driverId ? [driverId] : []}
            onSelect={setDriverId}
          />
        </section>
        <section aria-labelledby="title-team" className="pt-8 lg:pt-14">
          <h2 id="title-team" className="big px-2.5 pb-3 text-2xl lg:px-0 lg:text-4xl">Which team wins it?</h2>
          <TeamGrid label="Constructors' champion" teams={constructors} drivers={drivers} entries={entries} value={teamId} onValueChange={setTeamId} />
        </section>
      </PickLayout>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Lock your title picks?"
        description="You can't change them after this."
        confirmLabel="Lock picks"
        player={player}
        loading={saving}
        onConfirm={lock}
      >
        <div className="flex flex-col gap-1">
          <Plate driver={driver} team={driverTeam} />
          <Plate team={team} showName={false} />
        </div>
        {error && <Notice kind="error" title={error} />}
      </Dialog>
    </>
  );
}
