import type { Metadata } from "next";
import { Screen } from "@/components/shell/Screen";
import { cx } from "@/components/ui/cx";
import { LoginForm } from "./LoginForm";

const HALF = "flex min-w-0 flex-col border-b-8 px-3 pt-[max(2.5rem,env(safe-area-inset-top))] pb-3 lg:justify-center lg:px-8 lg:pb-[calc(21rem+4svh)]";
const MARK = "display text-[length:min(17vw,6rem)] lg:text-[length:min(28vw,40svh)]";
const NAMES = "display pt-1 text-2xl lg:pt-4 lg:text-[length:min(4.5vw,7svh)]";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <Screen>
      {/* The same two boards as the home screen, meeting at the seam. From lg they take the whole screen and the form sits on them. */}
      <div className="flex flex-1 flex-col lg:grid">
        <h1 className="grid grid-cols-2 lg:[grid-area:1/1]">
          <span className="sr-only">P22 with Parsa and Amir</span>
          <span aria-hidden className={cx(HALF, "items-end border-cobalt-deep bg-cobalt text-right text-white")}>
            <span className={MARK}>P</span>
            <span className={NAMES}>with Parsa</span>
          </span>
          <span aria-hidden className={cx(HALF, "items-start border-marigold-deep bg-marigold text-ink")}>
            <span className={MARK}>22</span>
            <span className={NAMES}>and Amir</span>
          </span>
        </h1>
        <LoginForm />
      </div>
    </Screen>
  );
}
