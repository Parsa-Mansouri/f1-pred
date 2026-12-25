"use client";

import { useEffect, useRef, useState } from "react";
import { Digits } from "@/components/ui/Digits";
import { PWHAT_ANSWER_MS } from "@/lib/scoring/rules";
import { msLeft, secondsLeft, type RollClock } from "./timing";

/** The big digit and the shrinking bar. Redraws itself so the pad doesn't re-render every frame. */
export function Meter({ clock, stepped }: { clock: RollClock | null; stepped: boolean }) {
  const bar = useRef<HTMLSpanElement>(null);
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => {
    if (!clock) return;
    let frame = 0;
    const draw = () => {
      const left = msLeft(clock, performance.now());
      setSeconds(secondsLeft(left));
      const share = (stepped ? secondsLeft(left) * 1000 : left) / PWHAT_ANSWER_MS;
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, share)})`;
      if (left > 0) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [clock, stepped]);

  const shown = clock ? (seconds ?? secondsLeft(msLeft(clock, clock.opensAt))) : PWHAT_ANSWER_MS / 1000;

  return (
    <>
      <span aria-hidden className="display text-right text-6xl leading-none" data-testid="seconds">
        <Digits value={shown} />
      </span>
      <span aria-hidden className="col-span-2 block h-2.5 overflow-hidden rounded-full bg-lift-2">
        <span ref={bar} className="block size-full origin-left bg-chalk" style={clock ? undefined : { transform: "scaleX(1)" }} />
      </span>
    </>
  );
}
