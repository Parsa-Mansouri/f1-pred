"use client";

import { useEffect, useRef, useState, type HTMLAttributes } from "react";
import { preload } from "react-dom";
import { cx } from "@/components/ui/cx";
import type { CarDesign } from "@/lib/cars/design";
import { placeFor } from "./places";
import type { TrackData } from "./track";
import type { Inset, View, World } from "./world";

const calm = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches || Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData);

/** The 3D picture. The page works without it, so it loads after everything else and can fail quietly. */
export function Scene({ location, view, design, rival, selected, label, onMove, onStart, paused, inset, onWorld, touch }: {
  /** The weekend's location, which picks the circuit. */
  location: string;
  view: View;
  design: CarDesign;
  /** The other player's car, racing yours. */
  rival: CarDesign;
  /** The image being placed, outlined on the car. */
  selected: number | null;
  label: string;
  onMove: (lap: number, speed: number) => void;
  /** The scene is up. `still` when the visitor prefers no motion, so it should begin paused. */
  onStart: (still: boolean) => void;
  paused: boolean;
  inset: Inset;
  /** For the garage, which turns the car and places images on it. */
  onWorld: (world: World | null) => void;
  touch?: HTMLAttributes<HTMLDivElement>;
}) {
  // Starts with the page instead of after all the code.
  preload("/models/car.glb", { as: "fetch", crossOrigin: "anonymous" });
  const world = useRef<World | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const latest = useRef({ view, design, rival, selected, onMove, onStart, inset, paused });
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => { latest.current = { view, design, rival, selected, onMove, onStart, inset, paused }; });

  const place = placeFor(location), night = place.light === "night";

  // A new circuit is a new world: the old one fades out first.
  useEffect(() => {
    const place = placeFor(location);
    let gone = false;
    (async () => {
      try {
        const still = calm();
        const [{ createWorld }, track] = await Promise.all([
          import("./world"),
          import(`@/data/tracks/${place.track}.json`) as Promise<{ default: TrackData }>,
          document.fonts.load("800 40px Archivo").catch(() => null),
        ]);
        if (gone || !canvas.current) return;
        const made = await createWorld({
          canvas: canvas.current, data: track.default, place, design: latest.current.design, rival: latest.current.rival, view: latest.current.view, paused: still,
          onMove: (lap, speed) => latest.current.onMove(lap, speed),
          onCut: () => veil.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: "ease-out" }),
          onReady: () => setState("ready"),
        });
        if (gone) return made.dispose();
        world.current = made;
        onWorld(made);
        // Paused while it was loading, by the visitor or by a page on top. First, so what follows draws the still picture.
        if (latest.current.paused) made.setPaused(true);
        made.setView(latest.current.view);
        made.setDesign(latest.current.design, latest.current.selected);
        made.setInset(latest.current.inset);
        if (still || latest.current.paused) setState("ready");
        latest.current.onStart(still);
      } catch (error) {
        console.error("The 3D scene could not start", error);
        if (!gone) setState("failed");
      }
    })();
    return () => { gone = true; setState("loading"); world.current?.dispose(); world.current = null; onWorld(null); };
  }, [onWorld, location]);

  useEffect(() => world.current?.setView(view), [view]);
  useEffect(() => world.current?.setDesign(design, selected), [design, selected]);
  useEffect(() => world.current?.setRival(rival), [rival]);
  useEffect(() => world.current?.setInset(inset), [inset]);
  useEffect(() => world.current?.setPaused(paused), [paused]);

  return (
    <div {...touch} data-place={place.track} className={cx("fixed inset-0 overflow-hidden", night ? "bg-[linear-gradient(#04070f,#1c2740_52%,#23262b_53%,#14171b)]" : "bg-[linear-gradient(#3f79bd,#a9cdea_52%,#7d9842_53%,#4c6230)]")}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        className={cx("absolute inset-0 size-full transition-opacity duration-700", state === "ready" ? "opacity-100" : "opacity-0")}
      />
      <div ref={veil} aria-hidden className="pointer-events-none absolute inset-0 bg-night opacity-0" />
    </div>
  );
}
