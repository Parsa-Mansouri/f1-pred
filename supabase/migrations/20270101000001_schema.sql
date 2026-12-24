-- Tables, row-level security and the helpers that policies call.
-- Player writes go only through the functions in the next migration.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public, anon, authenticated;
-- Postgres grants EXECUTE to PUBLIC globally, and per-schema defaults cannot remove that.
alter default privileges revoke execute on functions from public;

create type public.session_kind as enum ('qualifying', 'sprint', 'race');
create type public.pick_category as enum
  ('sprint_top3', 'quali_top5', 'race_top5', 'pwhat', 'flop', 'surprise', 'bold');
create type public.result_status as enum ('finished', 'dnf', 'dns', 'dsq');
create type public.results_state as enum ('pending', 'provisional', 'final', 'needs_attention');

-- ---------- People and grid ----------

create table public.players (
  user_id uuid primary key references auth.users (id) on delete restrict,
  slot smallint not null unique check (slot in (1, 2)),
  name text not null check (char_length(name) between 1 and 40),
  is_admin boolean not null default false
);

create table public.constructors (
  id text primary key,
  name text not null,
  short_name text not null,
  colour text not null check (colour ~ '^#[0-9A-Fa-f]{6}$'),
  openf1_names text[] not null default '{}'
);

create table public.drivers (
  id text primary key,
  code text not null check (code ~ '^[A-Z]{3}$'),
  first_name text not null,
  last_name text not null
);

-- ---------- Calendar ----------

create table public.weekends (
  id integer generated always as identity primary key,
  season smallint not null,
  round smallint not null check (round > 0),
  name text not null,
  location text not null,
  has_sprint boolean not null default false,
  cancelled boolean not null default false,
  openf1_meeting_key integer unique,
  -- Deferred so rounds can be renumbered when a weekend is added or cancelled.
  unique (season, round) deferrable initially deferred
);

create table public.sessions (
  weekend_id integer not null references public.weekends (id) on delete restrict,
  kind public.session_kind not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  admin_starts_at timestamptz,
  cancelled boolean not null default false,
  openf1_session_key integer unique,
  -- The grid is published under the qualifying session, not under the race itself.
  openf1_grid_session_key integer,
  results_state public.results_state not null default 'pending',
  results_changed_at timestamptz,
  primary key (weekend_id, kind)
);

create table public.weekend_entries (
  weekend_id integer not null references public.weekends (id) on delete cascade,
  driver_id text not null references public.drivers (id),
  constructor_id text not null references public.constructors (id),
  car_number smallint not null,
  primary key (weekend_id, driver_id),
  unique (weekend_id, car_number)
);

-- ---------- Picks ----------

create table public.category_state (
  weekend_id integer not null references public.weekends (id) on delete cascade,
  category public.pick_category not null,
  deadline_at timestamptz not null,
  closed_at timestamptz,
  voided boolean not null default false,
  primary key (weekend_id, category)
);

create table public.locks (
  weekend_id integer not null,
  category public.pick_category not null,
  player_id uuid not null references public.players (user_id),
  locked_at timestamptz not null default clock_timestamp(),
  primary key (weekend_id, category, player_id),
  foreign key (weekend_id, category) references public.category_state (weekend_id, category)
);

create table public.picks (
  weekend_id integer not null,
  category public.pick_category not null,
  player_id uuid not null,
  driver_ids text[],
  target_type text check (target_type in ('driver', 'team', 'other')),
  target_driver_id text references public.drivers (id),
  target_constructor_id text references public.constructors (id),
  body text check (char_length(btrim(body)) between 3 and 280),
  primary key (weekend_id, category, player_id),
  foreign key (weekend_id, category, player_id)
    references public.locks (weekend_id, category, player_id),
  constraint pick_shape check (
    case
      when category in ('quali_top5', 'race_top5') then
        cardinality(driver_ids) = 5 and target_type is null and body is null
      when category = 'sprint_top3' then
        cardinality(driver_ids) = 3 and target_type is null and body is null
      when category = 'bold' then
        body is not null and driver_ids is null and target_type is null
      when category in ('flop', 'surprise') then
        driver_ids is null and target_type is not null
        and (target_type = 'driver') = (target_driver_id is not null)
        and (target_type = 'team') = (target_constructor_id is not null)
        and (target_type = 'other') = (body is not null)
      else false  -- P-What picks live in private.pwhat_attempts
    end is true
  )
);

