-- LOCAL TEST DATA ONLY. Never run this against the hosted project.
-- Three accounts: two players and one outsider who must see nothing.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change, email_change_token_new)
select '00000000-0000-0000-0000-000000000000', id::uuid, 'authenticated', 'authenticated', email,
  extensions.crypt('local-test-only', extensions.gen_salt('bf')), now(), now(), now(),
  '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''
from (values
  ('11111111-1111-4111-8111-111111111111', 'one@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'two@example.test'),
  ('33333333-3333-4333-8333-333333333333', 'outsider@example.test')
) as t (id, email);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
select gen_random_uuid(), id, id::text, 'email',
  jsonb_build_object('sub', id::text, 'email', email), now(), now()
from auth.users;

insert into public.players (user_id, slot, name, is_admin) values
  ('11111111-1111-4111-8111-111111111111', 1, 'Player One', true),
  ('22222222-2222-4222-8222-222222222222', 2, 'Player Two', false);

-- Raced in 2026 but not on the 2027 grid. The replay test needs him.
insert into public.drivers (id, code, first_name, last_name) values ('ocon', 'OCO', 'Esteban', 'Ocon');
