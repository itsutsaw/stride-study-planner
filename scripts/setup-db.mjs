import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const path = "wrangler.json";
const cfg = JSON.parse(readFileSync(path, "utf8"));
const db = cfg.d1_databases.find(item => item.binding === "DB");
if (db?.database_name !== "stride-planners") throw new Error("Check the DB binding in wrangler.json.");

if (db.database_id !== "00000000-0000-4000-8000-000000000000") {
  console.log("A database ID is already configured. No additional database created.");
  process.exit(0);
}
function wrangler(...args) {
  return execFileSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", ...args, "--config", path],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, NO_COLOR: "1" } });
}
// Never reuse a same-named database without the owner's explicit choice.
const databases = JSON.parse(wrangler("d1", "list", "--json"));
if (databases.some(item => item.name === db.database_name)) {
  console.error("stride-planners already exists. Check ownership and copy its D1 UUID into wrangler.json to use it.");
  process.exit(1);
}
const result = wrangler("d1", "create", db.database_name, "--update-config=false");
const created = JSON.parse(wrangler("d1", "list", "--json")).find(item => item.name === db.database_name);
if (!created?.uuid || !result.includes(created.uuid)) {
  throw new Error("Check the new database in the Cloudflare dashboard and copy its UUID to database_id in wrangler.json.");
}
db.database_id = created.uuid;
writeFileSync(path, JSON.stringify(cfg, null, 2) + "\n");
console.log("Created stride-planners. Run npm run db:remote to apply its schema and commit wrangler.json.");
