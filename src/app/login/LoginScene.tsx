"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { cx } from "@/components/ui/cx";
import { defaultCar } from "@/lib/cars/design";

const Scene = dynamic(() => import("@/components/scene/Scene").then((m) => m.Scene), { ssr: false });
// Nobody is signed in here, so these are the plain P22 cars and always the same circuit.
const GREEN = defaultCar(1), ORANGE = defaultCar(2);
const nothing = () => {};

export function LoginScene() {
  const [paused, setPaused] = useState(false), [started, setStarted] = useState(false);
  const [inset, setInset] = useState({ left: 0, bottom: 0 });

  // Keeps the cars in the part of the picture the form doesn't cover.
  useEffect(() => {
    const measure = () => {
      const form = document.querySelector("form")?.parentElement?.getBoundingClientRect();
      if (form) setInset(innerWidth >= 1024 ? { left: form.right, bottom: 0 } : { left: 0, bottom: innerHeight - form.top });
    };
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, []);

  return (
    <>
      <Scene location="Bahrain" view="picks" design={GREEN} rival={ORANGE} selected={null} label="Two P22 cars racing at night" onMove={nothing} onStart={(still) => { if (still) setPaused(true); setStarted(true); }} paused={paused} inset={inset} onWorld={nothing} />
      <button
        type="button"
        onClick={() => setPaused(!paused)}
        className={cx("fixed top-[max(0.75rem,env(safe-area-inset-top))] right-3 z-10 grid size-11 place-items-center rounded-full bg-night/60 transition-[background-color,opacity] duration-150 hover:bg-lift-2 lg:top-auto lg:right-8 lg:bottom-8", !started && "invisible opacity-0")}
        aria-label={paused ? "Play the race" : "Pause the race"}
      >
        <svg aria-hidden viewBox="0 0 16 16" className="size-4 fill-current">{paused ? <path d="M4.5 2.5v11l9-5.5z" /> : <path d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z" />}</svg>
      </button>
    </>
  );
}
