/**
 * Guards: document numbers open detail; separate Open buttons removed from lists.
 * Run: npx --yes tsx src/components/silaMe/silaDocLink.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

assert.match(read("SilaDocLink.tsx"), /sctl-link/);
assert.match(read("SilaDocLink.tsx"), /aria-label/);

const transfers = read("movements/SilaTransfers.tsx");
assert.match(transfers, /SilaDocLink/);
assert.match(transfers, /itoNumber/);
assert.doesNotMatch(transfers, /aria-label=\{`Open \$\{row\.itoNumber\}`\}[\s\S]{0,40}>\s*Open\s*</);

const gi = read("movements/SilaGoodsIssue.tsx");
assert.match(gi, /SilaDocLink/);
assert.doesNotMatch(gi, />\s*Open\s*</);

const adj = read("movements/SilaStockAdjustments.tsx");
assert.match(adj, /SilaDocLink/);

const counts = read("stockCount/SilaStockCounts.tsx");
assert.match(counts, /SilaDocLink/);
assert.doesNotMatch(counts, /sila-btn[\s\S]{0,80}>\s*Count\s*</);

const tracker = read("trackers/SilaConsolidatedTracker.tsx");
assert.match(tracker, /SilaDocLink/);
assert.match(tracker, /businessReference/);

const ledger = read("inventory/SilaInventoryTransactions.tsx");
assert.match(ledger, /SilaDocLink/);
assert.doesNotMatch(ledger, /role=\{openable \? "button"/);

const recipes = read("recipes/SilaRecipeTable.tsx");
assert.match(recipes, /SilaDocLink/);
assert.match(recipes, /recipeCode/);

const materials = read("inventory/SilaMaterialInventory.tsx");
assert.match(materials, /SilaDocLink/);
assert.match(materials, /materialCode/);

console.log("silaDocLink.test.ts: ok");
