import type { Category, SessionKind } from "./types";

export const CATEGORY_LABEL: Record<Category, string> = {
  sprint_top3: "Sprint top 3",
  quali_top5: "Qualifying top 5",
  race_top5: "Race top 5",
  pwhat: "P-What",
  flop: "Big flop",
  surprise: "Good surprise",
  bold: "Bold prediction",
};

export const SESSION_LABEL: Record<SessionKind, string> = {
  sprint: "Sprint",
  qualifying: "Qualifying",
  race: "Race",
};

/** Categories in the order they lock, leaving out the sprint when there isn't one. */
export function weekendCategories(hasSprint: boolean): Category[] {
  const all: Category[] = ["quali_top5", "race_top5", "pwhat", "flop", "surprise", "bold"];
  return hasSprint ? ["sprint_top3", ...all] : all;
}
