import type { ReactNode } from "react";
import { cx } from "./cx";

/** One subject, edge to edge on its own surface: a heading, the answer in a line, then the content. */
export function Band({ title, answer, raised, children }: { title: string; answer?: ReactNode; raised?: boolean; children: ReactNode }) {
  return (
    <section className={cx("px-5 py-10 lg:px-8 lg:py-16", raised && "bg-lift")}>
      <h2 className="title text-2xl lg:text-[2.5rem]">{title}</h2>
      {answer && <p className="mt-2 max-w-[60ch] text-chalk-soft lg:mt-3 lg:text-lg">{answer}</p>}
      <div className="mt-6 lg:mt-8">{children}</div>
    </section>
  );
}
