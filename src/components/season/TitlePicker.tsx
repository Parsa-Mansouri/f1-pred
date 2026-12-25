"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { DriverGrid } from "@/components/pick/DriverGrid";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { TopBar } from "@/components/ui/PageHeader";
import { Plate } from "@/components/ui/Plate";
import { useToast } from "@/components/ui/Toast";
import { lockSeasonPicks } from "@/lib/data/actions";
import type { Constructor, Driver, Entry, Slot } from "@/lib/types";
import { Car } from "./Car";
import { TitleTeamGrid } from "./TitleTeamGrid";

export interface TitlePickerProps {
  constructors: Constructor[];
  drivers: Driver[];
  entries: Entry[];
  player: Slot;
  countdown: ReactNode;
}

/** One of your two champions: its car in a painted grid box on the road, the name below. */
function Champion({ title, name, about, cars }: { title: string; name?: string; about?: string; cars: (Entry & { colour?: string })[] }) {
  return (
    <div className="relative flex min-w-0 flex-col items-center px-2 text-center lg:min-h-0 lg:px-[1vw]">
      <span aria-hidden className="absolute inset-x-0 top-0 h-5 border-3 border-b-0 border-chalk/60 lg:h-[5svh]" />
      <p className="w-full truncate pt-2.5 text-sm text-chalk-soft lg:pt-[2.2svh] lg:text-lg">{title}</p>
      <div className="flex h-14 w-full items-center justify-center -space-x-[10%] max-lg:[@media(height<42rem)]:h-11 lg:h-auto lg:min-h-0 lg:flex-1">
        {cars.length ? (
          cars.map((c) => <Car key={c.driverId} constructorId={c.constructorId} number={c.carNumber} colour={c.colour} className="roll-in h-full min-w-0 flex-1" />)
        ) : (
          <span aria-hidden className="big text-4xl text-chalk/35 lg:text-[12svh]">?</span>
        )}
      </div>
      <p className={cx("big w-full truncate text-xl lg:text-[clamp(1.75rem,2.6vw,4rem)]", !name && "text-chalk-soft")}>{name ?? "Nobody yet"}</p>
      <p className="min-h-6 w-full truncate text-chalk-soft max-lg:hidden">{about}</p>
    </div>
  );
}

export function TitlePicker({ constructors, drivers, entries, player, countdown }: TitlePickerProps) {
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

  const carsOf = (match: (e: Entry) => boolean) =>
    entries.filter(match).slice(0, 2).map((e) => ({ ...e, colour: constructors.find((c) => c.id === e.constructorId)?.colour }));
  const note = driver && team ? "Not locked yet." : !driver && !team ? "Choose a driver and a team." : driver ? "Now choose a team." : "Now choose a driver.";
  // The button sits in thumb reach on a phone and beside the two picks on a wide screen.
  const lockButton = (className: string) => (
    <div className={className}>
      <p className="min-h-5 pb-1 text-center text-sm lg:pb-2 lg:text-base">{note}</p>
      <Button
        player={player}
        size="lg"
        fullWidth
        className={cx("lg:min-h-14", (!driver || !team) && "bg-lift text-chalk")}
        disabled={!driver || !team}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        Lock title picks
      </Button>
    </div>
  );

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
      <div data-fits className="flex flex-1 flex-col lg:h-svh lg:min-h-[40rem] lg:flex-none">
        <header className="pt-[env(safe-area-inset-top)]"><TopBar backHref="/?view=season" backLabel="Back to the season" /></header>

        <section aria-label="Your champions" className="asphalt max-lg:sticky max-lg:top-0 max-lg:z-20 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[19vw_minmax(0,1fr)_17vw] lg:gap-x-[2vw] lg:px-8">
          <div className="flex items-baseline justify-between gap-3 px-3 pt-2 lg:block lg:px-0 lg:pt-[4svh]">
            <h1 className="title text-lg lg:text-[clamp(2.25rem,3.3vw,5.25rem)]">Title picks</h1>
            <p className="mt-3 text-lg text-chalk-soft max-lg:hidden min-[100rem]:text-2xl">Your champions for the year.</p>
            <div className="lg:hidden">{countdown}</div>
          </div>
          <div className="grid grid-cols-2 gap-3 px-3 pt-2 pb-3 lg:min-h-0 lg:grid-rows-[minmax(0,1fr)] lg:gap-[2vw] lg:px-0 lg:pt-[3svh] lg:pb-[1.5svh]">
            <Champion title="Champion driver" name={driver?.lastName} about={driver && `${driver.firstName}, ${driverTeam?.name}`} cars={driver ? carsOf((e) => e.driverId === driver.id) : []} />
            <Champion title="Champion team" name={team?.shortName} about={team && drivers.filter((d) => entries.some((e) => e.driverId === d.id && e.constructorId === team.id)).map((d) => d.lastName).join(" and ")} cars={team ? carsOf((e) => e.constructorId === team.id) : []} />
          </div>
          <div className="flex flex-col justify-between max-lg:hidden lg:py-[4svh]">
            <div className="flex justify-end">{countdown}</div>
            {lockButton("")}
          </div>
        </section>

        <div className="px-2.5 pt-3 pb-4 lg:shrink-0 lg:px-6 lg:pt-[1.8svh] lg:pb-[2.2svh]">
          <section aria-labelledby="title-driver">
            <h2 id="title-driver" className="big px-0.5 pb-2 text-xl lg:text-2xl">Who wins the drivers&apos; title?</h2>
            <DriverGrid
              cars
              label="Drivers' champion"
              constructors={constructors}
              drivers={drivers}
              entries={entries}
              selectedIds={driverId ? [driverId] : []}
              onSelect={setDriverId}
            />
          </section>
          <section aria-labelledby="title-team" className="pt-8 lg:pt-[1.8svh]">
            <h2 id="title-team" className="big px-0.5 pb-2 text-xl lg:text-2xl">Which team wins it?</h2>
            <TitleTeamGrid label="Constructors' champion" teams={constructors} drivers={drivers} entries={entries} value={teamId} onValueChange={setTeamId} />
          </section>
        </div>
        {lockButton("asphalt sticky bottom-0 z-30 mt-auto px-5 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden")}
      </div>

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
