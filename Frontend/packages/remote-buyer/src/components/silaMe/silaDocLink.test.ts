/**
 * Guards: document / master numbers open detail; separate Open buttons removed from lists.
 * Run: npx --yes tsx src/components/silaMe/silaDocLink.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

assert.match(read("SilaDocLink.tsx"), /sila-doc-link/);
assert.match(read("SilaDocLink.tsx"), /aria-label/);
assert.match(read("silaMeTheme.css"), /\.sila-doc-link/);
assert.match(read("silaMeTheme.css"), /sila-row-open/);

const transfersRow = read("movements/SilaTransfers.tsx");
assert.match(transfersRow, /sila-row-open/);
assert.match(transfersRow, /setOpenId\(row\.id\)/);

const transfers = read("movements/SilaTransfers.tsx");
assert.match(transfers, /SilaDocLink/);
assert.match(transfers, /itoNumber/);
assert.match(transfers, /onOpenLocation/);
assert.doesNotMatch(transfers, /aria-label=\{`Open \$\{row\.itoNumber\}`\}[\s\S]{0,40}>\s*Open\s*</);

const gi = read("movements/SilaGoodsIssue.tsx");
assert.match(gi, /SilaDocLink/);
assert.match(gi, /onOpenProduct/);
assert.doesNotMatch(gi, />\s*Open\s*</);

const adj = read("movements/SilaStockAdjustments.tsx");
assert.match(adj, /SilaDocLink/);
assert.match(adj, /onOpenProduct/);

const counts = read("stockCount/SilaStockCounts.tsx");
assert.match(counts, /SilaDocLink/);
assert.match(counts, /onOpenLocation/);
assert.doesNotMatch(counts, /sila-btn[\s\S]{0,80}>\s*Count\s*</);

const tracker = read("trackers/SilaConsolidatedTracker.tsx");
assert.match(tracker, /SilaDocLink/);
assert.match(tracker, /businessReference/);
assert.match(tracker, /onOpenCompany/);
assert.match(tracker, /OrgLocationLinks/);

const ledger = read("inventory/SilaInventoryTransactions.tsx");
assert.match(ledger, /SilaDocLink/);
assert.match(ledger, /onOpenProduct/);
assert.match(ledger, /onOpenLocation/);
assert.doesNotMatch(ledger, /role=\{openable \? "button"/);

const recipes = read("recipes/SilaRecipeTable.tsx");
assert.match(recipes, /SilaDocLink/);
assert.match(recipes, /recipeCode/);

const catalog = read("recipes/SilaRecipeCatalogGrid.tsx");
assert.match(catalog, /SilaDocLink/);
assert.match(catalog, /recipeCode/);
assert.doesNotMatch(catalog, />\s*View\s*</);

const materials = read("inventory/SilaMaterialInventory.tsx");
assert.match(materials, /SilaDocLink/);
assert.match(materials, /materialCode/);
assert.doesNotMatch(materials, /aria-label=\{`Edit \$\{material\.materialCode\}`\}/);

const locations = read("inventory/SilaLocationMaster.tsx");
assert.match(locations, /SilaDocLink/);
assert.match(locations, /locationCode/);
assert.match(locations, /initialSearch/);

const company = read("receiving/SilaCompanyCodes.tsx");
assert.match(company, /SilaDocLink/);
assert.match(company, /initialSearch/);

const live = read("inventory/SilaLiveInventory.tsx");
assert.match(live, /SilaDocLink/);
assert.match(live, /setSelectedId\(row\.materialId\)/);

const workspace = read("SilaMeWorkspace.tsx");
assert.match(workspace, /openProduct/);
assert.match(workspace, /openLocation/);
assert.match(workspace, /openCompany/);

console.log("silaDocLink.test.ts: ok");
