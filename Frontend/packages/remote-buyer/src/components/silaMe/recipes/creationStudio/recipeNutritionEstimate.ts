import type { CulinaryStructuredRecipePayload } from "../../../../api/silaMe/silaCulinaryRecipesApi";

export type AllergyFactor = "NONE" | "LOW" | "MEDIUM" | "HIGH";

export interface NutritionEstimate {
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  sodium_mg: number;
  allergy_factor: AllergyFactor;
  allergy_factor_label: string;
  allergy_notes: string;
  nutrition_benefits: string;
  nutrition_status: string;
}

const HIGH_ALLERGENS = /peanut|tree\s*nut|nut|shellfish|shrimp|prawn|crab|lobster|sesame|mustard/i;
const MEDIUM_ALLERGENS = /dairy|milk|lactose|gluten|wheat|egg|soy|soya|fish|celery|sulphite|sulfite/i;

/** Score allergy risk from declared allergens / ingredient text for service tags. */
export function scoreAllergyFactor(
  allergens: string[],
  ingredientText = "",
): Pick<NutritionEstimate, "allergy_factor" | "allergy_factor_label" | "allergy_notes"> {
  const joined = [...allergens, ingredientText].join(" ");
  if (!allergens.length && !HIGH_ALLERGENS.test(ingredientText) && !MEDIUM_ALLERGENS.test(ingredientText)) {
    return {
      allergy_factor: "NONE",
      allergy_factor_label: "None flagged",
      allergy_notes: "No major allergens declared — still verify with the chef before service.",
    };
  }
  if (HIGH_ALLERGENS.test(joined) || allergens.length >= 3) {
    return {
      allergy_factor: "HIGH",
      allergy_factor_label: "High allergy factor",
      allergy_notes:
        "Contains high-risk allergens. Segregate utensils, label clearly, and brief service staff before plating.",
    };
  }
  if (MEDIUM_ALLERGENS.test(joined) || allergens.length >= 1) {
    return {
      allergy_factor: "MEDIUM",
      allergy_factor_label: "Medium allergy factor",
      allergy_notes:
        "Contains common allergens. Confirm guest restrictions and avoid cross-contact during prep and service.",
    };
  }
  return {
    allergy_factor: "LOW",
    allergy_factor_label: "Low allergy factor",
    allergy_notes: "Limited allergen exposure declared. Re-check recipe changes and supplier labels.",
  };
}

/** Rough per-portion nutrition for printable dish tags when lab data is unavailable. */
export function estimateNutritionFromPayload(payload: CulinaryStructuredRecipePayload): NutritionEstimate {
  const serving = Math.max(40, Number(payload.header.serving_size) || 180);
  const method = (payload.header.cooking_method || "").toLowerCase();
  const category = (payload.header.category || "").toLowerCase();
  const cuisine = (payload.header.cuisine || "").toLowerCase();
  const ingredients = payload.ingredients ?? [];
  const dietary = payload.header.dietary_tags ?? [];
  const allergens = payload.header.potential_allergens ?? [];
  const ingredientText = ingredients.map((i) => i.description).join(" ");

  let kcalPer100 = 145;
  if (/fry|deep.?fry|tempura|crispy/.test(method) || /fried/.test(category)) kcalPer100 = 230;
  else if (/grill|roast|bake|charcoal|broil/.test(method)) kcalPer100 = 165;
  else if (/steam|poach|boil|sous.?vide/.test(method)) kcalPer100 = 105;
  else if (/dessert|sweet|pastry|cake/.test(category)) kcalPer100 = 280;
  else if (/salad|soup|broth/.test(category)) kcalPer100 = 85;

  const proteinHeavy = ingredients.filter((i) =>
    /chicken|beef|lamb|fish|shrimp|prawn|egg|paneer|tofu|cheese|dal|lentil|bean/i.test(i.description),
  ).length;
  const carbHeavy = ingredients.filter((i) =>
    /rice|pasta|noodle|potato|bread|flour|sugar|honey|mango|fruit/i.test(i.description),
  ).length;
  const fatHeavy = ingredients.filter((i) =>
    /butter|cream|oil|ghee|cheese|coconut|mayo|avocado/i.test(i.description),
  ).length;
  const sweetHeavy = ingredients.filter((i) =>
    /sugar|honey|syrup|dessert|chocolate|cream|fruit|mango/i.test(i.description),
  ).length;
  const saltyHeavy = ingredients.filter((i) =>
    /salt|soy|soya|cheese|cured|bacon|broth|stock|olives|pickle/i.test(i.description),
  ).length;

  kcalPer100 += proteinHeavy * 4 + carbHeavy * 6 + fatHeavy * 10;
  const factor = serving / 100;
  const calories = Math.round(kcalPer100 * factor);
  const protein = Math.max(2, Math.round(serving * (0.08 + proteinHeavy * 0.015)));
  const carbs = Math.max(2, Math.round(serving * (0.06 + carbHeavy * 0.02)));
  const fat = Math.max(1, Math.round(serving * (0.04 + fatHeavy * 0.015)));
  const fiber = Math.max(1, Math.round(serving * 0.012 + (dietary.some((d) => /veg|plant/i.test(d)) ? 2 : 0)));
  const sugar = Math.max(1, Math.round(serving * (0.02 + sweetHeavy * 0.015) + (/dessert|sweet/.test(category) ? 8 : 0)));
  const sodium = Math.max(40, Math.round(serving * (0.35 + saltyHeavy * 0.25) + fatHeavy * 20));

  const benefits: string[] = [];
  if (proteinHeavy > 0) benefits.push("Good source of protein for satiety and muscle recovery.");
  if (/grill|roast|steam|poach|charcoal/.test(method)) {
    benefits.push("Prepared with a lighter cooking method that limits excess oil.");
  }
  if (fiber >= 4) benefits.push("Provides dietary fiber that supports digestive comfort.");
  if (dietary.some((d) => /gluten.?free/i.test(d))) benefits.push("Suitable for gluten-free menus when cross-contact is controlled.");
  if (dietary.some((d) => /vegan|vegetarian/i.test(d))) benefits.push("Plant-forward profile aligned with vegetarian dining.");
  if (/mediterranean|japanese|thai|indian/i.test(cuisine)) {
    benefits.push("Balanced spice and herb profile common in this cuisine tradition.");
  }
  if (sodium < 200) benefits.push("Moderate sodium estimate relative to typical hotel mains.");
  if (!benefits.length) {
    benefits.push("Balanced portion designed for hotel and restaurant service; verify macros with culinary QA.");
  }

  const allergy = scoreAllergyFactor(allergens, ingredientText);

  return {
    calories_kcal: calories,
    protein_g: protein,
    carbs_g: carbs,
    fat_g: fat,
    fiber_g: fiber,
    sugar_g: sugar,
    sodium_mg: sodium,
    ...allergy,
    nutrition_benefits: benefits.join(" "),
    nutrition_status: "AI_ESTIMATED",
  };
}
