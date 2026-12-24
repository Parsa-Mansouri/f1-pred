import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Kit } from "./Kit";

export const metadata: Metadata = { title: "UI kit" };

/** Development only: every UI component and state on one page. */
export default function KitPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Kit />;
}
