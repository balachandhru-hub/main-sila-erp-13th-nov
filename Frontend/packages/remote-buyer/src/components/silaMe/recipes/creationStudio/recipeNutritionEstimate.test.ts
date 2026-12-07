import assert from "node:assert/strict";
import { estimateNutritionFromPayload } from "./recipeNutritionEstimate";
import type { CulinaryStructuredRecipePayload } from "../../../../api/silaMe/silaCulinaryRecipesApi";

const base: CulinaryStructuredRecipePayload = {
  header: {
    proposed_name: "Charcoal Grilled Chicken",
    description: "Grilled",
    cuisine: "International",
    category: "Main Course",
    recipe_type: "STANDARD_RECIPE",
    base_servings: 10,
    serving_size: 180,
    serving_uom: "G",
    batch_size: null,
    expected_yield_qty: null,
    expected_yield_uom: null,
    prep_duration_minutes: 20,
    cook_duration_minutes: 25,
    total_duration_minutes: 45,
    cooking_method: "Charcoal grill",
    difficulty: "MEDIUM",
    dietary_tags: [],
    potential_allergens: [],
    cross_contact_warnings: [],
    storage_guidance: "",
    shelf_life_suggestion: "",
    chef_verification_required: true,
    nutrition_status: "UNAVAILABLE_OR_UNVERIFIED",
  },
  ingredients: [
    {
      temp_ref: "i1",
      description: "Chicken breast",
      normalized_description: "chicken breast",
      category: "PROTEIN",
      ingredient_form: "",
      brand_preference: null,
      quantity: 1.5,
      recipe_uom: "KG",
      normalized_uom: "KG",
      uom_resolved: true,
      quantity_basis: "RAW",
      raw_quantity: 1.5,
      edible_quantity: null,
      yield_percent: null,
      preparation_notes: "",
      scaling_method: "LINEAR",
      chef_factor: null,
      locked: false,
      provenance: "AI_GENERATED",
    },
  ],
  instructions: [],
  sub_recipes: [],
  assumptions: [],
  warnings: [],
  chef_notes: "",
  visually_observed_characteristics: [],
  inferred_uncertain_items: [],
  cost_validation_note: "",
};

const est = estimateNutritionFromPayload(base);
assert.ok(est.calories_kcal > 100);
assert.ok(est.protein_g >= 2);
assert.match(est.nutrition_benefits, /protein|lighter|Balanced/i);
assert.equal(est.nutrition_status, "AI_ESTIMATED");

console.log("recipeNutritionEstimate.test.ts passed");
