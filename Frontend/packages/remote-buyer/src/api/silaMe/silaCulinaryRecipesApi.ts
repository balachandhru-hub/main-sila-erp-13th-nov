import axiosInstance from "../axiosInstance";
import { readError } from "../readError";
import { buildCulinaryDishCoverIllustration } from "./culinaryDishCoverIllustration";
import {
  isDishPhotoTitleRelevant,
  scoreDishPhotoTitle,
  significantDishTokens,
} from "../../components/silaMe/recipes/creationStudio/dishPhotoRelevance";
import { suggestDishNamesLocal } from "./culinaryDishNameSuggestLocal";

const BASE = "/api/v1/buyer/sila/culinary-recipes";

export type CulinaryGenerationMode =
  | "DISH_NAME"
  | "DETAILED_INSTRUCTIONS"
  | "EXISTING_RECIPE"
  | "AVAILABLE_INGREDIENTS"
  | "DOCUMENT"
  | "DISH_IMAGE"
  | "BUDGET";

export type CulinaryScalingMethod =
  | "LINEAR"
  | "FIXED_QUANTITY"
  | "BATCH_BASED"
  | "CHEF_DEFINED_FACTOR"
  | "CHEF_DEFINED_CURVE"
  | "MANUAL_REVIEW";

export interface CulinaryLocationContext {
  locationId: string;
  propertyId: string;
  locationCode: string;
  locationName: string;
  locationType: string;
  outletId: string | null;
  outletName: string | null;
}

export interface CulinaryExistingRecipeRef {
  recipeId: string;
  recipeCode: string;
  name: string;
  category: string | null;
  servingQty: number;
  servingUom: string;
  status: string;
  version: number;
}

export interface CulinaryAvailableStockItem {
  materialId: string;
  materialCode: string;
  description: string;
  onHandQty: number;
  baseUom: string;
}

export interface CulinaryPlannerContext {
  canSelectProvider: boolean;
  operatingMode: string;
  enabledProviders: string[];
  allowExternalAi: boolean;
  promptVersion: string;
  currency: string;
  locations: CulinaryLocationContext[];
  existingRecipes: CulinaryExistingRecipeRef[];
  availableStock: CulinaryAvailableStockItem[];
}

export interface CulinaryOutletAssignment {
  location_id: string;
  outlet_id?: string | null;
  label?: string | null;
  menu_price?: number | null;
  pos_code?: string | null;
  target_food_cost_percent?: number | null;
}

export interface CulinaryRecipeHeader {
  proposed_name: string;
  description: string;
  cuisine: string;
  category: string;
  recipe_type: string;
  base_servings: number;
  serving_size: number;
  serving_uom: string;
  batch_size: number | null;
  expected_yield_qty: number | null;
  expected_yield_uom: string | null;
  prep_duration_minutes: number;
  cook_duration_minutes: number;
  total_duration_minutes: number;
  cooking_method: string;
  difficulty: string;
  dietary_tags: string[];
  potential_allergens: string[];
  cross_contact_warnings: string[];
  storage_guidance: string;
  shelf_life_suggestion: string;
  chef_verification_required: boolean;
  nutrition_status: string;
  /** Per-portion macros for dish tags (AI estimate or chef-entered). */
  calories_kcal?: number | null;
  protein_g?: number | null;
  carbs_g?: number | null;
  fat_g?: number | null;
  fiber_g?: number | null;
  sugar_g?: number | null;
  sodium_mg?: number | null;
  /** NONE | LOW | MEDIUM | HIGH — chef-overridable allergy risk for dish tags. */
  allergy_factor?: string | null;
  allergy_notes?: string | null;
  nutrition_benefits?: string | null;
  /** Optional menu / POS commercial fields persisted on the draft payload. */
  menu_price?: number | null;
  pos_code?: string | null;
  target_food_cost_percent?: number | null;
  location_ids?: string[] | null;
  /** Per-outlet POS code and selling price assignments. */
  outlet_assignments?: CulinaryOutletAssignment[] | null;
  /** Operational usage contexts — separate from structural recipe_type. */
  operational_usage?: string[] | null;
  guest_count?: number | null;
  participation_percent?: number | null;
  servings_per_participant?: number | null;
  production_buffer_percent?: number | null;
  bottle_size?: number | null;
  bottle_uom?: string | null;
  serving_measure?: number | null;
  serving_measure_uom?: string | null;
  /** Data URL for Creation Studio cover (upload or Culinary Intelligence). */
  cover_image_data_url?: string | null;
  cover_image_mime?: string | null;
  /** UPLOAD | AI_GENERATED | AI_ILLUSTRATION */
  cover_image_source?: string | null;
}

