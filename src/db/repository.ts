import { and, eq, gt, inArray, isNull, lt, lte } from "drizzle-orm";
import type { Interval, MemberAvailability } from "../services/availability.js";
import type { Db } from "./client.js";
import { availabilities, boards, events, participants } from "./schema.js";

export type Board = typeof boards.$inferSelect;
export type Event = typeof events.$inferSelect;
export type NewEvent = Omit<typeof events.$inferInsert, "id" | "notifiedAt">;
export type NewAvailability = Omit<typeof availabilities.$inferInsert, "id">;

// ---- 予定ボード ----

/** サーバーの予定ボードの場所を保存する。すでにあれば上書きする */
export function saveBoard(db: Db, board: Board): void {
  db.insert(boards)
    .values(board)
    .onConflictDoUpdate({
      target: boards.guildId,
      set: { channelId: board.channelId, messageId: board.messageId },
    })
    .run();
}

export function getBoard(db: Db, guildId: string): Board | undefined {
  return db.select().from(boards).where(eq(boards.guildId, guildId)).get();
}

// ---- 空き時間 ----

export function addAvailability(db: Db, input: NewAvailability): number {
  const row = db.insert(availabilities).values(input).returning({ id: availabilities.id }).get();
  if (!row) throw new Error("空き時間を保存できませんでした");
  return row.id;
}

/** 本人の登録だけを削除できる。削除できたら true */
export function deleteAvailability(db: Db, id: number, userId: string): boolean {
  return (
    db
      .delete(availabilities)
      .where(and(eq(availabilities.id, id), eq(availabilities.userId, userId)))
      .run().changes === 1
  );
}

/**
 * 指定メンバーの、range と重なる登録を MemberAvailability の形で返す。
 * 登録のないメンバーも free・busy が空の形で含める（= unknown）
 */
export function listAvailabilities(
  db: Db,
  guildId: string,
  userIds: string[],
  range: Interval,
): MemberAvailability[] {
  if (userIds.length === 0) return [];

  const rows = db
    .select()
    .from(availabilities)
    .where(
      and(
        eq(availabilities.guildId, guildId),
        inArray(availabilities.userId, userIds),
        lt(availabilities.startAt, range.end),
        gt(availabilities.endAt, range.start),
      ),
    )
    .orderBy(availabilities.startAt)
    .all();

  return userIds.map((userId) => {
    const mine = rows.filter((r) => r.userId === userId);
    const pick = (kind: "free" | "busy"): Interval[] =>
      mine.filter((r) => r.kind === kind).map((r) => ({ start: r.startAt, end: r.endAt }));
    return { userId, free: pick("free"), busy: pick("busy") };
  });
}

// ---- 予定 ----

export function createEvent(db: Db, input: NewEvent): Event {
  const row = db.insert(events).values(input).returning().get();
  if (!row) throw new Error("予定を作成できませんでした");
  return row;
}

export function getEvent(db: Db, id: number): Event | undefined {
  return db.select().from(events).where(eq(events.id, id)).get();
}

/** 終わっていない予定を開始の早い順に返す */
export function listUpcomingEvents(db: Db, guildId: string, now: number): Event[] {
  return db
    .select()
    .from(events)
    .where(and(eq(events.guildId, guildId), gt(events.endAt, now)))
    .orderBy(events.startAt)
    .all();
}

/** 予定を削除する。参加者は外部キーの ON DELETE CASCADE で一緒に消える */
export function deleteEvent(db: Db, id: number): boolean {
  return db.delete(events).where(eq(events.id, id)).run().changes === 1;
}

// ---- 参加者 ----

/** 参加する。すでに参加済みなら何もせず false */
export function joinEvent(db: Db, eventId: number, userId: string): boolean {
  return db.insert(participants).values({ eventId, userId }).onConflictDoNothing().run().changes === 1;
}

/** 参加を取り消す。参加していなければ false */
export function leaveEvent(db: Db, eventId: number, userId: string): boolean {
  return (
    db
      .delete(participants)
      .where(and(eq(participants.eventId, eventId), eq(participants.userId, userId)))
      .run().changes === 1
  );
}

export function listParticipants(db: Db, eventId: number): string[] {
  return db
    .select({ userId: participants.userId })
    .from(participants)
    .where(eq(participants.eventId, eventId))
    .orderBy(participants.userId)
    .all()
    .map((r) => r.userId);
}

// ---- 通知 ----

/**
 * まだ通知していない予定のうち、開始が now + leadSeconds 以内のものを返す。
 * 開始から graceSeconds 以上たったもの（Bot が止まっていて送り損ねたもの）は返さない
 */
export function findEventsToNotify(
  db: Db,
  now: number,
  leadSeconds: number,
  graceSeconds: number,
): Event[] {
  return db
    .select()
    .from(events)
    .where(
      and(
        isNull(events.notifiedAt),
        lte(events.startAt, now + leadSeconds),
        gt(events.startAt, now - graceSeconds),
      ),
    )
    .orderBy(events.startAt)
    .all();
}

/**
 * 通知済みにする。まだ通知済みでなかったときだけ書き換えて true を返す。
 * 「確認してから書き換える」を1つの UPDATE で行うので、二重送信を防げる
 */
export function markNotified(db: Db, eventId: number, at: number): boolean {
  return (
    db
      .update(events)
      .set({ notifiedAt: at })
      .where(and(eq(events.id, eventId), isNull(events.notifiedAt)))
      .run().changes === 1
  );
}
