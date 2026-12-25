/** Messages for the error codes raised by the database functions. See docs/contracts.md. */
const MESSAGES: Record<string, string> = {
  signed_out: "You've been signed out. Sign in again to save this.",
  not_a_player: "This account isn't one of the two players.",
  not_admin: "Only the admin can do that.",
  closed: "Too late. This one is already closed.",
  voided: "This session was cancelled, so there's nothing to pick.",
  already_locked: "You've already locked this one.",
  invalid_pick: "That pick isn't complete. Check it and try again.",
  too_late: "Time ran out before that pick arrived.",
  not_started: "Start the roll first.",
  driver_used: "You've already used that driver. Pick someone else.",
  no_results: "Results aren't in yet.",
  already_voted: "You've already voted this round.",
  already_agreed: "You two already agreed on this one.",
  not_revealed: "This hasn't been revealed yet.",
  nothing_to_rule: "There's no pick here for you to judge.",
  double_locked: "Your double-points weekend can't be moved now.",
  duplicate_position: "Two drivers can't share a finishing position.",
  invalid_car: "That design couldn't be saved. Undo your last change and try again.",
  missing_image: "One of the images is missing. Remove it, add it again, then save.",
  unknown_driver: "That driver isn't in the database yet.",
};

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string };

export function toFailure(error: { code?: string; message: string }): { ok: false; code: string; message: string } {
  // Signed-out visitors have no rights on any function.
  const code = error.code === "42501" ? "signed_out" : error.message;
  const known = MESSAGES[code];
  if (known) return { ok: false, code, message: known };
  // Only the code: a database message can quote a pick, and one of the players owns the logs.
  console.error("Database call failed", error.code ?? "without a code");
  return { ok: false, code: "unknown", message: "That didn't save. Check your connection and try again." };
}