export interface CulinaryCreateManualDraftRequest {
  recipeName?: string;
  recipeType?: string;
  servings?: number;
  servingSize?: number;
  servingUom?: string;
  cuisine?: string;
  category?: string;
  locationId?: string | null;
  locationIds?: string[];
  operationalUsage?: string[];
}

export interface CulinaryIngredientLine {
  temp_ref: string;
  description: string;
  normalized_description: string;
  category: string;
  ingredient_form: string;
  brand_preference: string | null;
  quantity: number;
  recipe_uom: string;
  normalized_uom: string;
  uom_resolved: boolean;
  quantity_basis: string;
  raw_quantity: number | null;
  edible_quantity: number | null;
  yield_percent: number;
  yield_source: string;
  prep_loss_percent: number;
  cook_loss_percent: number;
  scaling_method: string;
  chef_scaling_factor: number | null;
  optional_indicator: boolean;
  preparation_notes: string;
  suggested_alternatives: string[];
  material_mapping_status: string;
  material_reference: string | null;
  provenance: string;
  locked: boolean;
}

export interface CulinaryInstructionStep {
  step_number: number;
  step_title: string;
  instruction: string;
  estimated_duration_minutes: number;
  equipment_suggestion: string;
  dependency_step: number | null;
  quality_checkpoint: string;
  food_safety_verification: string;
  provenance: string;
  locked: boolean;
}

export interface CulinarySubRecipe {
  sub_recipe_ref: string;
  sub_recipe_name: string;
  description: string;
  batch_yield_qty: number;
  batch_yield_uom: string;
  required_qty_in_parent: number;
  required_uom_in_parent: string;
  ingredients: CulinaryIngredientLine[];
  instructions: CulinaryInstructionStep[];
  existing_recipe_reference: string | null;
}

export interface CulinaryStructuredRecipePayload {
  header: CulinaryRecipeHeader;
  ingredients: CulinaryIngredientLine[];
  instructions: CulinaryInstructionStep[];
  sub_recipes: CulinarySubRecipe[];
  assumptions: string[];
  warnings: string[];
  chef_notes: string;
  visually_observed_characteristics: string[];
  inferred_uncertain_items: string[];
  cost_validation_note: string;
}

export interface CulinaryValidationWarning {
  code: string;
  severity: string;
  field: string;
  message: string;
}

export interface CulinaryConversationTurn {
  role: string;
  message: string;
  provider?: string | null;
  model?: string | null;
  timestampUtc: string;
}

export interface CulinaryGenerateRecipeRequest {
  draftId?: string | null;
  generationMode: CulinaryGenerationMode;
  recipeName: string;
  recipeDescription?: string;
  cuisine?: string;
  category?: string;
  recipeType?: string;
  servings: number;
  servingSize: number;
  servingUom: string;
  preparationStyle?: string;
  cookingMethod?: string;
  spiceLevel?: string;
  dietaryPreferences?: string[];
  ingredientsToInclude?: string[];
  ingredientsToExclude?: string[];
  allergensToAvoid?: string[];
  preferredIngredients?: string[];
  targetIngredientBudget?: number | null;
  targetCostPerServing?: number | null;
  targetSellingPrice?: number | null;
  targetFoodCostPercent?: number | null;
  locationId?: string | null;
  locationIds?: string[] | null;
  sourceRecipeId?: string | null;
  sourceDocumentName?: string | null;
  extractedDocumentText?: string | null;
  imageBase64?: string | null;
  imageMimeType?: string | null;
  additionalInstructions?: string;
  preferredProvider?: string | null;
  generationReference?: string | null;
}

export interface CulinaryRefineRequest {
  instruction: string;
  currentPayload: CulinaryStructuredRecipePayload;
  preferredProvider?: string | null;
}

export interface CulinaryRecipeDiffItem {
  section: string;
  field: string;
  before: string;
  after: string;
}