create table private.pwhat_rolls (
  weekend_id integer not null references public.weekends (id) on delete cascade,
  roll_no smallint not null check (roll_no between 1 and 3),
  position smallint not null check (position between 1 and 18),
  primary key (weekend_id, roll_no),
  unique (weekend_id, position)
);

create table private.pwhat_attempts (
  weekend_id integer not null,
  player_id uuid not null references public.players (user_id),
  roll_no smallint not null,
  started_at timestamptz not null,
  expires_at timestamptz not null,
  answered_at timestamptz,
  driver_id text references public.drivers (id),
  primary key (weekend_id, player_id, roll_no),
  unique (weekend_id, player_id, driver_id),
  foreign key (weekend_id, roll_no) references private.pwhat_rolls (weekend_id, roll_no)
);

-- ---------- Votes and rulings ----------

create table public.vote_state (
  weekend_id integer not null references public.weekends (id) on delete cascade,
  category public.pick_category not null check (category in ('flop', 'surprise')),
  round smallint not null default 1,
  agreed_at timestamptz,
  primary key (weekend_id, category)
);

create table public.votes (
  weekend_id integer not null,
  category public.pick_category not null,
  round smallint not null,
  player_id uuid not null references public.players (user_id),
  target_type text not null check (target_type in ('driver', 'team', 'nobody')),
  target_driver_id text references public.drivers (id),
  target_constructor_id text references public.constructors (id),
  both_sides boolean not null default false,
  cast_at timestamptz not null default clock_timestamp(),
  primary key (weekend_id, category, round, player_id),
  foreign key (weekend_id, category) references public.vote_state (weekend_id, category),
  check ((target_type = 'driver') = (target_driver_id is not null)),
  check ((target_type = 'team') = (target_constructor_id is not null)),
  -- A team only flops or surprises if both sides of the garage did.
  check (target_type <> 'team' or both_sides)
);

create table public.rulings (
  weekend_id integer not null,
  category public.pick_category not null check (category in ('flop', 'surprise', 'bold')),
  predictor_id uuid not null,
  ruled_by uuid not null references public.players (user_id),
  came_true boolean not null,
  ruled_at timestamptz not null default clock_timestamp(),
  primary key (weekend_id, category, predictor_id),
  foreign key (weekend_id, category, predictor_id)
    references public.picks (weekend_id, category, player_id),
  check (ruled_by <> predictor_id)
);

-- ---------- Season extras ----------

create table public.double_weekends (
  season smallint not null,
  player_id uuid not null references public.players (user_id),
  weekend_id integer not null references public.weekends (id),
  chosen_at timestamptz not null default clock_timestamp(),
  primary key (season, player_id)
);

create table public.season_state (
  season smallint primary key,
  deadline_at timestamptz,
  closed_at timestamptz,
  champion_driver_id text references public.drivers (id),
  champion_constructor_id text references public.constructors (id)
);

create table public.season_locks (
  season smallint not null references public.season_state (season),
  player_id uuid not null references public.players (user_id),
  locked_at timestamptz not null default clock_timestamp(),
  primary key (season, player_id)
);

create table public.season_picks (
  season smallint not null,
  player_id uuid not null,
  driver_id text not null references public.drivers (id),
  constructor_id text not null references public.constructors (id),
  primary key (season, player_id),
  foreign key (season, player_id) references public.season_locks (season, player_id)
);

