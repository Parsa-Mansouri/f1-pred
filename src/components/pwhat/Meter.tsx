"use client";

import { useEffect, useRef, useState } from "react";
import { cx } from "@/components/ui/cx";
import { Digits } from "@/components/ui/Digits";
import { PWHAT_ANSWER_MS } from "@/lib/scoring/rules";
import { msLeft, secondsLeft, type RollClock } from "./timing";

/**
 * The seconds left and the draining bar, placed by the parent's grid.
 * Redraws itself so the pad doesn't re-render every frame.
 */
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
  const late = clock !== null && shown <= 2;

  return (
    <>
      <span aria-hidden className={cx("justify-self-end whitespace-nowrap", late && "text-flop", !clock && "text-chalk-soft")}>
        <span className="big tabular text-[5.5rem] leading-none lg:text-[clamp(6rem,10vw,14rem)]" data-testid="seconds">
          <Digits value={shown} />
        </span>
        <span className="pl-1 text-xl lg:text-3xl">s</span>
      </span>
      <span aria-hidden className="col-span-2 block h-3 overflow-hidden rounded-full bg-lift-2 lg:h-4">
        <span ref={bar} className={cx("block size-full origin-left", late ? "bg-flop" : "bg-chalk")} style={clock ? undefined : { transform: "scaleX(1)" }} />
      </span>
    </>
  );
}
