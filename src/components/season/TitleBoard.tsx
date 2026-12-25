import type { ReactNode } from "react";
import { TopBar } from "@/components/ui/PageHeader";
import { RULES } from "@/lib/scoring/rules";
import type { SeasonBundle } from "@/lib/types";
import { constructorMap, driverMap, sides } from "@/lib/view";
import { TitleTile } from "./TitleTiles";

/** Both players' champions side by side: the drivers on the road, the teams below on their colours. */
export function TitleBoard({ season, notice, countdown }: { season: SeasonBundle; notice?: ReactNode; countdown?: ReactNode }) {
  const { left, right } = sides(season);
  const { title } = season;
  const champion = title.championDriverId ? driverMap(season).get(title.championDriverId) : undefined;
  const championTeam = title.championConstructorId ? constructorMap(season).get(title.championConstructorId) : undefined;

  return (
    <div data-fits className="flex flex-1 flex-col lg:h-svh lg:min-h-[40rem] lg:flex-none">
      <header className="pt-[env(safe-area-inset-top)]"><TopBar backHref="/?view=season" backLabel="Back to the season" /></header>

      <section aria-labelledby="champion-driver" className="asphalt gutter flex flex-col pt-4 pb-6 lg:min-h-0 lg:flex-1 lg:pt-[3svh] lg:pb-[4svh]">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
          <h1 className="title text-[1.75rem] lg:text-[clamp(2.25rem,3.3vw,4.5rem)]">Title picks</h1>
          {countdown}
        </div>
        <div className="mt-4 flex flex-wrap items-baseline gap-x-4 lg:mt-[2svh]">
          <h2 id="champion-driver" className="big text-xl lg:text-3xl">Drivers&apos; champion</h2>
          <p className="text-chalk-soft">{champion ? `${champion.firstName} ${champion.lastName} won it.` : `Worth ${RULES.season.driversChampion} points if right.`}</p>
        </div>
        <div className="mx-auto mt-5 grid w-full max-w-[110rem] grid-cols-2 gap-3 lg:mt-[2svh] lg:min-h-0 lg:flex-1 lg:gap-[5vw]">
          {[left, right].map((p) => <TitleTile key={p.id} season={season} player={p} kind="driver" onRoad className="max-lg:h-56" />)}
        </div>
      </section>

      {notice && <div className="gutter pt-3">{notice}</div>}

      <section aria-labelledby="champion-team" className="gutter flex flex-col pt-6 pb-8 lg:h-[36svh] lg:min-h-64 lg:shrink-0 lg:pt-[2.5svh] lg:pb-[3svh]">
        <div className="flex flex-wrap items-baseline gap-x-4">
          <h2 id="champion-team" className="big text-xl lg:text-3xl">Constructors&apos; champion</h2>
          <p className="text-chalk-soft">{championTeam ? `${championTeam.name} won it.` : `Worth ${RULES.season.constructorsChampion} points if right.`}</p>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:min-h-0 lg:flex-1 lg:gap-6">
          {[left, right].map((p) => <TitleTile key={p.id} season={season} player={p} kind="team" className="max-lg:h-44" />)}
        </div>
      </section>
    </div>
  );
}
