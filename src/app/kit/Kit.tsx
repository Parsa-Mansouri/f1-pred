"use client";

import { useRef, useState, type ReactNode } from "react";
import { DriverGrid } from "@/components/pick/DriverGrid";
import { Badge, type BadgeKind } from "@/components/ui/Badge";
import { Band } from "@/components/season/Band";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Countdown } from "@/components/ui/Countdown";
import { Dialog } from "@/components/ui/Dialog";
import { Digits } from "@/components/ui/Digits";
import { EmptyState } from "@/components/ui/EmptyState";
import { Mark } from "@/components/ui/Mark";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { Plate, type PlateProps } from "@/components/ui/Plate";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";
import { TextArea } from "@/components/ui/TextArea";
import { PasswordField, TextField } from "@/components/ui/TextField";
import { ToastProvider, useToast } from "@/components/ui/Toast";
import { constructors, drivers, entries } from "./data";

/** A driver's plate fields, by id. */
function car(id: string): Pick<PlateProps, "driver" | "team"> {
  const entry = entries.find((e) => e.driverId === id);
  return {
    driver: drivers.find((d) => d.id === id),
    team: constructors.find((c) => c.id === entry?.constructorId),
  };
}

function Section({ title, raised, children }: { title: string; raised?: boolean; children: ReactNode }) {
  return (
    <Band title={title} raised={raised}>
      <div className="flex max-w-2xl flex-col gap-3">{children}</div>
    </Band>
  );
}

const COLOURS = ["bg-night", "bg-lift", "bg-lift-2", "bg-rule", "bg-chalk", "bg-chalk-soft", "bg-parsa", "bg-amir", "bg-flop", "bg-surprise"];

function Basics() {
  return (
    <Section title="Brand and type" raised>
      <Mark className="h-10 self-start" />
      <p className="big text-[2.75rem]">
        Parsa <Digits value={209} />
      </p>
      <p className="text-chalk-soft">Body text is Archivo at 1rem, and small text is never under 0.875rem.</p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {COLOURS.map((name) => (
          <li key={name} className="text-sm">
            <span className={`rounded-plate mb-1 block h-12 shadow-[inset_0_0_0_1px_var(--color-rule)] ${name}`} />
            {name.slice(3)}
          </li>
        ))}
      </ul>
    </Section>
  );
}

const TOP5 = ["max_verstappen", "antonelli", "leclerc", "hulkenberg", "norris"];

function Board() {
  const [picks, setPicks] = useState<(string | null)[]>([TOP5[0], TOP5[1], null, null, null]);
  const [slot, setSlot] = useState<number | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const focusRef = useRef<HTMLButtonElement>(null);
  const toast = useToast();
  const taken = picks.filter((id): id is string => id !== null);
  const open = slot !== null;
  // Keeps the title steady while the sheet slides away.
  const [shown, setShown] = useState(0);

  return (
    <Section title="Plates to pick from">
      <div className="flex flex-col gap-1">
        {picks.map((id, i) => (
          <Plate
            key={i}
            position={i + 1}
            {...(id ? car(id) : {})}
            onPress={() => {
              setShown(i);
              setSlot(i);
            }}
          />
        ))}
      </div>
      <Button player={1} fullWidth disabled={taken.length < 5} onClick={() => setConfirm(true)}>
        {taken.length < 5 ? `Lock race top 5 (${taken.length} of 5)` : "Lock race top 5"}
      </Button>
      <Button variant="quiet" fullWidth onClick={() => setPicks([...TOP5])}>
        Fill the board
      </Button>

      <Sheet
        open={open}
        onOpenChange={(next) => !next && setSlot(null)}
        title={`Race, position ${shown + 1}`}
        initialFocus={focusRef}
      >
        <DriverGrid
          label={`Driver for position ${shown + 1}`}
          constructors={constructors}
          drivers={drivers}
          entries={entries}
          focusRef={focusRef}
          selectedIds={picks[shown] ? [picks[shown]] : []}
          disabledIds={taken.filter((id) => id !== picks[shown])}
          notes={Object.fromEntries(picks.flatMap((id, i) => (id ? [[id, `P${i + 1}`]] : [])))}
          onSelect={(id) => {
            setPicks((all) => all.map((old, i) => (i === shown ? id : old)));
            setSlot(null);
          }}
        />
      </Sheet>

      <Dialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Lock your top 5?"
        description="You can't change it after this, and your cousin's list stays hidden until both are locked."
        confirmLabel="Lock it in"
        player={1}
        loading={saving}
        onConfirm={() => {
          setSaving(true);
          setTimeout(() => {
            setSaving(false);
            setConfirm(false);
            toast({ title: "Race top 5 locked", description: "Waiting for your cousin." });
          }, 900);
        }}
      >
        <div className="flex flex-col gap-1">
          {taken.map((id, i) => (
            <Plate key={id} position={i + 1} size="sm" {...car(id)} />
          ))}
        </div>
      </Dialog>
    </Section>
  );
}

