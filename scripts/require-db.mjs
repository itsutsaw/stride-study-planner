import { readFileSync } from "node:fs";

const config = JSON.parse(readFileSync("wrangler.json", "utf8"));
const db = config.d1_databases.find(item => item.binding === "DB");
if (db?.database_name !== "stride-planners" ||
    !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(db.database_id) ||
    db.database_id === "00000000-0000-4000-8000-000000000000") {
  console.error("No production database configured. Run npm run db:setup once and commit wrangler.json.");
  process.exit(1);
}
if (process.argv.includes("--built")) {
  const built = JSON.parse(readFileSync("dist/server/wrangler.json", "utf8"));
  const deployed = built.d1_databases?.find(item => item.binding === "DB");
  if (built.name !== config.name || deployed?.database_id !== db.database_id ||
      deployed.database_name !== db.database_name ||
      built.vars?.GOOGLE_CLIENT_ID !== config.vars.GOOGLE_CLIENT_ID ||
      !config.vars.GOOGLE_CLIENT_ID?.endsWith(".apps.googleusercontent.com")) {
    console.error("The built Worker settings differ from wrangler.json. Rebuild with npm run check.");
    process.exit(1);
  }
}
