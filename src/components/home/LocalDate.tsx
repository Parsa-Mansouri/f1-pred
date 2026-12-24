"use client";

import { useId } from "react";

const FORMAT = {
  day: { day: "numeric", month: "short" },
  time: { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" },
} as const;

/**
 * A date in the visitor's own time zone. The inline script rewrites the server's text before the
 * first paint, so there is no flash and no hydration mismatch. See the Next.js guide
 * "preventing flash before hydration".
 */
export function LocalDate({ date, format = "day", className }: {
  date: string;
  format?: keyof typeof FORMAT;
  className?: string;
}) {
  const id = useId();
  const text = new Date(date).toLocaleString("en-GB", FORMAT[format]);
  return (
    <>
      <time id={id} dateTime={date} className={className} suppressHydrationWarning>
        {text}
      </time>
      <script
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: `{var n=document.getElementById(${JSON.stringify(id)});if(n)n.textContent=new Date(${JSON.stringify(date)}).toLocaleString("en-GB",${JSON.stringify(FORMAT[format])})}`,
        }}
      />
    </>
  );
}
