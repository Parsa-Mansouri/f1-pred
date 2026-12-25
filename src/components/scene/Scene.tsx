"use client";

import { useEffect, useRef, useState } from "react";
import { cx } from "@/components/ui/cx";
import type { Paint } from "./car";
import type { TrackData } from "./track";
import type { Inset, View, World } from "./world";

const calm = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches || Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData);

/** The 3D picture. The page works without it, so it loads after everything else and can fail quietly. */
export function Scene({ view, paint, label, onMove, onStart, paused, inset }: {
  view: View;
  paint: Paint;
  label: string;
  onMove: (lap: number, speed: number) => void;
  /** The scene is up. `still` when the visitor prefers no motion, so it should begin paused. */
  onStart: (still: boolean) => void;
  paused: boolean;
  inset: Inset;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
  const latest = useRef({ view, paint, onMove, onStart, inset });
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => { latest.current = { view, paint, onMove, onStart, inset }; });

  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        const still = calm();
        const [{ createWorld }, track] = await Promise.all([
          import("./world"),
          import("@/data/tracks/portimao.json") as Promise<{ default: TrackData }>,
          document.fonts.load("800 40px Archivo").catch(() => null),
        ]);
        if (gone || !canvas.current) return;
        const made = await createWorld({
          canvas: canvas.current, data: track.default, paint: latest.current.paint, view: latest.current.view, paused: still,
          onMove: (lap, speed) => latest.current.onMove(lap, speed),
          onCut: () => veil.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: "ease-out" }),
          onReady: () => setState("ready"),
        });
        if (gone) return made.dispose();
        world.current = made;
        made.setView(latest.current.view);
        made.setPaint(latest.current.paint);
        made.setInset(latest.current.inset);
        if (still) setState("ready");
        latest.current.onStart(still);
      } catch (error) {
        console.error("The 3D scene could not start", error);
        if (!gone) setState("failed");
      }
    })();
    return () => { gone = true; world.current?.dispose(); world.current = null; };
  }, []);

  useEffect(() => world.current?.setView(view), [view]);
  useEffect(() => world.current?.setPaint(paint), [paint]);
  useEffect(() => world.current?.setInset(inset), [inset]);
  useEffect(() => world.current?.setPaused(paused), [paused]);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[linear-gradient(#3f79bd,#a9cdea_52%,#7d9842_53%,#4c6230)]">
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        className={cx("absolute inset-0 size-full transition-opacity duration-700", state === "ready" ? "opacity-100" : "opacity-0")}
      />
      <div ref={veil} aria-hidden className="pointer-events-none absolute inset-0 bg-tarmac opacity-0" />
    </div>
  );
}
