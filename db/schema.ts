import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const rooms = sqliteTable("game_rooms", {
  code: text("code").primaryKey(),
  creator: text("creator").notNull().unique(),
  revision: integer("revision").notNull(),
  expiresAt: integer("expires_at").notNull(),
  state: text("state").notNull(),
}, (table) => [index("rooms_expiry").on(table.expiresAt)]);

export const harborRooms = sqliteTable("harbor_rooms", {
  code: text("code").primaryKey(),
  version: integer("version").notNull(),
  data: text("data").notNull(),
});

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  googleSub: text("google_sub").unique(),
  email: text("email").notNull().unique(),
  nickname: text("nickname").notNull(),
  nicknameSet: integer("nickname_set").notNull().default(0),
  avatarUrl: text("avatar_url"),
  createdAt: integer("created_at").notNull(),
});

export const sessions = sqliteTable("sessions", {
  token: text("token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at").notNull(),
}, (table) => [
  index("sessions_user_idx").on(table.userId),
  index("sessions_expiry_idx").on(table.expiresAt),
]);
