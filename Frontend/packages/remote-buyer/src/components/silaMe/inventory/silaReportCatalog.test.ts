import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");
const catalog = read("silaReportCatalog.ts");
const reports = read("SilaInventoryReports.tsx");
const studio = read("SilaInventoryStudio.tsx");

for (const id of ["stock-on-hand", "stock-valuation", "low-stock", "movements", "transfers", "goods-issue", "waste", "count-variance"]) {
  assert.match(catalog, new RegExp(`key: "${id}"`), `mandatory report ${id}`);
}
assert.match(catalog, /export const toCsv/);
assert.match(catalog, /export const filterRows/);
assert.match(reports, /downloadTransfersExcel/);
assert.match(reports, /downloadTableExcel/);
assert.match(reports, /[Cc]ustom/);
assert.match(studio, /SilaInventoryReports/);
console.log("silaReportCatalog.test.ts: ok");
