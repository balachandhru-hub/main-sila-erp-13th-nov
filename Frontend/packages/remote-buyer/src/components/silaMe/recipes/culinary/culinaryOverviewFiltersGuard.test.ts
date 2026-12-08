/**
 * Guard: Overview no longer hosts its own Property/Outlet filter (lives in Recipe Studio header).
 * Run: npx --yes tsx src/components/silaMe/recipes/culinary/culinaryOverviewFiltersGuard.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const overview = readFileSync(join(__dirname, "CulinaryOverviewWorkspace.tsx"), "utf8");
const recipes = readFileSync(join(__dirname, "../SilaRecipes.tsx"), "utf8");
const filters = readFileSync(join(__dirname, "../RecipeLocationScopeFilters.tsx"), "utf8");

assert.doesNotMatch(overview, /RecipeLocationScopeFilters/);
assert.doesNotMatch(overview, /View Sample Dataset/);
assert.doesNotMatch(overview, /Open Recipe Master/);
assert.doesNotMatch(overview, /culinary-overview-actions/);
assert.doesNotMatch(overview, /rsp-ov-toolbar/);
assert.doesNotMatch(overview, /Flagship Hotel/);
assert.doesNotMatch(overview, /Live production tenant summary/i);

assert.match(recipes, /recipe-studio-location-filters/);
assert.match(recipes, /variant="header"/);
assert.match(filters, /SilaLocationTreePicker/);
assert.match(filters, /buildLocationTree/);

console.log("culinaryOverviewFiltersGuard.test.ts: ok");
