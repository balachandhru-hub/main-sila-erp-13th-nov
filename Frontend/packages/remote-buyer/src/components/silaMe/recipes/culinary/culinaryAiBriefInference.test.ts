import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { inferCulinaryBriefFromPrompt } from "./culinaryAiBriefInference";

const here = dirname(fileURLToPath(import.meta.url));
const read = (name: string) => readFileSync(join(here, name), "utf8");

const butter = inferCulinaryBriefFromPrompt("Butter Chicken");
assert.equal(butter.recipeName, "Butter Chicken");
assert.equal(butter.generationMode, "DISH_NAME");
assert.equal(butter.servings, null);

const banquet = inferCulinaryBriefFromPrompt(
  "Create butter chicken for 50 guests, mildly spicy, without cashew nuts, under AED 15 per portion."
);
assert.match(banquet.recipeName.toLowerCase(), /butter chicken/);
assert.equal(banquet.servings, 50);
assert.equal(banquet.spiceLevel, "MILD");
assert.equal(banquet.targetCostPerServing, 15);
assert.ok(banquet.ingredientsToExclude.some((x) => /cashew/i.test(x)));
assert.equal(banquet.generationMode, "BUDGET");

const stock = inferCulinaryBriefFromPrompt("What can I cook with available kitchen ingredients?", {
  forceMode: "AVAILABLE_INGREDIENTS",
});
assert.equal(stock.generationMode, "AVAILABLE_INGREDIENTS");

const landing = read("CulinaryAiRecipeBuilderLanding.tsx");
assert.match(landing, /What are we cooking today\?/);
assert.match(landing, /Generate Recipe/);
assert.match(landing, /Customize My Recipe/);
assert.doesNotMatch(landing, /Mode A/);

const planner = read("CulinaryRecipePlannerWorkspace.tsx");
assert.match(planner, /AI Recipe Builder/);
assert.match(planner, /CulinaryAiRecipeBuilderLanding/);
assert.match(planner, /inferCulinaryBriefFromPrompt/);
assert.doesNotMatch(planner, /Mode A · Dish Name/);

console.log("culinaryAiBriefInference.test.ts: ok");
