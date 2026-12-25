import { notFound } from "next/navigation";
import { Suspense } from "react";
import { defaultCar } from "@/lib/cars/design";
import { Look } from "./Look";

/** Development only: /kit/scene?at=Suzuka */
export default function ScenePage({ searchParams }: PageProps<"/kit/scene">) {
  if (process.env.NODE_ENV === "production") notFound();
  return <Suspense><At searchParams={searchParams} /></Suspense>;
}

async function At({ searchParams }: Pick<PageProps<"/kit/scene">, "searchParams">) {
  const { at } = await searchParams;
  return <Look location={typeof at === "string" ? at : "Portimão"} design={defaultCar(1)} rival={defaultCar(2)} />;
}
