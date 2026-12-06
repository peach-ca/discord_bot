import { REST, Routes } from "discord.js";
import { commands } from "./discord/registry.js";

const token = process.env.DISCORD_TOKEN?.trim();
const guildId = process.env.DISCORD_GUILD_ID?.trim();
if (!token || !guildId) {
  console.error(".env に DISCORD_TOKEN と DISCORD_GUILD_ID を設定してください。");
  process.exit(1);
}

const rest = new REST().setToken(token);
const app = (await rest.get(Routes.currentApplication())) as { id: string };
const body = commands.map((c) => c.data);

await rest.put(Routes.applicationGuildCommands(app.id, guildId), { body });
console.log(`${body.length} 個のコマンドを登録しました: ${body.map((c) => `/${c.name}`).join(", ")}`);
