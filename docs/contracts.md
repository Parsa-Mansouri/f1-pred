# Contracts

Shared types are in `src/lib/types.ts`, point values in `src/lib/scoring/rules.ts`, tables in `supabase/migrations/20270101000001_schema.sql`. If code needs one of these to change, report it instead of editing it.

## Database functions

All are in `public`, `security definer` unless noted, with `set search_path = ''` and every name qualified. Each first requires `private.is_player()`. Execute is granted to `authenticated` only for the functions in the first table.

Time checks use `clock_timestamp()` **after** taking the row lock, never `now()`, because a transaction can wait on a lock past the deadline.

| Function | Returns | Rules |
|---|---|---|
| `lock_pick(p_weekend int, p_category pick_category, p_pick jsonb)` | void | `p_pick` is `{driverIds}`, `{target: PickTarget}` or `{text}`. Locks the `category_state` row, requires not closed, not voided, before deadline. Drivers must be distinct and entered that weekend; a team must be entered. Rejects `pwhat`. |
| `pwhat_start(p_weekend int)` | `PWhatGameState` | Locks the `category_state` row, as does every P-What write. Creates the three shared positions once. Starts the next roll unless one is live. Always returns `live: null`: the caller must read the roll with `pwhat_state`, which only sees committed attempts. Returning the position here would let a crafted request read it inside an error and roll the attempt back. |
| `pwhat_answer(p_weekend int, p_roll int, p_driver text)` | `PWhatGameState` | Checks only the attempt's own `expires_at` + 1.5s grace, not the category deadline. One answer per roll, each driver once. |
| `pwhat_state(p_weekend int)` | `PWhatGameState` | Caller's own rolls only. Settles an expired final roll. |
| `cast_vote(p_weekend int, p_category pick_category, p_vote jsonb, p_both_sides boolean)` | void | Takes the `vote_state` row `for update` first, so simultaneous votes resolve once. Needs race results. One vote per round. When both votes are in: equal sets `agreed_at`, different starts the next round. |
| `rule_pick(p_weekend int, p_category pick_category, p_came_true boolean)` | void | Rules on the **other** player's Bold or Other pick. Needs race results and a revealed category. Can be changed; changes are audited. |
| `set_double(p_weekend int, p_on boolean)` | void | Locks that weekend's `category_state` rows. Before the caller's own first lock (a started P-What counts) that weekend and before the weekend's first deadline. The caller must also have no lock on the weekend the double is currently on, or they could move it after a reveal. Cannot be moved once its weekend's first deadline has passed, unless that weekend was cancelled. |
| `lock_season_picks(p_season int, p_driver text, p_constructor text)` | void | Before the season deadline. Immutable. |
| `get_season_bundle(p_season int)` | `SeasonBundle` | `security invoker`, so RLS decides what the caller sees. P-What rolls and "who has voted" come from small definer helpers in `private`. |
| `get_evidence(p_weekend int, p_kind session_kind)` | `EvidenceRow[]` | `security invoker`. |

Admin functions, also granted to `authenticated` but requiring `is_admin`, all audited:

| Function | Rules |
|---|---|
| `admin_override_result(p_weekend, p_kind, p_rows jsonb, p_reason text)` | Upserts override rows. Rejects a position that would appear twice in `effective_results`. For a race it also opens `vote_state`, and it always sets `results_state` and `results_changed_at`, so a weekend can be completed by hand. |
| `admin_clear_override(p_weekend, p_kind, p_driver text)` | Removes one override, with the same duplicate-position check. |
| `admin_set_session(p_weekend, p_kind, p_starts_at timestamptz, p_cancelled boolean)` | Sets `admin_starts_at` and cancelled. Never reopens a closed category. It can only bring a deadline forward (`least` of the two times), and never to less than an hour from now, because the admin is also a player. Postponements come from calendar sync. Refuses to cancel once results exist, or to uncancel once closed. |
| `admin_add_driver(p_id text, p_code text, p_first text, p_last text)` | Creates a driver, for a mid-season debut. |
| `admin_set_entry(p_weekend, p_driver, p_constructor, p_car_number)` | Adds or changes a driver for one weekend. |
| `admin_remove_entry(p_weekend, p_driver text)` | Takes a replaced driver off one weekend, so results stop waiting for them. Refused (`invalid_pick`) if they already have a result there. Existing picks naming them stand and score 0. |
| `admin_set_champions(p_season, p_driver, p_constructor)` | Season end. |
| `admin_requeue(p_weekend, p_kind)` | Queues results and evidence to be fetched again. |

