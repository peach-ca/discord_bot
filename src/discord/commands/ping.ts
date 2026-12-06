import { MessageFlags, SlashCommandBuilder } from "discord.js";
import type { CommandHandler } from "../types.js";

export const ping: CommandHandler = {
  data: new SlashCommandBuilder().setName("ping").setDescription("Botが動いているか確認します").toJSON(),
  async execute(interaction) {
    await interaction.reply({ content: "Pong! Botは動いています！", flags: MessageFlags.Ephemeral });
  },
};
