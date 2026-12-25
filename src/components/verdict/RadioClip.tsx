"use client";

import { useEffect, useRef, useState } from "react";

/** Only one clip plays at a time. */
let playing: HTMLAudioElement | null = null;

type State = "idle" | "loading" | "playing" | "paused" | "failed";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** A team radio clip. Nothing is requested until it is pressed. */
export function RadioClip({ url, label }: { url: string; label: string }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<State>("idle");
  const [time, setTime] = useState({ at: 0, length: 0 });

  useEffect(() => () => audio.current?.pause(), []);

  function toggle() {
    let player = audio.current;
    if (player && !player.paused) return player.pause();
    if (!player || state === "failed") {
      const next = new Audio(url);
      player = audio.current = next;
      next.onplaying = () => setState("playing");
      next.onpause = () => setState("paused");
      next.onwaiting = () => setState("loading");
      next.onerror = () => setState("failed");
      next.ontimeupdate = () =>
        setTime({ at: next.currentTime, length: Number.isFinite(next.duration) ? next.duration : 0 });
    }
    if (playing !== player) playing?.pause();
    playing = player;
    setState("loading");
    // A pause while loading rejects too; only a real media error counts as failed.
    player.play().catch((error: Error) => setState(error.name === "AbortError" ? "paused" : "failed"));
  }

  const action = state === "playing" ? "Pause" : state === "loading" ? "Loading" : state === "failed" ? "Retry" : "Play";

  return (
    <li className="flex items-center gap-3 py-1.5">
      <button
        type="button"
        onClick={toggle}
        aria-label={`${action} ${label}`}
        className="rounded-plate ease-out-strong min-h-11 w-20 shrink-0 bg-chalk text-sm font-bold text-night transition-transform duration-100 active:scale-[0.97]"
      >
        {action}
      </button>
      <div className="min-w-0 flex-1">
        {state !== "failed" && (
          <>
            <p className="flex justify-between gap-2 text-sm">
              <span className="truncate font-semibold">{label}</span>
              <span className="tabular shrink-0 text-chalk-soft">
                {time.length ? `${clock(time.at)} / ${clock(time.length)}` : ""}
              </span>
            </p>
            <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-full bg-lift-2">
              <span
                className="block h-full origin-left bg-chalk"
                style={{ transform: `scaleX(${time.length ? time.at / time.length : 0})` }}
              />
            </span>
          </>
        )}
        {/* Takes the label's place, so the clips below stay where they are. */}
        <p role="status" className="flex flex-wrap items-center gap-x-2 text-sm">
          {state === "failed" && (
            <>
              <span className="text-flop">It won&apos;t play here.</span>
              <a href={url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-bold underline">
                Open the clip
              </a>
            </>
          )}
        </p>
      </div>
    </li>
  );
}
