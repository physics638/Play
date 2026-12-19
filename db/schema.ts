import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const rooms = sqliteTable("game_rooms", {
  code: text("code").primaryKey(),
  creator: text("creator").notNull().unique(),
  revision: integer("revision").notNull(),
  expiresAt: integer("expires_at").notNull(),
  state: text("state").notNull(),
}, (table) => [index("rooms_expiry").on(table.expiresAt)]);
