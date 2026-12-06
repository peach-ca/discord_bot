import type {
  ChatInputCommandInteraction,
  MessageComponentInteraction,
  ModalSubmitInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from "discord.js";
import type { Db } from "../db/client.js";

/** すべてのハンドラに渡す共通の道具 */
export interface AppContext {
  db: Db;
  /** 現在時刻（UNIX 秒）。テストで差し替えられるように関数にしている */
  now: () => number;
}

/** スラッシュコマンド1つ分 */
export interface CommandHandler {
  data: RESTPostAPIChatInputApplicationCommandsJSONBody;
  execute(interaction: ChatInputCommandInteraction, ctx: AppContext): Promise<void>;
}

/** ボタン・選択メニュー・フォームのうち、customId の先頭が kind のもの */
export interface ComponentHandler {
  kind: string;
  execute(
    interaction: MessageComponentInteraction | ModalSubmitInteraction,
    ctx: AppContext,
    args: string[],
  ): Promise<void>;
}
