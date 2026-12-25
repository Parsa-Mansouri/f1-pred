"use client";

import { Slider } from "@base-ui/react/slider";
import { Switch } from "@base-ui/react/switch";
import { Tabs } from "@base-ui/react/tabs";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { useToast } from "@/components/ui/Toast";
import {
  FACES, FINISHES, LIMITS, MAX_IMAGES, NUMBER_STYLES, P22_LOOKS, PATTERNS, TEAM_LOOKS,
  type Face, type Finish, type NumberStyle, type Pattern, type Tone,
} from "@/lib/cars/design";
import { IMAGE_TYPES } from "@/lib/cars/image";
import { saveCar } from "@/lib/data/actions";
import { CarPicture } from "./CarPicture";
import { uploadImage } from "./upload";
import { clamp, type Garage, type GarageTab } from "./useGarage";

const TABS: [GarageTab, string][] = [["designs", "Designs"], ["colours", "Colours"], ["pattern", "Pattern"], ["number", "Number"], ["images", "Images"]];
const TONES: [Tone, string][] = [["main", "Main"], ["second", "Second"], ["accent", "Accent"]];
const PATTERN_NAMES: Record<Pattern, string> = { plain: "Plain", split: "Split", spear: "Nose", stripe: "Stripe", sweep: "Sweep", low: "Two-tone", fade: "Fade", hoops: "Hoops" };
const FINISH_NAMES: Record<Finish, string> = { gloss: "Gloss", matte: "Matte", metallic: "Metallic" };
const STYLE_NAMES: Record<NumberStyle, string> = { bold: "Bold", slanted: "Slanted", outline: "Outline", plate: "Plate" };
const FACE_NAMES: Record<Face, string> = { left: "Left", right: "Right", top: "Top" };
const PALETTE = [
  "#ffffff", "#c3cad0", "#6d7780", "#141a21", "#5a1420", "#d0101f", "#e2622b", "#ff9a1f", "#f3cf3a",
  "#c8e04a", "#2f9e44", "#0b6b4f", "#0fcbb3", "#6fc3f5", "#1f6fd1", "#14234f", "#5b34b5", "#f26fa7",
];

const SOFT = "rounded-full px-3 text-sm font-medium text-white transition-[background-color,transform,opacity] duration-150 active:scale-96 disabled:opacity-40 disabled:active:scale-100";
/** One of a set, shown by a ring rather than a fill so the picture inside stays true. */
const CHOICE = "rounded-xl bg-white/7 outline-2 -outline-offset-2 outline-transparent transition-[background-color,outline-color] duration-150 hover:bg-white/12 aria-pressed:outline-white";

function Range({ label, value, limits, step, show, onChange, onDone }: {
  label: string; value: number; limits: readonly [number, number]; step: number; show: string; onChange: (value: number) => void; onDone: () => void;
}) {
  return (
    <Slider.Root value={value} min={limits[0]} max={limits[1]} step={step} onValueChange={(v) => onChange(v as number)} onValueCommitted={onDone} className="grid grid-cols-[3rem_1fr_3rem] items-center gap-2 text-sm">
      <span className="text-tarmac-soft">{label}</span>
      <Slider.Control className="flex h-11 touch-none items-center select-none">
        <Slider.Track className="h-1 w-full rounded-full bg-white/25">
          <Slider.Indicator className="rounded-full bg-white" />
          <Slider.Thumb getAriaLabel={() => label} getAriaValueText={() => show} className="size-5 rounded-full bg-white outline-offset-3 has-focus-visible:outline-2 has-focus-visible:outline-white" />
        </Slider.Track>
      </Slider.Control>
      <span className="tabular text-right">{show}</span>
    </Slider.Root>
  );
}

function Pick<T extends string>({ label, options, value, onPick }: { label: string; options: readonly (readonly [T, string])[]; value: T; onPick: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-full bg-white/7 p-0.5">
      {options.map(([key, name]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onPick(key)} className="h-10 rounded-full text-sm text-tarmac-soft transition-colors duration-150 hover:text-white aria-pressed:bg-white/18 aria-pressed:text-white">{name}</button>
      ))}
    </div>
  );
}

function Designs({ garage }: { garage: Garage }) {
  const { design, edit } = garage;
  const set = (title: string, looks: typeof TEAM_LOOKS) => (
    <section>
      <h3 className="mb-2 text-sm text-tarmac-soft">{title}</h3>
      <div className="grid grid-cols-3 gap-2">
        {looks.map(({ name, ...look }) => (
          <button key={name} type="button" className={cx(CHOICE, "px-1.5 pt-2.5 pb-1.5 text-center text-xs")} onClick={() => edit((car) => ({ ...car, ...look }))}
            aria-pressed={(["main", "second", "accent", "pattern", "finish"] as const).every((k) => design[k] === look[k])}>
            <CarPicture design={look} className="w-full" />
            <span className="mt-1.5 block truncate">{name}</span>
          </button>
        ))}
      </div>
    </section>
  );
  return <div className="flex flex-col gap-4">{set("Made for P22", P22_LOOKS)}{set("In team colours", TEAM_LOOKS)}</div>;
}