function Plates() {
  const long = {
    driver: { code: "WWW", firstName: "Maximiliano-Bartholomew", lastName: "Featherstonehaugh-Vandenberghe" },
    team: { name: "Visa Cash App Racing Bulls Formula One Team", shortName: "Racing Bulls Formula", colour: "#6C98FF" },
  };
  return (
    <Section title="Plates">
      <div className="grid gap-1">
        <Plate position={1} state="hit" points={3} {...car("max_verstappen")} />
        <Plate position={2} state="near" points={1} {...car("hulkenberg")} />
        <Plate position={3} state="miss" points={0} {...car("rafael_camara")} />
        <Plate position={4} />
        <Plate position={5} state="sealed" />
        <Plate position={6} state="disabled" {...car("perez")} />
        <Plate team={car("russell").team} />
        <Plate position={7} size="sm" {...long} />
        <Plate team={long.team} size="lg" />
        <Plate position={20} size="lg" state="hit" points={3} {...car("antonelli")} />
      </div>
    </Section>
  );
}

const BADGES: BadgeKind[] = ["provisional", "changed", "overridden", "locked", "missed", "cancelled"];

function Controls() {
  const toast = useToast();
  const [kind, setKind] = useState<"driver" | "team" | "other">("driver");
  const [bold, setBold] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [both, setBoth] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [danger, setDanger] = useState(false);
  const [busy, setBusy] = useState(false);
  // Set on the first press, so nothing reads the clock during prerender.
  const [soon, setSoon] = useState<number | null>(null);

  return (
    <>
      <Section title="Buttons" raised>
        <div className="grid grid-cols-2 gap-2">
          <Button>Primary</Button>
          <Button variant="quiet">Quiet</Button>
          <Button variant="danger" onClick={() => setDanger(true)}>
            Void round
          </Button>
          <Button disabled>Disabled</Button>
          <Button player={1}>Player one</Button>
          <Button player={2}>Player two</Button>
        </div>
        <Button size="lg" fullWidth loading={busy} onClick={() => setBusy(true)}>
          Press to load
        </Button>
        <Button variant="quiet" onClick={() => setBusy(false)}>
          Stop loading
        </Button>
        <Dialog
          open={danger}
          onOpenChange={setDanger}
          tone="danger"
          title="Void this round?"
          description="Neither of you scores it."
          confirmLabel="Void round"
          onConfirm={() => setDanger(false)}
        />
      </Section>

      <Section title="Sheet and toasts">
        <Button variant="quiet" onClick={() => setSheet(true)}>
          Open a long sheet
        </Button>
        <Sheet
          open={sheet}
          onOpenChange={setSheet}
          title="Radio and incidents"
          description="Drag the top of the sheet down to close it."
          footer={
            <Button fullWidth onClick={() => setSheet(false)}>
              Done
            </Button>
          }
        >
          <ul className="flex flex-col gap-1">
            {drivers.map((driver) => (
              <li key={driver.id}>
                <Plate size="sm" {...car(driver.id)} />
              </li>
            ))}
          </ul>
        </Sheet>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="quiet" onClick={() => toast({ title: "Vote saved" })}>
            Toast
          </Button>
          <Button
            variant="quiet"
            onClick={() =>
              toast({ tone: "error", title: "Pick not saved", description: "The session has started, so picks are closed.", timeout: 0 })
            }
          >
            Error toast
          </Button>
        </div>
      </Section>

      <Section title="Choosing" raised>
        <Segmented
          label="Flop type"
          value={kind}
          onValueChange={setKind}
          options={[
            { value: "driver", label: "Driver" },
            { value: "team", label: "Team" },
            { value: "other", label: "Other" },
          ]}
        />
        <Tabs
          label="Evidence for"
          tabs={[
            { value: "quali", label: "Qualifying", content: <Plate position={1} {...car("leclerc")} /> },
            { value: "sprint", label: "Sprint", content: <Plate position={1} {...car("piastri")} /> },
            { value: "race", label: "Race", content: <Plate position={1} {...car("hamilton")} /> },
          ]}
        />
        <Checkbox label="Both sides of the garage flopped" description="Needed to vote for a whole team." checked={both} onCheckedChange={setBoth} />
        <Checkbox label="Disabled and checked" checked disabled onCheckedChange={() => {}} />
      </Section>

      <Section title="Typing">
        <TextArea label="Bold prediction" value={bold} onValueChange={setBold} maxLength={140} rows={3} placeholder="Both Cadillacs finish in the points" />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onValueChange={setEmail}
          error={email && !email.includes("@") ? "Add the @ and the domain." : null}
        />
        <PasswordField label="Password" value={password} onValueChange={setPassword} hint="The one you set for this site." />
        <TextField label="Disabled" value="Locked at the start" onValueChange={() => {}} disabled />
      </Section>

      <Section title="Countdown" raised>
        <Countdown label="Race locks" target="2027-03-14T15:00:00Z" className="text-5xl" />
        <Countdown label="Qualifying locks" target={soon ?? 0} doneLabel={soon ? "Locked" : "Not started"} className="text-4xl" />
        <Button variant="quiet" onClick={() => setSoon(Date.now() + 65_000)}>
          Start a 65 second countdown
        </Button>
      </Section>

      <Section title="States">
        <div className="flex flex-wrap gap-2">
          {BADGES.map((badge) => (
            <Badge key={badge} kind={badge} />
          ))}
        </div>
        <Notice title="Results are provisional">They are checked again tomorrow.</Notice>
        <Notice kind="error" title="Results didn't load" action={<Button variant="quiet">Try again</Button>}>
          Check your connection, then try again.
        </Notice>
        <Notice kind="offline" title="You're offline">
          Picks can&apos;t be locked until you reconnect.
        </Notice>
        <Skeleton />
        <Skeleton className="h-16 w-2/3" />
        <EmptyState title="No votes yet" action={<Button>Cast your vote</Button>}>
          Votes stay hidden until you have both voted.
        </EmptyState>
      </Section>
    </>
  );
}

