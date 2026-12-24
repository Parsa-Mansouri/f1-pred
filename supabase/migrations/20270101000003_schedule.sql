-- Scheduled jobs. Both do nothing harmful on a fresh database.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Same rule as calendarDue() in src/lib/ingest/run.ts.
create function private.calendar_due() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(
    (
      select r.next_attempt_at <= now() or (
        coalesce(r.finished_at, '-infinity') <= now() - interval '30 minutes'
        and exists (
          select 1 from public.sessions s
          where not s.cancelled
            and s.starts_at between now() - interval '24 hours' and now() + interval '72 hours'
        )
      )
      from public.ingest_runs r
      where r.job = 'calendar' and r.weekend_id is null
      order by r.finished_at desc nulls last
      limit 1
    ),
    true
  );
$$;

create function private.ingest_due() returns boolean
language sql stable set search_path = '' as $$
  select private.calendar_due() or exists (
    select 1 from public.ingest_runs r
    where (r.status in ('queued', 'retry') and r.next_attempt_at <= now())
      or (r.status = 'running' and r.lease_until < now())
  );
$$;

-- Calls /api/ingest when something is due. Without both Vault secrets it does nothing.
create function private.call_ingest() returns void
language plpgsql set search_path = '' as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'ingest_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'ingest_secret';
  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then
    return;
  end if;
  if not private.ingest_due() then
    return;
  end if;
  -- ingest_url may be the site's address or the full route.
  v_url := regexp_replace(rtrim(v_url, '/'), '/api/ingest$', '') || '/api/ingest';
  perform net.http_post(
    url := v_url,
    body := '{}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_secret
    ),
    timeout_milliseconds := 60000
  );
end;
$$;

revoke execute on function private.calendar_due(), private.ingest_due(), private.call_ingest()
  from public, anon, authenticated;

-- private.refresh_deadlines() comes from the functions migration.
select cron.schedule('refresh-deadlines', '* * * * *', 'select private.refresh_deadlines()');
select cron.schedule('call-ingest', '*/5 * * * *', 'select private.call_ingest()');
