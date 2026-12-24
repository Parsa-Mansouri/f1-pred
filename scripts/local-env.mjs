// Writes .env.local for the local Supabase stack. Keeps secrets that already exist.
import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
const parse = (t) => Object.fromEntries(t.split(/\r?\n/).filter((l) => /^\w+=/.test(l))
  .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]));
const s = parse(execSync("supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
const old = existsSync(".env.local") ? parse(readFileSync(".env.local", "utf8")) : {};
if (old.NEXT_PUBLIC_SUPABASE_URL && !/127\.0\.0\.1|localhost/.test(old.NEXT_PUBLIC_SUPABASE_URL))
  throw new Error(".env.local points at a hosted project; not overwriting it");
const env = {
  NEXT_PUBLIC_SUPABASE_URL: s.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: s.PUBLISHABLE_KEY ?? s.ANON_KEY,
  SUPABASE_SECRET_KEY: s.SECRET_KEY ?? s.SERVICE_ROLE_KEY,
  INGEST_SECRET: old.INGEST_SECRET ?? randomBytes(24).toString("hex"),
  CRON_SECRET: old.CRON_SECRET ?? randomBytes(24).toString("hex"),
};
for (const [k, v] of Object.entries(env)) if (!v) throw new Error(`missing ${k}`);
writeFileSync(".env.local", Object.entries(env).map(([k, v]) => `${k}=${v}\n`).join(""));
console.log("wrote .env.local:", Object.keys(env).join(", "));
