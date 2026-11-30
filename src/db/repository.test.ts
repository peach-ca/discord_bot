import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { findCommonFree } from "../services/availability.js";
import { createDb } from "./client.js";
import * as repo from "./repository.js";

const T0 = 1_800_000_000; // 30分の境界に乗っている時刻
const t = (hour: number) => T0 + hour * 3600;
const DAY = { start: t(0), end: t(24) };

const G = "100000000000000001";
const OTHER_G = "100000000000000002";
const A = "200000000000000001";
const B = "200000000000000002";
const C = "200000000000000003";

describe("予定ボード", () => {
  it("同じサーバーで保存し直すと上書きされる", () => {
    const db = createDb();
    repo.saveBoard(db, { guildId: G, channelId: "1", messageId: "10" });
    repo.saveBoard(db, { guildId: G, channelId: "2", messageId: "20" });
    assert.deepEqual(repo.getBoard(db, G), { guildId: G, channelId: "2", messageId: "20" });
  });

  it("保存していなければ undefined", () => {
    assert.equal(repo.getBoard(createDb(), G), undefined);
  });
});

describe("空き時間", () => {
  it("メンバーごとに free と busy に分けて返し、未登録のメンバーは空で返す", () => {
    const db = createDb();
    repo.addAvailability(db, { guildId: G, userId: A, kind: "free", startAt: t(10), endAt: t(14) });
    repo.addAvailability(db, { guildId: G, userId: A, kind: "busy", startAt: t(11), endAt: t(12) });
    repo.addAvailability(db, { guildId: G, userId: B, kind: "free", startAt: t(9), endAt: t(10) });

    assert.deepEqual(repo.listAvailabilities(db, G, [A, B, C], DAY), [
      { userId: A, free: [{ start: t(10), end: t(14) }], busy: [{ start: t(11), end: t(12) }] },
      { userId: B, free: [{ start: t(9), end: t(10) }], busy: [] },
      { userId: C, free: [], busy: [] },
    ]);
  });

  it("他のサーバーの登録と、範囲外の登録は含めない", () => {
    const db = createDb();
    repo.addAvailability(db, { guildId: G, userId: A, kind: "free", startAt: t(10), endAt: t(12) });
    repo.addAvailability(db, { guildId: OTHER_G, userId: A, kind: "free", startAt: t(13), endAt: t(15) });
    repo.addAvailability(db, { guildId: G, userId: A, kind: "free", startAt: t(30), endAt: t(32) });

    assert.deepEqual(repo.listAvailabilities(db, G, [A], DAY), [
      { userId: A, free: [{ start: t(10), end: t(12) }], busy: [] },
    ]);
  });

  it("取得した結果をそのまま findCommonFree に渡せる", () => {
    const db = createDb();
    repo.addAvailability(db, { guildId: G, userId: A, kind: "free", startAt: t(10), endAt: t(12) });
    repo.addAvailability(db, { guildId: G, userId: B, kind: "free", startAt: t(11), endAt: t(13) });

    const members = repo.listAvailabilities(db, G, [A, B], DAY);
    assert.deepEqual(findCommonFree(members, { start: t(9), end: t(18) }), [{ start: t(11), end: t(12) }]);
  });

  it("本人以外は削除できない", () => {
    const db = createDb();
    const id = repo.addAvailability(db, { guildId: G, userId: A, kind: "free", startAt: t(10), endAt: t(12) });
    assert.equal(repo.deleteAvailability(db, id, B), false);
    assert.equal(repo.deleteAvailability(db, id, A), true);
  });

  it("開始が終了以降の登録は DB が拒否する", () => {
    const db = createDb();
    assert.throws(() =>
      repo.addAvailability(db, { guildId: G, userId: A, kind: "free", startAt: t(12), endAt: t(10) }),
    );
  });
});

describe("予定と参加者", () => {
  const newEvent = (db: ReturnType<typeof createDb>) =>
    repo.createEvent(db, { guildId: G, title: "会議", startAt: t(10), endAt: t(11), creatorId: A });

  it("同じ人は二重に参加できない", () => {
    const db = createDb();
    const e = newEvent(db);
    assert.equal(repo.joinEvent(db, e.id, B), true);
    assert.equal(repo.joinEvent(db, e.id, B), false);
    assert.deepEqual(repo.listParticipants(db, e.id), [B]);
  });

  it("存在しない予定には参加できない", () => {
    assert.throws(() => repo.joinEvent(createDb(), 999, B));
  });

  it("参加を取り消せる。参加していなければ false", () => {
    const db = createDb();
    const e = newEvent(db);
    repo.joinEvent(db, e.id, B);
    assert.equal(repo.leaveEvent(db, e.id, B), true);
    assert.equal(repo.leaveEvent(db, e.id, B), false);
    assert.deepEqual(repo.listParticipants(db, e.id), []);
  });

  it("予定を削除すると参加者も消える", () => {
    const db = createDb();
    const e = newEvent(db);
    repo.joinEvent(db, e.id, B);
    repo.joinEvent(db, e.id, C);
    assert.equal(repo.deleteEvent(db, e.id), true);
    assert.deepEqual(repo.listParticipants(db, e.id), []);
  });

  it("終わった予定は一覧に出ない", () => {
    const db = createDb();
    newEvent(db); // 10:00〜11:00
    assert.equal(repo.listUpcomingEvents(db, G, t(12)).length, 0);
    assert.equal(repo.listUpcomingEvents(db, G, t(10.5)).length, 1);
  });

  it("開始が終了以降の予定は作れない", () => {
    const db = createDb();
    assert.throws(() =>
      repo.createEvent(db, { guildId: G, title: "x", startAt: t(11), endAt: t(10), creatorId: A }),
    );
  });
});

describe("通知", () => {
  const LEAD = 15 * 60;
  const GRACE = 10 * 60;

  it("開始が近く、まだ通知していない予定だけを返す", () => {
    const db = createDb();
    repo.createEvent(db, { guildId: G, title: "前", startAt: t(8), endAt: t(9), creatorId: A });
    const soon = repo.createEvent(db, { guildId: G, title: "もうすぐ", startAt: t(10), endAt: t(11), creatorId: A });
    repo.createEvent(db, { guildId: G, title: "後", startAt: t(12), endAt: t(13), creatorId: A });

    const found = repo.findEventsToNotify(db, t(10) - 600, LEAD, GRACE);
    assert.deepEqual(found.map((e) => e.id), [soon.id]);
  });

  it("通知済みにできるのは1回だけで、その後は返さない", () => {
    const db = createDb();
    const e = repo.createEvent(db, { guildId: G, title: "会議", startAt: t(10), endAt: t(11), creatorId: A });
    const now = t(10) - 600;

    assert.equal(repo.markNotified(db, e.id, now), true);
    assert.equal(repo.markNotified(db, e.id, now), false);
    assert.deepEqual(repo.findEventsToNotify(db, now, LEAD, GRACE), []);
  });
});
