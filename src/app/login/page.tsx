import type { Metadata } from "next";
import { Mark } from "@/components/ui/Mark";
import { LoginForm } from "./LoginForm";
import { LoginScene } from "./LoginScene";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main data-fits className="relative flex min-h-svh flex-col">
      <div aria-hidden className="asphalt fixed inset-0" />
      <LoginScene />
      <div className="relative mt-auto w-full bg-night px-5 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] max-lg:rounded-t-3xl lg:my-auto lg:ml-[clamp(2rem,6vw,9rem)] lg:w-[26rem] lg:rounded-3xl lg:p-9">
        <h1>
          <Mark className="h-10 lg:h-13" />
          <span className="mt-3 block text-lg text-chalk-soft lg:mt-4">with Parsa and Amir</span>
        </h1>
        <LoginForm />
      </div>
    </main>
  );
}
