import { Client, Events, GatewayIntentBits, MessageFlags } from 'discord.js';

const token = process.env.DISCORD_TOKEN?.trim();
const guildId = process.env.DISCORD_GUILD_ID?.trim();

if (!token) {
  console.error('.env に DISCORD_TOKEN を設定してください。');
  process.exit(1);
}

if (!guildId || !/^\d{17,20}$/.test(guildId)) {
  console.error('.env に DISCORD_GUILD_ID（テスト用サーバーの数字のID）を設定してください。');
  process.exit(1);
}

// Discordに接続するBotを用意します。
const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

// 接続できたときに実行されます。
client.once(Events.ClientReady, async (bot) => {
  console.log(`${bot.user.tag} がオンラインになりました！`);

  try {
    // このサーバーだけに登録。同名コマンドは更新し、他のコマンドは消しません。
    await bot.application.commands.create({
      name: 'ping',
      description: 'Botが動いているか確認します',
    }, guildId);
    console.log('/ping を登録しました。Discordで試してください。');
  } catch {
    console.error('コマンドを登録できませんでした。サーバーIDとBotの参加先を確認してください。');
  }
});

// スラッシュコマンドを受け取ったときの処理です。
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.guildId !== guildId || interaction.commandName !== 'ping') return;

  try {
    await interaction.reply({
      content: 'Pong! Botは動いています！',
      flags: MessageFlags.Ephemeral, // 実行した本人だけに表示します。
    });
  } catch {
    console.error('返信に失敗しました。通信環境とBotの重複起動を確認してください。');
  }
});

// .envに保存したトークンで接続します。
client.on(Events.Error, () => {
  console.error('Discordとの接続でエラーが発生しました。');
});

client.login(token).catch(() => {
  console.error('接続に失敗しました。トークンと通信環境を確認してください。');
  client.destroy();
  process.exitCode = 1;
});
