import type { Metadata } from "next";
import { Screen } from "@/components/shell/Screen";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <Screen>
      {/* The same two boards as the home screen, meeting at the seam. */}
      <h1 className="display grid grid-cols-2 text-[length:min(17vw,6rem)]">
        <span className="border-b-8 border-cobalt-deep bg-cobalt px-3 pt-[max(2.5rem,env(safe-area-inset-top))] pb-4 text-right text-white">
          Pit{" "}
        </span>
        <span className="border-b-8 border-marigold-deep bg-marigold px-3 pt-[max(2.5rem,env(safe-area-inset-top))] pb-4 text-ink">
          Board
        </span>
      </h1>
      <LoginForm />
    </Screen>
  );
}
