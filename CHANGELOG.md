# Changelog

## 0.6.0 — 検索機能を除去

検索は別プロジェクト(BOOK-OCR-WEB-UI)に移管されたため、このプロジェクトから検索関連の機能を除きました。
**DBのスキーマは変わりません(マイグレーションなし)。** `images_fts` と同期トリガー(`source_images_ai` / `_ad` / `_au`)は、
読み手(Web UI、ocr-mcp-server)との契約なので残しています。

### 利用者から見える変更

- **`reindex` コマンド(`npm run reindex`)を削除。** 索引の再構築が必要なときは、検索側から
  `INSERT INTO images_fts(images_fts) VALUES ('rebuild')` を実行してください。
- **`search` の廃止案内を削除。** `book-ocr search` は、一般の「不明なコマンド」エラーになります。
- `status` から、索引済みトライグラム数(`fts5vocab`)の表示と、`reindex` の案内を削除。

### 内部の変更

- `src/search/`(`query` / `service` / `snippet` / `format` / `diagnostics`)、`src/cli/commands/search.ts`、
  `src/db/fts.ts`(`getFtsIndexedTermCount` / `rebuildFtsIndex`)を削除。診断は `src/db/diagnostics.ts` に残しました。
- devDependency の `ocr-search` と、契約テスト `test/ocr-search-contract.test.ts` を削除。
- 検索・索引関連のテスト(`snippet` / `query` / `search-service` / `format-diagnostics`、`reindex` のe2e など)を削除。
  トリガーによる索引の同期テスト(`test/db-fts.test.ts`)は、契約の守りとして残しています。

## 0.5.0 — 全文検索を ocr-search へ分離

