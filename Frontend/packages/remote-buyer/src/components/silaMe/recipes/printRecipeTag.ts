import { getRecipe, getRecipePicture, type SilaRecipeDetail, type SilaRecipeListItem } from "../../../api/silaMe/silaRecipeApi";
import {
  scoreAllergyFactor,
  type NutritionEstimate,
} from "./creationStudio/recipeNutritionEstimate";

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read recipe picture."));
    reader.readAsDataURL(blob);
  });

/** Estimate nutrition for Recipe Master dishes when lab nutrition is not stored. */
export const estimateNutritionFromRecipeDetail = (detail: SilaRecipeDetail): NutritionEstimate => {
  const isBeverage = detail.productClass === "BEVERAGE" || /cocktail|spirit|juice|coffee|beverage/i.test(`${detail.categoryName || ""} ${detail.familyName || ""}`);
  const qty = Math.max(1, Number(detail.servingQty) || 1);
  const uom = (detail.servingUom || "EA").toUpperCase();
  // Rough edible weight for estimate: gram/ml as-is; EA portions default to 180g food / 200ml drink.
  const serving = /G|ML/.test(uom) ? Math.max(40, qty) : qty * (isBeverage ? 200 : 180);
  const steps = `${detail.preparationSteps || ""} ${detail.description || ""} ${detail.categoryName || ""}`.toLowerCase();
  const ingredients = detail.ingredients || [];

  let kcalPer100 = 145;
  if (isBeverage || /cocktail|spritz|mojito|highball|gin|coffee/.test(steps)) kcalPer100 = 55;
  else if (/fry|deep.?fry|tempura|crispy|churro/.test(steps)) kcalPer100 = 230;
  else if (/grill|roast|bake|charcoal|broil|tagliata|kabsa|machboos/.test(steps)) kcalPer100 = 165;
  else if (/steam|poach|boil|sous.?vide|quinoa|salad|juice/.test(steps)) kcalPer100 = 105;
  else if (/dessert|sweet|cake|fondant|kunafa|panna/.test(steps)) kcalPer100 = 280;

  const proteinHeavy = ingredients.filter((i) =>
    /chicken|beef|lamb|fish|shrimp|prawn|egg|paneer|tofu|cheese|dal|lentil|bean|wagyu|tomahawk|salmon/i.test(
      `${i.itemName || ""} ${i.itemCode || ""}`,
    ),
  ).length;
  const carbHeavy = ingredients.filter((i) =>
    /rice|pasta|noodle|potato|bread|flour|sugar|honey|coconut|fruit|quinoa/i.test(`${i.itemName || ""}`),
  ).length;
  const fatHeavy = ingredients.filter((i) =>
    /butter|cream|oil|ghee|cheese|coconut|mayo|avocado|cocoa butter/i.test(`${i.itemName || ""}`),
  ).length;

  kcalPer100 += proteinHeavy * 4 + carbHeavy * 6 + fatHeavy * 10;
  const factor = serving / 100;
  const calories = Math.round(kcalPer100 * factor);
  const protein = Math.max(2, Math.round(serving * (0.08 + proteinHeavy * 0.015)));
  const carbs = Math.max(2, Math.round(serving * (0.06 + carbHeavy * 0.02)));
  const fat = Math.max(1, Math.round(serving * (0.04 + fatHeavy * 0.015)));
  const fiber = Math.max(1, Math.round(serving * 0.012 + (detail.productClass === "FOOD" ? 1 : 0)));

  const benefits: string[] = [];
  if (proteinHeavy > 0) benefits.push("Good source of protein for satiety and muscle recovery.");
  if (/grill|roast|steam|poach|bake|charcoal/.test(steps)) {
    benefits.push("Prepared with a lighter cooking method that limits excess oil.");
  }
  if (detail.productClass === "BEVERAGE" && kcalPer100 <= 90) {
    benefits.push("Lighter beverage profile relative to rich dessert or fried dishes.");
  }
  if ((detail.trimLossPercent || 0) + (detail.cookingLossPercent || 0) > 0) {
    benefits.push("Yield factors are tracked so portion quality stays consistent across outlets.");
  }
  if (!benefits.length) {
    benefits.push("Balanced hospitality portion designed for hotel and restaurant service; verify macros with culinary QA.");
  }

  const sugar = Math.max(1, Math.round(serving * (0.02 + carbHeavy * 0.01) + (kcalPer100 >= 250 ? 8 : 0)));
  const sodium = Math.max(40, Math.round(serving * (0.35 + fatHeavy * 0.2)));
  const allergy = scoreAllergyFactor(
    [],
    ingredients.map((i) => `${i.itemName || ""} ${i.itemCode || ""}`).join(" "),
  );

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
};

