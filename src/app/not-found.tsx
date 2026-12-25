import Link from "next/link";
import { Screen } from "@/components/shell/Screen";
import { MAIN_LINK } from "@/components/ui/links";
import { TopBar } from "@/components/ui/PageHeader";

export default function NotFound() {
  return (
    <Screen>
      <header className="pt-[env(safe-area-inset-top)]">
        <TopBar backHref="/" backLabel="Back to your picks" />
      </header>
      <div className="asphalt flex flex-1 flex-col px-5 pt-5 pb-8 lg:px-8 lg:pt-8">
        <h1 className="title text-[1.75rem] lg:text-[clamp(2.25rem,3.3vw,4.5rem)]">Nothing here</h1>
        <p className="mt-1.5 text-chalk-soft lg:text-lg">That weekend or page doesn&apos;t exist.</p>
        {/* A painted grid box with no car in it. */}
        <div aria-hidden className="mx-auto mt-8 min-h-40 w-full max-w-[min(34rem,46svh)] flex-1">
          <div className="h-24 border-4 border-b-0 border-chalk/55 lg:h-40 lg:border-6 lg:border-b-0" />
        </div>
        <Link href="/" className={`${MAIN_LINK} mt-8 self-center max-sm:w-full`}>
          Go to your picks
        </Link>
      </div>
    </Screen>
  );
}
