-- Every write a player, an admin or ingestion can make. Contract: docs/contracts.md.
-- All time checks use clock_timestamp() after the row lock, never now().

-- ---------- Private helpers ----------

create function private.require_player() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_player() then raise exception 'not_a_player'; end if;
  return auth.uid();
end $$;

create function private.require_admin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_player();
begin
  if not exists (select 1 from public.players p where p.user_id = v_uid and p.is_admin) then
    raise exception 'not_admin';
  end if;
  return v_uid;
end $$;

-- The hidden network allowance on top of the five seconds the player sees.
create function private.pwhat_grace() returns interval
language sql immutable set search_path = '' as $$ select interval '1.5 seconds' $$;

create function private.close_due() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.category_state c set closed_at = clock_timestamp()
  where c.closed_at is null
    and case when c.category = 'pwhat' then
      c.deadline_at + private.pwhat_grace() < clock_timestamp()
      -- A session moved earlier must not reveal anything while an answer can still arrive.
      and not exists (
        select 1 from private.pwhat_attempts a
        where a.weekend_id = c.weekend_id and a.answered_at is null
          and a.expires_at + private.pwhat_grace() >= clock_timestamp())
    else c.deadline_at <= clock_timestamp() end;

  update public.season_state s set closed_at = clock_timestamp()
  where s.closed_at is null and s.deadline_at <= clock_timestamp();
end $$;

create function private.refresh_deadlines() returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Every caller takes several of these rows in this order, so two of them cannot deadlock.
  perform 1 from public.category_state c order by c.weekend_id, c.category for update;

  -- Close on the old deadlines first, so a late move cannot reopen a passed one.
  perform private.close_due();

  insert into public.category_state (weekend_id, category, deadline_at, voided)
  select s.weekend_id, m.category, least(s.admin_starts_at, s.starts_at), s.cancelled or w.cancelled
  from public.sessions s
  join public.weekends w on w.id = s.weekend_id
  join (values
    ('sprint_top3'::public.pick_category, 'sprint'::public.session_kind),
    ('quali_top5', 'qualifying'), ('race_top5', 'race'), ('pwhat', 'race'),
    ('flop', 'race'), ('surprise', 'race'), ('bold', 'race')
  ) as m (category, kind) on m.kind = s.kind
  on conflict do nothing;

  update public.category_state c set
    deadline_at = case when c.closed_at is null then least(s.admin_starts_at, s.starts_at) else c.deadline_at end,
    voided = s.cancelled or w.cancelled
  from public.sessions s
  join public.weekends w on w.id = s.weekend_id
  where c.weekend_id = s.weekend_id
    and s.kind = case c.category
      when 'sprint_top3' then 'sprint'::public.session_kind
      when 'quali_top5' then 'qualifying'::public.session_kind
      else 'race'::public.session_kind end
    and (c.voided is distinct from (s.cancelled or w.cancelled)
      or (c.closed_at is null and c.deadline_at is distinct from least(s.admin_starts_at, s.starts_at)));

  -- An abandoned or finished third roll counts as that player's P-What lock.
  insert into public.locks (weekend_id, category, player_id)
  select a.weekend_id, 'pwhat', a.player_id
  from private.pwhat_attempts a
  where a.roll_no = 3
    and (a.answered_at is not null or a.expires_at + private.pwhat_grace() < clock_timestamp())
  on conflict do nothing;

  insert into public.season_state (season)
  select distinct w.season from public.weekends w
  on conflict do nothing;

  -- Title picks lock at the first deadline of the first round that is still on.
  -- Single cancelled sessions still count, or the deadline would jump to a later round.
  update public.season_state s set deadline_at = x.deadline_at
  from (
    select s2.season, (
      select min(c.deadline_at) from public.category_state c
      join public.weekends w on w.id = c.weekend_id
      where w.season = s2.season and not w.cancelled
      group by w.round order by w.round limit 1
    ) as deadline_at
    from public.season_state s2
  ) x
  where s.season = x.season and s.closed_at is null and s.deadline_at is distinct from x.deadline_at;

  perform private.close_due();
end $$;

create function private.sessions_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.refresh_deadlines();
  return null;
end $$;

create trigger sessions_refresh_deadlines
after insert or delete or update of starts_at, admin_starts_at, cancelled on public.sessions
for each statement execute function private.sessions_changed();

-- Results, evidence and the next-day recheck for one session. Runs not yet started follow a move.
create function private.queue_runs(p_weekend integer, p_kind public.session_kind) returns void
language sql security definer set search_path = '' as $$
  insert into public.ingest_runs (job, weekend_id, kind, next_attempt_at)
  select j.job, s.weekend_id, s.kind,
    coalesce(s.admin_starts_at, s.starts_at)
      + coalesce(s.ends_at - s.starts_at, case s.kind when 'race' then interval '2 hours' else interval '1 hour' end)
      + j.delay
  from public.sessions s
  cross join (values
    (1, 'results', interval '35 minutes'),
    (2, 'evidence', interval '35 minutes'),
    (3, 'recheck', interval '24 hours')
  ) as j (n, job, delay)
  where s.weekend_id = p_weekend and s.kind = p_kind and not s.cancelled
  order by j.n
  on conflict (job, weekend_id, kind) where weekend_id is not null do update
    set next_attempt_at = excluded.next_attempt_at
    where public.ingest_runs.status = 'queued' and public.ingest_runs.attempts = 0;
$$;

create function private.open_votes(p_weekend integer) returns void
language sql security definer set search_path = '' as $$
  insert into public.vote_state (weekend_id, category)
  values (p_weekend, 'flop'), (p_weekend, 'surprise')
  on conflict do nothing;
$$;

-- One player's P-What rolls that can no longer change.
create function private.pwhat_completed(p_weekend integer, p_player uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'rollNo', a.roll_no, 'position', r.position, 'driverId', a.driver_id) order by a.roll_no), '[]')
  from private.pwhat_attempts a
  join private.pwhat_rolls r on r.weekend_id = a.weekend_id and r.roll_no = a.roll_no
  where a.weekend_id = p_weekend and a.player_id = p_player
    and (a.answered_at is not null or a.expires_at + private.pwhat_grace() < clock_timestamp());
$$;

-- For the bundle: the caller's own rolls, and the other player's only once revealed.
create function private.pwhat_picks(p_weekend integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(x.player_id,
    jsonb_build_object('category', 'pwhat', 'rolls', x.rolls)), '{}')
  from (
    select p.user_id as player_id, private.pwhat_completed(p_weekend, p.user_id) as rolls
    from public.players p
    where private.is_player()
      and (p.user_id = auth.uid() or private.revealed(p_weekend, 'pwhat'))
  ) x
  where x.rolls <> '[]';
$$;

create function private.voted_by(p_weekend integer, p_category public.pick_category, p_round integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(v.player_id order by v.player_id), '[]')
  from public.votes v
  where private.is_player()
    and v.weekend_id = p_weekend and v.category = p_category and v.round = p_round;