const ingredientLines = (detail: SilaRecipeDetail): string[] =>
  (detail.ingredients || []).map((line) => {
    const label = line.itemName || line.itemCode || "Ingredient";
    const qty = line.quantity != null ? `${line.quantity}` : "";
    const uom = line.uom || "";
    return `${label}${qty ? ` — ${qty} ${uom}`.trim() : ""}`;
  });

export type RecipeTagExtras = {
  allergens?: string[];
  dietaryTags?: string[];
  crossContact?: string[];
};

export const buildRecipeTagHtml = (
  detail: SilaRecipeDetail,
  nutrition: NutritionEstimate,
  pictureDataUrl?: string | null,
  extras?: RecipeTagExtras | null,
): string => {
  const name = escapeHtml(detail.name || "Recipe");
  const about = escapeHtml(
    (detail.description || "").trim() ||
      "Culinary recipe prepared to SILA hospitality standards for outlet service.",
  );
  const meta = escapeHtml(
    [detail.productClass, detail.categoryName || detail.category, detail.familyName, detail.itemMode]
      .filter(Boolean)
      .join(" · ") || "Culinary",
  );
  const serving = escapeHtml(
    `${detail.servingQty || 1} ${detail.servingUom || "EA"}`.trim() +
      (detail.sellingUom ? ` · sells as ${detail.sellingUom}` : ""),
  );
  const benefits = escapeHtml(nutrition.nutrition_benefits);
  const allergens = (extras?.allergens || []).map(escapeHtml).filter(Boolean);
  const dietary = (extras?.dietaryTags || []).map(escapeHtml).filter(Boolean);
  const crossContact = (extras?.crossContact || []).map(escapeHtml).filter(Boolean);
  const ingredients = ingredientLines(detail)
    .map((line) => `<li>${escapeHtml(line)}</li>`)
    .join("");
  const qualityNotes: string[] = [];
  if (detail.readiness?.costComplete) qualityNotes.push("Cost complete");
  if (detail.readiness?.ready) qualityNotes.push("Ready for service");
  if (detail.status) qualityNotes.push(`Status ${detail.status}`);
  if ((detail.trimLossPercent || 0) > 0) qualityNotes.push(`Trim loss ${detail.trimLossPercent}%`);
  if ((detail.cookingLossPercent || 0) > 0) qualityNotes.push(`Cooking loss ${detail.cookingLossPercent}%`);
  const quality = escapeHtml(qualityNotes.join(" · ") || "Quality checks tracked in Recipe Studio");
  const factorClass = `factor-${escapeHtml(nutrition.allergy_factor || "NONE")}`;

  return `<!doctype html><html><head><meta charset="utf-8" /><title>${name} — recipe tag</title>
<style>
  @page { size: A5 portrait; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; color: #0f2744; margin: 0; background: #fff; }
  .tag { border: 2px solid #0f2744; padding: 16px 18px; border-radius: 8px; max-width: 520px; margin: 0 auto; }
  .brand { font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: #0b6bcb; font-weight: 700; margin-bottom: 8px; }
  .cover { width: 100%; max-height: 200px; object-fit: cover; border-radius: 6px; margin-bottom: 12px; border: 1px solid #d7e6f5; }
  h1 { font-size: 24px; margin: 0 0 6px; letter-spacing: -0.02em; }
  .meta { font-size: 11px; color: #5b6b7c; margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.06em; }
  .serving { font-size: 12px; color: #5b6b7c; margin-bottom: 10px; }
  .cals { font-size: 30px; font-weight: 700; margin: 4px 0; }
  .macros { display: flex; flex-wrap: wrap; gap: 8px; font-size: 12px; margin-bottom: 12px; }
  .macros span { border: 1px solid #cfe3f7; padding: 5px 9px; border-radius: 999px; background: #f5faff; }
  .factor { display: inline-flex; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; margin: 4px 0 10px; font-family: system-ui, sans-serif; }
  .factor-NONE { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
  .factor-LOW { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
  .factor-MEDIUM { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
  .factor-HIGH { background: #fff1f2; color: #be123c; border: 1px solid #fecdd3; }
  .section { font-size: 13px; margin-top: 10px; line-height: 1.45; }
  .section strong { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: 0.07em; color: #5b6b7c; margin-bottom: 3px; font-family: system-ui, sans-serif; }
  .allergen { color: #9f1239; font-weight: 700; }
  .chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 2px; }
  .chips em { font-style: normal; border: 1px solid #d5e6f5; border-radius: 999px; padding: 2px 8px; font-size: 10px; font-family: system-ui, sans-serif; }
  ul { margin: 4px 0 0; padding-left: 18px; }
  li { margin: 2px 0; }
  .foot { margin-top: 14px; font-size: 9px; color: #8a9aab; border-top: 1px solid #e5eef7; padding-top: 8px; font-family: system-ui, sans-serif; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style></head><body>
  <div class="tag">
    <div class="brand">SILA · Recipe Tag</div>
    ${pictureDataUrl ? `<img class="cover" src="${pictureDataUrl}" alt="" />` : ""}
    <h1>${name}</h1>
    <div class="meta">${meta}</div>
    <div class="serving">${serving}</div>
    <div class="cals">${Math.round(nutrition.calories_kcal)} kcal / portion</div>
    <div class="macros">
      <span>Protein ${nutrition.protein_g}g</span>
      <span>Carbs ${nutrition.carbs_g}g</span>
      <span>Fat ${nutrition.fat_g}g</span>
      <span>Fiber ${nutrition.fiber_g}g</span>
      <span>Sugar ${nutrition.sugar_g}g</span>
      <span>Sodium ${nutrition.sodium_mg}mg</span>
    </div>
    <div class="factor ${factorClass}">Allergy factor · ${escapeHtml(nutrition.allergy_factor_label)}</div>
    <div class="section"><strong>Allergens</strong>${
      allergens.length ? `<span class="allergen">${allergens.join(" · ")}</span>` : "None flagged — verify before service"
    }</div>
    <div class="section"><strong>Allergy factor &amp; service note</strong>${escapeHtml(nutrition.allergy_notes)}</div>
    ${
      crossContact.length
        ? `<div class="section"><strong>Cross-contact</strong><span class="allergen">${crossContact.join(" · ")}</span></div>`
        : ""
    }
    ${
      dietary.length
        ? `<div class="section"><strong>Dietary tags</strong><div class="chips">${dietary
            .map((tag) => `<em>${tag}</em>`)
            .join("")}</div></div>`
        : ""
    }
    <div class="section"><strong>About the recipe</strong>${about}</div>
    <div class="section"><strong>Health benefits</strong>${benefits}</div>
    <div class="section"><strong>Quality</strong>${quality}</div>
    <div class="section"><strong>Ingredients</strong>${
      ingredients ? `<ul>${ingredients}</ul>` : "No ingredients listed."
    }</div>
    <div class="foot">SILA Recipe Studio · printable dish tag · estimated nutrition (not a lab certificate) · ${escapeHtml(
      nutrition.nutrition_status,
    )}</div>
  </div>
</body></html>`;
};

