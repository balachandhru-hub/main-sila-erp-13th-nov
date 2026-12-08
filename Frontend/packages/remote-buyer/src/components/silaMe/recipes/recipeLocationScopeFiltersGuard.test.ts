/**
 * Guard: Recipe Studio uses Live Inventory–style location tree for property/outlet scope.
 * Run: npx --yes tsx src/components/silaMe/recipes/recipeLocationScopeFiltersGuard.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

const filters = read("RecipeLocationScopeFilters.tsx");
assert.match(filters, /SilaLocationTreePicker/);
assert.match(filters, /buildLocationTree/);
assert.match(filters, /selectionToFilter/);
assert.match(filters, /All properties|Property \/ outlet/);
assert.doesNotMatch(filters, /SilaSearchableSelect/);

const recipes = read("SilaRecipes.tsx");
assert.match(recipes, /RecipeLocationScopeFilters/);
assert.match(recipes, /recipe-master-location-filters/);
assert.match(recipes, /EMPTY_RECIPE_LOCATION_SCOPE/);
assert.match(recipes, /RspBulkActionBar/);

const overview = read("culinary/CulinaryOverviewWorkspace.tsx");
assert.match(overview, /RecipeLocationScopeFilters/);
assert.match(overview, /culinary-overview-filters/);
assert.doesNotMatch(overview, /View Sample Dataset/);
assert.doesNotMatch(overview, /Open Recipe Master/);
assert.doesNotMatch(overview, /culinary-overview-actions/);
assert.doesNotMatch(overview, /rsp-ov-toolbar/);
assert.doesNotMatch(overview, /Live production tenant summary/i);

console.log("recipeLocationScopeFiltersGuard.test.ts: ok");