Service role only (`service_role` gets no execute by default, so grant each one):

| Function | Rules |
|---|---|
| `ingest_claim()` | Atomically claims one due run with a lease, or returns null. |
| `ingest_finish(p_id bigint, p_status text, p_message text, p_next timestamptz)` | Ends a run. |
| `ingest_save_results(p_weekend, p_kind, p_rows jsonb, p_source text, p_final boolean)` | Replaces that session's results in one transaction. Sets `results_state`, and `results_changed_at` if anything players can see changed. Never touches overrides, but sets `needs_attention` if one now clashes with an ingested position. Opens `vote_state` when race results first arrive. |
| `ingest_save_evidence(p_weekend, p_kind, p_rows jsonb)` | Replaces that session's evidence. |
| `ingest_sync_calendar(p_season int, p_weekends jsonb)` | Upserts weekends and sessions by OpenF1 meeting key, renumbering rounds if needed (the constraint is deferred), copies `season_entries` into new weekends, and queues runs. Never deletes. |

Internal: `private.refresh_deadlines()` runs from a trigger on `sessions` and from `pg_cron` every minute. It creates missing `category_state` rows, updates deadlines for categories that are not closed, sets `closed_at` once a deadline passes, voids cancelled sessions, and settles abandoned P-What rolls. It sets the season deadline to the earliest deadline of round 1 and closes it when that passes. A null deadline always means "reject".

### Errors
Raise with `errcode = 'P0001'` and one of these as the message, so the UI can translate them:
`not_a_player`, `not_admin`, `closed`, `voided`, `already_locked`, `invalid_pick`, `too_late`, `not_started`, `driver_used`, `no_results`, `already_voted`, `already_agreed`, `not_revealed`, `nothing_to_rule`, `double_locked`, `duplicate_position`, `unknown_driver`.

## P-What clock

On start: `started_at = clock_timestamp()`, `expires_at = least(started_at + 1s spin + 5s, deadline)`. The answer is accepted until `expires_at + 1.5s`. `answerBy` in `PWhatGameState` is `expires_at`, without the grace. The `pwhat` lock row is written only when roll 3 is answered or has expired, never at the start, because two lock rows reveal the category. `closed_at` for `pwhat` is set only after its deadline + 1.5s, so nothing is revealed while an answer can still arrive. A partly played game keeps the rolls that were answered in time.

## Scoring

`src/lib/scoring/score.ts` exports `scoreSeason(bundle: SeasonBundle): SeasonScore`. It is pure: no clock, no I/O. It only scores revealed categories.

## File ownership

| Owner | Files |
|---|---|
| Main agent | `src/app/globals.css`, `src/app/layout.tsx`, `src/lib/types.ts`, `src/lib/scoring/rules.ts`, `src/app/weekend/[round]/{layout,page}.tsx`, config files |
| A | `supabase/migrations/20270101000002_functions.sql`, `supabase/tests/*`, `tests/db/*` |
| B | `src/lib/ingest/*`, `src/app/api/ingest/*`, `supabase/migrations/20270101000003_schedule.sql` |
| C | `src/lib/scoring/score.ts` and its tests |
| D | `src/components/ui/*`, `src/components/pick/DriverGrid.tsx`, `src/app/kit/*` |

## Source data quirks

- Match drivers on code (`name_acronym`, `Driver.code`), never on car number, which can change between seasons.
- DNS and DSQ rows never have a position. Jolpica numbers every row, so use `positionText`: only a numeric value is a classified position. A DNF can be classified.
- OpenF1 qualifying positions can be the string `"RT"`; treat it as null. A grid of 0 is null.
- OpenF1 has no round number and keeps cancelled meetings, so match Jolpica by race date.

## Local database

One local Supabase stack is shared by everyone. Only owner A may reset it or apply migrations. Test accounts are in `supabase/seed.sql`. `scripts/check-access.sh` checks grants.
