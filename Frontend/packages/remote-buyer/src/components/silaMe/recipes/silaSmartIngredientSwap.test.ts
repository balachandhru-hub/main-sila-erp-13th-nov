import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)));
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

const recipes = read("SilaRecipes.tsx");
const catalog = read("SilaRecipeCatalogGrid.tsx");
const detail = read("SilaRecipeDetailView.tsx");
const drawer = read("swap/SilaSmartIngredientSwap.tsx");
const api = readFileSync(join(root, "../../../api/silaMe/silaIngredientSwapApi.ts"), "utf8");
const canvas = read("SilaRecipeCanvas.tsx");
const subDetail = readFileSync(join(root, "../substitutions/SilaSubstitutionDetailView.tsx"), "utf8");

assert.match(catalog, /ArrowLeftRight/);
assert.match(catalog, /recipe-card-swap-ingredient|RECIPE_CARD_SWAP_ICON|onSwap/);
assert.match(detail, /ingredient-row-swap/);
assert.match(detail, /SilaSmartIngredientSwap/);
assert.match(recipes, /Bulk Ingredient Swap/);
assert.match(recipes, /Substitution Rules/);
assert.match(recipes, /Swap History/);
assert.match(recipes, /Ingredient Intelligence/);
assert.match(drawer, /Smart Ingredient Swap/);
assert.match(drawer, /Swap & submit for approval/);
assert.match(drawer, /TEMPORARY/);
assert.match(drawer, /LOCATION/);
assert.match(drawer, /PERMANENT/);
assert.match(api, /\$\{root\}\/apply/);
assert.match(api, /\$\{root\}\/recommend/);
assert.match(api, /\$\{root\}\/bulk/);
assert.match(api, /confirmProactiveSwap/);
assert.match(api, /\/api\/v1\/buyer\/sila\/ingredient-swap/);
assert.match(canvas, /recipe-canvas-swap|ArrowLeftRight/);
assert.match(subDetail, /Yes, Swap & Submit for Approval/);

console.log("silaSmartIngredientSwap.test.ts: ok");
