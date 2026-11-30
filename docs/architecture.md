# アーキテクチャ

Discord のチャンネル内で、空き時間の共有から予定の決定・通知までを完結させる Bot。
Node.js のプロセス1つと、SQLite のファイル1つで動く。

## 全体構成

```mermaid
flowchart LR
  U[メンバーの Discord アプリ] -->|ボタン・コマンド| D[Discord]
  D -->|Gateway: interactionCreate| R[ルーター<br>src/discord/]
  R --> S[サービス層<br>src/services/]
  R --> DB[(データ保存<br>src/db/ + SQLite)]
  N[通知<br>1分ごと] --> DB
  R -->|REST: 返信・ボード更新| D
  N -->|REST: 通知| D
```

- Bot から Discord の Gateway に WebSocket でつなぎに行く。公開 URL は不要
- メンバーの操作は、Discord を経由して `interactionCreate` イベントとして届く
- 返信やボードの更新は、Discord の REST API で行う

## 層と責務

| 層 | 場所 | 責務 | 状況 |
|---|---|---|---|
| Discord とのつなぎ | `src/discord/`、`src/index.ts` | 接続、コマンド登録、`customId` による振り分け、ボタンやフォームの組み立て、権限チェック | `/ping` のみ |
| 入力の検証 | `src/discord/`（予定） | フォームの文字列を検証し、日時を UNIX 秒に変換する | 未着手 |
| サービス層 | `src/services/` | 空き時間の計算、予定や参加のルール。Discord にも DB にも依存しない純粋な関数 | 共通の空き時間の計算のみ |
| データ保存 | `src/db/` | テーブル定義、マイグレーション、読み書きの関数 | 実装済み |
| 通知 | `src/scheduler.ts`（予定） | 開始が近い予定を探して通知する | 未着手 |

**依存の向き**：`discord` → `db` / `services`。`services` は `discord.js` も `db` も import しない。
`db` が `services` から import してよいのは型だけ。

## ボタンが押されたときの流れ

```mermaid
sequenceDiagram
  participant U as メンバー
  participant D as Discord
  participant R as ルーター
  participant H as ハンドラ
  participant DB as DB
  U->>D: 「参加」ボタンを押す
  D->>R: interactionCreate（customId = "event:join:42"）
  R->>H: 種類 "event" のハンドラに渡す
  H->>DB: joinEvent(42, userId)
  DB-->>H: true / false
  H->>D: 本人にだけ結果を返信（3秒以内）
  H->>D: 予定ボードのメッセージを更新
```

## データモデル

定義は `src/db/schema.ts`、マイグレーションは `drizzle/`。

| テーブル | 中身 | 主な制約 |
|---|---|---|
| `boards` | 予定ボードを置いたチャンネルとメッセージ | 1サーバーに1つ（主キー `guild_id`） |
| `availabilities` | メンバーごとの空き（`free`）と予定あり（`busy`） | `start_at < end_at` |
| `events` | 確定した予定 | `start_at < end_at` |
| `participants` | 予定の参加者 | 主キー `(event_id, user_id)` で二重参加を防ぐ。予定の削除で一緒に消える |

## 約束事

- **時刻**：保存も計算も UNIX 秒（UTC）。30分の境界に乗せる。表示するときだけ日本時間に変換する
- **区間**：`[start, end)`。終わりの時刻は含まない
- **未登録の時間**：「不明」として扱い、共通の空きには含めない
- **Discord の ID**：文字列で扱う（64bit の数値で、JavaScript の number では正確に表せないため）
- **customId**：`"種類:引数1:引数2"` の形、最大100文字。先頭の「種類」で振り分ける
- **返信**：操作から3秒以内に返す。個人向けの結果は本人にだけ見える形（ephemeral）で返す
- **再起動に強くする**：Bot のメモリに状態を持たない。必要な情報は `customId` と DB から取り直す
- **通知**：`setTimeout` は使わない。1分ごとに DB を確認し、`notified_at` で送信済みを記録する（二重送信しない）
- **SQLite**：接続するたびに `PRAGMA foreign_keys = ON` を実行する（`createDb()` がやる）

## 未決事項

- 担当の分け方
- 日時の入力方法（文字入力か、選択メニューか）
- 開発用の Bot を一人1つずつにするか