export interface CulinaryRefineResponse {
  proposedPayload: CulinaryStructuredRecipePayload;
  diffSummary: CulinaryRecipeDiffItem[];
  validationWarnings: CulinaryValidationWarning[];
  provider: string;
  model: string;
  usedFallback: boolean;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  summaryMessage: string;
}

export interface CulinaryRegenerateSectionRequest {
  currentPayload: CulinaryStructuredRecipePayload;
  sections: string[];
  lockedFields: string[];
  lockedIngredientRefs: string[];
  chefGuidance?: string;
  preferredProvider?: string | null;
}

export interface CulinaryScaleIngredientV2 {
  temp_ref: string;
  description: string;
  uom: string;
  base_qty: number;
  quantity_basis: string;
  yield_percent: number;
  scaling_method: string;
  chef_scaling_factor: number | null;
}

export interface CulinaryScaleV2Request {
  recipeName: string;
  baseServings: number;
  targetServings: number;
  baseServingSize: number;
  targetServingSize: number;
  prepBufferPercent: number;
  useNonlinearRules: boolean;
  ingredients: CulinaryScaleIngredientV2[];
}

export interface CulinaryScaleV2ResultItem {
  temp_ref: string;
  description: string;
  uom: string;
  scaling_method: string;
  quantity_basis: string;
  base_qty: number;
  scaled_edible_qty: number;
  scaled_raw_qty: number;
  yield_percent: number;
  requires_manual_review: boolean;
  note: string;
}

export interface CulinaryScaleV2Result {
  recipe_name: string;
  base_servings: number;
  target_servings: number;
  linear_factor: number;
  ingredients: CulinaryScaleV2ResultItem[];
}

export interface CulinarySaveDraftRequest {
  expectedRevisionNumber: number;
  status?: string | null;
  changeType?: string;
  changeSummary?: string;
  payload: CulinaryStructuredRecipePayload;
  conversation?: CulinaryConversationTurn[];
  validationWarnings?: CulinaryValidationWarning[];
}

export interface CulinaryRecipeRevision {
  id: string;
  revisionNumber: number;
  changeType: string;
  changeSummary: string;
  provider: string | null;
  model: string | null;
  actorName: string;
  createdOnUtc: string;
  payload: CulinaryStructuredRecipePayload;
}

export interface CulinaryRecipeDraftSummary {
  id: string;
  draftReference: string;
  recipeName: string;
  generationMode: string;
  status: string;
  propertyName: string | null;
  kitchenName: string | null;
  baseServings: number;
  ingredientCount: number;
  provider: string;
  model: string;
  validationStatus: string;
  revisionNumber: number;
  totalTokens: number;
  estimatedCostUsd: number;
  createdByName: string;
  createdOnUtc: string;
  updatedOnUtc: string;
  /** Present when synced/promoted into Recipe Master. */
  productionRecipeId?: string | null;
  productionRecipeCode?: string | null;
  lifecycleStatus?: string | null;
}

export interface CulinaryRecipeDraftDetail extends CulinaryRecipeDraftSummary {
  propertyId: string | null;
  locationId: string | null;
  outletId: string | null;
  outletName: string | null;
  sourceRecipeId: string | null;
  sourceDocumentName: string | null;
  promptVersion: string;
  generationReference: string;
  totalInputTokens: number;
  totalOutputTokens: number;
  payload: CulinaryStructuredRecipePayload;
  validationWarnings: CulinaryValidationWarning[];
  conversation: CulinaryConversationTurn[];
  revisions: CulinaryRecipeRevision[];
}

export interface CulinaryDocumentExtract {
  filename: string;
  file_type: string;
  extracted_text: string;
  line_count: number;
  detected_title: string | null;
  detected_servings: number | null;
  missing_quantities_detected: string[];
  unclear_units_detected: string[];
  warnings: string[];
}

export interface CulinaryDishImagePrepared {
  base64: string;
  mime_type: string;
  width: number;
  height: number;
}

export const getCulinaryPlannerContext = async (
  locationId?: string | null
): Promise<CulinaryPlannerContext> => {
  try {
    const res = await axiosInstance.get<CulinaryPlannerContext>(`${BASE}/context`, {
      params: locationId ? { locationId } : undefined,
    });
    return res.data;
  } catch (err) {
    throw new Error(await readError(err, "Unable to load Culinary Recipe Planner context."));
  }
};

