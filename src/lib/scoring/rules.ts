/** Every point value in the game. Freeze this file once round 1 has started. */
export const RULES = {
  /** Qualifying top 5, race top 5 and sprint top 3. */
  topList: { exact: 3, wrongSpot: 1 },
  /** P-What: `near` pays when the driver finishes exactly one place away. */
  pwhat: { exact: 3, near: 1, rolls: 3, minPosition: 1, maxPosition: 18 },
  /** Big Flop and Good Surprise. A team pays double a driver. */
  verdict: { driver: 4, team: 8, other: 4 },
  bold: 5,
  season: { driversChampion: 20, constructorsChampion: 20 },
  /** Applied to every point the player scores on their chosen weekend. */
  doubleMultiplier: 2,
} as const;

/** What the player sees. The database allows extra hidden time for network delay. */
export const PWHAT_SPIN_MS = 1000;
export const PWHAT_ANSWER_MS = 5000;
