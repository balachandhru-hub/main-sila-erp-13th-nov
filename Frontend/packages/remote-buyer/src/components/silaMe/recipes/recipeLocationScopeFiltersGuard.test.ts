/**
 * Guard: Recipe Master catalog exposes Property/Outlet/Kitchen scope filters.
 * Run: npx --yes tsx src/components/silaMe/recipes/recipeLocationScopeFiltersGuard.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

const filters = read("RecipeLocationScopeFilters.tsx");
assert.match(filters, /Property/);
assert.match(filters, /Outlet/);
assert.match(filters, /Kitchen/);
assert.match(filters, /getMyLocations/);
assert.match(filters, /SilaSearchableSelect/);

const recipes = read("SilaRecipes.tsx");
assert.match(recipes, /RecipeLocationScopeFilters/);
assert.match(recipes, /recipe-master-location-filters/);
assert.match(recipes, /propertyId:\s*locationScope\.propertyId/);
assert.match(recipes, /RspBulkActionBar/);

const api = read("../../../api/silaMe/silaRecipeApi.ts");
assert.match(api, /propertyId\?:/);
assert.match(api, /outletId\?:/);
assert.match(api, /locationId\?:/);

const controller = readFileSync(
  "/workspace/Backend/src/Modules/Buyer/Buyer.API/Controller/SilaRecipeController.cs",
  "utf8",
);
assert.match(controller, /propertyId/);
assert.match(controller, /outletId/);
assert.match(controller, /locationId/);

const handler = readFileSync(
  "/workspace/Backend/src/Modules/Buyer/Buyer.Application/Features/Queries/GetSilaRecipes/GetSilaRecipesQueryHandler.cs",
  "utf8",
);
assert.match(handler, /RecipeOutletPrice/);
assert.match(handler, /request\.PropertyId/);

const overview = read("culinary/CulinaryOverviewWorkspace.tsx");
assert.doesNotMatch(overview, /Live production tenant summary/i);

console.log("recipeLocationScopeFiltersGuard.test.ts: ok");
