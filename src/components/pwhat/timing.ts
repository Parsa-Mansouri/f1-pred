/**
 * The P-What clock as the phone sees it. Only server timestamps are compared with each other,
 * and the phone only measures durations, so a wrong phone clock changes nothing.
 */
import { PWHAT_ANSWER_MS, PWHAT_SPIN_MS } from "@/lib/scoring/rules";
import type { PWhatGameState } from "@/lib/types";

/** How long after `answerBy` the server is sure to have settled an unanswered roll. */
const SETTLE_AFTER_MS = 1700;

export interface RollClock {
  rollNo: 1 | 2 | 3;
  position: number;
  /** All instants are on the `performance.now()` scale. */
  receivedAt: number;
  /** The drum lands and the pad activates. */
  opensAt: number;
  endsAt: number;
  /** When it is safe to ask the server to close an unanswered roll. */
  settleAt: number;
}

export function planRoll(
  live: NonNullable<PWhatGameState["live"]>,
  serverNow: string,
  sentAt: number,
  receivedAt: number,
  { spin = true }: { spin?: boolean } = {},
): RollClock {
  const answerBy = Date.parse(live.answerBy);
  const stamped = Date.parse(serverNow);
  // Assume the whole round trip passed after the server read its clock: it can only shorten what is shown.
  const left = Math.max(0, answerBy - stamped - Math.max(0, receivedAt - sentAt));
  const answerMs = Math.min(left, PWHAT_ANSWER_MS);
  // A slow connection eats the spin first, never the answering time.
  const spinMs = spin ? Math.min(PWHAT_SPIN_MS, left - answerMs) : 0;
  const opensAt = receivedAt + spinMs;
  return {
    rollNo: live.rollNo,
    position: live.position,
    receivedAt,
    opensAt,
    endsAt: opensAt + answerMs,
    settleAt: receivedAt + Math.max(0, answerBy - stamped) + SETTLE_AFTER_MS,
  };
}

/** A later reading of the same roll may only bring the end forward. */
export const resyncRoll = (old: RollClock, next: RollClock): RollClock => ({
  ...next,
  opensAt: Math.min(old.opensAt, next.opensAt),
  endsAt: Math.min(old.endsAt, next.endsAt),
});

export const msLeft = (clock: RollClock, now: number) =>
  Math.max(0, clock.endsAt - Math.max(now, clock.opensAt));

/** The digit on screen: 5, 4, 3, 2, 1, then 0. */
export const secondsLeft = (ms: number) => Math.ceil(ms / 1000);
