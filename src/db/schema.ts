import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Discord の ID は 64bit の数値で、JS の number では正確に扱えないため text で持つ
// 時刻はすべて UNIX 秒（UTC）

/** 予定ボードの設置場所。1サーバーに1つ */
export const boards = sqliteTable("boards", {
  guildId: text("guild_id").primaryKey(),
  channelId: text("channel_id").notNull(),
  messageId: text("message_id").notNull(),
});

/** メンバーごとの空き時間（free）と予定あり（busy）。行がない時間は unknown */
export const availabilities = sqliteTable(
  "availabilities",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    kind: text("kind", { enum: ["free", "busy"] }).notNull(),
    startAt: integer("start_at").notNull(),
    endAt: integer("end_at").notNull(),
  },
  (t) => [
    index("availabilities_guild_user_idx").on(t.guildId, t.userId),
    check("availabilities_range_check", sql`${t.startAt} < ${t.endAt}`),
  ],
);

/** 確定した予定 */
export const events = sqliteTable(
  "events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    guildId: text("guild_id").notNull(),
    title: text("title").notNull(),
    startAt: integer("start_at").notNull(),
    endAt: integer("end_at").notNull(),
    creatorId: text("creator_id").notNull(),
    notifiedAt: integer("notified_at"),
  },
  (t) => [
    index("events_start_idx").on(t.startAt),
    check("events_range_check", sql`${t.startAt} < ${t.endAt}`),
  ],
);

/** 予定の参加者。同じ人の二重参加は主キーで防ぐ */
export const participants = sqliteTable(
  "participants",
  {
    eventId: integer("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.userId] })],
);