export type StudioNutritionTagArgs = {
  detail?: SilaRecipeDetail | null;
  name: string;
  description?: string | null;
  productClass?: string | null;
  categoryName?: string | null;
  familyName?: string | null;
  itemMode?: string | null;
  servingQty?: number | null;
  servingUom?: string | null;
  sellingUom?: string | null;
  preparationSteps?: string | null;
  trimLossPercent?: number | null;
  cookingLossPercent?: number | null;
  ingredients?: Array<{ itemName?: string | null; itemCode?: string | null; quantity?: number | null; uom?: string | null }>;
  pictureDataUrl?: string | null;
  status?: string | null;
};

export const buildStudioTagDetail = (args: StudioNutritionTagArgs): SilaRecipeDetail => {
  if (args.detail?.id) return args.detail;
  return {
    id: "studio-draft",
    recipeCode: "DRAFT",
    name: args.name || "New Recipe",
    description: args.description || "",
    productClass: args.productClass || "FOOD",
    categoryName: args.categoryName || null,
    category: args.categoryName || null,
    familyName: args.familyName || null,
    itemMode: (args.itemMode || "RECIPE") as SilaRecipeDetail["itemMode"],
    servingQty: Number(args.servingQty) || 1,
    servingUom: args.servingUom || "EA",
    sellingUom: args.sellingUom || "EA",
    preparationSteps: args.preparationSteps || "",
    trimLossPercent: args.trimLossPercent ?? 0,
    cookingLossPercent: args.cookingLossPercent ?? 0,
    status: args.status || "DRAFT",
    version: 1,
    activeVersion: 0,
    viewVersion: 1,
    viewStatus: args.status || "DRAFT",
    versions: [{ version: 1, status: args.status || "DRAFT" }],
    readiness: { status: "NOT_READY", issues: [], costComplete: false, ready: false },
    canDecide: false,
    ingredients: (args.ingredients || []).map((line, index) => ({
      id: `tmp-${index}`,
      lineNo: index + 1,
      materialId: null,
      subRecipeId: null,
      itemCode: line.itemCode || null,
      itemName: line.itemName || "Ingredient",
      quantity: Number(line.quantity) || 0,
      uom: line.uom || "EA",
      unitCost: null,
      lineCost: null,
      priceStatus: "MISSING",
    })),
    outletPrices: [],
    approvalSteps: [],
    history: [],
    hasPicture: Boolean(args.pictureDataUrl),
  } as unknown as SilaRecipeDetail;
};

