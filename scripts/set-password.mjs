// Sets the password of both players: node scripts/set-password.mjs
// Or of one: node scripts/set-password.mjs 1
// Uses the project in .env.hosted. The password is never shown or saved.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(readFileSync(".env.hosted", "utf8").split(/\r?\n/).filter(Boolean)
  .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const only = Number(process.argv[2]) || null;

function hidden(question) {
  process.stdout.write(question);
  process.stdin.setRawMode(true);
  process.stdin.setEncoding("utf8");
  return new Promise((resolve) => {
    let typed = "";
    process.stdin.on("data", function read(chunk) {
      for (const key of chunk) {
        if (key === "\r" || key === "\n") {
          process.stdin.off("data", read).setRawMode(false).pause();
          process.stdout.write("\n");
          return resolve(typed);
        }
        if (key === "\u0003") process.exit(1);
        if (key === "\u007f" || key === "\b") typed = typed.slice(0, -1);
        else typed += key;
      }
    });
  });
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data: players, error } = await supabase.from("players").select("user_id, slot, name").order("slot");
if (error) throw new Error(error.message);
const chosen = players.filter((p) => !only || p.slot === only);
const password = await hidden(`Password for ${chosen.map((p) => p.name).join(" and ")} (hidden), then Enter: `);
if (password.length < 8) {
  console.log("Use at least 8 characters. Nothing was changed.");
  process.exit(1);
}
for (const p of chosen) {
  const { error: failed } = await supabase.auth.admin.updateUserById(p.user_id, { password });
  console.log(failed ? `${p.name}: ${failed.message}` : `${p.name} can sign in.`);
}
