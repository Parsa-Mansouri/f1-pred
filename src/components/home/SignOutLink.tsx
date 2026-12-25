"use client";

import { unstable_rethrow } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { signOut } from "@/lib/data/actions";

export function SignOutLink({ className }: { className?: string }) {
  const toast = useToast();
  return (
    <form
      action={async () => {
        try {
          await signOut();
        } catch (error) {
          unstable_rethrow(error); // signing out redirects
          toast({ title: "Couldn't sign you out. Check your connection and try again.", tone: "error" });
        }
      }}
    >
      <button type="submit" className={className}>Sign out</button>
    </form>
  );
}
