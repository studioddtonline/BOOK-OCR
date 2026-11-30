import test from "node:test";
import assert from "node:assert/strict";
import { collectDiagnostics, printDiagnostics } from "../src/db/index.js";
import { addImage, addQueue, captureConsole, memDb } from "./helpers.js";

function seeded() {
  const db = memDb();
  addImage(db, { text: "あいうえお", label: "本" });
  addImage(db, { text: null });
  addImage(db, { text: "かきくけこ", reviewed: 1, label: "本" });
  addQueue(db, addImage(db), "/x");
  return db;
}

test("collectDiagnostics: 件数・キューを集める", () => {
  assert.deepEqual(collectDiagnostics(seeded()), {
    total: 4,
    withText: 2,
    reviewed: 1,
    unlabeled: 2,
    queue: { pending: 1, processing: 0, error: 0 },
  });
});

test("printDiagnostics: 件数・キューを表示する", (t) => {
  const out = captureConsole(t);
  printDiagnostics(seeded());
  const log = out.log.join("\n");
  assert.match(log, /source_images 総数: 4 \(ラベル\(file_path\)未設定: 2, レビュー済み: 1\)/);
  assert.match(log, /ocr_text が入っている件数: 2/);
  assert.match(log, /pending=1, processing=0, error=0/);
});