$$;

create function private.pwhat_game(p_weekend integer, p_player uuid) returns jsonb
language sql security definer set search_path = '' as $$
  with live as (
    select a.roll_no, r.position, a.started_at, a.expires_at
    from private.pwhat_attempts a
    join private.pwhat_rolls r on r.weekend_id = a.weekend_id and r.roll_no = a.roll_no
    where a.weekend_id = p_weekend and a.player_id = p_player and a.answered_at is null
      and a.expires_at + private.pwhat_grace() >= clock_timestamp()
    order by a.roll_no desc limit 1
  ), done as (
    select private.pwhat_completed(p_weekend, p_player) as rolls
  )
  select jsonb_build_object(
    'serverNow', clock_timestamp(),
    'completed', done.rolls,
    'live', (select jsonb_build_object('rollNo', l.roll_no, 'position', l.position,
      'startedAt', l.started_at, 'answerBy', l.expires_at) from live l),
    'finished', not exists (select 1 from live) and (
      jsonb_array_length(done.rolls) = 3 or exists (
        select 1 from public.category_state c
        where c.weekend_id = p_weekend and c.category = 'pwhat'
          and (c.closed_at is not null or c.voided or c.deadline_at <= clock_timestamp())))
  )
  from done;
$$;

create function private.check_positions(p_weekend integer, p_kind public.session_kind) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.effective_results e
    where e.weekend_id = p_weekend and e.kind = p_kind and e.position is not null
    group by e.position having count(*) > 1);
$$;

create function private.visible_results(p_weekend integer, p_kind public.session_kind) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_agg(to_jsonb(e) order by e.driver_id)
  from public.effective_results e
  where e.weekend_id = p_weekend and e.kind = p_kind;
$$;

-- ---------- Player functions ----------

-- A caller can make a request fail after reading its response (a bad cast in ?select=), which
-- rolls the write back. So nothing here may return something that was not already committed.

