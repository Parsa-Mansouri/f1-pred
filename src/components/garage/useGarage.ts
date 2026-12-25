"use client";

import { useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import type { World } from "@/components/scene/world";
import { LIMITS, type CarDesign, type CarImage } from "@/lib/cars/design";

export type GarageTab = "designs" | "colours" | "pattern" | "number" | "images" | "helmet";
export const clamp = (v: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, v));
export const same = (a: CarDesign, b: CarDesign) => JSON.stringify(a) === JSON.stringify(b);

/** The car being designed: every change can be undone, and one drag or slide counts as one change. */
export function useGarage(start: CarDesign, world: RefObject<World | null>, active: boolean) {
  const [{ past, now }, setHistory] = useState<{ past: CarDesign[]; now: CarDesign; key: string | null }>({ past: [], now: start, key: null });
  const [saved, setSaved] = useState(start);
  const [tab, setTab] = useState<GarageTab>("designs");
  const [selected, setSelected] = useState<number | null>(null);
  const [theirs, setTheirs] = useState(false);
  const gesture = useRef<{ x: number; y: number; moved: boolean; image: number | null; dx: number; dy: number; face: string } | null>(null);

  /** Changes with the same key in a row are one step, until `seal`. */
  const edit = (change: (car: CarDesign) => CarDesign, key: string | null = null) =>
    setHistory((h) => ({ past: key && h.key === key ? h.past : [...h.past, h.now].slice(-60), now: change(h.now), key }));
  const seal = () => setHistory((h) => (h.key ? { ...h, key: null } : h));
  const undo = () => { setSelected(null); setHistory((h) => (h.past.length ? { past: h.past.slice(0, -1), now: h.past.at(-1)!, key: null } : h)); };
  const editImage = (index: number, change: Partial<CarImage>, key: string | null = null) =>
    edit((car) => ({ ...car, images: car.images.map((image, i) => (i === index ? { ...image, ...change } : image)) }), key);

  useEffect(() => {
    if (!active || theirs) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "z" || !(event.ctrlKey || event.metaKey) || event.shiftKey || (event.target as HTMLElement).matches("input:not([type=range]), textarea")) return;
      event.preventDefault();
      undo();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [active, theirs]);

  const [scene, setScene] = useState<World | null>(null);
  useEffect(() => scene?.setHelmet(active && tab === "helmet"), [scene, active, tab]);

  const placing = tab === "images" && !theirs;
  /** Dragging an image moves it over the bodywork. Dragging anywhere else walks around the car. */
  const touch = {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (!event.isPrimary || event.button) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const hit = placing ? world.current?.touch(event.clientX, event.clientY) : null, image = hit?.image ?? null, at = image === null ? null : now.images[image];
      gesture.current = { x: event.clientX, y: event.clientY, moved: false, image, face: hit?.face ?? "", dx: at && hit ? at.x - hit.x : 0, dy: at && hit ? at.y - hit.y : 0 };
      if (image !== null) setSelected(image);
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      const g = gesture.current;
      if (!g || !event.isPrimary) return;
      const mx = event.clientX - g.x, my = event.clientY - g.y;
      // A tap that wobbles is still a tap.
      if (!g.moved && Math.hypot(mx, my) < 6) return;
      g.moved = true;
      if (g.image === null) {
        world.current?.turn(mx * 0.008, my * 0.005);
        g.x = event.clientX;
        g.y = event.clientY;
        return;
      }
      const hit = world.current?.touch(event.clientX, event.clientY);
      if (!hit) return;
      // Round a corner of the car the old grip means nothing, so hold the middle from there on.
      if (hit.face !== g.face) Object.assign(g, { face: hit.face, dx: 0, dy: 0 });
      editImage(g.image, { face: hit.face, x: clamp(hit.x + g.dx, LIMITS.x), y: clamp(hit.y + g.dy, hit.face === "top" ? LIMITS.top : LIMITS.side) }, "drag");
    },
    onPointerUp() {
      if (gesture.current && !gesture.current.moved && gesture.current.image === null) setSelected(null);
      gesture.current = null;
      seal();
    },
    onPointerCancel() { gesture.current = null; seal(); },
  };

  return {
    design: now, saved, setSaved, changed: !same(now, saved), canUndo: past.length > 0,
    tab, setTab, selected: placing && selected !== null && selected < now.images.length ? selected : null, setSelected,
    theirs, setTheirs, edit, editImage, seal, undo, touch, world, setScene,
  };
}
export type Garage = ReturnType<typeof useGarage>;
