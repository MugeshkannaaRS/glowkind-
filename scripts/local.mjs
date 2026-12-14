import { spawnSync } from "node:child_process";
const node = process.execPath;
function run(args) {
  const result = spawnSync(node, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
run(["scripts/run-framework.mjs", "build"]);
const wrangler = ["--import", "./scripts/sites-env.mjs", "./node_modules/wrangler/bin/wrangler.js"];
const config = ["--config", "dist/server/wrangler.json", "--local", "--persist-to", ".wrangler/state"];
run([...wrangler, "d1", "execute", "DB", ...config, "--command",
  "CREATE TABLE IF NOT EXISTS desk (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, payload TEXT NOT NULL)"]);
run([...wrangler, "dev", ...config, "--ip", "127.0.0.1", "--inspector-port", "0",
  "--port", "8787", "--var", "GLOWKIND_LOCAL:1"]);
