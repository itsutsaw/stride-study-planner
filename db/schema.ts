import { sqliteTable, integer, text } from "drizzle-orm/sqlite-core"

export const planners = sqliteTable("planners", {
  owner: text("owner").primaryKey(),
  version: integer("version").notNull(),
  plan: text("plan").notNull()
})