create function public.lock_pick(p_weekend integer, p_category public.pick_category, p_pick jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_player();
  v_state public.category_state;
  v_ids text[];
  v_count integer;
  v_type text;
  v_driver text;
  v_team text;
  v_body text;
begin
  if p_category is null or p_category = 'pwhat' then raise exception 'invalid_pick'; end if;

  select * into v_state from public.category_state c
  where c.weekend_id = p_weekend and c.category = p_category for update;
  if not found then raise exception 'closed'; end if;
  if v_state.voided then raise exception 'voided'; end if;
  if v_state.closed_at is not null then raise exception 'closed'; end if;
  if clock_timestamp() >= v_state.deadline_at then raise exception 'too_late'; end if;
  if exists (select 1 from public.locks l
    where l.weekend_id = p_weekend and l.category = p_category and l.player_id = v_uid) then
    raise exception 'already_locked';
  end if;

  if p_category in ('quali_top5', 'race_top5', 'sprint_top3') then
    v_count := case when p_category = 'sprint_top3' then 3 else 5 end;
    if jsonb_typeof(p_pick -> 'driverIds') is distinct from 'array' then raise exception 'invalid_pick'; end if;
    if exists (select 1 from jsonb_array_elements(p_pick -> 'driverIds') e where jsonb_typeof(e) <> 'string') then
      raise exception 'invalid_pick';
    end if;
    v_ids := array(select jsonb_array_elements_text(p_pick -> 'driverIds'));
    if cardinality(v_ids) <> v_count
      or (select count(distinct x) from unnest(v_ids) x) <> v_count
      or (select count(*) from public.weekend_entries e
          where e.weekend_id = p_weekend and e.driver_id = any (v_ids)) <> v_count then
      raise exception 'invalid_pick';
    end if;
  elsif p_category = 'bold' then
    if jsonb_typeof(p_pick -> 'text') is distinct from 'string' then raise exception 'invalid_pick'; end if;
    v_body := btrim(p_pick ->> 'text');
  else
    v_type := p_pick -> 'target' ->> 'type';
    if v_type = 'driver' then
      v_driver := p_pick -> 'target' ->> 'driverId';
      if not exists (select 1 from public.weekend_entries e
        where e.weekend_id = p_weekend and e.driver_id = v_driver) then
        raise exception 'invalid_pick';
      end if;
    elsif v_type = 'team' then
      v_team := p_pick -> 'target' ->> 'constructorId';
      if not exists (select 1 from public.weekend_entries e
        where e.weekend_id = p_weekend and e.constructor_id = v_team) then
        raise exception 'invalid_pick';
      end if;
    elsif v_type = 'other' then
      if jsonb_typeof(p_pick -> 'target' -> 'text') is distinct from 'string' then
        raise exception 'invalid_pick';
      end if;
      v_body := btrim(p_pick -> 'target' ->> 'text');
    else
      raise exception 'invalid_pick';
    end if;
  end if;
  if v_body is not null and char_length(v_body) not between 3 and 280 then raise exception 'invalid_pick'; end if;

  insert into public.locks (weekend_id, category, player_id) values (p_weekend, p_category, v_uid);
  insert into public.picks
    (weekend_id, category, player_id, driver_ids, target_type, target_driver_id, target_constructor_id, body)
  values (p_weekend, p_category, v_uid, v_ids, v_type, v_driver, v_team, v_body);
end $$;

create function public.pwhat_start(p_weekend integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_player();
  v_state public.category_state;
  v_roll integer;
  v_start timestamptz;
begin
  select * into v_state from public.category_state c
  where c.weekend_id = p_weekend and c.category = 'pwhat' for update;
  if not found then raise exception 'closed'; end if;

  -- A refresh returns the roll in progress: no reroll and no new clock.
  if exists (select 1 from private.pwhat_attempts a
    where a.weekend_id = p_weekend and a.player_id = v_uid and a.answered_at is null
      and a.expires_at + private.pwhat_grace() >= clock_timestamp()) then
    return jsonb_set(private.pwhat_game(p_weekend, v_uid), '{live}', 'null');
  end if;

  select coalesce(max(a.roll_no), 0) + 1 into v_roll from private.pwhat_attempts a
  where a.weekend_id = p_weekend and a.player_id = v_uid;
  if v_roll > 3 then
    insert into public.locks (weekend_id, category, player_id) values (p_weekend, 'pwhat', v_uid)
    on conflict do nothing;
    return private.pwhat_game(p_weekend, v_uid);
  end if;

  if v_state.voided then raise exception 'voided'; end if;
  if v_state.closed_at is not null then raise exception 'closed'; end if;
  v_start := clock_timestamp();
  if v_start >= v_state.deadline_at then raise exception 'too_late'; end if;

  if not exists (select 1 from private.pwhat_rolls r where r.weekend_id = p_weekend) then
    insert into private.pwhat_rolls (weekend_id, roll_no, position)
    select p_weekend, row_number() over (), x.n
    from (select n from generate_series(1, 18) n order by random() limit 3) x;
  end if;

  insert into private.pwhat_attempts (weekend_id, player_id, roll_no, started_at, expires_at)
  values (p_weekend, v_uid, v_roll, v_start, least(v_start + interval '6 seconds', v_state.deadline_at));
  -- The position is only readable through pwhat_state, which sees committed rolls.
  return jsonb_set(private.pwhat_game(p_weekend, v_uid), '{live}', 'null');
end $$;

create function public.pwhat_answer(p_weekend integer, p_roll integer, p_driver text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_player();
  v_state public.category_state;
  v_attempt private.pwhat_attempts;
  v_now timestamptz;
begin
  select * into v_state from public.category_state c
  where c.weekend_id = p_weekend and c.category = 'pwhat' for update;
  if not found then raise exception 'not_started'; end if;

  select * into v_attempt from private.pwhat_attempts a
  where a.weekend_id = p_weekend and a.player_id = v_uid and a.roll_no = p_roll;
  if not found then raise exception 'not_started'; end if;
  if v_attempt.answered_at is not null then raise exception 'already_locked'; end if;
  if v_state.closed_at is not null then raise exception 'closed'; end if;
  v_now := clock_timestamp();
  if v_now > v_attempt.expires_at + private.pwhat_grace() then raise exception 'too_late'; end if;
  if not exists (select 1 from public.weekend_entries e
    where e.weekend_id = p_weekend and e.driver_id = p_driver) then
    raise exception 'invalid_pick';
  end if;
  if exists (select 1 from private.pwhat_attempts a
    where a.weekend_id = p_weekend and a.player_id = v_uid and a.driver_id = p_driver) then
    raise exception 'driver_used';
  end if;

  update private.pwhat_attempts a set answered_at = v_now, driver_id = p_driver
  where a.weekend_id = p_weekend and a.player_id = v_uid and a.roll_no = p_roll;
  if p_roll = 3 then
    insert into public.locks (weekend_id, category, player_id) values (p_weekend, 'pwhat', v_uid)
    on conflict do nothing;
  end if;
  return private.pwhat_game(p_weekend, v_uid);
end $$;

create function public.pwhat_state(p_weekend integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_player();
begin
  perform 1 from public.category_state c
  where c.weekend_id = p_weekend and c.category = 'pwhat' for update;
  if not found then raise exception 'closed'; end if;

  insert into public.locks (weekend_id, category, player_id)
  select a.weekend_id, 'pwhat', a.player_id from private.pwhat_attempts a
  where a.weekend_id = p_weekend and a.player_id = v_uid and a.roll_no = 3
    and (a.answered_at is not null or a.expires_at + private.pwhat_grace() < clock_timestamp())
  on conflict do nothing;
  return private.pwhat_game(p_weekend, v_uid);
end $$;

create function public.cast_vote(
  p_weekend integer, p_category public.pick_category, p_vote jsonb, p_both_sides boolean
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_player();
  v_state public.vote_state;
  v_type text := p_vote ->> 'type';
  v_driver text;
  v_team text;
begin
  if p_category is null or p_category not in ('flop', 'surprise') then raise exception 'invalid_pick'; end if;

  select * into v_state from public.vote_state s
  where s.weekend_id = p_weekend and s.category = p_category for update;
  if not found then raise exception 'no_results'; end if;
  if private.visible_results(p_weekend, 'race') is null then raise exception 'no_results'; end if;
  if v_state.agreed_at is not null then raise exception 'already_agreed'; end if;
  if exists (select 1 from public.votes v
    where v.weekend_id = p_weekend and v.category = p_category
      and v.round = v_state.round and v.player_id = v_uid) then
    raise exception 'already_voted';
  end if;

  if v_type = 'driver' then
    v_driver := p_vote ->> 'driverId';
    if not exists (select 1 from public.weekend_entries e
      where e.weekend_id = p_weekend and e.driver_id = v_driver) then
      raise exception 'invalid_pick';
    end if;
  elsif v_type = 'team' then
    v_team := p_vote ->> 'constructorId';
    if p_both_sides is not true or not exists (select 1 from public.weekend_entries e
      where e.weekend_id = p_weekend and e.constructor_id = v_team) then
      raise exception 'invalid_pick';
    end if;
  elsif v_type is distinct from 'nobody' then
    raise exception 'invalid_pick';
  end if;

  insert into public.votes
    (weekend_id, category, round, player_id, target_type, target_driver_id, target_constructor_id, both_sides)
  values (p_weekend, p_category, v_state.round, v_uid, v_type, v_driver, v_team, v_type = 'team');

  if (select count(*) from public.votes v
      where v.weekend_id = p_weekend and v.category = p_category and v.round = v_state.round) = 2 then
    if (select count(distinct (v.target_type, v.target_driver_id, v.target_constructor_id)) from public.votes v
        where v.weekend_id = p_weekend and v.category = p_category and v.round = v_state.round) = 1 then
      update public.vote_state s set agreed_at = clock_timestamp()
      where s.weekend_id = p_weekend and s.category = p_category;
    else
      update public.vote_state s set round = s.round + 1
      where s.weekend_id = p_weekend and s.category = p_category;
    end if;
  end if;
end $$;

create function public.rule_pick(p_weekend integer, p_category public.pick_category, p_came_true boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_player();
  v_other uuid;
  v_previous boolean;
begin
  if p_category is null or p_category not in ('flop', 'surprise', 'bold') or p_came_true is null then
    raise exception 'nothing_to_rule';
  end if;
  -- Serialises a double tap, and reads the row the deadline lives on.
  perform 1 from public.category_state c
  where c.weekend_id = p_weekend and c.category = p_category for update;
  if not exists (select 1 from public.vote_state s where s.weekend_id = p_weekend) then
    raise exception 'no_results';
  end if;
  if not private.revealed(p_weekend, p_category) then raise exception 'not_revealed'; end if;
  if exists (select 1 from public.category_state c
    where c.weekend_id = p_weekend and c.category = p_category and c.voided) then
    raise exception 'voided';
  end if;

  select p.player_id into v_other from public.picks p
  where p.weekend_id = p_weekend and p.category = p_category and p.player_id <> v_uid
    and (p.category = 'bold' or p.target_type = 'other');
  if not found then raise exception 'nothing_to_rule'; end if;

  select r.came_true into v_previous from public.rulings r
  where r.weekend_id = p_weekend and r.category = p_category and r.predictor_id = v_other;

  insert into public.rulings (weekend_id, category, predictor_id, ruled_by, came_true)
  values (p_weekend, p_category, v_other, v_uid, p_came_true)
  on conflict (weekend_id, category, predictor_id)
  do update set came_true = excluded.came_true, ruled_by = excluded.ruled_by, ruled_at = clock_timestamp();

  if v_previous is distinct from p_came_true and v_previous is not null then
    insert into public.audit_log (actor, action, weekend_id, detail)
    values (v_uid, 'ruling_changed', p_weekend,
      jsonb_build_object('category', p_category, 'predictorId', v_other, 'cameTrue', p_came_true));
  end if;
end $$;

create function public.set_double(p_weekend integer, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_player();
  v_season smallint;
  v_cancelled boolean;
  v_current integer;
  v_current_cancelled boolean;
begin
  select w.season, w.cancelled or not exists (
    select 1 from public.sessions s where s.weekend_id = w.id and not s.cancelled)
  into v_season, v_cancelled from public.weekends w where w.id = p_weekend;
  if not found or p_on is null then raise exception 'invalid_pick'; end if;

  -- One double change at a time per player. Does not block the foreign key checks of a lock.
  perform 1 from public.players p where p.user_id = v_uid for no key update;
  -- Cancelled by hand counts too, unless a pick already shown there could still be restored:
  -- otherwise cancel, move the double, uncancel would move it after a reveal.
  select d.weekend_id, w.cancelled or (
    not exists (select 1 from public.sessions s where s.weekend_id = w.id and not s.cancelled)
    and not exists (select 1 from public.category_state c
      where c.weekend_id = w.id and c.closed_at is null and private.revealed(c.weekend_id, c.category)))
  into v_current, v_current_cancelled
  from public.double_weekends d join public.weekends w on w.id = d.weekend_id
  where d.season = v_season and d.player_id = v_uid;

  perform 1 from public.category_state c
  where c.weekend_id in (p_weekend, v_current) order by c.weekend_id, c.category for update;

  if p_on and v_current = p_weekend then return; end if;
  if not p_on and v_current is distinct from p_weekend then return; end if;

  -- The double already chosen must still be free to leave.
  if v_current is not null and not v_current_cancelled then
    if exists (select 1 from public.locks l where l.weekend_id = v_current and l.player_id = v_uid)
      or exists (select 1 from private.pwhat_attempts a where a.weekend_id = v_current and a.player_id = v_uid)
      or exists (select 1 from public.category_state c where c.weekend_id = v_current
        and (c.closed_at is not null or c.deadline_at <= clock_timestamp())) then
      raise exception 'double_locked';
    end if;
  end if;

  if p_on then
    if v_cancelled then raise exception 'voided'; end if;
    if exists (select 1 from public.locks l where l.weekend_id = p_weekend and l.player_id = v_uid)
      or exists (select 1 from private.pwhat_attempts a where a.weekend_id = p_weekend and a.player_id = v_uid) then
      raise exception 'double_locked';
    end if;
    if not exists (select 1 from public.category_state c where c.weekend_id = p_weekend)
      or exists (select 1 from public.category_state c where c.weekend_id = p_weekend
        and (c.closed_at is not null or c.deadline_at <= clock_timestamp())) then
      raise exception 'too_late';
    end if;
    insert into public.double_weekends (season, player_id, weekend_id) values (v_season, v_uid, p_weekend)
    on conflict (season, player_id)
    do update set weekend_id = excluded.weekend_id, chosen_at = clock_timestamp();
  else
    delete from public.double_weekends d where d.season = v_season and d.player_id = v_uid;
  end if;

  insert into public.audit_log (actor, action, weekend_id, detail)
  values (v_uid, 'set_double', p_weekend, jsonb_build_object('on', p_on));
end $$;

create function public.lock_season_picks(p_season integer, p_driver text, p_constructor text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_player();
  v_state public.season_state;
begin
  select * into v_state from public.season_state s where s.season = p_season for update;
  if not found or v_state.deadline_at is null or v_state.closed_at is not null then
    raise exception 'closed';
  end if;
  if clock_timestamp() >= v_state.deadline_at then raise exception 'too_late'; end if;
  if exists (select 1 from public.season_locks l where l.season = p_season and l.player_id = v_uid) then
    raise exception 'already_locked';
  end if;
  if not exists (
      select 1 from public.season_entries e where e.season = p_season and e.driver_id = p_driver
      union all
      select 1 from public.weekend_entries e join public.weekends w on w.id = e.weekend_id
      where w.season = p_season and e.driver_id = p_driver)
    or not exists (
      select 1 from public.season_entries e where e.season = p_season and e.constructor_id = p_constructor
      union all
      select 1 from public.weekend_entries e join public.weekends w on w.id = e.weekend_id
      where w.season = p_season and e.constructor_id = p_constructor) then
    raise exception 'invalid_pick';
  end if;

  insert into public.season_locks (season, player_id) values (p_season, v_uid);
  insert into public.season_picks (season, player_id, driver_id, constructor_id)
  values (p_season, v_uid, p_driver, p_constructor);
end $$;

-- ---------- Reads ----------

-- Invoker: row-level security decides what goes in. STABLE gives one consistent snapshot.
create function public.get_season_bundle(p_season integer)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
  if not private.is_player() then raise exception 'not_a_player'; end if;
  return jsonb_build_object(
    'season', p_season,
    'serverNow', clock_timestamp(),
    'viewerId', auth.uid(),
    'players', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.user_id, 'slot', p.slot, 'name', p.name, 'isAdmin', p.is_admin) order by p.slot), '[]')
      from public.players p),
    'constructors', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', c.name, 'shortName', c.short_name, 'colour', c.colour) order by c.name), '[]')
      from public.constructors c),
    'drivers', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', d.id, 'code', d.code, 'firstName', d.first_name, 'lastName', d.last_name) order by d.last_name), '[]')
      from public.drivers d),
    'weekends', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', w.id, 'season', w.season, 'round', w.round, 'name', w.name, 'location', w.location,
      'hasSprint', w.has_sprint, 'cancelled', w.cancelled,
      'sessions', (select coalesce(jsonb_agg(jsonb_build_object(
          'kind', s.kind, 'startsAt', least(s.admin_starts_at, s.starts_at), 'cancelled', s.cancelled,
          'resultsState', s.results_state, 'resultsChangedAt', s.results_changed_at)
          order by least(s.admin_starts_at, s.starts_at)), '[]')
        from public.sessions s where s.weekend_id = w.id),
      'entries', (select coalesce(jsonb_agg(jsonb_build_object(
          'driverId', e.driver_id, 'constructorId', e.constructor_id, 'carNumber', e.car_number)
          order by e.constructor_id, e.car_number), '[]')
        from public.weekend_entries e where e.weekend_id = w.id),
      'categories', (select coalesce(jsonb_agg(jsonb_build_object(
          'category', c.category, 'deadlineAt', c.deadline_at, 'closedAt', c.closed_at, 'voided', c.voided,
          'revealed', private.revealed(c.weekend_id, c.category),
          'lockedBy', (select coalesce(jsonb_agg(l.player_id order by l.locked_at), '[]')
            from public.locks l where l.weekend_id = c.weekend_id and l.category = c.category),
          'picks', case when c.category = 'pwhat' then private.pwhat_picks(c.weekend_id) else
            (select coalesce(jsonb_object_agg(k.player_id, case
                when k.category in ('quali_top5', 'race_top5', 'sprint_top3') then
                  jsonb_build_object('category', k.category, 'driverIds', to_jsonb(k.driver_ids))
                when k.category = 'bold' then jsonb_build_object('category', k.category, 'text', k.body)
                else jsonb_build_object('category', k.category, 'target', jsonb_strip_nulls(jsonb_build_object(
                  'type', k.target_type, 'driverId', k.target_driver_id,
                  'constructorId', k.target_constructor_id, 'text', k.body)))
              end), '{}')
              from public.picks k where k.weekend_id = c.weekend_id and k.category = c.category)
          end) order by c.category), '[]')
        from public.category_state c where c.weekend_id = w.id),
      'verdicts', (select jsonb_agg(jsonb_build_object(
          'category', m.category,
          'status', case when s.weekend_id is null then 'waiting'
            when s.agreed_at is null then 'voting' else 'agreed' end,
          'round', coalesce(s.round, 1),
          'rounds', (select coalesce(jsonb_agg(jsonb_build_object(
              'round', n,
              'votes', (select coalesce(jsonb_object_agg(v.player_id, jsonb_strip_nulls(jsonb_build_object(
                  'type', v.target_type, 'driverId', v.target_driver_id,
                  'constructorId', v.target_constructor_id))), '{}')
                from public.votes v where v.weekend_id = w.id and v.category = m.category and v.round = n),
              'votedBy', private.voted_by(w.id, m.category, n)) order by n), '[]')
            from generate_series(1, s.round::integer) n),
          'agreed', (select jsonb_strip_nulls(jsonb_build_object(
              'type', v.target_type, 'driverId', v.target_driver_id, 'constructorId', v.target_constructor_id))
            from public.votes v
            where s.agreed_at is not null and v.weekend_id = w.id and v.category = m.category
              and v.round = s.round limit 1)
          ) order by m.category)
        from (values ('flop'::public.pick_category), ('surprise'::public.pick_category)) as m (category)
        left join public.vote_state s on s.weekend_id = w.id and s.category = m.category),
      'rulings', (select coalesce(jsonb_agg(jsonb_build_object(
          'category', r.category, 'predictorId', r.predictor_id, 'ruledBy', r.ruled_by, 'cameTrue', r.came_true)
          order by r.category, r.predictor_id), '[]')
        from public.rulings r where r.weekend_id = w.id),
      'doubledBy', (select coalesce(jsonb_agg(d.player_id order by d.player_id), '[]')
        from public.double_weekends d where d.weekend_id = w.id),
      'results', (select coalesce(jsonb_object_agg(x.kind, x.rows), '{}')
        from (
          select e.kind, jsonb_agg(jsonb_build_object(
            'driverId', e.driver_id, 'constructorId', e.constructor_id, 'position', e.position,
            'grid', e.grid, 'status', e.status, 'laps', e.laps, 'gapSeconds', e.gap_seconds,
            'lapsDown', e.laps_down, 'qualifyingTimes', to_jsonb(e.qualifying_times),
            'points', e.points, 'overridden', e.overridden)
            order by e.position nulls last, e.driver_id) as rows
          from public.effective_results e where e.weekend_id = w.id group by e.kind
        ) x)
    ) order by w.round), '[]') from public.weekends w where w.season = p_season),
    'title', (select jsonb_build_object(
        'deadlineAt', s.deadline_at, 'closedAt', s.closed_at,
        'revealed', coalesce(private.season_revealed(p_season::smallint), false),
        'lockedBy', (select coalesce(jsonb_agg(l.player_id order by l.locked_at), '[]')
          from public.season_locks l where l.season = p_season),
        'picks', (select coalesce(jsonb_object_agg(k.player_id,
            jsonb_build_object('driverId', k.driver_id, 'constructorId', k.constructor_id)), '{}')
          from public.season_picks k where k.season = p_season),
        'championDriverId', s.champion_driver_id, 'championConstructorId', s.champion_constructor_id)
      from (select 1) one left join public.season_state s on s.season = p_season)
  );
