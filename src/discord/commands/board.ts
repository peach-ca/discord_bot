import { InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { getBoard, listUpcomingEvents, saveBoard } from "../../db/repository.js";
import { renderBoard } from "../board.js";
import type { CommandHandler } from "../types.js";

export const board: CommandHandler = {
  data: new SlashCommandBuilder()
    .setName("board")
    .setDescription("このチャンネルに予定ボードを設置します")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setContexts(InteractionContextType.Guild)
    .toJSON(),

  async execute(interaction, ctx) {
    if (!interaction.inCachedGuild() || !interaction.channel) {
      await interaction.reply({ content: "サーバーのテキストチャンネルで実行してください。", flags: MessageFlags.Ephemeral });
      return;
    }

    const guildId = interaction.guildId;
    const old = getBoard(ctx.db, guildId);

    const message = await interaction.channel.send(renderBoard(listUpcomingEvents(ctx.db, guildId, ctx.now())));
    saveBoard(ctx.db, { guildId, channelId: message.channelId, messageId: message.id });

    // 古いボードは消す（すでに消されていても気にしない）
    if (old) {
      try {
        const oldChannel = await interaction.client.channels.fetch(old.channelId);
        if (oldChannel?.isTextBased()) await oldChannel.messages.delete(old.messageId);
      } catch (err) {
        console.warn("古い予定ボードを削除できませんでした", err);
      }
    }

    await interaction.reply({ content: "予定ボードを設置しました。", flags: MessageFlags.Ephemeral });
  },
};
