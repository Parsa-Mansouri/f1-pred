"use client";

import { useState } from "react";
import { Scene } from "@/components/scene/Scene";
import type { CarDesign } from "@/lib/cars/design";

const FULL = { left: 0, bottom: 0 }, nothing = () => {};

/** Any circuit, full screen, with the frame rate. */
export function Look({ location, design, rival }: { location: string; design: CarDesign; rival: CarDesign }) {
  const [paused, setPaused] = useState(false);
  return (
    <main onClick={() => setPaused(!paused)}>
      <Scene location={location} view="picks" design={design} rival={rival} selected={null} label={location} onMove={nothing} onStart={nothing} paused={paused} inset={FULL} onWorld={nothing} />
    </main>
  );
}