end $$;

create function public.get_evidence(p_weekend integer, p_kind public.session_kind)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
  if not private.is_player() then raise exception 'not_a_player'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'driverId', e.driver_id, 'incidents', e.incidents, 'radio', e.radio,
      'pits', e.pits, 'stints', e.stints) order by e.driver_id), '[]')
    from public.evidence e where e.weekend_id = p_weekend and e.kind = p_kind);
end $$;

-- ---------- Admin ----------

create function public.admin_override_result(
  p_weekend integer, p_kind public.session_kind, p_rows jsonb, p_reason text
) returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_admin();
begin
  perform 1 from public.sessions s where s.weekend_id = p_weekend and s.kind = p_kind for update;
  if not found or jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'invalid_pick'; end if;
  if exists (select 1 from public.sessions s where s.weekend_id = p_weekend and s.kind = p_kind
    and least(s.admin_starts_at, s.starts_at) > clock_timestamp()) then
    raise exception 'not_started';
  end if;
  if jsonb_array_length(p_rows) = 0
    or char_length(btrim(coalesce(p_reason, ''))) not between 3 and 280
    or (select count(distinct r ->> 'driverId') from jsonb_array_elements(p_rows) r) <> jsonb_array_length(p_rows)
    or exists (select 1 from jsonb_array_elements(p_rows) r
      where r ->> 'status' is null or r ->> 'status' not in ('finished', 'dnf', 'dns', 'dsq')
        or (r ->> 'status' in ('dns', 'dsq') and r ->> 'position' is not null)
        or (r ->> 'position')::integer < 1 or (r ->> 'grid')::integer < 1
        or not exists (select 1 from public.constructors c where c.id = r ->> 'constructorId')) then
    raise exception 'invalid_pick';
  end if;
  if exists (select 1 from jsonb_array_elements(p_rows) r
    where not exists (select 1 from public.drivers d where d.id = r ->> 'driverId')) then
    raise exception 'unknown_driver';
  end if;

  -- Deferred uniqueness lets two overrides swap places in one call.
  insert into public.result_overrides
    (weekend_id, kind, driver_id, constructor_id, position, grid, status, reason, set_by)
  select p_weekend, p_kind, r ->> 'driverId', r ->> 'constructorId', (r ->> 'position')::smallint,
    (r ->> 'grid')::smallint, (r ->> 'status')::public.result_status, btrim(p_reason), v_uid
  from jsonb_array_elements(p_rows) r
  on conflict (weekend_id, kind, driver_id) do update set
    constructor_id = excluded.constructor_id, position = excluded.position, grid = excluded.grid,
    status = excluded.status, reason = excluded.reason, set_by = excluded.set_by, set_at = clock_timestamp();
  if not private.check_positions(p_weekend, p_kind) then raise exception 'duplicate_position'; end if;

  update public.sessions s set
    results_state = case when exists (
      select 1 from public.weekend_entries w where w.weekend_id = p_weekend and not exists (
        select 1 from public.effective_results e
        where e.weekend_id = p_weekend and e.kind = p_kind and e.driver_id = w.driver_id))
      then s.results_state else 'final'::public.results_state end,
    results_changed_at = clock_timestamp()
  where s.weekend_id = p_weekend and s.kind = p_kind;
  if p_kind = 'race' then perform private.open_votes(p_weekend); end if;

  insert into public.audit_log (actor, action, weekend_id, detail)
  values (v_uid, 'override_result', p_weekend,
    jsonb_build_object('kind', p_kind, 'reason', btrim(p_reason), 'rows', p_rows));
