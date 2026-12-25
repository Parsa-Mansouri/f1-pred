import type { ReactNode } from "react";
import { CarPic, tint } from "./CarPic";
import { ChangeChip } from "./ChangeChip";
import { places, positionWords, teamTotals, type Car, type MainSession } from "./facts";

/** Both cars in two columns with the same rows. Used on the team page and when voting for a team. */
export function CarsTable({ cars, session, cancelled = false, extra = [], heading }: {
  cars: Car[];
  session: MainSession;
  /** The session never ran, so it has no rows. */
  cancelled?: boolean;
  extra?: { label: string; cell: (car: Car) => ReactNode }[];
  heading?: (car: Car) => ReactNode;
}) {
  const rows: { label: string; cell: (car: Car) => ReactNode }[] = [
    ...(session === "race" ? [{ label: "Qualified", cell: (c: Car) => positionWords(c.quali, "qualifying") }] : []),
    ...(cancelled ? [] : [
      { label: "Grid", cell: (c: Car) => (c.result?.grid ? `P${c.result.grid}` : "Not published") },
      { label: "Finished", cell: (c: Car) => positionWords(c.result, session) },
      { label: "Places", cell: (c: Car) => <ChangeChip change={c.change} /> },
      { label: "Points", cell: (c: Car) => (c.result ? c.result.points : "Not published") },
    ]),
    ...extra,
  ];
  return (
    <table className="tabular w-full table-fixed text-center text-sm">
      <thead>
        <tr>
          <td className="w-20" />
          {cars.map((car) => (
            <th key={car.driver.id} scope="col" className="border-4 border-b-0 border-lift px-1 py-1 align-bottom text-base font-medium wrap-break-word" style={{ background: tint(car.team.colour) }}>
              <CarPic car={car} />
              {heading ? heading(car) : car.driver.lastName}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label} className="border-b border-chalk/10">
            <th scope="row" className="py-2 text-left font-normal text-chalk-soft">{row.label}</th>
            {cars.map((car) => (
              <td key={car.driver.id} className="px-1 py-2 font-medium wrap-break-word">{row.cell(car)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function TeamSummary({ cars }: { cars: Car[] }) {
  const totals = teamTotals(cars);
  return (
    <div className="rounded-2xl bg-lift-2 p-4">
      <p className="text-lg font-medium">{totals.verdict}</p>
      <dl className="tabular grid grid-cols-2 gap-2 pt-2 text-sm">
        <div>
          <dt className="text-chalk-soft">
            {totals.counted > 0 && totals.counted < cars.length ? "Places, one car only" : "Places, both cars"}
          </dt>
          <dd className="text-base font-medium">
            {totals.places === null
              ? "No number to add up"
              : totals.places === 0
                ? "Level"
                : `${totals.places > 0 ? "Won" : "Lost"} ${places(totals.places)}`}
          </dd>
        </div>
        <div>
          <dt className="text-chalk-soft">Points, both cars</dt>
          <dd className="text-base font-medium">{totals.points ?? "Not published"}</dd>
        </div>
      </dl>
    </div>
  );
}
