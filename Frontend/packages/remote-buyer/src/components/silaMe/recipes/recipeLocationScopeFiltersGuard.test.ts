/**
 * Guard: Recipe Studio uses Live Inventory–style location tree beside the page title.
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
assert.match(filters, /variant/);
assert.match(filters, /header/);
assert.doesNotMatch(filters, /SilaSearchableSelect/);

const recipes = read("SilaRecipes.tsx");
assert.match(recipes, /RecipeLocationScopeFilters/);
assert.match(recipes, /recipe-studio-location-filters/);
assert.match(recipes, /variant="header"/);
assert.match(recipes, /adornment=/);
assert.match(recipes, /EMPTY_RECIPE_LOCATION_SCOPE/);
assert.match(recipes, /RspBulkActionBar/);
assert.doesNotMatch(recipes, /recipe-master-location-filters/);

const overview = read("culinary/CulinaryOverviewWorkspace.tsx");
assert.doesNotMatch(overview, /RecipeLocationScopeFilters/);
assert.doesNotMatch(overview, /View Sample Dataset/);
assert.doesNotMatch(overview, /Open Recipe Master/);
assert.doesNotMatch(overview, /culinary-overview-actions/);
assert.doesNotMatch(overview, /rsp-ov-toolbar/);
assert.doesNotMatch(overview, /Live production tenant summary/i);

const header = read("SilaRecipeStudioProto.tsx");
assert.match(header, /rsp-header__brand/);
assert.match(header, /rsp-adornment/);

console.log("recipeLocationScopeFiltersGuard.test.ts: ok");