end $$;

create function public.admin_clear_override(p_weekend integer, p_kind public.session_kind, p_driver text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_admin();
begin
  perform 1 from public.sessions s where s.weekend_id = p_weekend and s.kind = p_kind for update;
  delete from public.result_overrides o
  where o.weekend_id = p_weekend and o.kind = p_kind and o.driver_id = p_driver;
  if not found then raise exception 'invalid_pick'; end if;
  if not private.check_positions(p_weekend, p_kind) then raise exception 'duplicate_position'; end if;

  update public.sessions s set
    results_state = case
      when private.visible_results(p_weekend, p_kind) is null then 'pending'::public.results_state
      when s.results_state = 'needs_attention' then 'provisional'::public.results_state
      else s.results_state end,
    results_changed_at = clock_timestamp()
  where s.weekend_id = p_weekend and s.kind = p_kind;

  -- Without a race result there is nothing to vote on. Votes already cast are kept.
  if p_kind = 'race' and private.visible_results(p_weekend, p_kind) is null then
    delete from public.vote_state v where v.weekend_id = p_weekend and not exists (
      select 1 from public.votes x where x.weekend_id = v.weekend_id and x.category = v.category);
  end if;

  insert into public.audit_log (actor, action, weekend_id, detail)
  values (v_uid, 'clear_override', p_weekend, jsonb_build_object('kind', p_kind, 'driverId', p_driver));
end $$;

create function public.admin_set_session(
  p_weekend integer, p_kind public.session_kind, p_starts_at timestamptz, p_cancelled boolean
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_admin();
  v_old public.sessions;
  v_new_start timestamptz;
  v_closed boolean;
  v_toggled boolean;
begin
  if p_starts_at is not null and not isfinite(p_starts_at) then raise exception 'invalid_pick'; end if;
  perform pg_advisory_xact_lock(hashtext('ingest_sync_calendar'));
  select * into v_old from public.sessions s where s.weekend_id = p_weekend and s.kind = p_kind for update;
  if not found then raise exception 'invalid_pick'; end if;

  select coalesce(bool_or(c.closed_at is not null or c.deadline_at <= clock_timestamp()), false) into v_closed
  from public.category_state c
  where c.weekend_id = p_weekend and p_kind = case c.category
    when 'sprint_top3' then 'sprint'::public.session_kind
    when 'quali_top5' then 'qualifying'::public.session_kind
    else 'race'::public.session_kind end;
  v_new_start := least(p_starts_at, v_old.starts_at);
  v_toggled := p_cancelled is not null and p_cancelled <> v_old.cancelled;

  -- The admin also plays, so must not be able to spring a deadline on the other player.
  if not v_closed and v_new_start < least(v_old.admin_starts_at, v_old.starts_at)
    and v_new_start < clock_timestamp() + interval '1 hour' then
    raise exception 'too_late';
  end if;
  if v_toggled then
    if p_cancelled and private.visible_results(p_weekend, p_kind) is not null then raise exception 'closed'; end if;
    if not p_cancelled then
      if v_closed then raise exception 'closed'; end if;
      -- Nor by holding a session cancelled until just before it starts.
      if v_new_start < clock_timestamp() + interval '1 hour' then raise exception 'too_late'; end if;
    end if;
  end if;

  update public.sessions s set admin_starts_at = p_starts_at, cancelled = coalesce(p_cancelled, s.cancelled)
  where s.weekend_id = p_weekend and s.kind = p_kind;
  perform private.queue_runs(p_weekend, p_kind);

  -- Calendar sync reads "cancelled" here, so it does not undo a cancellation made by hand.
  -- A time-only change leaves it out.
  insert into public.audit_log (actor, action, weekend_id, detail)
  values (v_uid, 'set_session', p_weekend, jsonb_build_object(
    'kind', p_kind, 'startsAt', p_starts_at, 'cancelled', case when v_toggled then p_cancelled end));
end $$;

create function public.admin_add_driver(p_id text, p_code text, p_first text, p_last text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_admin();
begin
  if coalesce(btrim(p_id), '') = '' or p_code is null or p_code !~ '^[A-Z]{3}$'
    or coalesce(btrim(p_first), '') = '' or coalesce(btrim(p_last), '') = ''
    or exists (select 1 from public.drivers d where d.id = p_id) then
    raise exception 'invalid_pick';
  end if;
  insert into public.drivers (id, code, first_name, last_name)
  values (p_id, p_code, btrim(p_first), btrim(p_last));
  insert into public.audit_log (actor, action, detail)
  values (v_uid, 'add_driver', jsonb_build_object('driverId', p_id, 'code', p_code));
end $$;

create function public.admin_set_entry(
  p_weekend integer, p_driver text, p_constructor text, p_car_number integer
) returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_admin();
begin
  if not exists (select 1 from public.drivers d where d.id = p_driver) then raise exception 'unknown_driver'; end if;
  if p_car_number is null
    or not exists (select 1 from public.weekends w where w.id = p_weekend)
    or not exists (select 1 from public.constructors c where c.id = p_constructor)
    or exists (select 1 from public.weekend_entries e
      where e.weekend_id = p_weekend and e.car_number = p_car_number and e.driver_id <> p_driver) then
    raise exception 'invalid_pick';
  end if;
  insert into public.weekend_entries (weekend_id, driver_id, constructor_id, car_number)
  values (p_weekend, p_driver, p_constructor, p_car_number)
  on conflict (weekend_id, driver_id)
  do update set constructor_id = excluded.constructor_id, car_number = excluded.car_number;
  insert into public.audit_log (actor, action, weekend_id, detail)
  values (v_uid, 'set_entry', p_weekend, jsonb_build_object(
    'driverId', p_driver, 'constructorId', p_constructor, 'carNumber', p_car_number));
end $$;

create function public.admin_remove_entry(p_weekend integer, p_driver text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_admin();
  v_entry public.weekend_entries;
begin
  -- Holds off a result being saved for this weekend while we look for one.
  perform 1 from public.sessions s where s.weekend_id = p_weekend order by s.kind for update;
  if exists (select 1 from public.effective_results e where e.weekend_id = p_weekend and e.driver_id = p_driver) then
    raise exception 'invalid_pick';
  end if;
  delete from public.weekend_entries e where e.weekend_id = p_weekend and e.driver_id = p_driver
  returning * into v_entry;
  if not found then raise exception 'invalid_pick'; end if;
  insert into public.audit_log (actor, action, weekend_id, detail)
  values (v_uid, 'remove_entry', p_weekend, jsonb_build_object(
    'driverId', p_driver, 'constructorId', v_entry.constructor_id, 'carNumber', v_entry.car_number));
end $$;

create function public.admin_set_champions(p_season integer, p_driver text, p_constructor text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_admin();
begin
  if p_driver is not null and not exists (select 1 from public.drivers d where d.id = p_driver) then
    raise exception 'unknown_driver';
  end if;
  if p_constructor is not null and not exists (select 1 from public.constructors c where c.id = p_constructor) then
    raise exception 'invalid_pick';
  end if;
  update public.season_state s set champion_driver_id = p_driver, champion_constructor_id = p_constructor
  where s.season = p_season;
  if not found then raise exception 'invalid_pick'; end if;
  insert into public.audit_log (actor, action, detail)
  values (v_uid, 'set_champions',
    jsonb_build_object('season', p_season, 'driverId', p_driver, 'constructorId', p_constructor));
end $$;

create function public.admin_requeue(p_weekend integer, p_kind public.session_kind)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_admin();
begin
  if not exists (select 1 from public.sessions s where s.weekend_id = p_weekend and s.kind = p_kind) then
    raise exception 'invalid_pick';
  end if;
  insert into public.ingest_runs (job, weekend_id, kind, next_attempt_at)
  values ('results', p_weekend, p_kind, clock_timestamp()), ('evidence', p_weekend, p_kind, clock_timestamp())
  on conflict (job, weekend_id, kind) where weekend_id is not null do update set
    status = 'queued', attempts = 0, next_attempt_at = excluded.next_attempt_at,
    lease_until = null, message = null, finished_at = null;
  insert into public.ingest_runs (job, weekend_id, kind, next_attempt_at)
  select 'recheck', p_weekend, p_kind, greatest(clock_timestamp(),
    coalesce(s.admin_starts_at, s.starts_at)
      + coalesce(s.ends_at - s.starts_at, case s.kind when 'race' then interval '2 hours' else interval '1 hour' end)
      + interval '24 hours')
  from public.sessions s where s.weekend_id = p_weekend and s.kind = p_kind
  on conflict (job, weekend_id, kind) where weekend_id is not null do update set
    status = 'queued', attempts = 0, next_attempt_at = excluded.next_attempt_at,
    lease_until = null, message = null, finished_at = null;
  insert into public.audit_log (actor, action, weekend_id, detail)
  values (v_uid, 'requeue', p_weekend, jsonb_build_object('kind', p_kind));
end $$;

-- ---------- Ingestion (service role only) ----------

create function public.ingest_claim()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_run public.ingest_runs;
begin
  update public.ingest_runs r set
    status = 'running', attempts = r.attempts + 1, lease_until = clock_timestamp() + interval '5 minutes'
  where r.id = (
    select q.id from public.ingest_runs q
    where ((q.status in ('queued', 'retry') and q.next_attempt_at <= clock_timestamp())
        or (q.status = 'running' and q.lease_until < clock_timestamp()))
      and not exists (select 1 from public.sessions s
        where s.weekend_id = q.weekend_id and s.kind = q.kind and s.cancelled)
    order by q.next_attempt_at, q.id
    limit 1
    for update skip locked)
  returning * into v_run;
  if not found then return null; end if;

  return (
    select jsonb_build_object(
      'id', v_run.id, 'job', v_run.job, 'weekendId', v_run.weekend_id, 'kind', v_run.kind,
      'season', w.season, 'round', w.round,
      'sessionKey', s.openf1_session_key, 'gridSessionKey', s.openf1_grid_session_key,
      'startsAt', coalesce(s.admin_starts_at, s.starts_at),
      'endsAt', coalesce(s.admin_starts_at, s.starts_at) + (s.ends_at - s.starts_at),
      'attempts', v_run.attempts)
    from (select 1) one
    left join public.weekends w on w.id = v_run.weekend_id
    left join public.sessions s on s.weekend_id = v_run.weekend_id and s.kind = v_run.kind);
end $$;

create function public.ingest_finish(p_id bigint, p_status text, p_message text, p_next timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare v_run public.ingest_runs;
begin
  if p_status is null or p_status not in ('queued', 'done', 'retry', 'needs_attention') then
    raise exception 'invalid_pick';
  end if;
  if p_next is not null and not isfinite(p_next) then raise exception 'invalid_pick'; end if;
  update public.ingest_runs r set
    status = p_status, message = p_message, lease_until = null,
    next_attempt_at = coalesce(p_next,
      case when p_status = 'retry' then clock_timestamp() + interval '10 minutes' else r.next_attempt_at end),
    finished_at = case when p_status in ('done', 'needs_attention') then clock_timestamp() end
  where r.id = p_id
  returning * into v_run;
  if found and v_run.job = 'results' and p_status = 'needs_attention' then
    update public.sessions s set results_state = 'needs_attention'
    where s.weekend_id = v_run.weekend_id and s.kind = v_run.kind and s.results_state = 'pending';
  end if;
end $$;

create function public.ingest_save_results(
  p_weekend integer, p_kind public.session_kind, p_rows jsonb, p_source text, p_final boolean
) returns void language plpgsql security definer set search_path = '' as $$
declare v_before jsonb;
begin
  perform 1 from public.sessions s where s.weekend_id = p_weekend and s.kind = p_kind for update;
  if not found or jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'invalid_pick'; end if;
  -- An empty list would wipe a result that is already on screen.
  if jsonb_array_length(p_rows) = 0 then raise exception 'invalid_pick'; end if;
  if exists (select 1 from jsonb_array_elements(p_rows) r
    where not exists (select 1 from public.drivers d where d.id = r ->> 'driverId')) then
    raise exception 'unknown_driver';
  end if;
  if exists (select 1 from jsonb_array_elements(p_rows) r where r ->> 'position' is not null
    group by r ->> 'position' having count(*) > 1) then
    raise exception 'duplicate_position';
  end if;

  v_before := private.visible_results(p_weekend, p_kind);
  delete from public.results r where r.weekend_id = p_weekend and r.kind = p_kind;
  insert into public.results (weekend_id, kind, driver_id, constructor_id, position, grid, status,
    laps, gap_seconds, laps_down, qualifying_times, points, source)
  select p_weekend, p_kind, r ->> 'driverId', r ->> 'constructorId', (r ->> 'position')::smallint,
    (r ->> 'grid')::smallint, (r ->> 'status')::public.result_status, (r ->> 'laps')::smallint,
    (r ->> 'gapSeconds')::numeric, (r ->> 'lapsDown')::smallint,
    case when jsonb_typeof(r -> 'qualifyingTimes') = 'array' then
      array(select t.value::numeric from jsonb_array_elements_text(r -> 'qualifyingTimes')
        with ordinality as t (value, n) order by t.n)
    end,
    coalesce((r ->> 'points')::numeric, 0), p_source
  from jsonb_array_elements(p_rows) r;

  update public.sessions s set
    results_state = case
      when not private.check_positions(p_weekend, p_kind) then 'needs_attention'::public.results_state
      when p_final then 'final'::public.results_state
      else 'provisional'::public.results_state end,
    results_changed_at = case
      when v_before is not null and v_before is distinct from private.visible_results(p_weekend, p_kind)
      then clock_timestamp() else s.results_changed_at end
  where s.weekend_id = p_weekend and s.kind = p_kind;
  if p_kind = 'race' then perform private.open_votes(p_weekend); end if;
end $$;

create function public.ingest_save_evidence(p_weekend integer, p_kind public.session_kind, p_rows jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.sessions s where s.weekend_id = p_weekend and s.kind = p_kind for update;
  if not found or jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'invalid_pick'; end if;
  if exists (select 1 from jsonb_array_elements(p_rows) r
    where not exists (select 1 from public.drivers d where d.id = r ->> 'driverId')) then
    raise exception 'unknown_driver';
  end if;
  -- A key a fetch could not fill is left out (or null) and keeps what is stored.
  update public.evidence e set
    incidents = coalesce(nullif(r -> 'incidents', 'null'), e.incidents),
    radio = coalesce(nullif(r -> 'radio', 'null'), e.radio),
    pits = coalesce(nullif(r -> 'pits', 'null'), e.pits),
    stints = coalesce(nullif(r -> 'stints', 'null'), e.stints),
    updated_at = now()
  from jsonb_array_elements(p_rows) r
  where e.weekend_id = p_weekend and e.kind = p_kind and e.driver_id = r ->> 'driverId';
  insert into public.evidence (weekend_id, kind, driver_id, incidents, radio, pits, stints)
  select p_weekend, p_kind, r ->> 'driverId', coalesce(nullif(r -> 'incidents', 'null'), '[]'),
    coalesce(nullif(r -> 'radio', 'null'), '[]'), coalesce(nullif(r -> 'pits', 'null'), '[]'),
    coalesce(nullif(r -> 'stints', 'null'), '[]')
  from jsonb_array_elements(p_rows) r
  where not exists (select 1 from public.evidence e
    where e.weekend_id = p_weekend and e.kind = p_kind and e.driver_id = r ->> 'driverId');
end $$;

create function public.ingest_sync_calendar(p_season integer, p_weekends jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  w jsonb;
  s jsonb;
  v_id integer;
  v_kind public.session_kind;
begin
  if jsonb_typeof(p_weekends) is distinct from 'array' then raise exception 'invalid_pick'; end if;
  perform pg_advisory_xact_lock(hashtext('ingest_sync_calendar'));

  if exists (select 1 from jsonb_array_elements(p_weekends) x, jsonb_array_elements(x.value -> 'sessions') y
    where not isfinite((y.value ->> 'startsAt')::timestamptz) or not isfinite((y.value ->> 'endsAt')::timestamptz)) then
    raise exception 'invalid_pick';
  end if;

  -- Weekends the payload no longer lists move behind it, so their old rounds cannot clash.
  if jsonb_array_length(p_weekends) > 0 then
    update public.weekends t set round = m.round
    from (
      select x.id, (select max((j.value ->> 'round')::integer) from jsonb_array_elements(p_weekends) j)
        + row_number() over (order by x.round, x.id) as round
      from public.weekends x
      where x.season = p_season and not exists (
        select 1 from jsonb_array_elements(p_weekends) j
        where (j.value ->> 'meetingKey')::integer = x.openf1_meeting_key)
    ) m
    where t.id = m.id and t.round <> m.round;
  end if;

  for w in select value from jsonb_array_elements(p_weekends) loop
    select x.id into v_id from public.weekends x where x.openf1_meeting_key = (w ->> 'meetingKey')::integer;
    if found then
      update public.weekends x set season = p_season, round = (w ->> 'round')::smallint, name = w ->> 'name',
        location = w ->> 'location', has_sprint = (w ->> 'hasSprint')::boolean,
        cancelled = (w ->> 'cancelled')::boolean
      where x.id = v_id;
    else
      insert into public.weekends (season, round, name, location, has_sprint, cancelled, openf1_meeting_key)
      values (p_season, (w ->> 'round')::smallint, w ->> 'name', w ->> 'location',
        (w ->> 'hasSprint')::boolean, (w ->> 'cancelled')::boolean, (w ->> 'meetingKey')::integer)
      returning id into v_id;
      insert into public.weekend_entries (weekend_id, driver_id, constructor_id, car_number)
      select v_id, e.driver_id, e.constructor_id, e.car_number
      from public.season_entries e where e.season = p_season;
    end if;

    for s in select value from jsonb_array_elements(w -> 'sessions') loop
      v_kind := (s ->> 'kind')::public.session_kind;
      insert into public.sessions as t
        (weekend_id, kind, starts_at, ends_at, cancelled, openf1_session_key, openf1_grid_session_key)
      values (v_id, v_kind, (s ->> 'startsAt')::timestamptz, (s ->> 'endsAt')::timestamptz,
        coalesce(
          (select (a.detail ->> 'cancelled')::boolean from public.audit_log a
           where a.action = 'set_session' and a.weekend_id = v_id and a.detail ->> 'kind' = v_kind::text
             and a.detail ->> 'cancelled' is not null
           order by a.id desc limit 1),
          (s ->> 'cancelled')::boolean, false),
        (s ->> 'sessionKey')::integer, (s ->> 'gridSessionKey')::integer)
      on conflict (weekend_id, kind) do update set
        starts_at = excluded.starts_at, ends_at = excluded.ends_at, cancelled = excluded.cancelled,
        openf1_session_key = excluded.openf1_session_key,
        openf1_grid_session_key = excluded.openf1_grid_session_key;
      perform private.queue_runs(v_id, v_kind);
    end loop;
  end loop;

  -- A weekend can be cancelled without any session changing.
  perform private.refresh_deadlines();
end $$;

-- ---------- Grants ----------

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig, n.nspname, p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'public' and p.proname in (
        'lock_pick', 'pwhat_start', 'pwhat_answer', 'pwhat_state', 'cast_vote', 'rule_pick', 'set_double',
        'lock_season_picks', 'get_season_bundle', 'get_evidence', 'admin_override_result',
        'admin_clear_override', 'admin_set_session', 'admin_add_driver', 'admin_set_entry',
        'admin_set_champions', 'admin_remove_entry', 'admin_requeue', 'ingest_claim', 'ingest_finish', 'ingest_save_results',
        'ingest_save_evidence', 'ingest_sync_calendar'))
      or (n.nspname = 'private' and p.proname in (
        'require_player', 'require_admin', 'pwhat_grace', 'close_due', 'refresh_deadlines', 'sessions_changed',
        'queue_runs', 'open_votes', 'pwhat_completed', 'pwhat_picks', 'voted_by', 'pwhat_game',
        'check_positions', 'visible_results'))
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    if f.nspname = 'public' and f.proname like 'ingest\_%' then
      execute format('grant execute on function %s to service_role', f.sig);
    elsif f.nspname = 'public' or f.proname in ('pwhat_picks', 'voted_by') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;
