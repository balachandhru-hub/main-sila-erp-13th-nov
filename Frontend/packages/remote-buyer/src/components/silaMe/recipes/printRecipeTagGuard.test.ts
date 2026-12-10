/**
 * Guard: Recipe Master exposes Print Recipe Tag (PDF) with picture, about, benefits, nutrition, ingredients.
 * Run: npx --yes tsx src/components/silaMe/recipes/printRecipeTagGuard.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

const util = read("printRecipeTag.ts");
assert.match(util, /buildRecipeTagHtml/);
assert.match(util, /estimateNutritionFromRecipeDetail/);
assert.match(util, /Health benefits/);
assert.match(util, /About the recipe/);
assert.match(util, /Ingredients/);
assert.match(util, /printRecipeTagForRow/);
assert.match(util, /printStudioNutritionTag/);
assert.match(util, /kcal/);

const proto = read("SilaRecipeStudioProto.tsx");
assert.match(proto, /recipe-card-print-tag/);
assert.match(proto, /onPrintTag/);
assert.match(proto, /Printer/);

const recipes = read("SilaRecipes.tsx");
assert.match(recipes, /printRecipeTagForRow/);
assert.match(recipes, /onPrintTag/);

const detail = read("SilaRecipeDetailView.tsx");
assert.match(detail, /recipe-detail-print-tag/);
assert.match(detail, /printRecipeTag/);

const presentation = read("SilaRecipeStudioPresentation.tsx");
assert.match(presentation, /RecipeNutritionTagEditor/);
assert.match(presentation, /onNutritionTag/);
assert.match(presentation, /nutritionTagOpen/);

const editor = read("RecipeNutritionTagEditor.tsx");
assert.match(editor, /recipe-nutrition-tag-editor/);
assert.match(editor, /nutrition-tag-live-preview/);
assert.match(editor, /Edit mode/);
assert.match(editor, /Live print preview/);
assert.match(editor, /openRecipeTagPrintWindow/);

const picture = read("SilaRecipePicture.tsx");
assert.match(picture, /recipe-picture-nutrition-tag/);

console.log("printRecipeTagGuard.test.ts: ok");
