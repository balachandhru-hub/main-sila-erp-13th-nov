import assert from "node:assert/strict";
import { estimateNutritionFromPayload, scoreAllergyFactor } from "./recipeNutritionEstimate";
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
      normalized_uom: "kg",
      uom_resolved: true,
      quantity_basis: "RAW",
      raw_quantity: 1.5,
      edible_quantity: 1.5,
      yield_percent: 100,
      yield_source: "CHEF_CONFIRMED",
      prep_loss_percent: 0,
      cook_loss_percent: 0,
      scaling_method: "LINEAR",
      chef_scaling_factor: null,
      optional_indicator: false,
      preparation_notes: "",
      suggested_alternatives: [],
      material_mapping_status: "PENDING_MATERIAL_MAPPING",
      material_reference: null,
      provenance: "AI_GENERATED",
      locked: false,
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
assert.ok(est.sugar_g >= 1);
assert.ok(est.sodium_mg >= 40);
assert.match(est.nutrition_benefits, /protein|lighter|Balanced/i);
assert.equal(est.nutrition_status, "AI_ESTIMATED");
assert.equal(est.allergy_factor, "NONE");

const peanut = scoreAllergyFactor(["Peanuts", "Dairy"]);
assert.equal(peanut.allergy_factor, "HIGH");
assert.match(peanut.allergy_factor_label, /High/i);

const dairy = scoreAllergyFactor(["Dairy"]);
assert.equal(dairy.allergy_factor, "MEDIUM");

console.log("recipeNutritionEstimate.test.ts passed");
