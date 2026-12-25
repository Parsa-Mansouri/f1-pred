// Prepares the online Supabase project. Run it yourself, in your own terminal:
//   npm run setup                                   creates the two accounts and writes .env.hosted for Vercel
//   npm run setup -- --url https://your-site.vercel.app   tells Supabase where the site is, so results arrive
// Nothing typed here is printed or committed.
import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { createClient } from "@supabase/supabase-js";

const FILE = ".env.hosted";
const args = process.argv.slice(2);
const local = args.includes("--local"); // For rehearsing against the local database.
const parse = (t) => Object.fromEntries(t.split(/\r?\n/).filter((l) => /^\w+=/.test(l))
  .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const saved = existsSync(FILE) ? parse(readFileSync(FILE, "utf8")) : {};
// The project's public settings may already be in .env.local.
if (!local && existsSync(".env.local")) {
  const dev = parse(readFileSync(".env.local", "utf8"));
  if (dev.NEXT_PUBLIC_SUPABASE_URL?.startsWith("https://")) {
    saved.NEXT_PUBLIC_SUPABASE_URL ??= dev.NEXT_PUBLIC_SUPABASE_URL;
    saved.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??= dev.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  }
}
/** --player1 "Name:email" and --player2 "Name:email" skip those questions. */
function given(slot) {
  const at = args.indexOf(`--player${slot}`);
  const [, name, email] = (at >= 0 && args[at + 1]?.match(/^(.{1,40}):(\S+@\S+\.\S+)$/)) || [];
  return { name, email };
}

let muted = false;
const output = new Writable({ write(chunk, _, done) { if (!muted) process.stdout.write(chunk); done(); } });
const rl = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
const lines = rl[Symbol.asyncIterator]();
async function ask(question, { secret = false, valid = () => true, hint = "That doesn't look right." } = {}) {
  for (;;) {
    process.stdout.write(`${question}: `);
    muted = secret;
    const { value, done } = await lines.next();
    muted = false;
    if (secret) process.stdout.write("\n");
    if (done) throw new Error("Stopped before finishing");
    const answer = value.trim();
    if (answer && valid(answer)) return answer;
    console.log(hint);
  }
}

async function setSite(address) {
  const site = new URL(address);
  if (!local && site.protocol !== "https:") throw new Error("The address must start with https://");
  if (!saved.INGEST_SECRET) throw new Error(`Run "npm run setup" first: ${FILE} is missing`);
  // Without the secret, the site itself must refuse. Anything else means Supabase couldn't reach it either.
  const reply = await fetch(new URL("/api/ingest", site), { method: "POST", redirect: "manual" }).catch(() => null);
  const isSite = reply?.status === 401 && (reply.headers.get("content-type") ?? "").includes("application/json");
  if (!isSite) {
    throw new Error(`${site.origin} didn't answer like Pit Board. Use the production address shown under Domains in Vercel, not the long one for a single deployment.`);
  }
  const literal = (s) => `'${s.replaceAll("'", "''")}'`;
  const put = (name, value) => `
    if exists (select 1 from vault.secrets where name = ${literal(name)}) then
      perform vault.update_secret((select id from vault.secrets where name = ${literal(name)}), ${literal(value)});
    else
      perform vault.create_secret(${literal(value)}, ${literal(name)});
    end if;`;
  // In a file rather than an argument, so the secret never shows in the process list.
  const dir = mkdtempSync(join(tmpdir(), "pit-board-"));
  try {
    const file = join(dir, "vault.sql");
    writeFileSync(file, `do $do$ begin ${put("ingest_url", site.origin)} ${put("ingest_secret", saved.INGEST_SECRET)} end $do$;`);
    // The latest version sends this over HTTPS, so it works on networks that block database connections.
    execSync(local ? `supabase db query --local -f "${file}"` : `npx --yes supabase@latest db query --remote --yes -f "${file}"`, { stdio: ["ignore", "ignore", "inherit"] });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  console.log(`Done. Supabase will call ${site.origin} whenever results are due.`);
}

async function setUp() {
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: saved.NEXT_PUBLIC_SUPABASE_URL ?? new URL(await ask("Project URL (https://….supabase.co)", {
      valid: (v) => (local ? /^http:/ : /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/).test(v),
    })).origin,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: saved.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? await ask("Publishable key (sb_publishable_…)", {
      valid: (v) => v.startsWith("sb_publishable_"),
    }),
    SUPABASE_SECRET_KEY: saved.SUPABASE_SECRET_KEY ?? await ask("Secret key (sb_secret_…, hidden while you paste)", {
      secret: true, valid: (v) => v.startsWith("sb_secret_"),
    }),
    INGEST_SECRET: saved.INGEST_SECRET ?? randomBytes(24).toString("hex"),
    CRON_SECRET: saved.CRON_SECRET ?? randomBytes(24).toString("hex"),
  };
  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: existing, error } = await supabase.from("players").select("slot, name").order("slot");
  if (error) throw new Error(`Can't read the players table (${error.message}). Did "supabase db push" finish?`);
  writeFileSync(FILE, Object.entries(env).map(([k, v]) => `${k}=${v}\n`).join(""));

  for (const slot of [1, 2]) {
    const taken = existing.find((p) => p.slot === slot);
    if (taken) {
      console.log(`Player ${slot} already exists: ${taken.name}`);
      continue;
    }
    console.log(slot === 1 ? "\nPlayer 1: blue, on the left, and the one who can fix results" : "\nPlayer 2: yellow, on the right");
    const preset = given(slot);
    if (preset.name) console.log(`${preset.name}, ${preset.email}`);
    const name = preset.name ?? await ask("Name shown on the site", { valid: (v) => v.length <= 40, hint: "Use 40 characters or fewer." });
    const email = preset.email ?? await ask("Email to sign in with", { valid: (v) => /^\S+@\S+\.\S+$/.test(v) });
    const password = await ask("Password (hidden, at least 10 characters)", {
      secret: true, valid: (v) => v.length >= 10, hint: "Use at least 10 characters.",
    });
    const { data, error: failed } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
    if (failed) throw new Error(`Couldn't create the account: ${failed.message}`);
    const { error: refused } = await supabase.from("players").insert({ user_id: data.user.id, slot, name, is_admin: slot === 1 });
    if (refused) {
      await supabase.auth.admin.deleteUser(data.user.id);
      throw new Error(`Couldn't save the player: ${refused.message}`);
    }
    console.log(`${name} can sign in.`);
  }
  console.log(`\nDone. ${FILE} holds the settings for Vercel. Never share or commit it.`);
}

try {
  const at = args.indexOf("--url");
  if (at >= 0) await setSite(args[at + 1]);
  else await setUp();
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  rl.close();
}
