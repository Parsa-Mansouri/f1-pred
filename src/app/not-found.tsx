import Link from "next/link";
import { Screen } from "@/components/shell/Screen";
import { Mark } from "@/components/ui/Mark";

export default function NotFound() {
  return (
    <Screen>
      <div className="my-auto px-5 py-12 lg:px-8">
        <Mark className="h-8" />
        <h1 className="big mt-8 text-[1.75rem] lg:text-[2.75rem]">Nothing here</h1>
        <p className="mt-3 text-chalk-soft lg:text-lg">That weekend or page doesn&apos;t exist.</p>
        <Link href="/" className="ease-out-strong mt-8 inline-flex min-h-12 items-center justify-center rounded-full bg-chalk px-6 font-medium text-night transition-transform duration-150 active:scale-[0.97] max-sm:w-full">
          Go to the season
        </Link>
      </div>
    </Screen>
  );
}
