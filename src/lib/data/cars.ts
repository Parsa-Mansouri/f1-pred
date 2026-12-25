import "server-only";
import { connection } from "next/server";
import { defaultCar, parseCar, type Cars } from "@/lib/cars/design";
import { createPlayerClient } from "@/lib/supabase/server";
import type { Player } from "@/lib/types";

/** Both players' cars. If they can't be read, everyone gets their starting car and saving is off: the picks matter more. */
export async function getCars(players: Player[]): Promise<{ cars: Cars; canSave: boolean }> {
  await connection();
  const { data, error } = await (await createPlayerClient()).rpc("get_cars", {});
  if (error) console.error("Could not load the cars", error.code);
  const saved = (data ?? {}) as Record<string, unknown>;
  return { canSave: !error, cars: Object.fromEntries(players.map((p) => [p.id, parseCar(saved[p.id], defaultCar(p.slot))])) };
}
