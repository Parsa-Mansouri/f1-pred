import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";

/** One subject, edge to edge on its own surface: a big heading, the answer in a line, then the picture. */
export function Band({ title, answer, raised, children }: { title: string; answer?: ReactNode; raised?: boolean; children: ReactNode }) {
  return (
    <section className={cx("px-5 py-12 lg:px-8 lg:py-20", raised && "bg-[#1b232c]")}>
      <h2 className="big text-3xl lg:text-[2.75rem]">{title}</h2>
      {answer && <p className="mt-2 max-w-[60ch] text-tarmac-soft lg:mt-3 lg:text-lg">{answer}</p>}
      <div className="mt-7 lg:mt-10">{children}</div>
    </section>
  );
}