-- ---------- Results ----------

create table public.results (
  weekend_id integer not null,
  kind public.session_kind not null,
  driver_id text not null references public.drivers (id),
  constructor_id text not null references public.constructors (id),
  position smallint check (position > 0),
  grid smallint check (grid > 0),
  status public.result_status not null,
  laps smallint,
  gap_seconds numeric,
  laps_down smallint,
  qualifying_times numeric[],
  points numeric not null default 0,
  source text not null check (source in ('openf1', 'jolpica')),
  updated_at timestamptz not null default now(),
  check (status not in ('dns', 'dsq') or position is null),
  primary key (weekend_id, kind, driver_id),
  -- Deferred so a corrected order can swap positions inside one transaction.
  unique (weekend_id, kind, position) deferrable initially deferred,
  foreign key (weekend_id, kind) references public.sessions (weekend_id, kind)
);

-- An override replaces position, status and grid. Ingestion never writes here.
create table public.result_overrides (
  weekend_id integer not null,
  kind public.session_kind not null,
  driver_id text not null references public.drivers (id),
  constructor_id text not null references public.constructors (id),
  position smallint check (position > 0),
  grid smallint check (grid > 0),
  status public.result_status not null,
  reason text not null check (char_length(btrim(reason)) between 3 and 280),
  set_by uuid not null references public.players (user_id),
  set_at timestamptz not null default clock_timestamp(),
  check (status not in ('dns', 'dsq') or position is null),
  primary key (weekend_id, kind, driver_id),
  unique (weekend_id, kind, position) deferrable initially deferred,
  foreign key (weekend_id, kind) references public.sessions (weekend_id, kind)
);

create view public.effective_results with (security_invoker = true) as
select
  coalesce(o.weekend_id, r.weekend_id) as weekend_id,
  coalesce(o.kind, r.kind) as kind,
  coalesce(o.driver_id, r.driver_id) as driver_id,
  coalesce(o.constructor_id, r.constructor_id) as constructor_id,
  case when o.driver_id is not null then o.position else r.position end as position,
  case when o.driver_id is not null then o.grid else r.grid end as grid,
  coalesce(o.status, r.status) as status,
  r.laps, r.gap_seconds, r.laps_down, r.qualifying_times,
  coalesce(r.points, 0) as points,
  o.driver_id is not null as overridden
from public.results r
full join public.result_overrides o
  on o.weekend_id = r.weekend_id and o.kind = r.kind and o.driver_id = r.driver_id;

create table public.evidence (
  weekend_id integer not null,
  kind public.session_kind not null,
  driver_id text not null references public.drivers (id),
  incidents jsonb not null default '[]',
  radio jsonb not null default '[]',
  pits jsonb not null default '[]',
  stints jsonb not null default '[]',
  updated_at timestamptz not null default now(),
  primary key (weekend_id, kind, driver_id),
  foreign key (weekend_id, kind) references public.sessions (weekend_id, kind)
);

create table public.ingest_runs (
  id bigint generated always as identity primary key,
  job text not null check (job in ('calendar', 'results', 'evidence', 'recheck')),
  weekend_id integer,
  kind public.session_kind,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'done', 'retry', 'needs_attention')),
  attempts smallint not null default 0,
  next_attempt_at timestamptz not null default now(),
  lease_until timestamptz,
  message text,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (weekend_id, kind) references public.sessions (weekend_id, kind)
);
create unique index ingest_runs_one_per_session
  on public.ingest_runs (job, weekend_id, kind) where weekend_id is not null;
create index ingest_runs_due on public.ingest_runs (next_attempt_at)
  where status in ('queued', 'retry', 'running');

create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default clock_timestamp(),
  actor uuid references public.players (user_id),
  action text not null,
  weekend_id integer references public.weekends (id),
  detail jsonb not null default '{}'
);

-- ---------- Helpers used by policies ----------

