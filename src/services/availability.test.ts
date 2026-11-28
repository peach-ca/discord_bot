import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { findCommonFree, statusAt, type MemberAvailability } from "./availability.js";

// 2026-12-01 00:00（日本時間）を基準にして、t(10.5) で 10:30 を表す
const BASE = Date.UTC(2026, 10, 30, 15) / 1000;
const t = (hour: number) => BASE + hour * 3600;
const iv = (from: number, to: number) => ({ start: t(from), end: t(to) });
const member = (userId: string, free: [number, number][], busy: [number, number][] = []): MemberAvailability => ({
  userId,
  free: free.map(([a, b]) => iv(a, b)),
  busy: busy.map(([a, b]) => iv(a, b)),
});

const DAY = iv(9, 18);

describe("statusAt", () => {
  const a = member("a", [[10, 14]], [[11, 12]]);

  it("free の区間は free", () => assert.equal(statusAt(a, t(10)), "free"));
  it("busy は free より優先される", () => assert.equal(statusAt(a, t(11.5)), "busy"));
  it("どちらにも入っていなければ unknown", () => assert.equal(statusAt(a, t(9)), "unknown"));
  it("区間の終わりの時刻は含まない", () => assert.equal(statusAt(a, t(14)), "unknown"));
});

describe("findCommonFree", () => {
  it("全員が空いている時間を返す", () => {
    const result = findCommonFree([member("a", [[10, 12]]), member("b", [[11, 13]])], DAY);
    assert.deepEqual(result, [iv(11, 12)]);
  });

  it("busy の時間は共通の空きから除かれる", () => {
    const result = findCommonFree([member("a", [[10, 14]], [[11, 12]]), member("b", [[10, 14]])], DAY);
    assert.deepEqual(result, [iv(10, 11), iv(12, 14)]);
  });

  it("未登録のメンバーがいると共通の空きにならない", () => {
    const result = findCommonFree([member("a", [[10, 12]]), member("b", [])], DAY);
    assert.deepEqual(result, []);
  });

  it("隣り合う区間は1つにまとめる", () => {
    const result = findCommonFree([member("a", [[10, 11], [11, 12]]), member("b", [[10, 12]])], DAY);
    assert.deepEqual(result, [iv(10, 12)]);
  });

  it("range の外は含めない", () => {
    const result = findCommonFree([member("a", [[8, 20]]), member("b", [[8, 20]])], iv(9, 10));
    assert.deepEqual(result, [iv(9, 10)]);
  });

  it("minMembers を指定すると、その人数以上が空いている時間を返す", () => {
    const members = [member("a", [[10, 12]]), member("b", [[11, 13]]), member("c", [[15, 16]])];
    assert.deepEqual(findCommonFree(members, DAY, 2), [iv(11, 12)]);
    assert.deepEqual(findCommonFree(members, DAY, 1), [iv(10, 13), iv(15, 16)]);
  });

  it("メンバーが0人なら空配列", () => {
    assert.deepEqual(findCommonFree([], DAY), []);
  });

  it("range が30分の境界に乗っていなければエラー", () => {
    assert.throws(() => findCommonFree([member("a", [[10, 12]])], { start: t(10) + 60, end: t(12) }));
  });
    it("minMembers が 1 未満、またはメンバー数を超えるとエラー", () => {
    const members = [member("a", [[10, 12]]), member("b", [[10, 12]])];
    assert.throws(() => findCommonFree(members, DAY, 0));
    assert.throws(() => findCommonFree(members, DAY, 3));
  });

  it("range の start が end 以上ならエラー", () => {
    assert.throws(() => findCommonFree([member("a", [[10, 12]])], iv(12, 10)));
    assert.throws(() => findCommonFree([member("a", [[10, 12]])], iv(10, 10)));
  });
});