全文検索を、別パッケージ [ocr-search](https://github.com/studioddtonline/OCR-SEARCH)(v0.2.0)へ移しました。
book-ocr は、DBのスキーマ・索引(`images_fts`)・書き込みを持ち、検索は読み手(ocr-mcp-server、Web UI)に任せます。
**DBのスキーマは変わりません(マイグレーションなし)。**

### 利用者から見える変更

- **`search` コマンド(`npm run search`)を廃止。** `book-ocr search` は、移行先(`ocr-search search` / `search-japanese`)を案内して
  終了コード1で終わります。この案内は、移行が済んだら削除して構いません(`src/cli/index.ts` の `RETIRED_SEARCH_MESSAGE`)。
- **機能差**: ocr-search の CLI は、結果をJSONで出力します。旧 `search` にあった人が読む表示と、`--and` / `--or` / `--not` の
  カジュアルなフラグはありません(検索木は `--query` にJSONで渡します)。
- `status` の診断は、そのまま使えます(実装を `src/search/` から `src/db/diagnostics.ts` へ移しました)。
- Node の下限は変わりません。

### 契約テスト(新規 `test/ocr-search-contract.test.ts`)

book-ocr の書き込み経路(`completeQueueItem` など)で書いたDBを、実物の ocr-search で読んで検証します。

- ocr-search の互換性検査(本番用と、trigram の厳格版)に通ること。
- 要求される列の存在、`AUTOINCREMENT`、同期トリガー3つ(ocr-search の検証はトリガーを見ないので、ここで守る)。
- OCR成功・人手の更新・削除・`reindex` の後の検索結果、`reviewed` の解釈(0だけが未レビュー)、`label` の完全一致、`afterId` のページング。
- `search.close()` が、呼び出し側のDB接続を閉じないこと。

### 依存関係

- `ocr-search` を devDependency に追加。GitHub Releases の tgz の URL を `package.json` に直接書き、`package-lock.json` に integrity を記録
  (ocr-mcp-server と同じ取り込み方。npm のレジストリには公開しません)。`.npmrc` に `allow-remote=root`。

### 内部の構造

- `src/search/`(`query` / `service` / `snippet` / `format`)と、`src/cli/commands/search.ts` を削除。関連テスト(49件)も削除。
- テストは 330件 → 298件(検索のテスト約50件を削除、契約テストなど17件を追加)。

### 補足(既存の性質を、テストで明文化)

- `ocr_log` を持つ画像は、外部キーのため、そのままでは削除できません。画像を削除する機能(Web UI等)を作るときは、履歴の扱いを決めてください。

## 0.4.0 — リファクタリング

挙動を変えない構造の整理が中心です。変更点のうち、**利用者から見える違い**を先に挙げます。

### 利用者から見える変更

- **CLIを `book-ocr <コマンド>` に統合**(`src/cli/`)。`npm run` のスクリプト名は `init-db` / `ingest` / `worker` / `search` / `reindex` のまま使えます。
  `search:advanced` は廃止され、`search` に統合されました(`--and` / `--or` / `--not` / `--query` をそのまま `search` に渡す)。
  **systemd の `ExecStart` を `dist/cli/index.js worker` に変更してください**(旧 `dist/worker.js` は無くなりました)。
- 引数解析を `util.parseArgs` に統一。未知のオプションは、使い方つきのエラーになります。検索語が `-` で始まるときは `--` の後に書きます。
- **新コマンド**: `status`、`queue list` / `queue retry`、`requeue`、`rescue apply`。READMEに書かれていた手作業のSQL(失敗した行の再試行、
  再OCRのキュー投入、`rescue.jsonl` の反映)を置き換えます。`reviewed` の保護などのルールを、毎回コードが守ります。
- **DBはv3スキーマ専用**に。`migrate:v1-to-v2` / `migrate:v2-to-v3`、旧形式の config.json の検出・書き換え案内は削除しました。
  旧世代のDBに向けると、案内して止まります。
- **スキーマ管理を `PRAGMA user_version` + 番号つきマイグレーションに**。既存のv3 DBは、初回に開いたとき自動で最新になります
  (v0.4.0: `ocr_log` に `prompt_hash` / `request_options` の2列を追加)。`source_images` / `images_fts` / トリガーなど、
  MCPサーバとの契約部分は変更していません。
- `ocr_log` に、使ったプロンプトのハッシュと送った options を記録します。
- config.json のトップレベルも、未知のキーを拒否します(typoの検出)。`usageTimeZone`(使用量の「1日」の区切り。既定UTC)を追加しました。

### 依存関係

- `sharp` を 0.35.5 に(librsvg の脆弱性 GHSA-wq5f-xc86-pv6w)、`zod` を 4.6.6 以上に(巨大なコレクションの検証でメモリを使い切る問題 GHSA-mrhx-c7xc-m3w5)更新。`npm audit` は 0 件。

### バグ修正

- `search` の複合クエリが、OCR未完了(`ocr_text` が NULL)の行に当たるとクラッシュしていた(NOTだけのクエリなど)。
  NULLの行は結果に含めないようにしました。
- キューの格納先(`source_images`)が無い行を処理すると、`ocr_log` の外部キー違反でワーカーが落ちていた。
  キューの行だけを `error` にするようにしました。
- 再OCRで元画像(jpg/png)を渡しても、常に `image/webp` として送っていた。拡張子からMIMEタイプを決めるようにしました。
- ワーカーの保存リトライの待機が同期的(`Atomics.wait`)で、待っている間 SIGTERM に反応できなかった。非同期の待機にしました。
- 失敗の記録(`failQueueItem`)がDBロックで書けなかったとき、ワーカーが落ちていた。警告を出して続行し、行は次回起動時に `pending` に戻ります。

### 内部の構造

- `db.ts`(475行)を `db/` に分割。`reviewed` の判定は `isReviewed()` に一本化。
- プロバイダの選択・呼び出し・状態(無効化・枯渇・休止)を `ProviderPool` に集約。
- エラーの扱いを `worker/failure-policy.ts` の表に(READMEの表と1対1)。ワーカーを `preflight` / `save` / `report` に分割。
- 3つのアダプタの重複を `BaseProvider` に。画像はワーカーが1回だけ読み、`{bytes, mimeType}` で渡します。ベンダー追加は「アダプタ1つ + レジストリに1行」。
- 検索を `searchImages()`(サービス層)に集約し、`search` と `search-advanced` の重複(型・`escapeLike`・上限50件の直書き)を解消。
- CLIは引数解析と表示だけにして、ロジックを関数として切り出しました(テスト可能)。
- テストを追加(0件 → 330件、Node標準の `node:test`、外部APIには接続しない)。
