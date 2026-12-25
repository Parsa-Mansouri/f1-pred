import { cx } from "@/components/ui/cx";
import { LockIcon } from "@/components/ui/icons";
import { CATEGORY_LABEL } from "@/lib/labels";
import type { CategoryState, Player } from "@/lib/types";

/** Who has locked each of the weekend's picks. Lock status only, never the picks. */
export function LockBoard({ states, players }: { states: CategoryState[]; players: Player[] }) {
  return (
    <table className="mt-2 hidden w-full table-fixed border-collapse text-base lg:table min-[120rem]:mt-4 min-[120rem]:text-xl">
      <caption className="sr-only">Who has locked</caption>
      <thead>
        <tr className="border-b-2 border-ink">
          <td />
          {players.map((p) => (
            <th key={p.id} scope="col" className="w-20 truncate pb-1 text-center text-sm font-semibold">
              {p.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {states.map((state) => (
          <tr key={state.category} className="border-b border-slot">
            <th scope="row" className="py-0.5 pr-2 text-left font-normal min-[120rem]:py-2">
              {CATEGORY_LABEL[state.category]}
            </th>
            {players.map((p) => {
              const locked = state.lockedBy.includes(p.id);
              return (
                <td key={p.id} className="py-0.5 text-center">
                  <span
                    className={cx(
                      "rounded-plate inline-grid h-6 w-12 place-items-center align-middle",
                      !locked
                        ? "border border-dashed border-edge"
                        : p.slot === 1 ? "bg-cobalt text-white" : "bg-marigold text-ink",
                    )}
                  >
                    {locked && <LockIcon className="size-3.5" />}
                    <span className="sr-only">{locked ? "Locked" : "Not locked"}</span>
                  </span>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
