import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { BackIcon } from "./icons";

export interface PageHeaderProps {
  title: string;
  backHref: ComponentProps<typeof Link>["href"];
  /** Says where back goes, for screen readers. */
  backLabel?: string;
  /** A badge or countdown at the right edge. */
  aside?: ReactNode;
}

export function PageHeader({ title, backHref, backLabel = "Back", aside }: PageHeaderProps) {
  return (
    <header className="flex min-h-14 items-center gap-1 py-1 pr-4 pl-1.5 lg:min-h-20 lg:px-7 2xl:px-[3.25rem] pt-[max(0.25rem,env(safe-area-inset-top))]">
      <Link href={backHref} aria-label={backLabel} className="rounded-plate grid size-11 shrink-0 place-items-center active:bg-slot">
        <BackIcon />
      </Link>
      <h1 className="display min-w-0 flex-1 text-3xl lg:text-5xl wrap-break-word">{title}</h1>
      {aside && <div className="shrink-0">{aside}</div>}
    </header>
  );
}