export const generateCulinaryRecipe = async (
  request: CulinaryGenerateRecipeRequest,
  signal?: AbortSignal
): Promise<CulinaryRecipeDraftDetail> => {
  try {
    const res = await axiosInstance.post<CulinaryRecipeDraftDetail>(`${BASE}/generate`, request, {
      // Local Ollama generation can exceed 2 minutes on CPU hosts.
      timeout: 210000,
      signal,
    });
    return res.data;
  } catch (err) {
    throw new Error(await readError(err, "Recipe generation failed."));
  }
};

export const refineCulinaryRecipe = async (
  request: CulinaryRefineRequest,
  draftId?: string | null,
  signal?: AbortSignal
): Promise<CulinaryRefineResponse> => {
  try {
    const res = await axiosInstance.post<CulinaryRefineResponse>(`${BASE}/refine`, request, {
      params: draftId ? { draftId } : undefined,
      timeout: 210000,
      signal,
    });
    return res.data;
  } catch (err) {
    throw new Error(await readError(err, "Recipe refinement failed."));
  }
};

export const regenerateCulinaryRecipeSection = async (
  request: CulinaryRegenerateSectionRequest,
  draftId?: string | null,
  signal?: AbortSignal
): Promise<CulinaryRefineResponse> => {
  try {
    const res = await axiosInstance.post<CulinaryRefineResponse>(
      `${BASE}/regenerate-section`,
      request,
      {
        params: draftId ? { draftId } : undefined,
        timeout: 120000,
        signal,
      }
    );
    return res.data;
  } catch (err) {
    throw new Error(await readError(err, "Selective regeneration failed."));
  }
};

export const scaleCulinaryRecipeV2 = async (
  request: CulinaryScaleV2Request,
  draftId?: string | null
): Promise<CulinaryScaleV2Result> => {
  try {
    const res = await axiosInstance.post<CulinaryScaleV2Result>(`${BASE}/scale`, request, {
      params: draftId ? { draftId } : undefined,
    });
    return res.data;
  } catch (err) {
    throw new Error(await readError(err, "Deterministic scaling failed."));
  }
};

export const extractCulinaryRecipeDocument = async (
  file: File
): Promise<CulinaryDocumentExtract> => {
  try {
    const form = new FormData();
    form.append("file", file);
    const res = await axiosInstance.post<CulinaryDocumentExtract>(`${BASE}/extract-document`, form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60000,
    });
    return res.data;
  } catch (err) {
    throw new Error(await readError(err, "Recipe document extraction failed."));
  }
};

export const prepareCulinaryDishImage = async (
  file: File
): Promise<CulinaryDishImagePrepared> => {
  try {
    const form = new FormData();
    form.append("file", file);
    const res = await axiosInstance.post<CulinaryDishImagePrepared>(
      `${BASE}/prepare-dish-image`,
      form,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60000,
      }
    );
    return res.data;
  } catch (err) {
    throw new Error(await readError(err, "Dish photograph validation failed."));
  }
};

export interface CulinaryDishCover {
  dataUrl: string;
  mimeType: string;
  source: string;
  recipeName: string;
}

const isRealDishPhotoSource = (source: string | null | undefined): boolean => {
  const key = (source || "").trim().toUpperCase();
  return key === "AI_GENERATED" || key === "GOOGLE_SEARCH" || key === "WEB_PHOTO" || key === "UPLOAD";
};

const dishPhotoSearchQueries = (recipeName: string, cuisine?: string | null): string[] => {
  const distinctive = significantDishTokens(recipeName).filter(
    (t) => !["curry", "soup", "stew", "salad", "sauce", "rice", "grilled", "fried", "baked"].includes(t.toLowerCase()),
  );
  return [
    recipeName,
    `${recipeName} dish`,
    [recipeName, cuisine].filter(Boolean).join(" "),
    distinctive.length >= 2 ? distinctive.join(" ") : "",
  ].filter((q, idx, arr) => q.trim().length > 2 && arr.indexOf(q) === idx);
};

const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(blob);
  });

