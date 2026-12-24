/** Shared contracts between the database, ingestion, scoring and the UI. */

export type SessionKind = "qualifying" | "sprint" | "race";

export const CATEGORIES = [
  "sprint_top3",
  "quali_top5",
  "race_top5",
  "pwhat",
  "flop",
  "surprise",
  "bold",
] as const;
export type Category = (typeof CATEGORIES)[number];
export type VerdictCategory = "flop" | "surprise";
export type RuledCategory = VerdictCategory | "bold";

/** The session whose start locks each category. */
export const CATEGORY_SESSION: Record<Category, SessionKind> = {
  sprint_top3: "sprint",
  quali_top5: "qualifying",
  race_top5: "race",
  pwhat: "race",
  flop: "race",
  surprise: "race",
  bold: "race",
};

export type Slot = 1 | 2;

export interface Player {
  id: string;
  /** 1 is always the left, cobalt side. 2 is always the right, marigold side. */
  slot: Slot;
  name: string;
  isAdmin: boolean;
}

export interface Constructor {
  id: string;
  name: string;
  shortName: string;
  /** Hex colour including the leading #. */
  colour: string;
}

export interface Driver {
  id: string;
  code: string;
  firstName: string;
  lastName: string;
}

/** A driver entered for one weekend, with the team they drive for that weekend. */
export interface Entry {
  driverId: string;
  constructorId: string;
  carNumber: number;
}

export type ResultStatus = "finished" | "dnf" | "dns" | "dsq";
/** pending: nothing yet. provisional: before the next-day recheck. final: rechecked. */
export type ResultsState = "pending" | "provisional" | "final" | "needs_attention";

export interface SessionInfo {
  kind: SessionKind;
  startsAt: string;
  cancelled: boolean;
  resultsState: ResultsState;
  /** Set when a recheck changed a result that had already been shown. */
  resultsChangedAt: string | null;
}

/** One driver's classified result, after any admin override. */
export interface ResultRow {
  driverId: string;
  constructorId: string;
  /** Null means not classified. A DNF can still be classified. */
  position: number | null;
  grid: number | null;
  status: ResultStatus;
  laps: number | null;
  gapSeconds: number | null;
  lapsDown: number | null;
  /** Qualifying only: Q1, Q2, Q3 in seconds. */
  qualifyingTimes: (number | null)[] | null;
  points: number;
  overridden: boolean;
}

export type PickTarget =
  | { type: "driver"; driverId: string }
  | { type: "team"; constructorId: string }
  | { type: "other"; text: string };

export type VoteTarget =
  | { type: "driver"; driverId: string }
  | { type: "team"; constructorId: string }
  | { type: "nobody" };

export interface PWhatRoll {
  rollNo: 1 | 2 | 3;
  position: number;
  /** Null means the player ran out of time. */
  driverId: string | null;
}

export type PickValue =
  | { category: "quali_top5" | "race_top5" | "sprint_top3"; driverIds: string[] }
  | { category: "flop" | "surprise"; target: PickTarget }
  | { category: "bold"; text: string }
  | { category: "pwhat"; rolls: PWhatRoll[] };

export interface CategoryState {
  category: Category;
  deadlineAt: string;
  /** Set once the deadline has passed. A closed category never reopens. */
  closedAt: string | null;
  /** The session was cancelled, so nobody scores. */
  voided: boolean;
  revealed: boolean;
  /** Player ids that have locked. Visible to both players at all times. */
  lockedBy: string[];
  /** Keyed by player id. The other player's pick is absent until `revealed`. */
  picks: Record<string, PickValue>;
}

export interface VoteRound {
  round: number;
  /** Keyed by player id. The other player's vote is absent until both have voted. */
  votes: Record<string, VoteTarget>;
  /** Player ids that have voted this round. */
  votedBy: string[];
}

export interface VerdictState {
  category: VerdictCategory;
  status: "waiting" | "voting" | "agreed";
  /** Current round, starting at 1. */
  round: number;
  rounds: VoteRound[];
  agreed: VoteTarget | null;
}

/** The other player's decision on a Bold or Other pick. */
export interface Ruling {
  category: RuledCategory;
  predictorId: string;
  ruledBy: string;
  cameTrue: boolean;
}

export interface WeekendBundle {
  id: number;
  season: number;
  round: number;
  name: string;
  location: string;
  hasSprint: boolean;
  cancelled: boolean;
  sessions: SessionInfo[];
  entries: Entry[];
  categories: CategoryState[];
  verdicts: VerdictState[];
  rulings: Ruling[];
  /** Player ids playing their double-points weekend here. */
  doubledBy: string[];
  /** Empty until a session has results. */
  results: Partial<Record<SessionKind, ResultRow[]>>;
}

export interface SeasonPick {
  driverId: string;
  constructorId: string;
}

export interface SeasonTitleState {
  deadlineAt: string | null;
  closedAt: string | null;
  revealed: boolean;
  lockedBy: string[];
  picks: Record<string, SeasonPick>;
  championDriverId: string | null;
  championConstructorId: string | null;
}

/** Everything one viewer is allowed to see. Returned by `get_season_bundle`. */
export interface SeasonBundle {
  season: number;
  /** Database time, so countdowns ignore a wrong phone clock. */
  serverNow: string;
  viewerId: string;
  players: Player[];
  constructors: Constructor[];
  drivers: Driver[];
  weekends: WeekendBundle[];
  title: SeasonTitleState;
}

/* ---------- Scoring output ---------- */

export interface ScoreLine {
  category: Category | "title";
  /** Stable within a category: "p1", "roll2", "target", "bold", "driver". */
  item: string;
  /** Before the double-weekend multiplier. */
  points: number;
  /** "exact" and "near" are hits; "pending" waits on a result, vote or ruling. */
  outcome: "exact" | "near" | "miss" | "void" | "pending" | "no_pick";
}

export interface PlayerWeekendScore {
  lines: ScoreLine[];
  base: number;
  doubled: boolean;
  total: number;
}

export interface WeekendScore {
  weekendId: number;
  round: number;
  /** Keyed by player id. */
  players: Record<string, PlayerWeekendScore>;
  /** True while a result is provisional or any line is pending. */
  provisional: boolean;
}

export interface SeasonScore {
  weekends: WeekendScore[];
  title: Record<string, ScoreLine[]>;
  /** Keyed by player id. */
  totals: Record<string, number>;
}

/* ---------- P-What live game ---------- */

/** Returned by `pwhat_start` and `pwhat_state`. Contains only the caller's own rolls. */
export interface PWhatGameState {
  serverNow: string;
  completed: PWhatRoll[];
  live: { rollNo: 1 | 2 | 3; position: number; startedAt: string; answerBy: string } | null;
  finished: boolean;
}

/* ---------- Evidence tab ---------- */

export interface EvidenceRow {
  driverId: string;
  incidents: { lap: number | null; text: string; kind: "incident" | "investigation" | "penalty" | "flag" }[];
  radio: { at: string; url: string }[];
  pits: { lap: number; laneSeconds: number | null; stopSeconds: number | null }[];
  stints: { compound: string; lapStart: number; lapEnd: number; ageAtStart: number }[];
}
