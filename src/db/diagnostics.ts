import type { DatabaseSync } from "node:sqlite";
import { getQueueSummary } from "./queue.js";
import { getImageStats, type ImageStats } from "./source-images.js";
import type { QueueStatus } from "./types.js";

export interface Diagnostics extends ImageStats {
  queue: Record<QueueStatus, number>;
}

export function collectDiagnostics(db: DatabaseSync): Diagnostics {
  return { ...getImageStats(db), queue: getQueueSummary(db) };
}

/** status 用の診断情報(件数とOCR待ちキューの状態)。 */
export function printDiagnostics(db: DatabaseSync): void {
  const d = collectDiagnostics(db);
  console.log("--- 診断情報 ---");
  console.log(`source_images 総数: ${d.total} (ラベル(file_path)未設定: ${d.unlabeled}, レビュー済み: ${d.reviewed})`);
  console.log(`ocr_text が入っている件数: ${d.withText}`);
  console.log(`OCR待ちキュー: pending=${d.queue.pending}, processing=${d.queue.processing}, error=${d.queue.error}`);
}