create function private.is_player() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.players p where p.user_id = (select auth.uid()));
$$;

-- Revealed means both players locked, or the category was closed. Never read the clock here:
-- a session that moves later must not hide or reopen something already shown.
create function private.revealed(p_weekend integer, p_category public.pick_category) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.category_state c
    where c.weekend_id = p_weekend and c.category = p_category and c.closed_at is not null
  ) or (
    select count(*) = 2 from public.locks l
    where l.weekend_id = p_weekend and l.category = p_category
  );
$$;

create function private.season_revealed(p_season smallint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.season_state s where s.season = p_season and s.closed_at is not null
  ) or (select count(*) = 2 from public.season_locks l where l.season = p_season);
$$;

create function private.votes_revealed(
  p_weekend integer, p_category public.pick_category, p_round smallint
) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) = 2 from public.votes v
  where v.weekend_id = p_weekend and v.category = p_category and v.round = p_round;
$$;

grant usage on schema private to authenticated;
grant execute on function
  private.is_player(),
  private.revealed(integer, public.pick_category),
  private.season_revealed(smallint),
  private.votes_revealed(integer, public.pick_category, smallint)
to authenticated;

-- ---------- Row-level security ----------

do $$
declare t text;
begin
  -- Readable by both players in full. None of these reveal a hidden choice.
  foreach t in array array[
    'players', 'constructors', 'drivers', 'weekends', 'sessions', 'weekend_entries',
    'category_state', 'locks', 'vote_state', 'rulings', 'double_weekends', 'season_state',
    'season_locks', 'results', 'result_overrides', 'evidence', 'ingest_runs', 'audit_log'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy players_read on public.%I for select to authenticated using ((select private.is_player()))', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

alter table public.picks enable row level security;
create policy picks_read on public.picks for select to authenticated using (
  (select private.is_player())
  and (player_id = (select auth.uid()) or private.revealed(weekend_id, category))
);
grant select on public.picks to authenticated;

alter table public.season_picks enable row level security;
create policy season_picks_read on public.season_picks for select to authenticated using (
  (select private.is_player())
  and (player_id = (select auth.uid()) or private.season_revealed(season))
);
grant select on public.season_picks to authenticated;

alter table public.votes enable row level security;
create policy votes_read on public.votes for select to authenticated using (
  (select private.is_player())
  and (player_id = (select auth.uid()) or private.votes_revealed(weekend_id, category, round))
);
grant select on public.votes to authenticated;

grant select on public.effective_results to authenticated;

-- Without this, planner row estimates (EXPLAIN, or "count=planned") hint at hidden values.
do $$
declare c record;
begin
  for c in
    select a.attrelid::regclass as tbl, a.attname as col from pg_attribute a
    where a.attrelid in ('public.picks'::regclass, 'public.votes'::regclass, 'public.season_picks'::regclass)
      and a.attnum > 0 and not a.attisdropped
  loop
    execute format('alter table %s alter column %I set statistics 0', c.tbl, c.col);
  end loop;
end $$;

-- Defence in depth: no policies, so only the owner and service role get through.
alter table private.pwhat_rolls enable row level security;
alter table private.pwhat_attempts enable row level security;

grant usage on schema public, private to service_role;
grant all on all tables in schema public, private to service_role;
grant all on all sequences in schema public, private to service_role;
grant execute on all functions in schema public, private to service_role;

-- ---------- Season roster ----------
-- The default line-up. Calendar sync copies it into weekend_entries for each new weekend.

create table public.season_entries (
  season smallint not null,
  driver_id text not null references public.drivers (id),
  constructor_id text not null references public.constructors (id),
  car_number smallint not null,
  primary key (season, driver_id),
  unique (season, car_number)
);
alter table public.season_entries enable row level security;
create policy players_read on public.season_entries for select to authenticated
  using ((select private.is_player()));
grant select on public.season_entries to authenticated;
grant all on public.season_entries to service_role;
