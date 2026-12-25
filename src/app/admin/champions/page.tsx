import type { Metadata } from "next";
import { ChampionsForm } from "@/components/admin/ChampionsForm";
import { Screen } from "@/components/shell/Screen";
import { PageHeader } from "@/components/ui/PageHeader";
import { getAdmin } from "../data";

export const metadata: Metadata = { title: "Admin: champions" };

export default async function AdminChampionsPage() {
  const season = await getAdmin();
  // Anyone who raced this season can be champion, including a mid-season stand-in.
  const entries = [...new Map(season.weekends.flatMap((w) => w.entries).map((e) => [e.driverId, e])).values()];

  return (
    <Screen>
      <PageHeader title="Champions" detail={`Set these when the season is over. They score both players' title picks.${season.title.championDriverId ? " Champions are already set; saving replaces them." : ""}`} backHref="/admin" backLabel="Back to admin" />
      <ChampionsForm
        entries={entries}
        drivers={season.drivers}
        constructors={season.constructors}
        driverId={season.title.championDriverId}
        constructorId={season.title.championConstructorId}
      />
    </Screen>
  );
}