export const openRecipeTagPrintWindow = (html: string, title: string): void => {
  // Do not use noopener — Chrome returns null and we cannot write the tag HTML.
  const win = window.open("", "_blank", "width=640,height=900");
  if (!win) {
    throw new Error("Pop-up blocked. Allow pop-ups to print the recipe tag.");
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.document.title = `${title} — recipe tag`;
  win.focus();
  // Allow images to paint before the print dialog / Save as PDF.
  window.setTimeout(() => {
    try {
      win.print();
    } catch {
      // User can still use browser Print / Save as PDF from the opened tab.
    }
  }, 250);
};

export const printRecipeTag = async (
  detail: SilaRecipeDetail,
  options?: { pictureDataUrl?: string | null },
): Promise<void> => {
  let pictureDataUrl = options?.pictureDataUrl ?? null;
  if (!pictureDataUrl && detail.hasPicture !== false) {
    try {
      const blob = await getRecipePicture(detail.id, false);
      pictureDataUrl = await blobToDataUrl(blob);
    } catch {
      pictureDataUrl = null;
    }
  }
  const nutrition = estimateNutritionFromRecipeDetail(detail);
  openRecipeTagPrintWindow(buildRecipeTagHtml(detail, nutrition, pictureDataUrl), detail.name || "Recipe");
};

/** Catalog / quick-view helper: load detail then print/PDF the recipe tag. */
export const printRecipeTagForRow = async (row: SilaRecipeListItem): Promise<void> => {
  const detail = await getRecipe(row.id);
  await printRecipeTag(detail);
};

/** Studio Create/Edit helper: print a rich nutrition tag from the in-progress form (or saved detail). */
export const printStudioNutritionTag = async (
  args: StudioNutritionTagArgs,
  nutritionOverride?: NutritionEstimate | null,
  extras?: RecipeTagExtras | null,
): Promise<void> => {
  let pictureDataUrl = args.pictureDataUrl ?? null;
  const detail = buildStudioTagDetail(args);
  if (!pictureDataUrl && detail.id && detail.id !== "studio-draft" && detail.hasPicture !== false) {
    try {
      const blob = await getRecipePicture(detail.id, false);
      pictureDataUrl = await blobToDataUrl(blob);
    } catch {
      pictureDataUrl = null;
    }
  }
  const nutrition = nutritionOverride || estimateNutritionFromRecipeDetail(detail);
  openRecipeTagPrintWindow(
    buildRecipeTagHtml(detail, nutrition, pictureDataUrl, extras),
    detail.name || "Recipe",
  );
};
