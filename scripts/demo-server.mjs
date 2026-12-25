// Runs the site on the local test database (.env.testdb), whatever .env.local points at.
import { spawn } from "node:child_process";
process.loadEnvFile(".env.testdb");
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", ...process.argv.slice(2)], { stdio: "inherit" });
server.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill(signal));
