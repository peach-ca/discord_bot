import { MessageFlags, type Interaction, type RepliableInteraction } from "discord.js";
import { parseCustomId } from "./customId.js";
import type { AppContext, CommandHandler, ComponentHandler } from "./types.js";

export interface Registry {
  commands: Map<string, CommandHandler>;
  components: Map<string, ComponentHandler>;
}

export function createRegistry(commands: CommandHandler[], components: ComponentHandler[]): Registry {
  return {
    commands: new Map(commands.map((c) => [c.data.name, c])),
    components: new Map(components.map((c) => [c.kind, c])),
  };
}

/** interactionCreate で届いたものを、対応するハンドラに渡す */
export async function routeInteraction(
  interaction: Interaction,
  ctx: AppContext,
  registry: Registry,
): Promise<void> {
  try {
    if (interaction.isChatInputCommand()) {
      const handler = registry.commands.get(interaction.commandName);
      if (!handler) {
        console.warn(`知らないコマンド: /${interaction.commandName}`);
        await replyError(interaction, "このコマンドは使えません。");
        return;
      }
      await handler.execute(interaction, ctx);
      return;
    }

    if (interaction.isMessageComponent() || interaction.isModalSubmit()) {
      const { kind, args } = parseCustomId(interaction.customId);
      const handler = registry.components.get(kind);
      if (!handler) {
        console.warn(`知らない customId: ${interaction.customId}`);
        await replyError(interaction, "この操作は使えません。");
        return;
      }
      await handler.execute(interaction, ctx, args);
    }
  } catch (err) {
    console.error(`操作の処理に失敗しました（${describe(interaction)}）`, err);
    if (interaction.isRepliable()) {
      await replyError(interaction, "エラーが発生しました。もう一度試してください。").catch((e) =>
        console.error("エラーの返信にも失敗しました", e),
      );
    }
  }
}

/** 本人にだけ見えるエラーを返す。すでに返信済みなら追加のメッセージとして送る */
async function replyError(interaction: RepliableInteraction, content: string): Promise<void> {
  const payload = { content, flags: MessageFlags.Ephemeral } as const;
  if (interaction.replied || interaction.deferred) {
    await interaction.followUp(payload);
  } else {
    await interaction.reply(payload);
  }
}

function describe(interaction: Interaction): string {
  if (interaction.isChatInputCommand()) return `/${interaction.commandName}`;
  if ("customId" in interaction) return `customId=${interaction.customId}`;
  return `type=${interaction.type}`;
}
