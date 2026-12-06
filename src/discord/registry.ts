import { board } from "./commands/board.js";
import { ping } from "./commands/ping.js";
import { createRegistry } from "./router.js";
import type { CommandHandler, ComponentHandler } from "./types.js";

// 機能を追加したら、ここに足す
export const commands: CommandHandler[] = [ping, board];
export const components: ComponentHandler[] = [];

export const registry = createRegistry(commands, components);
