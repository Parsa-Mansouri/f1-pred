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
  /** The picture that leads the page, on the asphalt with the title. */
  children?: ReactNode;
}

const PLACES = [["Picks", "/"], ["Garage", "/?view=garage"], ["Season", "/?view=season"], ["Last race", "/?view=last"]] as const;

/** The site's top bar, the same as on the home screen. */
export function TopBar({ backHref, backLabel = "Back" }: Pick<PageHeaderProps, "backHref" | "backLabel">) {
  return (
    <div className="flex h-14 items-center justify-between px-3 lg:h-16 lg:px-8">
      <div className="flex items-center lg:w-60">
        <Link href={backHref} aria-label={backLabel} className="grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-150 hover:bg-chalk/8 active:bg-chalk/14 lg:-ml-3">
          <BackIcon />
        </Link>
        <Link href="/" aria-label="P22 home" className="flex min-h-11 items-center rounded-lg px-1.5"><Mark className="h-5" /></Link>
      </div>
      <nav aria-label="Main" className="flex gap-1 max-lg:hidden">
        {PLACES.map(([label, href]) => (
          <Link key={href} href={href} className="flex h-11 items-center rounded-full px-4 font-medium text-chalk-soft transition-colors duration-150 hover:bg-chalk/8 hover:text-chalk">{label}</Link>
        ))}
      </nav>
      <div className="flex justify-end lg:w-60"><AccountMenu /></div>
    </div>
  );
}

/** The top bar, then the title on asphalt with whatever leads the page. */
export function PageHeader({ title, detail, backHref, backLabel, aside, children }: PageHeaderProps) {
  return (
    <header className="pt-[env(safe-area-inset-top)]">
      <TopBar backHref={backHref} backLabel={backLabel} />
      <div className="asphalt">
      <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-6 lg:px-8 lg:pt-8 lg:pb-9">
        <div className="min-w-0">
          <h1 className="title text-[1.75rem] wrap-break-word lg:text-[clamp(2.25rem,3.3vw,4.5rem)]">{title}</h1>
          {detail && <p className="mt-1.5 text-chalk-soft lg:text-lg">{detail}</p>}
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
      {children}
      </div>
    </header>
  );
}
