import { Client, Events, GatewayIntentBits } from "discord.js";
import { createDb } from "./db/client.js";
import { registry } from "./discord/registry.js";
import { routeInteraction } from "./discord/router.js";
import type { AppContext } from "./discord/types.js";

const token = process.env.DISCORD_TOKEN?.trim();
if (!token) {
  console.error(".env に DISCORD_TOKEN を設定してください。");
  process.exit(1);
}

const ctx: AppContext = {
  db: createDb(process.env.DATABASE_PATH?.trim() || "data.db"),
  now: () => Math.floor(Date.now() / 1000),
};

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, (bot) => {
  console.log(`${bot.user.tag} がオンラインになりました`);
});

client.on(Events.InteractionCreate, (interaction) => {
  void routeInteraction(interaction, ctx, registry);
});

client.on(Events.Error, (err) => {
  console.error("Discord との接続でエラーが発生しました。", err);
});

client.login(token).catch((err) => {
  console.error("接続に失敗しました。トークンと通信環境を確認してください。", err);
  client.destroy();
  process.exitCode = 1;
});