function Colours({ garage: { design, edit, seal } }: { garage: Garage }) {
  const [tone, setTone] = useState<Tone>("main");
  const [typed, setTyped] = useState<string | null>(null);
  const paint = (colour: string) => edit((car) => ({ ...car, [tone]: colour }), `colour ${tone}`);
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Which colour to change" className="grid grid-cols-3 gap-2">
        {TONES.map(([key, name]) => (
          <button key={key} type="button" aria-pressed={tone === key} onClick={() => { setTone(key); setTyped(null); seal(); }} className={cx(CHOICE, "p-1.5 text-sm")}>
            <span className="block h-9 rounded-lg shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2)]" style={{ background: design[key] }} />
            <span className="mt-1 block">{name}</span>
          </button>
        ))}
      </div>
      <div role="group" aria-label={`${TONES.find(([t]) => t === tone)![1]} colour`} className="grid grid-cols-6 justify-items-center">
        {PALETTE.map((colour) => (
          <button key={colour} type="button" aria-label={colour} aria-pressed={design[tone] === colour} onClick={() => { paint(colour); setTyped(null); seal(); }} className="group grid size-11 place-items-center rounded-full">
            <span className="size-7.5 rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.3)] outline-2 outline-offset-3 outline-transparent transition-transform duration-100 group-active:scale-90 group-aria-pressed:outline-white" style={{ background: colour }} />
          </button>
        ))}
      </div>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span className="text-tarmac-soft">Any colour, by its code</span>
        <input
          value={typed ?? design[tone]} maxLength={7} spellCheck={false} autoComplete="off" aria-invalid={typed !== null && !/^#[0-9a-f]{6}$/i.test(typed)}
          onChange={(event) => { const text = event.target.value; setTyped(text); if (/^#[0-9a-f]{6}$/i.test(text)) paint(text.toLowerCase()); }}
          onBlur={() => { setTyped(null); seal(); }}
          className="tabular h-11 w-26 rounded-lg bg-white/10 px-3 text-base outline-2 -outline-offset-2 outline-transparent focus:outline-white aria-invalid:outline-amir"
        />
      </label>
    </div>
  );
}

function PatternTab({ garage: { design, edit } }: { garage: Garage }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        {PATTERNS.map((pattern) => (
          <button key={pattern} type="button" aria-pressed={design.pattern === pattern} onClick={() => edit((car) => ({ ...car, pattern }))} className={cx(CHOICE, "flex flex-col items-center px-3 pt-2.5 pb-1.5 text-sm")}>
            <CarPicture design={{ ...design, pattern }} className="w-full max-w-32" />
            <span className="mt-1">{PATTERN_NAMES[pattern]}</span>
          </button>
        ))}
      </div>
      <Pick label="Finish" options={FINISHES.map((f) => [f, FINISH_NAMES[f]] as const)} value={design.finish} onPick={(finish) => edit((car) => ({ ...car, finish }))} />
    </div>
  );
}

function NumberTab({ garage: { design, edit, seal } }: { garage: Garage }) {
  const [typed, setTyped] = useState<string | null>(null);
  const set = (number: number) => edit((car) => ({ ...car, number: clamp(number, [1, 99]) }), "number");
  const step = (by: number, label: string, path: string) => (
    <button type="button" aria-label={label} disabled={by < 0 ? design.number <= 1 : design.number >= 99} onClick={() => { setTyped(null); set(design.number + by); }} className={cx(SOFT, "grid size-12 place-items-center bg-white/12 p-0")}>
      <svg aria-hidden viewBox="0 0 16 16" className="size-4 fill-none stroke-current stroke-2 [stroke-linecap:round]"><path d={path} /></svg>
    </button>
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        {step(-1, "One lower", "M3 8h10")}
        <input
          aria-label="Your number, 1 to 99" inputMode="numeric" autoComplete="off" value={typed ?? design.number} maxLength={2}
          onChange={(event) => { const text = event.target.value.replace(/\D/g, ""); setTyped(text); if (Number(text) >= 1) set(Number(text)); }}
          onFocus={(event) => event.target.select()} onBlur={() => { setTyped(null); seal(); }}
          className="big tabular h-20 w-32 rounded-xl bg-transparent text-center text-7xl outline-2 -outline-offset-2 outline-transparent focus:outline-white/50"
        />
        {step(1, "One higher", "M3 8h10M8 3v10")}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {NUMBER_STYLES.map((style) => (
          <button key={style} type="button" aria-pressed={design.numberStyle === style} onClick={() => edit((car) => ({ ...car, numberStyle: style }))} className={cx(CHOICE, "pt-2 pb-1.5 text-xs")}>
            <span aria-hidden className={cx("mx-auto grid size-11 place-items-center text-2xl font-extrabold",
              style === "slanted" && "skew-x-[-13deg]", style === "outline" && "text-transparent [-webkit-text-stroke:1.5px_white]", style === "plate" && "rounded-full bg-white text-xl text-[#141a21]")}>{design.number}</span>
            <span className="mt-1 block">{STYLE_NAMES[style]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Images({ garage }: { garage: Garage }) {
  const { design, edit, editImage, seal, selected, setSelected, world } = garage;
  const toast = useToast(), file = useRef<HTMLInputElement>(null), [sending, setSending] = useState(false);
  const image = selected === null ? null : design.images[selected], full = design.images.length >= MAX_IMAGES;

  async function add(chosen: File | undefined) {
    if (!chosen) return;
    setSending(true);
    try {
      const id = await uploadImage(chosen);
      edit((car) => ({ ...car, images: [...car.images, { id, face: "right" as const, x: -0.25, y: 0.42, size: 0.5, turn: 0, both: true }].slice(0, MAX_IMAGES) }));
      setSelected(design.images.length);
      world.current?.face("right");
    } catch (error) {
      toast({ title: "Image not added", description: (error as Error).message, tone: "error" });
    } finally {
      setSending(false);
    }
  }

  function nudge(event: KeyboardEvent, index: number) {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key], at = design.images[index];
    if (!by) return;
    event.preventDefault();
    // Right on screen is towards the nose on the right side, and towards the back on the left.
    const x = at.x + by[0] * (at.face === "left" ? -0.05 : 0.05), y = at.y + by[1] * (at.face === "top" ? -0.05 : 0.05);
    setSelected(index);
    editImage(index, { x: clamp(x, LIMITS.x), y: clamp(y, at.face === "top" ? LIMITS.top : LIMITS.side) }, "nudge");
  }

  function reorder(by: number) {
    if (selected === null) return;
    edit((car) => { const images = [...car.images]; [images[selected], images[selected + by]] = [images[selected + by], images[selected]]; return { ...car, images }; });
    setSelected(selected + by);
  }

  return (
    <div className="flex flex-col gap-2">
      <input ref={file} type="file" accept={IMAGE_TYPES.join()} className="hidden" onChange={(event) => { void add(event.target.files?.[0]); event.target.value = ""; }} />
      <div className="grid grid-cols-6 gap-1.5">
        {design.images.map((item, i) => (
          <button key={i} type="button" aria-label={`Image ${i + 1}. Arrow keys move it.`} aria-pressed={selected === i} onKeyDown={(event) => nudge(event, i)} onBlur={seal}
            onClick={() => { setSelected(i); world.current?.face(item.face); }} className={cx(CHOICE, "aspect-square min-h-11 p-1")}>
            {/* eslint-disable-next-line @next/next/no-img-element -- private, already small, and served by our own route */}
            <img src={`/api/car-image/${item.id}`} alt="" width={40} height={40} className="size-full object-contain" />
          </button>
        ))}
        {!full && (
          <button type="button" onClick={() => file.current?.click()} disabled={sending} aria-label={sending ? "Adding your image" : "Add an image"}
            className={cx("grid min-h-11 place-items-center rounded-xl bg-white/12 text-sm font-medium transition-colors duration-150 hover:bg-white/18 disabled:opacity-60", design.images.length ? "aspect-square" : "col-span-6 h-24")}>
            {design.images.length ? <svg aria-hidden viewBox="0 0 16 16" className={cx("size-4 stroke-current stroke-2 [stroke-linecap:round]", sending && "animate-spin")}><path d="M3 8h10M8 3v10" /></svg> : sending ? "Adding…" : "Add an image"}
          </button>
        )}
      </div>
      {image && selected !== null ? (
        <>
          <Pick label="Side of the car" options={FACES.map((f) => [f, FACE_NAMES[f]] as const)} value={image.face}
            onPick={(face) => { editImage(selected, face === image.face ? {} : { face, y: face === "top" ? 0 : image.face === "top" ? 0.46 : image.y }); world.current?.face(face); }} />
          <div>
            <Range label="Size" value={image.size} limits={LIMITS.size} step={0.01} show={`${Math.round(image.size * 100)} cm`} onChange={(size) => editImage(selected, { size }, "size")} onDone={seal} />
            <Range label="Turn" value={image.turn} limits={LIMITS.turn} step={1} show={`${Math.round(image.turn)}°`} onChange={(turn) => editImage(selected, { turn }, "turn")} onDone={seal} />
          </div>
          {image.face !== "top" && (
            <label className="flex min-h-11 items-center justify-between text-sm">
              Same on the other side
              <Switch.Root checked={image.both} onCheckedChange={(both) => editImage(selected, { both })} className="flex h-7 w-12 rounded-full bg-white/25 p-1 transition-colors duration-150 data-checked:bg-parsa">
                <Switch.Thumb className="size-5 rounded-full bg-white transition-transform duration-150 data-checked:translate-x-5" />
              </Switch.Root>
            </label>
          )}
          <div className="flex gap-1.5">
            <button type="button" disabled={selected >= design.images.length - 1} onClick={() => reorder(1)} className={cx(SOFT, "h-11 flex-1 bg-white/12")}>Forward</button>
            <button type="button" disabled={selected === 0} onClick={() => reorder(-1)} className={cx(SOFT, "h-11 flex-1 bg-white/12")}>Back</button>
            <button type="button" onClick={() => { edit((car) => ({ ...car, images: car.images.filter((_, i) => i !== selected) })); setSelected(null); }} className={cx(SOFT, "h-11 flex-1 bg-white/12 text-amir")}>Remove</button>
          </div>
        </>
      ) : (
        <p className="text-sm text-pretty text-tarmac-soft">
          {design.images.length ? "Pick an image, then drag it on the car." : "PNG, JPG or WebP. A PNG with a clear background looks best. You can add six."}
        </p>
      )}
    </div>
  );
}

const BODY: Record<GarageTab, (props: { garage: Garage }) => ReactNode> = { designs: Designs, colours: Colours, pattern: PatternTab, number: NumberTab, images: Images };

export function GaragePanel({ garage, canSave }: { garage: Garage; canSave: boolean }) {
  const { design, saved, setSaved, setSelected, changed, canUndo, undo, edit, tab, setTab } = garage;
  const toast = useToast(), [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const result = await saveCar(design);
    setSaving(false);
    if (result.ok) { setSaved(design); toast({ title: "Car saved" }); }
    else toast({ title: "Car not saved", description: result.message, tone: "error" });
  }

  return (
    <Tabs.Root value={tab} onValueChange={(next) => setTab(next as GarageTab)} className="pointer-events-auto rounded-2xl bg-[#10151b]/82 p-3 lg:p-4">
      <Tabs.List aria-label="Design your car" className="relative flex justify-between">
        {TABS.map(([key, name]) => (
          <Tabs.Tab key={key} value={key} className="h-11 rounded-lg px-1.5 text-sm text-tarmac-soft transition-colors duration-150 hover:text-white data-active:font-semibold data-active:text-white">{name}</Tabs.Tab>
        ))}
        <Tabs.Indicator className="absolute bottom-1 left-0 h-0.5 w-(--active-tab-width) translate-x-(--active-tab-left) rounded-full bg-white transition-[translate,width] duration-200 motion-reduce:transition-none" />
      </Tabs.List>
      {TABS.map(([key]) => {
        const Body = BODY[key];
        return (
          <Tabs.Panel key={key} value={key} className="-mx-1 mt-2 h-[27svh] min-h-38 overflow-y-auto px-1 pb-1 [scrollbar-color:rgb(255_255_255/0.25)_transparent] [scrollbar-gutter:stable] [scrollbar-width:thin] lg:h-[min(22rem,46svh)]">
            <Body garage={garage} />
          </Tabs.Panel>
        );
      })}
      <div className="mt-2 flex items-center gap-1.5">
        <button type="button" disabled={!canUndo} onClick={undo} className={cx(SOFT, "h-11 hover:bg-white/10")}>Undo</button>
        <button type="button" disabled={!changed} onClick={() => { setSelected(null); edit(() => saved); }} className={cx(SOFT, "h-11 hover:bg-white/10")}>Reset</button>
        <button type="button" disabled={!changed || !canSave || saving} aria-busy={saving} onClick={save}
          className="ml-auto h-11 min-w-28 rounded-full bg-white px-4 text-[0.95rem] font-medium text-[#141a21] transition-[transform,opacity] duration-150 active:scale-[0.98] disabled:opacity-45 disabled:active:scale-100">
          {changed ? "Save car" : "Saved"}
        </button>
      </div>
      {!canSave && <p role="status" className="mt-2 text-sm text-tarmac-soft">Saving isn&rsquo;t switched on yet, so this design is only for now.</p>}
    </Tabs.Root>
  );
}
