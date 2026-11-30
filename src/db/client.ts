import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { fileURLToPath } from "node:url";
import * as schema from "./schema.js";

export type Db = BetterSQLite3Database<typeof schema>;

// src/db/ からも dist/db/ からも、プロジェクト直下の drizzle/ を指す
const MIGRATIONS_FOLDER = fileURLToPath(new URL("../../drizzle", import.meta.url));

/** DB を開き、外部キーを有効にして、未適用のマイグレーションを流す。引数を省略するとメモリ上の DB（テスト用） */
export function createDb(filename: string = ":memory:"): Db {
  const sqlite = new Database(filename);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON"); // SQLite は既定で外部キーが無効。これがないと ON DELETE CASCADE が効かない
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db;
}
