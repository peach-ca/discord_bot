import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { renderBoard } from "./board.js";

const event = (id: number, title: string, startAt: number) => ({
  id,
  guildId: "1",
  title,
  startAt,
  endAt: startAt + 3600,
  creatorId: "10",
  notifiedAt: null,
});

describe("renderBoard", () => {
  it("予定がなければ、そう表示する", () => {
    const { embeds } = renderBoard([]);
    assert.equal(embeds[0]?.toJSON().description, "予定はまだありません。");
  });

  it("予定のタイトルと、Discord のタイムスタンプ記法の開始時刻を表示する", () => {
    const { embeds } = renderBoard([event(1, "勉強会", 1_800_000_000)]);
    const description = embeds[0]?.toJSON().description ?? "";
    assert.match(description, /勉強会/);
    assert.match(description, /<t:1800000000:f>/);
  });

  it("3つのボタンが、決めた customId を持つ", () => {
    const { components } = renderBoard([]);
    const ids = components[0]?.toJSON().components.map((c) => ("custom_id" in c ? c.custom_id : undefined));
    assert.deepEqual(ids, ["availability:open", "common:open", "event:new"]);
  });
});
