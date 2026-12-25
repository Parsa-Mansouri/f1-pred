import { redirect } from "next/navigation";

/** The season overview is one of the home views, so switching to it is instant. */
export default function SeasonPage() {
  redirect("/?view=season");
}