export function Kit() {
  return (
    <ToastProvider>
      <main className="flex min-h-svh w-full flex-col">
        <PageHeader title="Bahrain Grand Prix" backHref="/" backLabel="Back to home" aside={<Badge kind="provisional" />} />
        <Basics />
        <Board />
        <Section title="Driver pad inline">
          <InlineGrid />
        </Section>
        <Plates />
        <Controls />
        <BottomBar note="Qualifying locks in 3 days">
          <Button variant="quiet">Evidence</Button>
          <Button>Make picks</Button>
        </BottomBar>
      </main>
    </ToastProvider>
  );
}

/** 22, 20 and uneven entry lists. */
function InlineGrid() {
  const [field, setField] = useState<"22" | "20" | "uneven">("22");
  const [pick, setPick] = useState("leclerc");
  const list =
    field === "22"
      ? entries
      : field === "20"
        ? entries.filter((e) => e.constructorId !== "cadillac")
        : entries.filter((e) => e.driverId !== "stroll");
  return (
    <>
      <Segmented
        label="Entry list"
        value={field}
        onValueChange={setField}
        options={[
          { value: "22", label: "22 cars" },
          { value: "20", label: "20 cars" },
          { value: "uneven", label: "One-car team" },
        ]}
      />
      <DriverGrid
        label="Flop driver"
        constructors={constructors}
        drivers={drivers}
        entries={list}
        selectedIds={[pick]}
        disabledIds={["albon", "bottas"]}
        onSelect={setPick}
      />
    </>
  );
}
