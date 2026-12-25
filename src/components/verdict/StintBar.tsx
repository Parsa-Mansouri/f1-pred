import type { EvidenceRow } from "@/lib/types";

const TYRE: Record<string, { name: string; colour: string }> = {
  SOFT: { name: "Soft", colour: "#e4002b" },
  MEDIUM: { name: "Medium", colour: "#ffd100" },
  HARD: { name: "Hard", colour: "#ffffff" },
  INTERMEDIATE: { name: "Intermediate", colour: "#2fa84f" },
  WET: { name: "Wet", colour: "#1868db" },
};
const tyre = (compound: string) => TYRE[compound] ?? { name: "Unknown compound", colour: "#868d9c" };

/** Stints as lengths of one bar, each named on it where it fits and always in the list under it. */
export function StintBar({ stints }: { stints: EvidenceRow["stints"] }) {
  const total = stints.reduce((sum, s) => sum + (s.lapEnd - s.lapStart + 1), 0);
  return (
    <>
      <div aria-hidden className="flex gap-0.5">
        {stints.map((s, i) => {
          const share = (s.lapEnd - s.lapStart + 1) / total;
          return (
            <span key={i} className="min-w-1.5 overflow-hidden rounded-md bg-lift-2" style={{ flex: `${share} 1 0` }}>
              <span className="block h-7 truncate text-center text-sm font-medium leading-7">
                {share > 0.28 ? tyre(s.compound).name : share > 0.07 ? tyre(s.compound).name.charAt(0) : ""}
              </span>
              <span className="block h-2 shadow-[inset_0_0_0_1px_var(--color-rule)]" style={{ background: tyre(s.compound).colour }} />
            </span>
          );
        })}
      </div>
      <ol className="pt-1.5 text-sm">
        {stints.map((s, i) => (
          <li key={i} className="flex justify-between gap-3">
            <span>{tyre(s.compound).name}</span>
            <span className="tabular text-chalk-soft">
              {s.lapStart === s.lapEnd ? `Lap ${s.lapStart}` : `Laps ${s.lapStart} to ${s.lapEnd}`}
              {s.ageAtStart > 0 ? `, ${s.ageAtStart} laps old` : ", new"}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}
