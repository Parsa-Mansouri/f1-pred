#!/usr/bin/env bash
# Quick check of grants and row-level security on the local stack.
set -euo pipefail
db=supabase_db_f1-pred
docker exec -i "$db" psql -U postgres -v ON_ERROR_STOP=1 -qAt <<'SQL'
select 'tables without RLS: ' || count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind='r' and n.nspname in ('public','private') and not relrowsecurity;
select 'anon table grants: ' || count(*) from information_schema.role_table_grants where grantee='anon' and table_schema in ('public','private');
select 'authenticated write grants: ' || coalesce(string_agg(table_name||':'||privilege_type, ','),'none') from information_schema.role_table_grants where grantee='authenticated' and table_schema in ('public','private') and privilege_type<>'SELECT';
select 'authenticated private tables: ' || count(*) from information_schema.role_table_grants where grantee='authenticated' and table_schema='private';
select 'anon can run: ' || coalesce(string_agg(p.oid::regprocedure::text, ', '),'none') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and has_function_privilege('anon',p.oid,'execute');
select 'authenticated can run: ' || coalesce(string_agg(p.oid::regprocedure::text, ', '),'none') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and has_function_privilege('authenticated',p.oid,'execute');
begin; create function public.tmp_probe() returns int language sql as 'select 1';
select 'new function open to anon, authenticated, service: ' || has_function_privilege('anon','public.tmp_probe()','execute') || ' ' || has_function_privilege('authenticated','public.tmp_probe()','execute')|| ' ' || has_function_privilege('service_role','public.tmp_probe()','execute');
rollback;
select 'available: ' || string_agg(name, ',') from pg_available_extensions where name in ('pg_cron','pg_net','pgtap');
SQL
set -a; . ./.env.local; set +a
url=$NEXT_PUBLIC_SUPABASE_URL; key=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
case $url in http://127.0.0.1:*|http://localhost:*) ;; *) echo "Local database only"; exit 1;; esac
for who in one two outsider; do
  t=$(curl -s "$url/auth/v1/token?grant_type=password" -H "apikey: $key" -H 'content-type: application/json' \
    -d "{\"email\":\"$who@example.test\",\"password\":\"local-test-only\"}" | node -pe 'JSON.parse(require("fs").readFileSync(0)).access_token||"NO_TOKEN"')
  echo "$who sees players: $(curl -s "$url/rest/v1/players?select=name" -H "apikey: $key" -H "Authorization: Bearer $t")"
done
echo "signed out: $(curl -s "$url/rest/v1/players?select=name" -H "apikey: $key" | cut -c1-140)"
echo "signup: $(curl -s "$url/auth/v1/signup" -H "apikey: $key" -H 'content-type: application/json' -d '{"email":"x@example.test","password":"local-test-only"}' | cut -c1-140)"
