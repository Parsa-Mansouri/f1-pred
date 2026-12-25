import Link from "next/link";
import { Screen } from "@/components/shell/Screen";
import { MAIN_LINK } from "@/components/ui/links";
import { Mark } from "@/components/ui/Mark";

export default function NotFound() {
  return (
    <Screen>
      <div className="my-auto px-5 py-12 lg:px-8">
        <Mark className="h-8" />
        <h1 className="big mt-8 text-[1.75rem] lg:text-[2.75rem]">Nothing here</h1>
        <p className="mt-3 text-chalk-soft lg:text-lg">That weekend or page doesn&apos;t exist.</p>
        <Link href="/" className={`${MAIN_LINK} mt-8 max-sm:w-full`}>
          Go to your picks
        </Link>
      </div>
    </Screen>
  );
}
