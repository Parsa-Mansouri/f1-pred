-- Each player's car design, and the private images on it.

create table public.cars (
  player_id uuid primary key references public.players (user_id) on delete cascade,
  design jsonb not null,
  saved_at timestamptz not null default now()
);
alter table public.cars enable row level security;
create policy players_read on public.cars for select to authenticated using ((select private.is_player()));
grant select on public.cars to authenticated;
grant all on public.cars to service_role;

-- The site shrinks images before sending them, so two megabytes is plenty. No SVG: it can carry code.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('car-images', 'car-images', false, 2097152, array['image/png', 'image/jpeg', 'image/webp']);

create function private.car_image_room() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 60 from storage.objects o
  where o.bucket_id = 'car-images' and o.owner_id = (select auth.uid())::text;
$$;

create policy car_images_read on storage.objects for select to authenticated
  using (bucket_id = 'car-images' and (select private.is_player()));
create policy car_images_add on storage.objects for insert to authenticated with check (
  bucket_id = 'car-images' and (select private.is_player()) and private.car_image_room()
  and name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
);
create policy car_images_remove on storage.objects for delete to authenticated
  using (bucket_id = 'car-images' and owner_id = (select auth.uid())::text and (select private.is_player()));

create function public.get_cars() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_object_agg(c.player_id, c.design), '{}'::jsonb) from public.cars c;
$$;

-- Colours and positions are checked again whenever a design is read. This guards size and ownership.
create function public.save_car(p_design jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_player();
begin
  if p_design is null or jsonb_typeof(p_design) <> 'object' or length(p_design::text) > 4000
    or jsonb_typeof(p_design -> 'images') is distinct from 'array' then
    raise exception 'invalid_car';
  end if;
  if jsonb_array_length(p_design -> 'images') > 6 then raise exception 'invalid_car'; end if;
  if exists (
    select 1 from jsonb_array_elements(p_design -> 'images') i
    where not exists (
      select 1 from storage.objects o
      where o.bucket_id = 'car-images' and o.name = i ->> 'id' and o.owner_id = v_uid::text)
  ) then raise exception 'missing_image'; end if;

  insert into public.cars (player_id, design) values (v_uid, p_design)
  on conflict (player_id) do update set design = excluded.design, saved_at = now();
end $$;

-- Uploads that never made it onto the saved car. A day's grace, so undo still works.
create function public.unused_car_images() returns setof text
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_player();
begin
  return query
    select o.name from storage.objects o
    where o.bucket_id = 'car-images' and o.owner_id = v_uid::text and o.created_at < now() - interval '1 day'
      and not exists (
        select 1 from public.cars c, jsonb_array_elements(c.design -> 'images') i
        where c.player_id = v_uid and i ->> 'id' = o.name);
end $$;

revoke all on function private.car_image_room(), public.get_cars(), public.save_car(jsonb), public.unused_car_images()
  from public, anon, authenticated, service_role;
grant execute on function private.car_image_room(), public.get_cars(), public.save_car(jsonb), public.unused_car_images()
  to authenticated;
