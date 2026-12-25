"use client";

import { Menu } from "@base-ui/react/menu";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useTransition } from "react";
import { useToast } from "@/components/ui/Toast";
import { signOut } from "@/lib/data/actions";

const ITEM = "flex min-h-11 w-full cursor-pointer select-none items-center rounded-lg px-3 text-left outline-none data-highlighted:bg-white/10";

/** Everything that isn't part of the game, behind one icon. */
export function AccountMenu({ light = false }: { light?: boolean }) {
  const toast = useToast(), [leaving, startLeaving] = useTransition();
  const leave = () => startLeaving(async () => {
    try {
      await signOut();
    } catch (error) {
      unstable_rethrow(error); // signing out redirects
      toast({ title: "Couldn't sign you out. Check your connection and try again.", tone: "error" });
    }
  });
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger aria-label="Account and settings" className={`grid size-11 place-items-center rounded-full transition-[background-color,transform] duration-150 active:scale-94 ${light ? "text-ink hover:bg-ink/8 data-popup-open:bg-ink/8" : "bg-night/60 text-chalk hover:bg-lift-2 data-popup-open:bg-lift-2"}`}>
        <svg aria-hidden viewBox="0 0 20 20" className="size-5 fill-none stroke-current stroke-[1.7] [stroke-linecap:round]">
          <circle cx="10" cy="6.8" r="3.3" /><path d="M3.6 17c.7-3.3 3.2-5 6.4-5s5.7 1.7 6.4 5" />
        </svg>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={8} collisionPadding={12} className="z-50 outline-none">
          <Menu.Popup className="min-w-48 origin-(--transform-origin) rounded-2xl bg-lift p-1.5 shadow-[0_12px_32px_rgb(0_0_0/0.45)] outline-none transition-[transform,opacity] duration-150 ease-out-strong data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
            <Menu.Item render={<Link href="/season/title" />} className={ITEM}>Title picks</Menu.Item>
            <Menu.Item render={<Link href="/admin" />} className={ITEM}>Admin</Menu.Item>
            <Menu.Item render={<Link href="/credits" />} className={ITEM}>Credits</Menu.Item>
            <Menu.Separator className="mx-3 my-1.5 h-px bg-white/12" />
            <Menu.Item closeOnClick={false} disabled={leaving} onClick={leave} className={ITEM}>{leaving ? "Signing out" : "Sign out"}</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
