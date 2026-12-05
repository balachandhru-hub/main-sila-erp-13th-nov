/**
 * Guard: Create Recipe and AI drafts share SilaRecipeCreationStudio.
 * Run: npx --yes tsx src/components/silaMe/recipes/creationStudio/recipeCreationStudioGuard.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(__dirname, rel), "utf8");

const studio = read("SilaRecipeCreationStudio.tsx");
assert.match(studio, /data-testid="recipe-creation-studio"/);
assert.match(studio, /RecipeCreationIngredientGrid/);
assert.match(studio, /Culinary Intelligence/);
assert.match(studio, /Outlet & POS Assignment/);
assert.doesNotMatch(studio, /Continue to Material Mapping/);

const grid = read("RecipeCreationIngredientGrid.tsx");
assert.match(grid, /data-testid="recipe-creation-ingredient-grid"/);
assert.match(grid, /Mapped Material/);
assert.match(grid, /AI Suggested/);
assert.doesNotMatch(grid, /ing-card/);

const planner = read("../culinary/CulinaryRecipePlannerWorkspace.tsx");
assert.match(planner, /SilaRecipeCreationStudio/);
assert.match(planner, /createCulinaryManualRecipeDraft/);
assert.match(planner, /autoCreateManualDraft/);

const recipes = read("../SilaRecipes.tsx");
assert.match(recipes, /RecipeCreationStudioEntry/);

const entry = read("RecipeCreationStudioEntry.tsx");
assert.match(entry, /autoCreateManualDraft/);
assert.match(entry, /Recipe Creation Studio/);

const api = read("../../../../api/silaMe/silaCulinaryRecipesApi.ts");
assert.match(api, /createCulinaryManualRecipeDraft/);
assert.match(api, /drafts\/manual/);

const controller = readFileSync(
  "/workspace/Backend/src/Modules/Buyer/Buyer.API/Controller/SilaCulinaryRecipesController.cs",
  "utf8",
);
assert.match(controller, /CreateManualDraft/);
assert.match(controller, /drafts\/manual/);

console.log("recipeCreationStudioGuard.test.ts: ok");
