import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, type Client } from "discord.js";
import { getBoard, listUpcomingEvents, type Event } from "../db/repository.js";
import { buildCustomId } from "./customId.js";
import type { AppContext } from "./types.js";

const MAX_EVENTS = 20;

/** 予定ボードのメッセージの中身を作る */
export function renderBoard(events: Event[]) {
  const description =
    events.length === 0
      ? "予定はまだありません。"
      : events
          .slice(0, MAX_EVENTS)
          .map((e) => `**${e.title}**\n<t:${e.startAt}:f> 〜 <t:${e.endAt}:t>（<t:${e.startAt}:R>）`)
          .join("\n\n");

  const embed = new EmbedBuilder().setTitle("予定ボード").setDescription(description);

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(buildCustomId("availability", "open"))
      .setLabel("空き時間を登録")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(buildCustomId("common", "open"))
      .setLabel("共通の空きを見る")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(buildCustomId("event", "new"))
      .setLabel("予定を作る")
      .setStyle(ButtonStyle.Success),
  );

  return { embeds: [embed], components: [row] };
}

/** サーバーの予定ボードを、最新の予定で書き換える。ボードがなければ何もしない */
export async function refreshBoard(client: Client, ctx: AppContext, guildId: string): Promise<void> {
  const board = getBoard(ctx.db, guildId);
  if (!board) return;

  const channel = await client.channels.fetch(board.channelId);
  if (!channel?.isTextBased()) return;

  const message = await channel.messages.fetch(board.messageId);
  await message.edit(renderBoard(listUpcomingEvents(ctx.db, guildId, ctx.now())));
}
