import {sqliteTable,text,integer} from "drizzle-orm/sqlite-core";
export const rooms=sqliteTable("harbor_rooms",{code:text("code").primaryKey(),version:integer("version").notNull(),data:text("data").notNull()});
