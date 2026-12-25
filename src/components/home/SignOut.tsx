"use client";

import { unstable_rethrow } from "next/navigation";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { signOut } from "@/lib/data/actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="quiet" loading={pending} fullWidth>
      Sign out
    </Button>
  );
}

export function SignOut() {
  const toast = useToast();
  async function leave() {
    try {
      await signOut();
    } catch (error) {
      unstable_rethrow(error); // signing out redirects
      toast({ title: "Couldn't sign you out. Check your connection and try again.", tone: "error" });
    }
  }
  return (
    <form action={leave} className="flex-1">
      <Submit />
    </form>
  );
}
