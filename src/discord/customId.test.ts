import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildCustomId, parseCustomId } from "./customId.js";

describe("customId", () => {
  it("種類と引数をつないで作る", () => {
    assert.equal(buildCustomId("event", "join", 42), "event:join:42");
  });

  it("作ったものを分解すると元に戻る", () => {
    assert.deepEqual(parseCustomId(buildCustomId("event", "join", 42)), { kind: "event", args: ["join", "42"] });
  });

  it("引数がなければ args は空", () => {
    assert.deepEqual(parseCustomId("board"), { kind: "board", args: [] });
  });

  it("区切り文字を含む部分や、空の部分はエラー", () => {
    assert.throws(() => buildCustomId("event", "a:b"));
    assert.throws(() => buildCustomId("", "join"));
  });

  it("100文字を超えるとエラー", () => {
    assert.throws(() => buildCustomId("x", "y".repeat(100)));
  });
});
