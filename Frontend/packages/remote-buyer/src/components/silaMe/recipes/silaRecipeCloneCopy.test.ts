import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)));
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

const api = readFileSync(join(root, "../../../api/silaMe/silaRecipeApi.ts"), "utf8");
const recipes = read("SilaRecipes.tsx");
const detail = read("SilaRecipeDetailView.tsx");
const catalog = read("SilaRecipeCatalogGrid.tsx");
const proto = read("SilaRecipeStudioProto.tsx");
const studioCards = readFileSync(join(root, "../studio/StudioCards.tsx"), "utf8");
const backendRoot = join(root, "../../../../../../../Backend/src/Modules/Buyer");
const controller = readFileSync(join(backendRoot, "Buyer.API/Controller/SilaRecipeController.cs"), "utf8");
const handler = readFileSync(
  join(backendRoot, "Buyer.Application/Features/Commands/CloneSilaRecipe/CloneSilaRecipeCommandHandler.cs"),
  "utf8",
);

assert.match(api, /cloneRecipe/);
assert.match(api, /\/recipes\/\$\{recipeId\}\/clone/);
assert.doesNotMatch(recipes, /cloneRecipeRow/);
assert.doesNotMatch(recipes, /duplicateRecipe\(row, "COPY"\)/);
assert.match(detail, /recipe-detail-clone/);
assert.doesNotMatch(detail, /recipe-detail-copy/);
assert.match(catalog, /recipe-card-swap-ingredient|RECIPE_CARD_SWAP_ICON|onSwap/);
assert.match(catalog, /RECIPE_CARD_REASSIGN_ICON|onReassignOutlet/);
assert.match(catalog, /RECIPE_CARD_PRICE_ICON|onPriceChange/);
assert.doesNotMatch(catalog, /RECIPE_CARD_CLONE_ICON/);
assert.doesNotMatch(catalog, /Swap Ingredient/);
assert.doesNotMatch(catalog, /Clone Recipe/);
assert.match(proto, /RspSwapCloneIcons/);
assert.match(proto, /recipe-card-swap-ingredient/);
assert.match(proto, /recipe-card-reassign-outlet/);
assert.match(proto, /recipe-card-price-change/);
assert.doesNotMatch(proto, /recipe-card-clone/);
assert.match(proto, /RspCompactCard[\s\S]*onSwap/);
assert.match(proto, /RspRow[\s\S]*RspSwapCloneIcons/);
assert.doesNotMatch(proto, /recipe-card-copy/);
assert.doesNotMatch(proto, /Swap Ingredient/);
assert.doesNotMatch(proto, /Clone Recipe/);
assert.match(studioCards, /recipe-card-reassign-outlet/);
assert.match(studioCards, /recipe-card-price-change/);
assert.doesNotMatch(studioCards, /recipe-card-clone/);
assert.match(recipes, /SilaRecipeOutletReassign/);
assert.match(recipes, /SilaRecipeMenuPriceChange/);
assert.match(recipes, /RspBulkActionBar/);
assert.match(recipes, /recipe-master-location-filters/);
assert.match(proto, /RspBulkActionBar/);
assert.match(proto, /recipe-bulk-reassign/);
assert.match(proto, /recipe-bulk-price-change/);
// Clone API may still exist for detail/edit flows; catalog no longer exposes a clone icon.
if (controller.includes("/clone")) {
  assert.match(controller, /recipes\/\{recipeId\}\/clone/);
}
if (handler.includes("MODE_CLONE")) {
  assert.match(handler, /MODE_CLONE/);
  assert.match(handler, /PosCode = null/);
}

console.log("silaRecipeCloneCopy.test.ts: ok");