/** Browser-side Wikimedia/Commons photo — title must match the dish before accept. */
const tryFetchWikimediaDishPhoto = async (req: {
  recipeName: string;
  cuisine?: string | null;
  category?: string | null;
}): Promise<CulinaryDishCover | null> => {
  const queries = dishPhotoSearchQueries(req.recipeName, req.cuisine);
  type Candidate = { score: number; title: string; url: string };
  const candidates: Candidate[] = [];

  for (const query of queries) {
    try {
      const commonsApi =
        "https://commons.wikimedia.org/w/api.php?action=query&generator=search" +
        `&gsrsearch=${encodeURIComponent(query)}` +
        "&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url|mime&iiurlwidth=1024&format=json&origin=*";
      const commonsRes = await fetch(commonsApi);
      if (commonsRes.ok) {
        const json = (await commonsRes.json()) as {
          query?: {
            pages?: Record<
              string,
              { title?: string; imageinfo?: Array<{ thumburl?: string; url?: string; mime?: string }> }
            >;
          };
        };
        for (const page of Object.values(json.query?.pages || {})) {
          const title = page.title || "";
          const score = scoreDishPhotoTitle(req.recipeName, title);
          if (score <= 0) continue;
          const info = page.imageinfo?.[0];
          const url = info?.thumburl || info?.url;
          const mime = info?.mime || "image/jpeg";
          if (!url || !mime.startsWith("image/") || mime.includes("svg")) continue;
          if (candidates.some((c) => c.url === url)) continue;
          candidates.push({ score, title, url });
        }
      }
    } catch {
      // try Wikipedia
    }
  }

  for (const query of queries) {
    try {
      const api =
        "https://en.wikipedia.org/w/api.php?action=query&generator=search" +
        `&gsrsearch=${encodeURIComponent(query)}` +
        "&gsrlimit=10&prop=pageimages&piprop=thumbnail&pithumbsize=1024&format=json&origin=*";
      const res = await fetch(api);
      if (!res.ok) continue;
      const json = (await res.json()) as {
        query?: { pages?: Record<string, { title?: string; thumbnail?: { source?: string } }> };
      };
      for (const page of Object.values(json.query?.pages || {})) {
        const title = page.title || "";
        if (!isDishPhotoTitleRelevant(req.recipeName, title)) continue;
        const score = scoreDishPhotoTitle(req.recipeName, title);
        const thumbUrl = page.thumbnail?.source;
        if (!thumbUrl || score <= 0) continue;
        if (candidates.some((c) => c.url === thumbUrl)) continue;
        candidates.push({ score, title, url: thumbUrl });
      }
    } catch {
      // try next query
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  for (const candidate of candidates) {
    try {
      const imgRes = await fetch(candidate.url);
      if (!imgRes.ok) continue;
      const blob = await imgRes.blob();
      if (blob.size < 256 || blob.size > 5_000_000) continue;
      const mime = blob.type || "image/jpeg";
      if (!mime.startsWith("image/") || mime.includes("svg")) continue;
      const dataUrl = await blobToDataUrl(blob);
      if (!dataUrl.startsWith("data:image/")) continue;
      return {
        dataUrl,
        mimeType: mime,
        source: "WEB_PHOTO",
        recipeName: req.recipeName,
      };
    } catch {
      // try next candidate
    }
  }
  return null;
};

export const generateCulinaryDishCover = async (req: {
  recipeName: string;
  cuisine?: string | null;
  category?: string | null;
  cookingMethod?: string | null;
  preferredProvider?: string | null;
}): Promise<CulinaryDishCover> => {
  const localFallback = (): CulinaryDishCover => {
    const illustration = buildCulinaryDishCoverIllustration({
      recipeName: req.recipeName,
      cuisine: req.cuisine,
      category: req.category,
    });
    return {
      dataUrl: illustration.dataUrl,
      mimeType: illustration.mimeType,
      source: illustration.source,
      recipeName: illustration.recipeName,
    };
  };

  try {
    const res = await axiosInstance.post<Record<string, string>>(`${BASE}/generate-dish-cover`, {
      recipeName: req.recipeName,
      cuisine: req.cuisine ?? null,
      category: req.category ?? null,
      cookingMethod: req.cookingMethod ?? null,
      preferredProvider: req.preferredProvider ?? null,
    }, { timeout: 90000 });
    const raw = (res.data || {}) as Record<string, string>;
    const dataUrl = raw.dataUrl || raw.data_url || raw.DataUrl || "";
    const source = raw.source || raw.Source || "AI_ILLUSTRATION";
    if (dataUrl && isRealDishPhotoSource(source)) {
      return {
        dataUrl,
        mimeType: raw.mimeType || raw.mime_type || raw.MimeType || "image/png",
        source,
        recipeName: raw.recipeName || raw.recipe_name || raw.RecipeName || req.recipeName,
      };
    }
  } catch {
    // Fall through to Wikimedia / illustration.
  }

  const wiki = await tryFetchWikimediaDishPhoto(req);
  if (wiki) return wiki;
  return localFallback();
};

export const cancelCulinaryGeneration = async (generationReference: string): Promise<void> => {
  try {
    await axiosInstance.post(`${BASE}/cancel-generation/${encodeURIComponent(generationReference)}`);
  } catch {
    // Best-effort server cancellation
  }
};

export interface CulinaryDishNameSuggestion {
  name: string;
  score: number;
  source: string;
  corrected: boolean;
}

export interface CulinaryDishNameSuggestResponse {
  query: string;
  correctedName: string;
  corrected: boolean;
  suggestions: CulinaryDishNameSuggestion[];
  source: string;
}

const readDishSuggestField = <T,>(row: Record<string, unknown>, camel: string, snake: string): T | undefined => {
  const value = row[camel] ?? row[snake] ?? row[camel[0]?.toUpperCase() + camel.slice(1)];
  return value as T | undefined;
};

export const suggestCulinaryDishNames = async (req: {
  query: string;
  limit?: number;
  allowLlmCorrection?: boolean;
}): Promise<CulinaryDishNameSuggestResponse> => {
  const query = (req.query || "").trim();
  if (query.length < 2) {
    return {
      query,
      correctedName: query,
      corrected: false,
      suggestions: [],
      source: "empty",
    };
  }

  const local = (): CulinaryDishNameSuggestResponse => {
    const fallback = suggestDishNamesLocal(query, req.limit ?? 8);
    return {
      query: fallback.query,
      correctedName: fallback.correctedName,
      corrected: fallback.corrected,
      suggestions: fallback.suggestions,
      source: fallback.source === "empty" ? "empty" : "local-catalog",
    };
  };

  try {
    const res = await axiosInstance.post<Record<string, unknown>>(`${BASE}/suggest-dish-names`, {
      query,
      limit: req.limit ?? 8,
      allowLlmCorrection: Boolean(req.allowLlmCorrection),
    }, { timeout: req.allowLlmCorrection ? 45000 : 12000 });

    const raw = (res.data || {}) as Record<string, unknown>;
    const suggestionsRaw = (readDishSuggestField<unknown[]>(raw, "suggestions", "suggestions") || []) as Array<
      Record<string, unknown>
    >;
    const suggestions: CulinaryDishNameSuggestion[] = suggestionsRaw
      .map((row) => ({
        name: String(readDishSuggestField<string>(row, "name", "name") || "").trim(),
        score: Number(readDishSuggestField<number>(row, "score", "score") ?? 0),
        source: String(readDishSuggestField<string>(row, "source", "source") || "catalog"),
        corrected: Boolean(readDishSuggestField<boolean>(row, "corrected", "corrected")),
      }))
      .filter((row) => row.name.length > 0);

    if (!suggestions.length) {
      return local();
    }

    const correctedName = String(
      readDishSuggestField<string>(raw, "correctedName", "corrected_name") ||
        suggestions[0]?.name ||
        query,
    ).trim();
    const corrected = Boolean(
      readDishSuggestField<boolean>(raw, "corrected", "corrected") ??
        correctedName.toLowerCase() !== query.toLowerCase(),
    );

    return {
      query: String(readDishSuggestField<string>(raw, "query", "query") || query),
      correctedName,
      corrected,
      suggestions,
      source: String(readDishSuggestField<string>(raw, "source", "source") || "catalog"),
    };
  } catch {
    // Buyer proxy may be unavailable while culinary engine catalog still works locally.
    return local();
  }
};

export const listCulinaryRecipeDrafts = async (
  status?: string,
  search?: string
): Promise<CulinaryRecipeDraftSummary[]> => {
  try {
    const res = await axiosInstance.get<CulinaryRecipeDraftSummary[]>(`${BASE}/drafts`, {
      params: {
        ...(status ? { status } : {}),
        ...(search ? { search } : {}),
      },
    });
    return res.data;
  } catch (err) {
    throw new Error(await readError(err, "Unable to load recipe draft history."));
  }
};

export const getCulinaryRecipeDraft = async (
  draftId: string
): Promise<CulinaryRecipeDraftDetail> => {
  try {
    const res = await axiosInstance.get<CulinaryRecipeDraftDetail>(`${BASE}/drafts/${draftId}`);
    return res.data;
  } catch (err) {
    throw new Error(await readError(err, "Unable to load recipe draft."));
  }
};

/** Create an empty editable culinary draft without calling external AI (manual Create Recipe). */
export const createCulinaryManualRecipeDraft = async (
  request: CulinaryCreateManualDraftRequest = {}
): Promise<CulinaryRecipeDraftDetail> => {
  try {
    const res = await axiosInstance.post<CulinaryRecipeDraftDetail>(`${BASE}/drafts/manual`, {
      recipeName: request.recipeName ?? "New Recipe",
      recipeType: request.recipeType ?? "STANDARD_RECIPE",
      servings: request.servings ?? 10,
      servingSize: request.servingSize ?? 180,
      servingUom: request.servingUom ?? "G",
      cuisine: request.cuisine ?? "",
      category: request.category ?? "",
      locationId: request.locationId ?? null,
      locationIds: request.locationIds ?? [],
      operationalUsage: request.operationalUsage ?? [],
    });
    return res.data;
  } catch (err) {
    throw new Error(await readError(err, "Unable to create manual recipe draft."));
  }
};

export const saveCulinaryRecipeDraft = async (
  draftId: string,
  request: CulinarySaveDraftRequest
): Promise<CulinaryRecipeDraftDetail> => {
  try {
    const res = await axiosInstance.put<CulinaryRecipeDraftDetail>(
      `${BASE}/drafts/${draftId}`,
      request
    );
    return res.data;
  } catch (err) {
    throw new Error(await readError(err, "Failed to save recipe draft."));
  }
};

export const duplicateCulinaryRecipeDraft = async (
  draftId: string
): Promise<CulinaryRecipeDraftDetail> => {
  try {
    const res = await axiosInstance.post<CulinaryRecipeDraftDetail>(
      `${BASE}/drafts/${draftId}/duplicate`
    );
    return res.data;
  } catch (err) {
    throw new Error(await readError(err, "Failed to duplicate recipe draft."));
  }
};

export const restoreCulinaryRecipeDraftRevision = async (
  draftId: string,
  revisionNumber: number
): Promise<CulinaryRecipeDraftDetail> => {
  try {
    const res = await axiosInstance.post<CulinaryRecipeDraftDetail>(
      `${BASE}/drafts/${draftId}/restore/${revisionNumber}`
    );
    return res.data;
  } catch (err) {
    throw new Error(await readError(err, "Failed to restore draft revision."));
  }
};

export const cancelCulinaryRecipeDraft = async (
  draftId: string
): Promise<CulinaryRecipeDraftDetail> => {
  try {
    const res = await axiosInstance.post<CulinaryRecipeDraftDetail>(
      `${BASE}/drafts/${draftId}/cancel`
    );
    return res.data;
  } catch (err) {
    throw new Error(await readError(err, "Failed to cancel recipe draft."));
  }
};

export const deleteCulinaryRecipeDraft = async (draftId: string): Promise<void> => {
  try {
    await axiosInstance.delete(`${BASE}/drafts/${draftId}`);
  } catch (err) {
    throw new Error(await readError(err, "Failed to delete recipe draft."));
  }
};

export const exportCulinaryRecipeDraft = async (
  draftId: string,
  format: "JSON" | "CSV"
): Promise<{ blob: Blob; filename: string }> => {
  try {
    const res = await axiosInstance.get(`${BASE}/drafts/${draftId}/export`, {
      params: { format },
      responseType: "blob",
    });
    const disposition = String(res.headers?.["content-disposition"] ?? "");
    const match = disposition.match(/filename="?([^";]+)"?/i);
    const filename = match?.[1] ?? `culinary-draft-${draftId}.${format.toLowerCase()}`;
    return { blob: res.data as Blob, filename };
  } catch (err) {
    throw new Error(await readError(err, "Failed to export recipe draft."));
  }
};
