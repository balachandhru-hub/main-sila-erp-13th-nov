/**
 * Guard: Create Recipe / AI Builder / Smart Swap can include batch/sub-recipes.
 * Run: npx --yes tsx src/components/silaMe/recipes/subRecipeIncludeGuard.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

const builder = read("recipeBuilderState.ts");
assert.match(builder, /export const subRecipeLine/);
assert.match(builder, /export const replaceWithSubRecipeOnLine/);

const library = read("SilaRecipeMaterialLibrary.tsx");
assert.match(library, /Batch \/ Sub-recipes/);
assert.match(library, /onAddSubRecipe/);
assert.match(library, /recipe-catalog-tab-\$\{id\}/);
assert.match(library, /subrecipes/);
assert.match(library, /Include sub-recipe/);

const presentation = read("SilaRecipeStudioPresentation.tsx");
assert.match(presentation, /addSubRecipe/);
assert.match(presentation, /replaceLineWithSubRecipe/);
assert.match(presentation, /onAddSubRecipe=\{addSubRecipe\}/);
assert.match(presentation, /allowSubRecipes=\{itemMode !== "DIRECT"\}/);

const canvas = read("SilaRecipeCanvas.tsx");
assert.match(canvas, /application\/x-sila-sub-recipe/);
assert.match(canvas, /onAddSubRecipe/);

const classic = read("creationStudio/ClassicCreationIngredientsPage.tsx");
assert.match(classic, /onAddSubRecipe/);
assert.match(classic, /linkedSubRecipes/);

const picker = read("creationStudio/LinkedSubRecipePicker.tsx");
assert.match(picker, /linked-sub-recipe-picker/);
assert.match(picker, /Include batch \/ sub-recipe/);

const planner = read("culinary/CulinaryRecipePlannerWorkspace.tsx");
assert.match(planner, /handleAddCatalogSubRecipe/);
assert.match(planner, /LinkedSubRecipePicker/);
assert.match(planner, /existing_recipe_reference/);

const swap = read("swap/SilaSmartIngredientSwap.tsx");
assert.match(swap, /Batch \/ Sub-recipe/);
assert.match(swap, /applySubRecipeSwap/);
assert.match(swap, /swap-pick-subrecipe/);

const apply = read("swap/applySubRecipeSwap.ts");
assert.match(apply, /subRecipeId: args.replacement.id/);
assert.match(apply, /createRecipeRevision/);

console.log("subRecipeIncludeGuard.test.ts: ok");
