"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/Button";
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
  return (
    <form action={signOut} className="flex-1">
      <Submit />
    </form>
  );
}
