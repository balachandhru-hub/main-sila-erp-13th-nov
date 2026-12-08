/**
 * Guard: Recipe Studio overview uses Live Inventory tree filter and no sample-dataset action panel.
 * Run: npx --yes tsx src/components/silaMe/recipes/culinary/culinaryOverviewFiltersGuard.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const overview = readFileSync(join(__dirname, "CulinaryOverviewWorkspace.tsx"), "utf8");

assert.match(overview, /RecipeLocationScopeFilters/);
assert.match(overview, /culinary-overview-filters/);
assert.doesNotMatch(overview, /View Sample Dataset/);
assert.doesNotMatch(overview, /Open Recipe Master/);
assert.doesNotMatch(overview, /culinary-overview-actions/);
assert.doesNotMatch(overview, /rsp-ov-toolbar/);
assert.doesNotMatch(overview, /Flagship Hotel/);
assert.doesNotMatch(overview, /Live production tenant summary/i);

const filters = readFileSync(join(__dirname, "../RecipeLocationScopeFilters.tsx"), "utf8");
assert.match(filters, /SilaLocationTreePicker/);
assert.match(filters, /buildLocationTree/);

console.log("culinaryOverviewFiltersGuard.test.ts: ok");
