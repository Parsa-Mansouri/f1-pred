"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Refetches the page when the tab regains focus, and every 5 seconds while `waiting`
 * (for the other player, or for results). Hidden tabs don't poll.
 */
export function LiveRefresh({ waiting }: { waiting: boolean }) {
  const router = useRouter();

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible" && navigator.onLine) router.refresh();
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    const timer = waiting ? window.setInterval(refresh, 5000) : undefined;
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      window.clearInterval(timer);
    };
  }, [router, waiting]);

  return null;
}
