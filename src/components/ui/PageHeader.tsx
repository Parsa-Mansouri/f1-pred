import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { AccountMenu } from "@/components/shell/AccountMenu";
import { BackIcon } from "./icons";
import { Mark } from "./Mark";

export interface PageHeaderProps {
  title: string;
  /** One quiet line under the title. */
  detail?: ReactNode;
  backHref: ComponentProps<typeof Link>["href"];
  /** Says where back goes, for screen readers. */
  backLabel?: string;
  /** A badge or countdown at the right edge. */
  aside?: ReactNode;
}

const PLACES = [["Picks", "/"], ["Garage", "/?view=garage"], ["Season", "/?view=season"], ["Last race", "/?view=last"]] as const;

/** The site's top bar, the same as on the home screen, and the page's title under it. */
export function PageHeader({ title, detail, backHref, backLabel = "Back", aside }: PageHeaderProps) {
  return (
    <header className="pt-[max(0.5rem,env(safe-area-inset-top))] lg:pt-4">
      <div className="flex h-14 items-center justify-between px-3 lg:h-11 lg:px-8">
        <div className="flex items-center lg:w-60">
          <Link href={backHref} aria-label={backLabel} className="grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-150 hover:bg-white/10 active:bg-white/16 lg:-ml-3">
            <BackIcon />
          </Link>
          <Link href="/" aria-label="P22 home" className="flex min-h-11 items-center rounded-lg px-1.5"><Mark className="h-5" /></Link>
        </div>
        <nav aria-label="Main" className="flex gap-1 max-lg:hidden">
          {PLACES.map(([label, href]) => (
            <Link key={href} href={href} className="flex h-11 items-center rounded-full px-4 font-medium text-white/80 transition-colors duration-150 hover:bg-white/10 hover:text-white">{label}</Link>
          ))}
        </nav>
        <div className="flex justify-end lg:w-60"><AccountMenu /></div>
      </div>
      <div className="flex items-end justify-between gap-4 px-5 pt-3 pb-5 lg:px-8 lg:pt-8 lg:pb-8">
        <div className="min-w-0">
          <h1 className="big text-[1.75rem] wrap-break-word lg:text-[2.75rem]">{title}</h1>
          {detail && <p className="mt-1.5 text-chalk-soft lg:text-lg">{detail}</p>}
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
    </header>
  );
}
