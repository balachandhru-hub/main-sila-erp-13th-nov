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
const backendRoot = join(root, "../../../../../../../Backend/src/Modules/Buyer");
const controller = readFileSync(join(backendRoot, "Buyer.API/Controller/SilaRecipeController.cs"), "utf8");
const handler = readFileSync(
  join(backendRoot, "Buyer.Application/Features/Commands/CloneSilaRecipe/CloneSilaRecipeCommandHandler.cs"),
  "utf8",
);

assert.match(api, /cloneRecipe/);
assert.match(api, /\/recipes\/\$\{recipeId\}\/clone/);
assert.match(recipes, /cloneRecipeRow/);
assert.doesNotMatch(recipes, /duplicateRecipe\(row, "COPY"\)/);
assert.match(detail, /recipe-detail-clone/);
assert.doesNotMatch(detail, /recipe-detail-copy/);
assert.match(catalog, /RECIPE_CARD_SWAP_ICON/);
assert.match(catalog, /RECIPE_CARD_CLONE_ICON/);
assert.match(catalog, /ArrowLeftRight/);
assert.doesNotMatch(catalog, /Swap Ingredient/);
assert.doesNotMatch(catalog, /Clone Recipe/);
assert.match(proto, /RspSwapCloneIcons/);
assert.match(proto, /recipe-card-swap-ingredient/);
assert.match(proto, /recipe-card-clone/);
assert.match(proto, /RspCompactCard[\s\S]*onSwap/);
assert.match(proto, /RspRow[\s\S]*RspSwapCloneIcons/);
assert.doesNotMatch(proto, /recipe-card-copy/);
assert.doesNotMatch(proto, /Swap Ingredient/);
assert.doesNotMatch(proto, /Clone Recipe/);
assert.match(controller, /recipes\/\{recipeId\}\/clone/);
assert.match(handler, /MODE_CLONE/);
assert.match(handler, /PosCode = null/);

console.log("silaRecipeCloneCopy.test.ts: ok");
