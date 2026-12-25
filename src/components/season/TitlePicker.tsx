"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { DriverGrid } from "@/components/pick/DriverGrid";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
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
  const sorted = constructors.toSorted((a, b) => a.name.localeCompare(b.name, "en"));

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
      <div className="flex flex-col gap-5 px-4 py-3">
        <section aria-labelledby="title-driver">
          <h2 id="title-driver" className="pb-1.5 font-bold">Drivers&apos; champion</h2>
          <DriverGrid
            label="Drivers' champion"
            constructors={constructors}
            drivers={drivers}
            entries={entries}
            selectedIds={driverId ? [driverId] : []}
            onSelect={setDriverId}
          />
        </section>
        <section aria-labelledby="title-team">
          <h2 id="title-team" className="pb-1.5 font-bold">Constructors&apos; champion</h2>
          <RadioGroup
            aria-labelledby="title-team"
            value={teamId ?? ""}
            onValueChange={(next) => setTeamId(next as string)}
            className="grid grid-cols-2 gap-1"
          >
            {sorted.map((c) => (
              <Radio.Root
                key={c.id}
                value={c.id}
                className="rounded-plate ease-out-strong flex min-h-11 min-w-0 cursor-pointer select-none items-center gap-2 bg-lift px-2 text-sm leading-tight font-semibold shadow-[inset_0_0_0_1px_var(--color-rule)] transition-transform duration-100 active:scale-95 data-checked:bg-chalk data-checked:text-night"
              >
                <span aria-hidden className="h-6 w-1.5 shrink-0 rounded-full" style={{ background: c.colour }} />
                <span className="min-w-0 wrap-break-word">{c.name}</span>
              </Radio.Root>
            ))}
          </RadioGroup>
        </section>
      </div>

      <BottomBar
        note={
          driver && team
            ? `${driver.lastName} and ${team.shortName}`
            : !driver && !team
              ? "Choose a driver and a team"
              : driver
                ? `${driver.lastName}. Now choose a team`
                : `${team?.shortName}. Now choose a driver`
        }
      >
        <Button
          player={player}
          size="lg"
          disabled={!driver || !team}
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          Lock title picks
        </Button>
      </BottomBar>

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
