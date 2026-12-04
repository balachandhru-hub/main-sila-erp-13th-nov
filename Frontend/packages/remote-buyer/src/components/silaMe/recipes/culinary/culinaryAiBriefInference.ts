import type { CulinaryGenerationMode } from "../../../../api/silaMe/silaCulinaryRecipesApi";

export interface InferredCulinaryBrief {
  recipeName: string;
  additionalInstructions: string;
  servings: number | null;
  targetCostPerServing: number | null;
  spiceLevel: "MILD" | "MEDIUM" | "SPICY" | "NONE" | null;
  dietaryPreferences: string[];
  ingredientsToExclude: string[];
  allergensToAvoid: string[];
  generationMode: CulinaryGenerationMode;
}

const numberWords: Record<string, number> = {
  one: 1,
  two: 2,
  five: 5,
  ten: 10,
  twenty: 20,
  fifty: 50,
  hundred: 100,
};

/** Deterministic NL brief extraction — no LLM call. */
export function inferCulinaryBriefFromPrompt(
  prompt: string,
  options?: { forceMode?: CulinaryGenerationMode }
): InferredCulinaryBrief {
  const raw = prompt.trim().replace(/\s+/g, " ");
  const lower = raw.toLowerCase();

  let generationMode: CulinaryGenerationMode = options?.forceMode ?? "DISH_NAME";
  if (!options?.forceMode) {
    if (/under aed|budget|cheaper|cost below|food cost/i.test(raw)) generationMode = "BUDGET";
    if (/available.*(stock|ingredient)|using ingredients available|what can i cook/i.test(raw)) {
      generationMode = "AVAILABLE_INGREDIENTS";
    }
  }

  let servings: number | null = null;
  const guestMatch = raw.match(/\b(?:for|serves?|portions?\s*(?:of|for)?)\s+(\d{1,4})\b/i)
    || raw.match(/\b(\d{1,4})\s+(?:guests?|portions?|covers?|pax)\b/i);
  if (guestMatch) servings = Math.max(1, Number(guestMatch[1]));
  if (servings == null) {
    for (const [word, value] of Object.entries(numberWords)) {
      if (new RegExp(`\\b${word}\\s+(?:guests?|portions?|covers?)\\b`, "i").test(raw)) {
        servings = value;
        break;
      }
    }
  }

  let targetCostPerServing: number | null = null;
  const costMatch = raw.match(/(?:under|below|less than|max(?:imum)?)\s*(?:AED|aed|\$)?\s*(\d+(?:\.\d+)?)\s*(?:per\s*(?:portion|serving|cover))?/i)
    || raw.match(/(?:AED|aed)\s*(\d+(?:\.\d+)?)\s*(?:per\s*(?:portion|serving|cover))/i);
  if (costMatch) targetCostPerServing = Number(costMatch[1]);

  let spiceLevel: InferredCulinaryBrief["spiceLevel"] = null;
  if (/mild(?:ly)?\s*spic|not spicy|low spice/i.test(raw)) spiceLevel = "MILD";
  else if (/extra spicy|very spicy|hot spice/i.test(raw)) spiceLevel = "SPICY";
  else if (/\bspicy\b/i.test(raw)) spiceLevel = "SPICY";
  else if (/no spice|without spice/i.test(raw)) spiceLevel = "NONE";

  const dietaryPreferences: string[] = [];
  if (/\bvegetarian\b/i.test(raw)) dietaryPreferences.push("Vegetarian");
  if (/\bvegan\b/i.test(raw)) dietaryPreferences.push("Vegan");
  if (/\bhalal\b/i.test(raw)) dietaryPreferences.push("Halal");
  if (/gluten[-\s]?free/i.test(raw)) dietaryPreferences.push("Gluten-free");
  if (/\bhealthy\b/i.test(raw)) dietaryPreferences.push("Healthy");

  const ingredientsToExclude: string[] = [];
  const allergensToAvoid: string[] = [];
  const withoutMatches = [...raw.matchAll(/(?:without|no|exclude|avoid)\s+([a-zA-Z][a-zA-Z\s-]{1,40}?)(?:\.|,|$| and )/gi)];
  for (const match of withoutMatches) {
    const item = match[1].trim().replace(/\s+/g, " ");
    if (!item || /spice|garlic flavor/i.test(item)) continue;
    ingredientsToExclude.push(item);
    if (/peanut|shellfish|gluten|dairy|nut|egg|soy|sesame|cashew/i.test(item)) {
      allergensToAvoid.push(item);
    }
  }

  // Prefer a concise dish title when the prompt is instructional.
  let recipeName = raw;
  const createMatch = raw.match(/^(?:create|make|prepare|generate|cook)\s+(?:a|an|the)?\s*(.+)$/i);
  if (createMatch) recipeName = createMatch[1].trim();
  recipeName = recipeName
    .replace(/\bfor\s+\d+\s+(?:guests?|portions?|covers?|pax)\b/gi, "")
    .replace(/\b(?:mildly spicy|without[^.]+|under AED[^.]+)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (recipeName.length > 80) recipeName = recipeName.slice(0, 80).trim();
  if (!recipeName) recipeName = raw.slice(0, 80);

  return {
    recipeName,
    additionalInstructions: raw,
    servings,
    targetCostPerServing,
    spiceLevel,
    dietaryPreferences,
    ingredientsToExclude,
    allergensToAvoid,
    generationMode,
  };
}
