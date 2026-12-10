/**
 * Guard: AI Recipe Builder uses SilaRecipeCreationStudio (Culinary Intelligence aside; no AI Intelligence tab).
 * Create Recipe (/sila-recipes/new) uses classic Recipe Studio workspace only.
 * Run: npx --yes tsx src/components/silaMe/recipes/creationStudio/recipeCreationStudioGuard.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(__dirname, rel), "utf8");

const nutritionPanel = read("RecipeCreationNutritionPanel.tsx");
assert.match(nutritionPanel, /recipe-dish-tag-preview/);
assert.match(nutritionPanel, /Allergy factor/);
assert.match(nutritionPanel, /Health benefits/);
assert.match(nutritionPanel, /Potential allergens/);
assert.match(nutritionPanel, /nutrition-allergy-factor/);
assert.match(nutritionPanel, /Sodium/);
assert.match(nutritionPanel, /Sugar/);

const nutritionEstimate = read("recipeNutritionEstimate.ts");
assert.match(nutritionEstimate, /scoreAllergyFactor/);
assert.match(nutritionEstimate, /allergy_factor/);
assert.match(nutritionEstimate, /sodium_mg/);

const studio = read("SilaRecipeCreationStudio.tsx");
assert.match(studio, /data-testid="recipe-creation-studio"/);
assert.match(studio, /RecipeCreationIngredientGrid/);
assert.match(studio, /Culinary Intelligence/);
assert.match(studio, /Intelligent Culinary Workspace/);
assert.match(studio, /AI Match All/);
assert.match(studio, /Resolve Issues/);
assert.match(studio, /Outlet & POS Assignment/);
assert.match(studio, /recipe-creation-outlet-add/);
assert.match(studio, /recipe-creation-outlet-property/);
assert.match(studio, /recipe-creation-outlet-active/);
assert.match(studio, /Search outlet code or name/);
assert.match(studio, /outletPropertyFilter/);
assert.doesNotMatch(studio, /rcs-outlet-chip/);
assert.doesNotMatch(studio, /Flagship Hotel/);
assert.match(studio, /MaterialResolutionDrawer/);
assert.doesNotMatch(studio, /Continue to Material Mapping/);
assert.doesNotMatch(studio, /AI Mode:\s*GEMINI/);
assert.match(studio, /Nutrition & Allergens/);
assert.doesNotMatch(studio, /label: "AI Intelligence"/);
assert.match(studio, /recipe-creation-intelligence/);

const grid = read("RecipeCreationIngredientGrid.tsx");
assert.match(grid, /data-testid="recipe-creation-ingredient-grid"/);
assert.match(grid, /Ingredient \/ Mapped Material/);
assert.match(grid, /Find Material/);
assert.doesNotMatch(grid, /ing-card/);
assert.match(grid, /Request New Material/);
assert.match(grid, /rcs-more__menu/);

const labels = read("recipeCreationLabels.ts");
assert.match(labels, /displayDraftStatus/);
assert.match(labels, /Review Required/);
assert.match(labels, /Proportional Scaling/);
assert.match(labels, /AI Suggested/);

const ops = read("../culinary/CulinaryAiBuilderOps.tsx");
assert.match(ops, /needsAutomaticMatch/);
assert.match(ops, /bulkAcceptExactMappings/);
assert.match(ops, /matchAll/);

const planner = read("../culinary/CulinaryRecipePlannerWorkspace.tsx");
assert.match(planner, /SilaRecipeCreationStudio/);
assert.match(planner, /createCulinaryManualRecipeDraft/);
assert.match(planner, /autoCreateManualDraft/);
assert.match(planner, /forceMatch:\s*true/);
assert.match(planner, /confirmMaterialMapping/);
assert.match(planner, /RecentRecipeDraftsAside/);
assert.match(planner, /deleteCulinaryRecipeDraft/);
assert.match(planner, /handleDeleteDraft/);

const recentAside = read("../culinary/RecentRecipeDraftsAside.tsx");
assert.match(recentAside, /Recent recipe drafts/);
assert.match(recentAside, /Delete this draft/);
assert.match(recentAside, /defaultMinimized = true/);
assert.match(recentAside, /is-minimized/);
assert.match(recentAside, /Expand recent drafts|Minimize recent drafts/);

const recentCss = read("../culinary/RecentRecipeDraftsAside.css");
assert.match(recentCss, /arb-with-drafts > \.rrd-aside/);
assert.match(recentCss, /margin-top:\s*10\.5rem/);

const recipes = read("../SilaRecipes.tsx");
assert.match(recipes, /SilaRecipeWorkspaceShell/);
assert.match(recipes, /new-recipe-shell/);
assert.match(recipes, /mode="new"/);
assert.doesNotMatch(recipes, /RecipeCreationStudioEntry/);
assert.match(recipes, /silaRecipeCulinaryPath\("ai-planner"\)/);

const presentation = read("../SilaRecipeStudioPresentation.tsx");
assert.match(presentation, /RecipeNutritionTagEditor/);
assert.match(presentation, /onNutritionTag/);
assert.match(presentation, /nutritionTagOpen/);

const picture = read("../SilaRecipePicture.tsx");
assert.match(picture, /recipe-picture-nutrition-tag/);
assert.match(picture, /Nutrition & allergens tag/);

const entry = read("RecipeCreationStudioEntry.tsx");
assert.match(entry, /autoCreateManualDraft/);
assert.match(entry, /Recipe Creation Studio/);
assert.match(entry, /resolveSilaRecipeBackPath/);
assert.doesNotMatch(entry, /window\.history/);

const focusBack = read("../culinary/SilaRecipeStudio2Workspaces.tsx");
assert.match(focusBack, /resolveSilaRecipeBackPath/);
assert.doesNotMatch(focusBack, /navigate\(\s*-1\s*\)/);

const api = read("../../../../api/silaMe/silaCulinaryRecipesApi.ts");
assert.match(api, /createCulinaryManualRecipeDraft/);
assert.match(api, /drafts\/manual/);

const controller = readFileSync(
  "/workspace/Backend/src/Modules/Buyer/Buyer.API/Controller/SilaCulinaryRecipesController.cs",
  "utf8",
);
assert.match(controller, /CreateManualDraft/);
assert.match(controller, /drafts\/manual/);
assert.match(controller, /DeleteCulinaryRecipeDraft/);
assert.match(controller, /HttpDelete/);

const materialService = readFileSync(
  "/workspace/Backend/src/Modules/Buyer/Buyer.Application/Features/Shared/SilaCulinaryMaterialService.cs",
  "utf8",
);
assert.match(materialService, /ExpandCulinarySearchQueries/);
assert.match(materialService, /heavy whipping cream/);
assert.match(materialService, /cilantro/);

console.log("recipeCreationStudioGuard.test.ts: ok");
