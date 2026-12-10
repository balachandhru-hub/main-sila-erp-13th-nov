import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader, toastService } from "@vosox/shared-ui";
import {
  cancelCulinaryGeneration,
  cancelCulinaryRecipeDraft,
  createCulinaryManualRecipeDraft,
  deleteCulinaryRecipeDraft,
  duplicateCulinaryRecipeDraft,
  exportCulinaryRecipeDraft,
  extractCulinaryRecipeDocument,
  generateCulinaryDishCover,
  generateCulinaryRecipe,
  getCulinaryPlannerContext,
  getCulinaryRecipeDraft,
  listCulinaryRecipeDrafts,
  prepareCulinaryDishImage,
  refineCulinaryRecipe,
  regenerateCulinaryRecipeSection,
  restoreCulinaryRecipeDraftRevision,
  saveCulinaryRecipeDraft,
  scaleCulinaryRecipeV2,
  suggestCulinaryDishNames,
  type CulinaryConversationTurn,
  type CulinaryDishImagePrepared,
  type CulinaryDocumentExtract,
  type CulinaryGenerationMode,
  type CulinaryIngredientLine,
  type CulinaryInstructionStep,
  type CulinaryPlannerContext,
  type CulinaryRecipeDraftDetail,
  type CulinaryRecipeDraftSummary,
  type CulinaryRefineResponse,
  type CulinaryScaleV2Result,
  type CulinaryStructuredRecipePayload,
  type CulinarySubRecipe,
  type CulinaryValidationWarning,
} from "../../../../api/silaMe/silaCulinaryRecipesApi";
import type { SilaRecipeListItem } from "../../../../api/silaMe/silaRecipeApi";
import { useLocation, useNavigate } from "react-router-dom";
import {
  calculateRecipeScaling,
  DEMO_SALMON_RECIPE,
  type DemoRecipeIngredient,
  type ScalingRule,
} from "./culinarySimulatorsMath";
import {
  compareRecipePayloads,
  createBlankIngredient,
  createBlankStep,
  scaleDraftLocally,
  triggerBlobDownload,
} from "./culinaryRecipePlannerHelpers";
import type { CulinaryWorkspaceKind } from "../silaRecipeRoutes";
import CulinaryAiRecipeBuilderLanding, {
  KitchenOutletMultiSelect,
  type AiBuilderQuickAction,
} from "./CulinaryAiRecipeBuilderLanding";
import { inferCulinaryBriefFromPrompt } from "./culinaryAiBriefInference";
import { resolveStudioKind, StudioCover } from "../recipeStudioVisuals";
import {
  CulinaryAiBuilderCreatePoModal,
  CulinaryAiBuilderMaterialCreateModal,
  useAiBuilderMaterialWorkspace,
  type OutletCostingDraft,
} from "./CulinaryAiBuilderOps";
import {
  confirmMaterialMapping,
  type SilaCulinaryMaterialMappingLine,
} from "../../../../api/silaMe/silaCulinaryMaterialsApi";
import {
  calculateDraftCosting,
  ensureRecipeMasterDraft,
  type SilaCulinaryCostingResult,
} from "../../../../api/silaMe/silaCulinaryLifecycleApi";
import type { SilaIngredientOption } from "../../../../api/silaMe/silaRecipeToolsApi";
import { rememberMaterial } from "../recipeBuilderState";
import SilaRecipeCreationStudio from "../creationStudio/SilaRecipeCreationStudio";
import LinkedSubRecipePicker from "../creationStudio/LinkedSubRecipePicker";
import RecentRecipeDraftsAside from "./RecentRecipeDraftsAside";
import "../SilaRecipeStudio.css";
import "./CulinarySuite.css";
import "./CulinaryAiRecipeBuilderLanding.css";

interface CulinaryRecipePlannerWorkspaceProps {
  onOpenWorkspace: (target: CulinaryWorkspaceKind) => void;
  onContinueToMaterialMapping?: (draftId: string) => void;
  /** When true, open an empty manual draft in Recipe Creation Studio (Create Recipe entry). */
  autoCreateManualDraft?: boolean;
  onManualDraftExit?: () => void;
}

/** Internal generation modes retained for API compatibility — chef UI uses natural language landing. */
const MODE_OPTIONS: { id: CulinaryGenerationMode; label: string; hint: string }[] = [
  { id: "DISH_NAME", label: "Dish Name", hint: "Enter a dish name to generate a full recipe" },
  { id: "DETAILED_INSTRUCTIONS", label: "Chef Instructions", hint: "Provide detailed chef instructions & portion notes" },
  { id: "EXISTING_RECIPE", label: "Existing Recipe", hint: "Propose a variation without altering the original" },
  { id: "AVAILABLE_INGREDIENTS", label: "Kitchen Stock", hint: "Suggest recipes using available authorized stock" },
  { id: "DOCUMENT", label: "Document", hint: "Upload PDF, DOCX, XLSX, or TXT to structure" },
  { id: "DISH_IMAGE", label: "Dish Photo", hint: "Upload a dish photo for inferred inspiration" },
  { id: "BUDGET", label: "Budget Target", hint: "Target ingredient budget or cost per serving" },
];

type DraftWorkspaceTab = "ingredients" | "prep" | "subrecipes" | "costing" | "nutrition" | "ai";

const QUICK_REFINEMENTS = [
  "Make this recipe less spicy",
  "Replace chicken with paneer",
  "Increase the recipe to 50 portions",
  "Remove garlic",
  "Use less butter",
  "Separate the sauce as a sub-recipe",
  "Suggest a lower-cost version",
  "Suggest a vegan version",
];

const RULE_LABELS: Record<ScalingRule, string> = {
  LINEAR: "Linear",
  SPICE_NONLINEAR: "Non-linear Spice (0.85^)",
  SEASONING_STEPPED: "Stepped Seasoning (0.80^)",
  LIQUID_EVAPORATION: "Liquid Evaporation (0.92^)",
  FIXED_BATCH: "Fixed Batch",
};

const SCALING_METHODS = [
  "LINEAR",
  "FIXED_QUANTITY",
  "BATCH_BASED",
  "CHEF_DEFINED_FACTOR",
  "CHEF_DEFINED_CURVE",
  "MANUAL_REVIEW",
];

const REGEN_SECTIONS = [
  { id: "DESCRIPTION", label: "Description" },
  { id: "INGREDIENTS", label: "Ingredients" },
  { id: "INSTRUCTIONS", label: "Instructions" },
  { id: "COOKING_METHOD", label: "Cooking Method" },
  { id: "SUB_RECIPES", label: "Sub-Recipes" },
  { id: "DIETARY", label: "Dietary & Allergens" },
];

const splitCsvList = (value: string): string[] =>
  value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const CulinaryRecipePlannerWorkspace: React.FC<CulinaryRecipePlannerWorkspaceProps> = ({
  onOpenWorkspace,
  onContinueToMaterialMapping,
  autoCreateManualDraft = false,
  onManualDraftExit,
}) => {
  // Switch between Live AI Recipe Builder and Scaling Simulator (preview / AI Setup adjacent)
  const location = useLocation();
  const navigate = useNavigate();
  const openedFromMasterRef = useRef(false);
  const autoGenerateDishRef = useRef(false);
  const [workspaceMode, setWorkspaceMode] = useState<"PHASE1A" | "PHASE0_DEMO">("PHASE1A");
  const [showAdvancedBrief, setShowAdvancedBrief] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [landingPrompt, setLandingPrompt] = useState("");
  const [draftWorkspaceTab, setDraftWorkspaceTab] = useState<DraftWorkspaceTab>("ingredients");
  const [ingredientViewMode, setIngredientViewMode] = useState<"cards" | "compact" | "list">("cards");
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Context & Draft History
  const [context, setContext] = useState<CulinaryPlannerContext | null>(null);
  const [contextLoading, setContextLoading] = useState(true);
  const [contextError, setContextError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<CulinaryRecipeDraftSummary[]>([]);
  const [draftSearch, setDraftSearch] = useState("");
  const [draftStatusFilter, setDraftStatusFilter] = useState("");
  const [deletingDraftId, setDeletingDraftId] = useState<string | null>(null);
  const [coverBusy, setCoverBusy] = useState(false);
  /** Draft ids we already tried to auto-cover (success or fail). */
  const coverAttemptedRef = useRef<Set<string>>(new Set());
  /** Draft ids where chef removed the cover — do not auto-recreate. */
  const coverSkippedRef = useRef<Set<string>>(new Set());

  // Left Panel Inputs (Modes A-G)
  const [generationMode, setGenerationMode] = useState<CulinaryGenerationMode>("DISH_NAME");
  const [locationIds, setLocationIds] = useState<string[]>([]);
  const locationId = locationIds[0] ?? "";
  const [menuPrice, setMenuPrice] = useState("");
  const [posCode, setPosCode] = useState("");
  const [outletCostingDrafts, setOutletCostingDrafts] = useState<OutletCostingDraft[]>([]);
  const [createMaterialFor, setCreateMaterialFor] = useState<CulinaryIngredientLine | null>(null);
  const [createPoFor, setCreatePoFor] = useState<SilaCulinaryMaterialMappingLine | null>(null);
  const [intelCollapsed, setIntelCollapsed] = useState(false);
  const [studioCosting, setStudioCosting] = useState<SilaCulinaryCostingResult | null>(null);
  const [manualBootstrapping, setManualBootstrapping] = useState(false);
  const manualBootstrapDoneRef = useRef(false);
  const [recipeName, setRecipeName] = useState("");
  const [recipeDescription, setRecipeDescription] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [category, setCategory] = useState("");
  const [recipeType, setRecipeType] = useState("STANDARD_RECIPE");
  const [servings, setServings] = useState(10);
  const [servingSize, setServingSize] = useState(180);
  const [servingUom, setServingUom] = useState("G");
  const [prepStyle, setPrepStyle] = useState("");
  const [cookingMethod, setCookingMethod] = useState("");
  const [spiceLevel, setSpiceLevel] = useState("MEDIUM");
  const [dietaryText, setDietaryText] = useState("");
  const [includeText, setIncludeText] = useState("");
  const [excludeText, setExcludeText] = useState("");
  const [allergensAvoidText, setAllergensAvoidText] = useState("");
  const [preferredText, setPreferredText] = useState("");
  const [additionalInstructions, setAdditionalInstructions] = useState("");
  const [preferredProvider, setPreferredProvider] = useState("AUTO");
  const [sourceRecipeId, setSourceRecipeId] = useState("");
  const [selectedStockIds, setSelectedStockIds] = useState<string[]>([]);
  const [targetIngredientBudget, setTargetIngredientBudget] = useState("");
  const [targetCostPerServing, setTargetCostPerServing] = useState("");
  const [targetSellingPrice, setTargetSellingPrice] = useState("");
  const [targetFoodCostPercent, setTargetFoodCostPercent] = useState("");

  // Mode E (Document) & Mode F (Dish Image)
  const [docExtract, setDocExtract] = useState<CulinaryDocumentExtract | null>(null);
  const [docUploading, setDocUploading] = useState(false);
  const [dishImage, setDishImage] = useState<CulinaryDishImagePrepared | null>(null);
  const [dishImageName, setDishImageName] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);

  // Generation Lifecycle & Progress
  const [generating, setGenerating] = useState(false);
  const [generationStage, setGenerationStage] = useState<string | null>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const activeGenRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Active Draft State
  const [activeDraft, setActiveDraft] = useState<CulinaryRecipeDraftDetail | null>(null);
  const materialOps = useAiBuilderMaterialWorkspace(activeDraft?.id);
  const [payload, setPayload] = useState<CulinaryStructuredRecipePayload | null>(null);
  const [previousPayload, setPreviousPayload] = useState<CulinaryStructuredRecipePayload | null>(null);
  const [conversation, setConversation] = useState<CulinaryConversationTurn[]>([]);
  const [validationWarnings, setValidationWarnings] = useState<CulinaryValidationWarning[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  // Interactive Scaling State (for active draft)
  const [scaleTargetServings, setScaleTargetServings] = useState(10);
  const [scaleTargetServingSize, setScaleTargetServingSize] = useState(180);
  const [scalePrepBufferPct, setScalePrepBufferPct] = useState(0);
  const [scaleUseNonlinear, setScaleUseNonlinear] = useState(true);
  const [serverScaleResult, setServerScaleResult] = useState<CulinaryScaleV2Result | null>(null);
  const [scalingBusy, setScalingBusy] = useState(false);

  // Right Panel: Assistant, Refinement, Selective Regen, History
  const [rightTab, setRightTab] = useState<"ASSISTANT" | "REGEN" | "HISTORY">("ASSISTANT");
  const [refineInstruction, setRefineInstruction] = useState("");
  const [refining, setRefining] = useState(false);
  const [pendingRefine, setPendingRefine] = useState<CulinaryRefineResponse | null>(null);
  const [regenSections, setRegenSections] = useState<string[]>(["INGREDIENTS"]);
  const [lockedFields, setLockedFields] = useState<string[]>(["base_servings", "serving_size"]);
  const [regenGuidance, setRegenGuidance] = useState("");
  const [compareRevisionNumber, setCompareRevisionNumber] = useState<number | null>(null);

  // Phase 0 Demo Simulator state (preserved verbatim)
  const [demoServings, setDemoServings] = useState(10);
  const [demoServingSizeGrams, setDemoServingSizeGrams] = useState(180);
  const [demoPrepBufferPercent, setDemoPrepBufferPercent] = useState(0);
  const [demoWasteAllowancePercent, setDemoWasteAllowancePercent] = useState(0);
  const [demoIngredients, setDemoIngredients] = useState<DemoRecipeIngredient[]>(
    DEMO_SALMON_RECIPE.ingredients
  );

  const demoResult = useMemo(
    () =>
      calculateRecipeScaling({
        baseServings: DEMO_SALMON_RECIPE.baseServings,
        targetServings: demoServings,
        baseServingSizeGrams: DEMO_SALMON_RECIPE.baseServingSizeGrams,
        targetServingSizeGrams: demoServingSizeGrams,
        prepBufferPercent: demoPrepBufferPercent,
        wasteAllowancePercent: demoWasteAllowancePercent,
        ingredients: demoIngredients,
      }),
    [
      demoServings,
      demoServingSizeGrams,
      demoPrepBufferPercent,
      demoWasteAllowancePercent,
      demoIngredients,
    ]
  );

  const loadContextAndHistory = useCallback(async (locId?: string | null) => {
    setContextLoading(true);
    setContextError(null);
    try {
      const [ctx, list] = await Promise.all([
        getCulinaryPlannerContext(locId),
        listCulinaryRecipeDrafts(),
      ]);
      setContext(ctx);
      setDrafts(list);
      if (!locId && ctx.locations.length > 0) {
        setLocationIds((prev) => (prev.length ? prev : [ctx.locations[0].locationId]));
      }
    } catch (err: unknown) {
      setContextError(err instanceof Error ? err.message : "Failed to load Culinary Planner.");
    } finally {
      setContextLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContextAndHistory();
  }, [loadContextAndHistory]);

  const refreshHistory = useCallback(async () => {
    try {
      const list = await listCulinaryRecipeDrafts(
        draftStatusFilter || undefined,
        draftSearch.trim() || undefined
      );
      setDrafts(list);
    } catch {
      // Keep existing list on transient filter error
    }
  }, [draftStatusFilter, draftSearch]);

  const hydrateDraft = useCallback((detail: CulinaryRecipeDraftDetail) => {
    setActiveDraft(detail);
    setPayload(detail.payload);
    setPreviousPayload(null);
    setPendingRefine(null);
    setConversation(detail.conversation ?? []);
    setValidationWarnings(detail.validationWarnings ?? []);
    setScaleTargetServings(detail.payload.header.base_servings || 10);
    setScaleTargetServingSize(detail.payload.header.serving_size || 180);
    setScalePrepBufferPct(0);
    setServerScaleResult(null);
    setCompareRevisionNumber(null);
    const headerLocs = detail.payload.header.location_ids?.filter(Boolean) ?? [];
    if (headerLocs.length) setLocationIds(headerLocs);
    else if (detail.locationId) setLocationIds([detail.locationId]);
    if (detail.payload.header.menu_price != null) setMenuPrice(String(detail.payload.header.menu_price));
    if (detail.payload.header.pos_code) setPosCode(detail.payload.header.pos_code);
    if (detail.payload.header.target_food_cost_percent != null) {
      setTargetFoodCostPercent(String(detail.payload.header.target_food_cost_percent));
    }
    const assignments = detail.payload.header.outlet_assignments;
    if (assignments?.length) {
      setOutletCostingDrafts(
        assignments.map((a) => ({
          locationId: a.location_id,
          outletId: a.outlet_id ?? null,
          label: a.label || a.location_id,
          menuPrice: a.menu_price != null ? String(a.menu_price) : "",
          posCode: a.pos_code || "",
          targetFoodCostPercent:
            a.target_food_cost_percent != null ? String(a.target_food_cost_percent) : "30",
        })),
      );
    }
    setDirty(false);
  }, []);

  useEffect(() => {
    if (!autoCreateManualDraft || manualBootstrapDoneRef.current || contextLoading) return;
    if (activeDraft) {
      manualBootstrapDoneRef.current = true;
      return;
    }
    manualBootstrapDoneRef.current = true;
    setManualBootstrapping(true);
    void (async () => {
      try {
        const created = await createCulinaryManualRecipeDraft({
          recipeName: "New Recipe",
          recipeType: "STANDARD_RECIPE",
          servings: 10,
          servingSize: 180,
          servingUom: "G",
          locationId: locationIds[0] || context?.locations[0]?.locationId || null,
          locationIds: locationIds.length
            ? locationIds
            : context?.locations[0]?.locationId
              ? [context.locations[0].locationId]
              : [],
        });
        hydrateDraft(created);
        toastService.success("Manual recipe draft opened in Recipe Creation Studio.");
        void refreshHistory();
      } catch (err: unknown) {
        toastService.error(err instanceof Error ? err.message : "Unable to open manual recipe draft.");
        onManualDraftExit?.();
      } finally {
        setManualBootstrapping(false);
      }
    })();
  }, [
    autoCreateManualDraft,
    contextLoading,
    context,
    locationIds,
    activeDraft,
    hydrateDraft,
    refreshHistory,
    onManualDraftExit,
  ]);

  const handleLocationIdsChange = async (nextIds: string[]) => {
    const unique = Array.from(new Set(nextIds.filter(Boolean)));
    setLocationIds(unique.length ? unique : locationIds);
    const primary = unique[0] || locationId;
    if (!primary) return;
    try {
      const ctx = await getCulinaryPlannerContext(primary);
      setContext(ctx);
    } catch {
      // ignore
    }
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocUploading(true);
    try {
      const extracted = await extractCulinaryRecipeDocument(file);
      setDocExtract(extracted);
      if (extracted.detected_title && !recipeName.trim()) {
        setRecipeName(extracted.detected_title);
      }
      if (extracted.detected_servings && extracted.detected_servings > 0) {
        setServings(extracted.detected_servings);
      }
      toastService.success(`Extracted ${extracted.line_count} lines from ${extracted.filename}`);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Document extraction failed.");
    } finally {
      setDocUploading(false);
      e.target.value = "";
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageUploading(true);
    try {
      const prepared = await prepareCulinaryDishImage(file);
      setDishImage(prepared);
      setDishImageName(file.name);
      toastService.success(
        `Prepared dish photo (${prepared.width}x${prepared.height}). Inferred ingredients will be clearly labeled.`
      );
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Dish image preparation failed.");
    } finally {
      setImageUploading(false);
      e.target.value = "";
    }
  };

  const handleGenerate = async (
    e?: React.FormEvent,
    overrides?: Partial<{
      generationMode: CulinaryGenerationMode;
      recipeName: string;
      recipeDescription: string;
      cuisine: string;
      category: string;
      additionalInstructions: string;
      servings: number;
      servingSize: number;
      servingUom: string;
      spiceLevel: string;
      dietaryPreferences: string[];
      ingredientsToExclude: string[];
      allergensToAvoid: string[];
      targetCostPerServing: string;
      selectedStockIds: string[];
    }>
  ) => {
    e?.preventDefault();
    setGenerationError(null);

    const mode = overrides?.generationMode ?? generationMode;
    const name = (overrides?.recipeName ?? recipeName).trim();
    const notes = (overrides?.additionalInstructions ?? additionalInstructions).trim();
    const portionCount = Math.max(1, overrides?.servings ?? servings);
    const portionSize = Math.max(1, overrides?.servingSize ?? servingSize);
    const portionUom = (overrides?.servingUom ?? servingUom || "G").trim() || "G";
    const cuisineValue = (overrides?.cuisine ?? cuisine).trim();
    const categoryValue = (overrides?.category ?? category).trim();
    const descriptionValue = (overrides?.recipeDescription ?? recipeDescription).trim();
    const spice = overrides?.spiceLevel ?? spiceLevel;
    const dietary = overrides?.dietaryPreferences ?? splitCsvList(dietaryText);
    const excludes = overrides?.ingredientsToExclude ?? splitCsvList(excludeText);
    const allergens = overrides?.allergensToAvoid ?? splitCsvList(allergensAvoidText);
    const targetCost = overrides?.targetCostPerServing ?? targetCostPerServing;
    const stockIds = overrides?.selectedStockIds ?? selectedStockIds;

    if (mode === "DISH_NAME" && !name) {
      toastService.error("Enter a recipe name before generating.");
      return;
    }
    if (mode === "DETAILED_INSTRUCTIONS" && !recipeDescription.trim() && !notes) {
      toastService.error("Enter detailed chef instructions.");
      return;
    }
    if (mode === "EXISTING_RECIPE" && !sourceRecipeId) {
      toastService.error("Select an existing authorized recipe to reference.");
      return;
    }
    if (mode === "DOCUMENT" && !docExtract?.extracted_text) {
      toastService.error("Upload a supported recipe document first.");
      return;
    }
    if (mode === "DISH_IMAGE" && !dishImage?.base64) {
      toastService.error("Upload a dish photograph first.");
      return;
    }

    const genRef = `GEN-${Date.now()}`;
    activeGenRef.current = genRef;
    const controller = new AbortController();
    abortRef.current = controller;

    setGenerating(true);
    setGenerationStage("Validating input & context...");

    const stockNames =
      context?.availableStock
        .filter((s) => stockIds.includes(s.materialId))
        .map((s) => `${s.description} (${s.onHandQty} ${s.baseUom})`) ?? [];

    const combinedInclude = [
      ...splitCsvList(includeText),
      ...(mode === "AVAILABLE_INGREDIENTS" ? stockNames : []),
    ];

    try {
      setGenerationStage("Connecting to SILA Culinary Intelligence...");
      const result = await generateCulinaryRecipe(
        {
          draftId: null,
          generationMode: mode,
          recipeName: name || docExtract?.detected_title || "Chef AI Recipe",
          recipeDescription: descriptionValue,
          cuisine: cuisineValue,
          category: categoryValue,
          recipeType,
          servings: portionCount,
          servingSize: portionSize,
          servingUom: portionUom,
          preparationStyle: prepStyle.trim(),
          cookingMethod: cookingMethod.trim(),
          spiceLevel: spice,
          dietaryPreferences: dietary,
          ingredientsToInclude: combinedInclude,
          ingredientsToExclude: excludes,
          allergensToAvoid: allergens,
          preferredIngredients: splitCsvList(preferredText),
          targetIngredientBudget: targetIngredientBudget ? Number(targetIngredientBudget) : null,
          targetCostPerServing: targetCost ? Number(targetCost) : null,
          targetSellingPrice: targetSellingPrice ? Number(targetSellingPrice) : null,
          targetFoodCostPercent: targetFoodCostPercent ? Number(targetFoodCostPercent) : null,
          locationId: locationId || null,
          locationIds: locationIds.length ? locationIds : null,
          sourceRecipeId: sourceRecipeId || null,
          sourceDocumentName: docExtract?.filename ?? null,
          extractedDocumentText: docExtract?.extracted_text ?? null,
          imageBase64: dishImage?.base64 ?? null,
          imageMimeType: dishImage?.mime_type ?? null,
          additionalInstructions: notes,
          preferredProvider:
            context?.canSelectProvider && preferredProvider !== "AUTO" ? preferredProvider : null,
          generationReference: genRef,
        },
        controller.signal
      );

      setGenerationStage("Matching materials & costing…");
      hydrateDraft(result);
      setShowAdvancedBrief(false);
      setDraftWorkspaceTab("ingredients");
      await refreshHistory();
      // Intelligent matching during generation — chef reviews exceptions only.
      // Costing refresh follows via activeDraft effect after hydrate.
      try {
        if (result.id) {
          await materialOps.refresh({ forceMatch: true });
        }
      } catch {
        // Matching failures still leave the draft open for manual resolution.
      }

      // Prefer the dish photo as cover when generation was from a photograph.
      const hasCover = Boolean(result.payload?.header?.cover_image_data_url);
      if (!hasCover && mode === "DISH_IMAGE" && dishImage?.base64) {
        const mime = dishImage.mime_type || "image/jpeg";
        setPayload((prev) => {
          if (!prev) return prev;
          setDirty(true);
          return {
            ...prev,
            header: {
              ...prev.header,
              cover_image_data_url: `data:${mime};base64,${dishImage.base64}`,
              cover_image_mime: mime,
              cover_image_source: "UPLOAD",
            },
          };
        });
        if (result.id) coverAttemptedRef.current.add(result.id);
      } else if (result.id && !hasCover) {
        // Allow the studio auto-cover effect to fill Culinary Intelligence picture by default.
        coverSkippedRef.current.delete(result.id);
        coverAttemptedRef.current.delete(result.id);
      } else if (result.id && hasCover) {
        coverAttemptedRef.current.add(result.id);
      }

      setGenerationStage("Ready for chef review");
      toastService.success(`Generated "${result.recipeName}" with SILA Culinary Intelligence.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Recipe generation failed.";
      setGenerationError(msg);
      toastService.error(msg);
    } finally {
      setGenerating(false);
      activeGenRef.current = null;
      abortRef.current = null;
    }
  };

  const handleCancelGeneration = async () => {
    abortRef.current?.abort();
    if (activeGenRef.current) {
      await cancelCulinaryGeneration(activeGenRef.current);
    }
    setGenerating(false);
    setGenerationStage("Cancelled by chef");
    toastService.info("Recipe generation cancelled. Existing draft preserved.");
  };

  const handleLandingGenerate = async (action: AiBuilderQuickAction = "generate") => {
    if (action === "document") {
      setGenerationMode("DOCUMENT");
      docInputRef.current?.click();
      return;
    }
    if (action === "photo") {
      setGenerationMode("DISH_IMAGE");
      photoInputRef.current?.click();
      return;
    }

    const forceMode: CulinaryGenerationMode | undefined =
      action === "stock" ? "AVAILABLE_INGREDIENTS" : undefined;
    let prompt =
      action === "stock" && !landingPrompt.trim()
        ? "What can I cook with available kitchen stock?"
        : landingPrompt.trim();
    if (!prompt) {
      toastService.error("Enter a dish name or culinary brief first.");
      return;
    }

    // Auto-correct misspelled dish titles before Gemini receives the brief.
    let correctedDishName: string | null = null;
    if (action === "generate" || !forceMode) {
      try {
        setGenerationStage("Correcting dish name…");
        const suggest = await suggestCulinaryDishNames({
          query: prompt,
          limit: 5,
          allowLlmCorrection: true,
        });
        if (suggest.correctedName?.trim()) {
          const nextName = suggest.correctedName.trim();
          const looksLikeDishTitle = prompt.length <= 80 && !/\n/.test(prompt);
          if (suggest.corrected && nextName.toLowerCase() !== prompt.toLowerCase()) {
            correctedDishName = nextName;
            if (looksLikeDishTitle) {
              prompt = nextName;
              setLandingPrompt(nextName);
            }
            toastService.info(`Using corrected dish name: ${nextName}`);
          } else if (!suggest.corrected && looksLikeDishTitle && nextName) {
            // Canonicalize casing/spacing from catalog even when already close.
            correctedDishName = nextName;
          }
        }
      } catch {
        // Suggestion is best-effort; generation still proceeds with the typed prompt.
      } finally {
        setGenerationStage(null);
      }
    }

    const inferred = inferCulinaryBriefFromPrompt(prompt, { forceMode });
    const resolvedRecipeName = (correctedDishName || inferred.recipeName).trim() || inferred.recipeName;
    const mergedDietary = Array.from(
      new Set([...splitCsvList(dietaryText), ...inferred.dietaryPreferences])
    );
    const mergedExclude = Array.from(
      new Set([...splitCsvList(excludeText), ...inferred.ingredientsToExclude])
    );
    const mergedAllergens = Array.from(
      new Set([...splitCsvList(allergensAvoidText), ...inferred.allergensToAvoid])
    );
    const notes = [inferred.additionalInstructions, additionalInstructions.trim()]
      .filter(Boolean)
      .join("\n");
    const nextServings = inferred.servings ?? servings;
    const nextCost =
      inferred.targetCostPerServing != null
        ? String(inferred.targetCostPerServing)
        : targetCostPerServing;
    const nextSpice = inferred.spiceLevel ?? spiceLevel;
    const nextStockIds =
      action === "stock" && context?.availableStock?.length
        ? context.availableStock.slice(0, 12).map((s) => s.materialId)
        : selectedStockIds;

    setRecipeName(resolvedRecipeName);
    setAdditionalInstructions(notes);
    setServings(nextServings);
    setTargetCostPerServing(nextCost);
    setSpiceLevel(nextSpice);
    setDietaryText(mergedDietary.join(", "));
    setExcludeText(mergedExclude.join(", "));
    setAllergensAvoidText(mergedAllergens.join(", "));
    setSelectedStockIds(nextStockIds);
    setGenerationMode(inferred.generationMode);
    setRecipeDescription("");

    await handleGenerate(undefined, {
      generationMode: inferred.generationMode,
      recipeName: resolvedRecipeName,
      additionalInstructions: notes,
      servings: nextServings,
      spiceLevel: nextSpice,
      dietaryPreferences: mergedDietary,
      ingredientsToExclude: mergedExclude,
      allergensToAvoid: mergedAllergens,
      targetCostPerServing: nextCost,
      selectedStockIds: nextStockIds,
    });
  };

  const handleNewRecipe = () => {
    if (autoCreateManualDraft) {
      manualBootstrapDoneRef.current = false;
    }
    setActiveDraft(null);
    setPayload(null);
    setPreviousPayload(null);
    setPendingRefine(null);
    setConversation([]);
    setValidationWarnings([]);
    setDirty(false);
    setShowAdvancedBrief(false);
    setLandingPrompt("");
    setGenerationError(null);
    setGenerationStage(null);
    if (!autoCreateManualDraft) return;
    // Re-trigger blank draft bootstrap for Create Recipe entry.
    setManualBootstrapping(true);
    void (async () => {
      try {
        manualBootstrapDoneRef.current = true;
        const created = await createCulinaryManualRecipeDraft({
          recipeName: "New Recipe",
          recipeType: "STANDARD_RECIPE",
          locationId: locationIds[0] || context?.locations[0]?.locationId || null,
          locationIds: locationIds.length
            ? locationIds
            : context?.locations[0]?.locationId
              ? [context.locations[0].locationId]
              : [],
        });
        hydrateDraft(created);
        void refreshHistory();
      } catch (err: unknown) {
        toastService.error(err instanceof Error ? err.message : "Unable to open manual recipe draft.");
        onManualDraftExit?.();
      } finally {
        setManualBootstrapping(false);
      }
    })();
  };

  const updatePayload = (updater: (prev: CulinaryStructuredRecipePayload) => CulinaryStructuredRecipePayload) => {
    setPayload((prev) => {
      if (!prev) return prev;
      setPreviousPayload(prev);
      setDirty(true);
      return updater(prev);
    });
  };

  const handleIngredientChange = (
    idx: number,
    patch: Partial<CulinaryIngredientLine>
  ) => {
    updatePayload((prev) => {
      const next = [...prev.ingredients];
      next[idx] = {
        ...next[idx],
        ...patch,
        provenance: next[idx].provenance === "AI_GENERATED" ? "CHEF_EDITED" : next[idx].provenance,
      };
      return { ...prev, ingredients: next };
    });
  };

  const handleAddIngredient = () => {
    updatePayload((prev) => ({
      ...prev,
      ingredients: [...prev.ingredients, createBlankIngredient(prev.ingredients.length + 1)],
    }));
  };

  const handleAddCatalogSubRecipe = (recipe: SilaRecipeListItem) => {
    updatePayload((prev) => {
      const existing = prev.sub_recipes || [];
      if (existing.some((sub) => sub.existing_recipe_reference === recipe.id)) return prev;
      const linked: CulinarySubRecipe = {
        sub_recipe_ref: `linked-sub-${recipe.id}`,
        sub_recipe_name: recipe.name || recipe.recipeCode,
        description: `Linked approved ${recipe.itemMode === "BATCH" ? "batch" : "sub-recipe"} ${recipe.recipeCode}`,
        batch_yield_qty: Number(recipe.servingQty) || 1,
        batch_yield_uom: recipe.servingUom || "EA",
        required_qty_in_parent: 1,
        required_uom_in_parent: recipe.servingUom || "EA",
        ingredients: [],
        instructions: [],
        existing_recipe_reference: recipe.id,
      };
      return { ...prev, sub_recipes: [...existing, linked] };
    });
    setDirty(true);
    toastService.success(`Included ${recipe.recipeCode} as a batch / sub-recipe.`);
  };

  const handleRemoveCatalogSubRecipe = (subRecipeRef: string) => {
    updatePayload((prev) => ({
      ...prev,
      sub_recipes: (prev.sub_recipes || []).filter((sub) => sub.sub_recipe_ref !== subRecipeRef),
    }));
    setDirty(true);
  };

  const handleAddCatalogMaterials = (materials: SilaIngredientOption[]) => {
    if (!materials.length) return;
    const created: Array<{ tempRef: string; material: SilaIngredientOption }> = [];
    updatePayload((prev) => {
      const next = [...prev.ingredients];
      for (const material of materials) {
        const already = next.some((ing) => {
          const mapped = materialOps.lineByTempRef.get(ing.temp_ref);
          const mappedId = mapped?.confirmedMaterialId || mapped?.suggestedMaterialId || ing.material_reference;
          return mappedId === material.id || ing.description.toLowerCase() === (material.description || "").toLowerCase();
        });
        if (already) continue;
        rememberMaterial(material.id);
        const blank = createBlankIngredient(next.length + 1);
        const uom = (material.baseUom || blank.recipe_uom || "KG").toUpperCase();
        const line: CulinaryIngredientLine = {
          ...blank,
          description: material.description || material.materialCode || blank.description,
          normalized_description: (material.description || material.materialCode || "").toLowerCase(),
          recipe_uom: uom,
          normalized_uom: uom.toLowerCase(),
          material_mapping_status: "MAPPED",
          material_reference: material.id,
          provenance: "CHEF_EDITED",
        };
        next.push(line);
        created.push({ tempRef: line.temp_ref, material });
      }
      return { ...prev, ingredients: next };
    });
    if (!activeDraft?.id || !created.length) return;
    void (async () => {
      for (const row of created) {
        try {
          const mapping = materialOps.lineByTempRef.get(row.tempRef);
          await confirmMaterialMapping(activeDraft.id, row.tempRef, {
            expectedMappingRevision: mapping?.mappingRevision,
            materialId: row.material.id,
            materialCode: row.material.materialCode,
            reason: `Catalog pick ${row.material.description} → ${row.material.materialCode}`,
            suggestAlias: true,
          });
        } catch {
          // Keep chef-picked material on the line even if mapping sync lags.
        }
      }
      try {
        await materialOps.refresh();
        await handleRecalculateStudioCosting();
      } catch {
        // Ignore refresh failures after catalog add.
      }
    })();
  };

  const handleRemoveIngredient = (idx: number) => {
    updatePayload((prev) => ({
      ...prev,
      ingredients: prev.ingredients.filter((_, i) => i !== idx),
    }));
  };

  const handleDuplicateIngredient = (idx: number) => {
    updatePayload((prev) => {
      const source = prev.ingredients[idx];
      if (!source) return prev;
      const copy: CulinaryIngredientLine = {
        ...source,
        temp_ref: `ING-${prev.ingredients.length + 1}`,
        locked: false,
        provenance: "CHEF_EDITED",
      };
      const next = [...prev.ingredients];
      next.splice(idx + 1, 0, copy);
      return { ...prev, ingredients: next };
    });
  };

  const handlePayloadHeaderChange = (patch: Partial<CulinaryStructuredRecipePayload["header"]>) => {
    updatePayload((prev) => ({
      ...prev,
      header: { ...prev.header, ...patch },
    }));
  };

  const handleRecalculateStudioCosting = useCallback(async () => {
    if (!activeDraft?.id) return;
    try {
      const outlet = context?.locations.find((loc) => loc.locationId === locationId);
      const result = await calculateDraftCosting(activeDraft.id, {
        outletId: outlet?.outletId ?? null,
        sellingPricePerPortion: menuPrice ? Number(menuPrice) : undefined,
        targetFoodCostPercent: targetFoodCostPercent ? Number(targetFoodCostPercent) : 30,
        scenarioName: "Recipe Creation Studio",
        saveSnapshot: false,
        isBaseline: true,
      });
      setStudioCosting(result);
      if ((!menuPrice || Number(menuPrice) <= 0) && (result.recommendedSellingPriceMarkup || result.recommendedSellingPriceNet)) {
        setMenuPrice(String((result.recommendedSellingPriceMarkup ?? result.recommendedSellingPriceNet)!.toFixed(2)));
      }
    } catch (err) {
      toastService.error(err instanceof Error ? err.message : "Unable to calculate costing.");
    }
  }, [activeDraft?.id, context?.locations, locationId, menuPrice, targetFoodCostPercent]);

  useEffect(() => {
    if (activeDraft?.id) {
      void handleRecalculateStudioCosting();
      void materialOps.refresh();
    } else {
      setStudioCosting(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDraft?.id]);

  const handleStepChange = (idx: number, patch: Partial<CulinaryInstructionStep>) => {
    updatePayload((prev) => {
      const next = [...prev.instructions];
      next[idx] = {
        ...next[idx],
        ...patch,
        provenance: next[idx].provenance === "AI_GENERATED" ? "CHEF_EDITED" : next[idx].provenance,
      };
      return { ...prev, instructions: next };
    });
  };

  const handleMoveStep = (idx: number, delta: -1 | 1) => {
    updatePayload((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.instructions.length) return prev;
      const next = [...prev.instructions];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return {
        ...prev,
        instructions: next.map((step, i) => ({ ...step, step_number: i + 1 })),
      };
    });
  };

  const handleAddStep = () => {
    updatePayload((prev) => ({
      ...prev,
      instructions: [...prev.instructions, createBlankStep(prev.instructions.length + 1)],
    }));
  };

  const handleRemoveStep = (idx: number) => {
    updatePayload((prev) => ({
      ...prev,
      instructions: prev.instructions
        .filter((_, i) => i !== idx)
        .map((step, i) => ({ ...step, step_number: i + 1 })),
    }));
  };

  // Deterministic Scaling preview (instant) + optional server verification
  const localScalePreview = useMemo(() => {
    if (!payload) return null;
    return scaleDraftLocally({
      recipeName: payload.header.proposed_name,
      baseServings: payload.header.base_servings || 10,
      targetServings: scaleTargetServings,
      baseServingSize: payload.header.serving_size || 180,
      targetServingSize: scaleTargetServingSize,
      prepBufferPercent: scalePrepBufferPct,
      useNonlinearRules: scaleUseNonlinear,
      ingredients: payload.ingredients,
    });
  }, [
    payload,
    scaleTargetServings,
    scaleTargetServingSize,
    scalePrepBufferPct,
    scaleUseNonlinear,
  ]);

  const handleSyncServerScale = async () => {
    if (!payload) return;
    setScalingBusy(true);
    try {
      const res = await scaleCulinaryRecipeV2(
        {
          recipeName: payload.header.proposed_name,
          baseServings: payload.header.base_servings || 10,
          targetServings: scaleTargetServings,
          baseServingSize: payload.header.serving_size || 180,
          targetServingSize: scaleTargetServingSize,
          prepBufferPercent: scalePrepBufferPct,
          useNonlinearRules: scaleUseNonlinear,
          ingredients: payload.ingredients.map((i) => ({
            temp_ref: i.temp_ref,
            description: i.description,
            uom: i.recipe_uom,
            base_qty: i.quantity,
            quantity_basis: i.quantity_basis,
            yield_percent: i.yield_percent,
            scaling_method: i.scaling_method,
            chef_scaling_factor: i.chef_scaling_factor,
          })),
        },
        activeDraft?.id
      );
      setServerScaleResult(res);
      toastService.success("Deterministic Python scaling verified & logged.");
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Scaling verification failed.");
    } finally {
      setScalingBusy(false);
    }
  };

  const handleRefine = async (instructionText?: string) => {
    if (!payload) return;
    const text = (instructionText ?? refineInstruction).trim();
    if (!text) return;
    setRefining(true);
    try {
      const res = await refineCulinaryRecipe(
        {
          instruction: text,
          currentPayload: payload,
          preferredProvider:
            context?.canSelectProvider && preferredProvider !== "AUTO" ? preferredProvider : null,
        },
        activeDraft?.id
      );
      setPendingRefine(res);
      setConversation((prev) => [
        ...prev,
        { role: "CHEF", message: text, timestampUtc: new Date().toISOString() },
        {
          role: "AI",
          message: res.summaryMessage || `Proposed updates ready (${res.diffSummary.length} change(s)).`,
          provider: res.provider,
          model: res.model,
          timestampUtc: new Date().toISOString(),
        },
      ]);
      if (!instructionText) setRefineInstruction("");
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Refinement failed.");
    } finally {
      setRefining(false);
    }
  };

  const handleRegenerateSelected = async () => {
    if (!payload || regenSections.length === 0) return;
    setRefining(true);
    try {
      const lockedIngredientRefs = payload.ingredients
        .filter((i) => i.locked)
        .map((i) => i.temp_ref);
      const res = await regenerateCulinaryRecipeSection(
        {
          currentPayload: payload,
          sections: regenSections,
          lockedFields,
          lockedIngredientRefs,
          chefGuidance: regenGuidance.trim(),
          preferredProvider:
            context?.canSelectProvider && preferredProvider !== "AUTO" ? preferredProvider : null,
        },
        activeDraft?.id
      );
      setPendingRefine(res);
      setRightTab("ASSISTANT");
      toastService.info("Proposed section regeneration ready for chef review.");
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Selective regeneration failed.");
    } finally {
      setRefining(false);
    }
  };

  const handleAcceptProposed = () => {
    if (!pendingRefine || !payload) return;
    setPreviousPayload(payload);
    setPayload(pendingRefine.proposedPayload);
    setValidationWarnings(pendingRefine.validationWarnings ?? []);
    setPendingRefine(null);
    setDirty(true);
    toastService.success("Proposed changes applied to working draft. Save Draft to persist.");
  };

  const handleRejectProposed = () => {
    setPendingRefine(null);
    toastService.info("Proposed changes rejected. Active recipe unchanged.");
  };

  const handleUndoLastEdit = () => {
    if (!previousPayload) return;
    setPayload(previousPayload);
    setPreviousPayload(null);
    setDirty(true);
    toastService.info("Reverted to previous in-session version.");
  };

  const handleSaveDraft = async (nextStatus?: string) => {
    if (!activeDraft || !payload) return;
    setSaving(true);
    try {
      const outletAssignments =
        outletCostingDrafts.length > 0
          ? outletCostingDrafts.map((d) => ({
              location_id: d.locationId,
              outlet_id: d.outletId ?? null,
              label: d.label,
              menu_price: d.menuPrice ? Number(d.menuPrice) : null,
              pos_code: d.posCode.trim() || null,
              target_food_cost_percent: d.targetFoodCostPercent
                ? Number(d.targetFoodCostPercent)
                : null,
            }))
          : payload.header.outlet_assignments ?? null;
      const enrichedPayload: CulinaryStructuredRecipePayload = {
        ...payload,
        header: {
          ...payload.header,
          menu_price: menuPrice ? Number(menuPrice) : payload.header.menu_price ?? null,
          pos_code: posCode.trim() || payload.header.pos_code || null,
          target_food_cost_percent: targetFoodCostPercent
            ? Number(targetFoodCostPercent)
            : payload.header.target_food_cost_percent ?? null,
          location_ids: locationIds.length ? locationIds : payload.header.location_ids ?? null,
          outlet_assignments: outletAssignments,
        },
      };
      const saved = await saveCulinaryRecipeDraft(activeDraft.id, {
        expectedRevisionNumber: activeDraft.revisionNumber,
        status: nextStatus ?? "CHEF_REVIEW",
        changeType: "CHEF_EDIT",
        changeSummary: "Chef reviewed and saved recipe draft.",
        payload: enrichedPayload,
        conversation,
        validationWarnings,
      });
      hydrateDraft(saved);
      await refreshHistory();
      let masterNote = "";
      try {
        const master = await ensureRecipeMasterDraft(saved.id);
        if (master?.productionRecipeCode) {
          masterNote = ` Synced to Recipe Master as ${master.productionRecipeCode} (DRAFT).`;
        }
      } catch {
        // Culinary save already succeeded; Recipe Master sync is best-effort until materials are mapped.
      }
      toastService.success(`Saved draft ${saved.draftReference} (Rev ${saved.revisionNumber}).${masterNote}`);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicateDraft = async () => {
    if (!activeDraft) return;
    try {
      const copy = await duplicateCulinaryRecipeDraft(activeDraft.id);
      hydrateDraft(copy);
      await refreshHistory();
      toastService.success(`Duplicated into ${copy.draftReference}.`);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Duplicate failed.");
    }
  };

  const handleOpenDraft = async (draftId: string) => {
    try {
      const detail = await getCulinaryRecipeDraft(draftId);
      hydrateDraft(detail);
      toastService.info(`Loaded draft ${detail.draftReference}`);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Failed to load draft.");
    }
  };

  useEffect(() => {
    if (contextLoading) return;
    const state = location.state as {
      openCulinaryDraftId?: string;
      autoGenerateDish?: {
        recipeName: string;
        category?: string;
        cuisine?: string;
        servings?: number;
        servingSize?: number;
        servingUom?: string;
        recipeDescription?: string;
        additionalInstructions?: string;
      };
    } | null;

    const dish = state?.autoGenerateDish;
    if (dish?.recipeName?.trim() && !autoGenerateDishRef.current) {
      autoGenerateDishRef.current = true;
      openedFromMasterRef.current = true;
      const name = dish.recipeName.trim();
      const nextCategory = (dish.category || "").trim();
      const nextCuisine = (dish.cuisine || "").trim();
      const nextServings = Math.max(1, dish.servings || servings || 10);
      const nextServingSize = Math.max(1, dish.servingSize || servingSize || 180);
      const nextServingUom = (dish.servingUom || servingUom || "G").trim() || "G";
      const nextDescription =
        (dish.recipeDescription || "").trim() ||
        `Professional banquet recipe for ${name}. Include full ingredients, prep method, and nutrition.`;
      const nextNotes =
        (dish.additionalInstructions || "").trim() ||
        "Created from SILA Culinary Intelligence outside-world recommendation. Fill ingredients, dish picture, and nutrition automatically.";

      setRecipeName(name);
      setCategory(nextCategory);
      setCuisine(nextCuisine);
      setServings(nextServings);
      setServingSize(nextServingSize);
      setServingUom(nextServingUom);
      setRecipeDescription(nextDescription);
      setAdditionalInstructions(nextNotes);
      setLandingPrompt(name);
      setGenerationMode("DISH_NAME");
      setShowAdvancedBrief(false);

      // Consume navigation state so refresh does not re-generate.
      navigate(location.pathname + location.search, { replace: true, state: {} });

      void handleGenerate(undefined, {
        generationMode: "DISH_NAME",
        recipeName: name,
        recipeDescription: nextDescription,
        cuisine: nextCuisine,
        category: nextCategory,
        servings: nextServings,
        servingSize: nextServingSize,
        servingUom: nextServingUom,
        additionalInstructions: nextNotes,
      });
      return;
    }

    if (openedFromMasterRef.current) return;
    const draftId = state?.openCulinaryDraftId;
    if (!draftId) return;
    openedFromMasterRef.current = true;
    void handleOpenDraft(draftId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot open / auto-generate from navigation state
  }, [contextLoading, location.state]);

  const handleRestoreRevision = async (revNum: number) => {
    if (!activeDraft) return;
    try {
      const restored = await restoreCulinaryRecipeDraftRevision(activeDraft.id, revNum);
      hydrateDraft(restored);
      await refreshHistory();
      toastService.success(`Restored revision #${revNum} as revision #${restored.revisionNumber}.`);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Failed to restore revision.");
    }
  };

  const handleCancelDraft = async () => {
    if (!activeDraft) {
      onManualDraftExit?.();
      return;
    }
    try {
      const cancelled = await cancelCulinaryRecipeDraft(activeDraft.id);
      await refreshHistory();
      toastService.info(`Draft ${cancelled.draftReference} marked CANCELLED.`);
      if (autoCreateManualDraft) {
        setActiveDraft(null);
        setPayload(null);
        onManualDraftExit?.();
        return;
      }
      hydrateDraft(cancelled);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Failed to cancel draft.");
    }
  };

  const persistPayloadCover = useCallback(
    async (
      nextPayload: CulinaryStructuredRecipePayload,
      opts?: { quiet?: boolean; changeSummary?: string },
    ) => {
      if (!activeDraft) {
        setPayload(nextPayload);
        setDirty(true);
        return;
      }
      // Show the picture immediately; persist afterward so validate/save cannot blank the frame.
      setPayload(nextPayload);
      setDirty(true);
      try {
        const saved = await saveCulinaryRecipeDraft(activeDraft.id, {
          expectedRevisionNumber: activeDraft.revisionNumber,
          status: activeDraft.status || "CHEF_REVIEW",
          changeType: "CHEF_EDIT",
          changeSummary: opts?.changeSummary ?? "Culinary Intelligence dish picture updated.",
          payload: {
            ...nextPayload,
            header: {
              ...nextPayload.header,
              menu_price: menuPrice ? Number(menuPrice) : nextPayload.header.menu_price ?? null,
              pos_code: posCode.trim() || nextPayload.header.pos_code || null,
              target_food_cost_percent: targetFoodCostPercent
                ? Number(targetFoodCostPercent)
                : nextPayload.header.target_food_cost_percent ?? null,
              location_ids: locationIds.length ? locationIds : nextPayload.header.location_ids ?? null,
            },
          },
          conversation,
          validationWarnings,
        });
        const savedCover = saved.payload?.header?.cover_image_data_url;
        if (!savedCover && nextPayload.header.cover_image_data_url) {
          // Validator historically stripped cover fields — keep the local picture and stay dirty.
          setActiveDraft(saved);
          setPayload({
            ...saved.payload,
            header: {
              ...saved.payload.header,
              cover_image_data_url: nextPayload.header.cover_image_data_url,
              cover_image_mime: nextPayload.header.cover_image_mime,
              cover_image_source: nextPayload.header.cover_image_source,
            },
          });
          setDirty(true);
        } else {
          hydrateDraft(saved);
        }
        void refreshHistory();
        if (!opts?.quiet) {
          toastService.success("Recipe picture saved.");
        }
      } catch {
        setDirty(true);
        if (!opts?.quiet) {
          toastService.info("Picture applied locally — save the draft to keep it.");
        }
      }
    },
    [
      activeDraft,
      conversation,
      hydrateDraft,
      locationIds,
      menuPrice,
      posCode,
      refreshHistory,
      targetFoodCostPercent,
      validationWarnings,
    ],
  );

  const applyCoverAndPersist = useCallback(
    async (
      cover: { dataUrl: string; mimeType: string; source: string },
      opts?: { quiet?: boolean },
    ) => {
      if (!payload) return;
      const nextPayload: CulinaryStructuredRecipePayload = {
        ...payload,
        header: {
          ...payload.header,
          cover_image_data_url: cover.dataUrl,
          cover_image_mime: cover.mimeType,
          cover_image_source: cover.source,
        },
      };
      await persistPayloadCover(nextPayload, {
        quiet: opts?.quiet,
        changeSummary: "Culinary Intelligence dish picture applied.",
      });
    },
    [payload, persistPayloadCover],
  );

  const handleGenerateCover = useCallback(async () => {
    const name = (payload?.header.proposed_name || recipeName || activeDraft?.recipeName || "").trim();
    if (!name) {
      toastService.error("Enter a recipe name before generating a picture.");
      return;
    }
    if (activeDraft?.id) {
      coverSkippedRef.current.delete(activeDraft.id);
      coverAttemptedRef.current.add(activeDraft.id);
    }
    setCoverBusy(true);
    try {
      const cover = await generateCulinaryDishCover({
        recipeName: name,
        cuisine: payload?.header.cuisine,
        category: payload?.header.category,
        cookingMethod: payload?.header.cooking_method,
        preferredProvider: preferredProvider !== "AUTO" ? preferredProvider : null,
      });
      if (!cover.dataUrl) {
        throw new Error("Culinary Intelligence did not return a picture.");
      }
      await applyCoverAndPersist(cover, { quiet: true });
      toastService.success(
        cover.source === "AI_GENERATED"
          ? "Dish picture created with Gemini."
          : cover.source === "GOOGLE_SEARCH"
            ? "Dish picture found via Google image search."
            : cover.source === "WEB_PHOTO"
              ? "Dish picture found from culinary web sources."
              : "Illustration applied — Gemini photo unavailable. Check Gemini image model access in AI Engine Setup.",
      );
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Unable to generate dish picture.");
    } finally {
      setCoverBusy(false);
    }
  }, [
    activeDraft?.id,
    activeDraft?.recipeName,
    applyCoverAndPersist,
    payload?.header.category,
    payload?.header.cooking_method,
    payload?.header.cuisine,
    payload?.header.proposed_name,
    preferredProvider,
    recipeName,
  ]);

  const handleUploadCover = useCallback(
    async (file: File) => {
      if (activeDraft?.id) {
        coverSkippedRef.current.delete(activeDraft.id);
        coverAttemptedRef.current.add(activeDraft.id);
      }
      setCoverBusy(true);
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("Could not read the selected picture."));
          reader.readAsDataURL(file);
        });
        await applyCoverAndPersist(
          {
            dataUrl,
            mimeType: file.type || "image/jpeg",
            source: "UPLOAD",
          },
          { quiet: true },
        );
        toastService.success("Recipe picture updated.");
      } catch (err: unknown) {
        toastService.error(err instanceof Error ? err.message : "Unable to upload picture.");
      } finally {
        setCoverBusy(false);
      }
    },
    [activeDraft?.id, applyCoverAndPersist],
  );

  const handleRemoveCover = useCallback(() => {
    if (activeDraft?.id) {
      coverSkippedRef.current.add(activeDraft.id);
      coverAttemptedRef.current.add(activeDraft.id);
    }
    if (!payload) return;
    const nextPayload: CulinaryStructuredRecipePayload = {
      ...payload,
      header: {
        ...payload.header,
        cover_image_data_url: null,
        cover_image_mime: null,
        cover_image_source: null,
      },
    };
    void persistPayloadCover(nextPayload, {
      quiet: true,
      changeSummary: "Recipe picture removed.",
    });
  }, [activeDraft?.id, payload, persistPayloadCover]);

  // Default dish picture; upgrade illustrations; re-fetch WEB_PHOTO once with relevance filter.
  useEffect(() => {
    if (generating || contextLoading) return;
    if (!activeDraft?.id || !payload) return;
    if (coverSkippedRef.current.has(activeDraft.id)) return;

    const existing = payload.header.cover_image_data_url;
    const source = (payload.header.cover_image_source || "").toUpperCase();
    const isIllustration =
      source === "AI_ILLUSTRATION" ||
      (Boolean(existing) && (payload.header.cover_image_mime || "").includes("svg"));
    const isUnverifiedWebPhoto = source === "WEB_PHOTO" || source === "GOOGLE_SEARCH";
    const needsPhoto = !existing || isIllustration || isUnverifiedWebPhoto;
    if (!needsPhoto) {
      coverAttemptedRef.current.add(activeDraft.id);
      return;
    }
    const draftId = activeDraft.id;
    const relevanceKey = `relevance:${draftId}`;
    const upgradeKey = `upgrade:${draftId}`;
    if (isUnverifiedWebPhoto && coverAttemptedRef.current.has(relevanceKey)) return;
    if (isIllustration && coverAttemptedRef.current.has(upgradeKey)) return;
    if (!existing && coverAttemptedRef.current.has(draftId)) return;
    if (existing && !isIllustration && !isUnverifiedWebPhoto && coverAttemptedRef.current.has(draftId)) return;

    const name = (payload.header.proposed_name || activeDraft.recipeName || "").trim();
    if (!name || name.toLowerCase() === "new recipe") return;

    const cuisine = payload.header.cuisine;
    const category = payload.header.category;
    const cookingMethod = payload.header.cooking_method;
    const snapshotPayload = payload;
    const attemptKey = isUnverifiedWebPhoto ? relevanceKey : isIllustration ? upgradeKey : draftId;

    coverAttemptedRef.current.add(attemptKey);
    coverAttemptedRef.current.add(draftId);
    let cancelled = false;
    void (async () => {
      setCoverBusy(true);
      try {
        const cover = await generateCulinaryDishCover({
          recipeName: name,
          cuisine,
          category,
          cookingMethod,
          preferredProvider: preferredProvider !== "AUTO" ? preferredProvider : null,
        });
        if (cancelled || !cover.dataUrl) {
          coverAttemptedRef.current.delete(attemptKey);
          if (!existing) coverAttemptedRef.current.delete(draftId);
          return;
        }
        const coverSource = (cover.source || "").toUpperCase();
        const isReal =
          coverSource === "AI_GENERATED" ||
          coverSource === "GOOGLE_SEARCH" ||
          coverSource === "WEB_PHOTO" ||
          coverSource === "UPLOAD";
        // Keep an existing picture if refresh cannot find a relevant real photo.
        if (existing && !isReal) {
          return;
        }
        // Relevance re-check for prior web photos: only replace when we got a real photo back.
        if (isUnverifiedWebPhoto && !isReal) {
          return;
        }
        const nextPayload: CulinaryStructuredRecipePayload = {
          ...snapshotPayload,
          header: {
            ...snapshotPayload.header,
            cover_image_data_url: cover.dataUrl,
            cover_image_mime: cover.mimeType,
            cover_image_source: cover.source,
          },
        };
        await persistPayloadCover(nextPayload, {
          quiet: true,
          changeSummary: isUnverifiedWebPhoto
            ? "Culinary Intelligence replaced dish picture with a relevance-matched photo."
            : isIllustration
              ? "Culinary Intelligence upgraded dish picture to a real photo."
              : "Culinary Intelligence dish picture applied by default.",
        });
      } catch {
        coverAttemptedRef.current.delete(attemptKey);
        if (!existing) coverAttemptedRef.current.delete(draftId);
      } finally {
        setCoverBusy(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one auto-cover attempt per draft id / illustration upgrade
  }, [
    activeDraft?.id,
    generating,
    contextLoading,
    payload?.header.cover_image_data_url,
    payload?.header.cover_image_source,
    payload?.header.proposed_name,
  ]);

  const handleDeleteDraft = async (draftId: string) => {
    setDeletingDraftId(draftId);
    try {
      await deleteCulinaryRecipeDraft(draftId);
      await refreshHistory();
      toastService.success("Recipe draft deleted.");
      if (activeDraft?.id === draftId) {
        setActiveDraft(null);
        setPayload(null);
        setStudioCosting(null);
        if (autoCreateManualDraft) {
          onManualDraftExit?.();
        }
      }
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Failed to delete recipe draft.");
    } finally {
      setDeletingDraftId(null);
    }
  };

  const handleExport = async (format: "JSON" | "CSV") => {
    if (!activeDraft) return;
    try {
      const { blob, filename } = await exportCulinaryRecipeDraft(activeDraft.id, format);
      triggerBlobDownload(blob, filename);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Export failed.");
    }
  };

  const revisionComparison = useMemo(() => {
    if (!activeDraft || !payload || compareRevisionNumber == null) return null;
    const rev = activeDraft.revisions.find((r) => r.revisionNumber === compareRevisionNumber);
    if (!rev) return null;
    return compareRecipePayloads(rev.payload, payload);
  }, [activeDraft, payload, compareRevisionNumber]);

  const activeScalingDisplay = serverScaleResult ?? localScalePreview;

  if (manualBootstrapping && !activeDraft) {
    return (
      <div className="cs2-shell cs2-shell--creation-studio" data-testid="culinary-recipe-planner-workspace">
        <Loader label="Opening Recipe Creation Studio…" />
      </div>
    );
  }

  return (
    <div className={`cs2-shell${activeDraft && payload ? " cs2-shell--creation-studio" : ""}`} data-testid="culinary-recipe-planner-workspace">
      {workspaceMode === "PHASE0_DEMO" ? (
        <>
          <div className="cs2-banner" role="status">
            <div>
              <strong>PREVIEW DATA — ILLUSTRATIVE RECIPE ONLY ({DEMO_SALMON_RECIPE.title})</strong>
              <div>
                Isolated deterministic scaling &amp; costing simulator. Switch back to &ldquo;AI Recipe Builder&rdquo;
                for real AI recipe generation and tenant draft management.
              </div>
            </div>
            <span className="cs2-badge cs2-badge--demo">Interactive Preview</span>
          </div>

          <section className="cs2-card" aria-label="Interactive Recipe Scaling Controls">
            <div className="cs2-card__head">
              <h3 className="cs2-card__title">Interactive Recipe Scaling Controls</h3>
              <div className="cs2-actions-row">
                <span className="cs2-badge cs2-badge--demo">Scale Factor: {demoResult.scaleFactor}x</span>
                <button
                  type="button"
                  className="sila-btn sila-btn--sm sila-btn--secondary"
                  onClick={() => {
                    setDemoServings(10);
                    setDemoServingSizeGrams(180);
                    setDemoPrepBufferPercent(0);
                    setDemoWasteAllowancePercent(0);
                    setDemoIngredients(DEMO_SALMON_RECIPE.ingredients);
                  }}
                >
                  Reset Demonstration
                </button>
              </div>
            </div>

            <div className="cs2-form-grid">
              <div className="cs2-slider-row">
                <label className="sila-label" htmlFor="cs2-scale-servings">
                  Target Servings: <strong>{demoServings}</strong> (base: {DEMO_SALMON_RECIPE.baseServings})
                </label>
                <input
                  id="cs2-scale-servings"
                  type="range"
                  min={1}
                  max={500}
                  value={demoServings}
                  onChange={(e) => setDemoServings(Number(e.target.value))}
                />
                <input
                  type="number"
                  className="sila-input"
                  aria-label="Target servings numeric input"
                  min={1}
                  max={5000}
                  value={demoServings}
                  onChange={(e) => setDemoServings(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>

              <div className="cs2-slider-row">
                <label className="sila-label" htmlFor="cs2-scale-size">
                  Portion Size (g): <strong>{demoServingSizeGrams} g</strong> (base: 180 g)
                </label>
                <input
                  id="cs2-scale-size"
                  type="range"
                  min={80}
                  max={400}
                  step={10}
                  value={demoServingSizeGrams}
                  onChange={(e) => setDemoServingSizeGrams(Number(e.target.value))}
                />
              </div>

              <div className="cs2-slider-row">
                <label className="sila-label" htmlFor="cs2-scale-prep">
                  Preparation Buffer: <strong>{demoPrepBufferPercent}%</strong>
                </label>
                <input
                  id="cs2-scale-prep"
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={demoPrepBufferPercent}
                  onChange={(e) => setDemoPrepBufferPercent(Number(e.target.value))}
                />
              </div>

              <div className="cs2-slider-row">
                <label className="sila-label" htmlFor="cs2-scale-waste">
                  Waste Allowance: <strong>{demoWasteAllowancePercent}%</strong>
                </label>
                <input
                  id="cs2-scale-waste"
                  type="range"
                  min={0}
                  max={25}
                  step={1}
                  value={demoWasteAllowancePercent}
                  onChange={(e) => setDemoWasteAllowancePercent(Number(e.target.value))}
                />
              </div>
            </div>
          </section>

          <section className="cs2-card">
            <div className="cs2-table-wrap">
              <table className="cs2-table" data-testid="recipe-scaling-table">
                <thead>
                  <tr>
                    <th>Ingredient</th>
                    <th>Match Status (Demo)</th>
                    <th>Scaling Rule</th>
                    <th className="cs2-num">Base Qty</th>
                    <th className="cs2-num">Scaled Qty</th>
                    <th className="cs2-num">Gross w/ Buffers</th>
                    <th>UOM</th>
                    <th className="cs2-num">Scaled Ext. Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {demoResult.items.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.name}</strong></td>
                      <td>{item.demoMaterialRef ?? "Unmatched"}</td>
                      <td>
                        <select
                          className="sila-select"
                          value={item.scalingRule}
                          onChange={(e) =>
                            setDemoIngredients((prev) =>
                              prev.map((row) =>
                                row.id === item.id ? { ...row, scalingRule: e.target.value as ScalingRule } : row
                              )
                            )
                          }
                        >
                          {(Object.keys(RULE_LABELS) as ScalingRule[]).map((rk) => (
                            <option key={rk} value={rk}>{RULE_LABELS[rk]}</option>
                          ))}
                        </select>
                      </td>
                      <td className="cs2-num">{item.baseQuantity.toFixed(3)}</td>
                      <td className="cs2-num">{item.scaledQuantity.toFixed(3)}</td>
                      <td className="cs2-num"><strong>{item.grossQuantityWithBuffers.toFixed(3)}</strong></td>
                      <td>{item.uom}</td>
                      <td className="cs2-num"><strong>AED {item.scaledExtendedCostAed.toFixed(2)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : contextLoading ? (
        <Loader size={24} message="Loading AI Recipe Builder context..." />
      ) : !activeDraft && !showAdvancedBrief ? (
        <>
          {contextError && (
            <div className="cs2-banner cs2-banner--warn" role="alert">
              <div><strong>Context notice:</strong> {contextError}</div>
              <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => loadContextAndHistory()}>
                Retry
              </button>
            </div>
          )}
          <div className="arb-with-drafts">
          <CulinaryAiRecipeBuilderLanding
            prompt={landingPrompt}
            onPromptChange={setLandingPrompt}
            portions={servings}
            onPortionsChange={setServings}
            targetCost={targetCostPerServing}
            onTargetCostChange={setTargetCostPerServing}
            customizeOpen={customizeOpen}
            onCustomizeOpenChange={setCustomizeOpen}
            dietaryText={dietaryText}
            onDietaryTextChange={setDietaryText}
            allergensAvoidText={allergensAvoidText}
            onAllergensAvoidTextChange={setAllergensAvoidText}
            includeText={includeText}
            onIncludeTextChange={setIncludeText}
            excludeText={excludeText}
            onExcludeTextChange={setExcludeText}
            additionalInstructions={additionalInstructions}
            onAdditionalInstructionsChange={setAdditionalInstructions}
            locationIds={locationIds}
            locations={(context?.locations ?? []).map((loc) => ({
              locationId: loc.locationId,
              locationName: loc.locationName,
              locationCode: loc.locationCode,
              outletName: loc.outletName,
            }))}
            onLocationIdsChange={(ids) => {
              void handleLocationIdsChange(ids);
            }}
            generating={generating}
            generationStage={generationStage}
            drafts={drafts}
            onOpenDraft={(draftId) => {
              void handleOpenDraft(draftId);
            }}
            onDeleteDraft={(draftId) => {
              void handleDeleteDraft(draftId);
            }}
            deletingDraftId={deletingDraftId}
            showInlineRecentDrafts={false}
            onGenerate={(action) => {
              void handleLandingGenerate(action);
            }}
            onPickDocument={() => {
              setGenerationMode("DOCUMENT");
              docInputRef.current?.click();
            }}
            onPickPhoto={() => {
              setGenerationMode("DISH_IMAGE");
              photoInputRef.current?.click();
            }}
          />
          <RecentRecipeDraftsAside
            drafts={drafts}
            deletingId={deletingDraftId}
            onOpenDraft={(draftId) => {
              void handleOpenDraft(draftId);
            }}
            onDeleteDraft={(draftId) => {
              void handleDeleteDraft(draftId);
            }}
          />
          </div>
          <input
            ref={docInputRef}
            type="file"
            accept=".pdf,.docx,.xlsx,.txt,application/pdf,text/plain"
            hidden
            onChange={async (event) => {
              await handleDocumentUpload(event);
              if (docExtract || event.target.files?.[0]) {
                setGenerationMode("DOCUMENT");
                // Generate after extract settles in state via follow-up click if needed
              }
            }}
          />
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={async (event) => {
              await handleImageUpload(event);
            }}
          />
          {docExtract ? (
            <div className="cs2-banner cs2-banner--phase" role="status" style={{ maxWidth: 760, margin: "0 auto" }}>
              <div>
                Document ready: <strong>{docExtract.filename}</strong> ({docExtract.line_count} lines)
              </div>
              <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" disabled={generating} onClick={() => void handleGenerate()}>
                Generate from document
              </button>
            </div>
          ) : null}
          {dishImage ? (
            <div className="cs2-banner cs2-banner--phase" role="status" style={{ maxWidth: 760, margin: "0 auto" }}>
              <div>
                Dish photo ready{dishImageName ? `: ${dishImageName}` : ""}. Identity remains uncertain until chef validates.
              </div>
              <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" disabled={generating} onClick={() => void handleGenerate()}>
                Generate from photo
              </button>
            </div>
          ) : null}
          {generationError ? (
            <div className="cs2-banner cs2-banner--warn" role="alert" style={{ maxWidth: 760, margin: "12px auto 0" }}>
              <div><strong>Generation notice:</strong> {generationError}</div>
              <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => void handleLandingGenerate()}>
                Retry
              </button>
            </div>
          ) : null}
          <div style={{ textAlign: "center", marginTop: 8 }}>
            <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => setShowAdvancedBrief(true)}>
              Open advanced brief
            </button>
          </div>
        </>
      ) : (
        <>
          {contextError && (
            <div className="cs2-banner cs2-banner--warn" role="alert">
              <div><strong>Context notice:</strong> {contextError}</div>
              <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => loadContextAndHistory()}>
                Retry
              </button>
            </div>
          )}

          {!activeDraft ? (
            <form className="arb-brief" onSubmit={handleGenerate} data-testid="culinary-planner-inputs">
              <header className="arb-brief__top">
                <div className="arb-brief__top-copy">
                  <button
                    type="button"
                    className="arb-brief__back"
                    onClick={() => setShowAdvancedBrief(false)}
                  >
                    ← Back to AI Recipe Builder
                  </button>
                  <h2>Advanced Recipe Brief</h2>
                  <p>Shape the generation inputs — kitchen, mode, profile, and constraints — then let Culinary Intelligence draft.</p>
                </div>
                <button
                  type="button"
                  className="arb-brief__ghost"
                  onClick={() => setWorkspaceMode("PHASE0_DEMO")}
                >
                  Scaling Simulator
                </button>
              </header>

              <section className="arb-brief__panel" aria-label="Generation mode">
                <div className="arb-brief__panel-head">
                  <h3>How should we generate?</h3>
                  <span>{MODE_OPTIONS.find((m) => m.id === generationMode)?.hint}</span>
                </div>
                <div className="arb-brief__modes" role="tablist" aria-label="Generation Modes">
                  {MODE_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      role="tab"
                      aria-selected={generationMode === m.id}
                      className={`arb-brief__mode ${generationMode === m.id ? "is-active" : ""}`}
                      onClick={() => setGenerationMode(m.id)}
                      title={m.hint}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </section>

              <section className="arb-brief__panel">
                <div className="arb-brief__panel-head">
                  <h3>Dish foundation</h3>
                  <span>Kitchen context and the core brief</span>
                </div>
                <div className="arb-brief__grid">
                  {context && context.locations.length > 0 ? (
                    <div className="arb-brief__field arb-brief__field--wide">
                      <KitchenOutletMultiSelect
                        locations={context.locations.map((loc) => ({
                          locationId: loc.locationId,
                          locationName: loc.locationName,
                          locationCode: loc.locationCode,
                          outletName: loc.outletName,
                        }))}
                        locationIds={locationIds}
                        onLocationIdsChange={(ids) => {
                          void handleLocationIdsChange(ids);
                        }}
                        disabled={generating}
                      />
                    </div>
                  ) : null}

                  <label className="arb-brief__field arb-brief__field--wide">
                    <span>Recipe Name</span>
                    <input
                      id="p1a-name"
                      placeholder="e.g., Butter Chicken"
                      value={recipeName}
                      onChange={(e) => setRecipeName(e.target.value)}
                    />
                  </label>

                  {(generationMode === "DETAILED_INSTRUCTIONS" || generationMode === "DISH_NAME") && (
                    <label className="arb-brief__field arb-brief__field--wide">
                      <span>
                        {generationMode === "DETAILED_INSTRUCTIONS" ? "Detailed Chef Instructions" : "Recipe Description / Brief"}
                      </span>
                      <textarea
                        id="p1a-desc"
                        rows={4}
                        placeholder="e.g., Create a mildly spicy Indian butter chicken recipe for fifty guests using boneless chicken."
                        value={recipeDescription}
                        onChange={(e) => setRecipeDescription(e.target.value)}
                      />
                    </label>
                  )}

                  {generationMode === "EXISTING_RECIPE" && (
                    <label className="arb-brief__field arb-brief__field--wide">
                      <span>Reference Existing Recipe (Read-Only)</span>
                      <select
                        id="p1a-existing"
                        value={sourceRecipeId}
                        onChange={(e) => setSourceRecipeId(e.target.value)}
                      >
                        <option value="">-- Select authorized recipe --</option>
                        {(context?.existingRecipes ?? []).map((r) => (
                          <option key={r.recipeId} value={r.recipeId}>
                            {r.recipeCode} · {r.name} ({r.servingQty} {r.servingUom})
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {generationMode === "AVAILABLE_INGREDIENTS" && (
                    <div className="arb-brief__field arb-brief__field--wide">
                      <span>Available Kitchen Stock (Read-Only)</span>
                      <div className="arb-brief__stock">
                        {(context?.availableStock ?? []).length === 0 ? (
                          <p className="cs2-empty-note">No positive stock rows found for this kitchen; type ingredients below.</p>
                        ) : (
                          context?.availableStock.map((item) => (
                            <label key={item.materialId} className="arb-brief__check">
                              <input
                                type="checkbox"
                                checked={selectedStockIds.includes(item.materialId)}
                                onChange={(e) =>
                                  setSelectedStockIds((prev) =>
                                    e.target.checked
                                      ? [...prev, item.materialId]
                                      : prev.filter((id) => id !== item.materialId)
                                  )
                                }
                              />
                              <span>
                                {item.description} ({item.onHandQty} {item.baseUom})
                              </span>
                            </label>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {generationMode === "DOCUMENT" && (
                    <div className="arb-brief__field arb-brief__field--wide">
                      <span>Upload Recipe Document (PDF, DOCX, XLSX, TXT)</span>
                      <input
                        id="p1a-doc-upload"
                        type="file"
                        accept=".pdf,.docx,.xlsx,.txt"
                        disabled={docUploading}
                        onChange={handleDocumentUpload}
                      />
                      {docUploading && <span className="cs2-empty-note">Extracting document...</span>}
                      {docExtract && (
                        <div className="arb-brief__upload-meta">
                          <strong>{docExtract.filename}</strong> ({docExtract.file_type}) · {docExtract.line_count} lines
                          {docExtract.missing_quantities_detected.length > 0 ? (
                            <div className="cs2-badge cs2-badge--warn">
                              Missing quantities: {docExtract.missing_quantities_detected.length} line(s)
                            </div>
                          ) : null}
                          {docExtract.warnings.map((w, idx) => (
                            <div key={idx} className="arb-brief__warn">{w}</div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {generationMode === "DISH_IMAGE" && (
                    <div className="arb-brief__field arb-brief__field--wide">
                      <span>Upload Dish Photograph (JPG, PNG, WEBP)</span>
                      <input
                        id="p1a-img-upload"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={imageUploading}
                        onChange={handleImageUpload}
                      />
                      {imageUploading && <span className="cs2-empty-note">Validating image...</span>}
                      {dishImage && (
                        <div className="arb-brief__upload-meta arb-brief__upload-meta--image">
                          <img
                            src={`data:${dishImage.mime_type};base64,${dishImage.base64}`}
                            alt={dishImageName ?? "Dish inspiration"}
                          />
                          <p>
                            {dishImageName} ({dishImage.width}x{dishImage.height}). Photo inspiration only — inferred ingredients &amp; quantities will require chef verification.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {generationMode === "BUDGET" && (
                    <>
                      <label className="arb-brief__field">
                        <span>Target Budget ({context?.currency ?? "AED"})</span>
                        <input id="p1a-budget" type="number" step="0.5" value={targetIngredientBudget} onChange={(e) => setTargetIngredientBudget(e.target.value)} />
                      </label>
                      <label className="arb-brief__field">
                        <span>Cost / Serving</span>
                        <input id="p1a-cps" type="number" step="0.5" value={targetCostPerServing} onChange={(e) => setTargetCostPerServing(e.target.value)} />
                      </label>
                      <label className="arb-brief__field">
                        <span>Target Selling Price</span>
                        <input id="p1a-sell" type="number" step="0.5" value={targetSellingPrice} onChange={(e) => setTargetSellingPrice(e.target.value)} />
                      </label>
                      <label className="arb-brief__field">
                        <span>Target Food Cost %</span>
                        <input id="p1a-fcp" type="number" step="1" value={targetFoodCostPercent} onChange={(e) => setTargetFoodCostPercent(e.target.value)} />
                      </label>
                    </>
                  )}
                </div>
              </section>

              <section className="arb-brief__panel">
                <div className="arb-brief__panel-head">
                  <h3>Profile &amp; yield</h3>
                  <span>Cuisine, portions, and cooking style</span>
                </div>
                <div className="arb-brief__grid">
                  <label className="arb-brief__field">
                    <span>Cuisine</span>
                    <input id="p1a-cuisine" placeholder="e.g., Indian" value={cuisine} onChange={(e) => setCuisine(e.target.value)} />
                  </label>
                  <label className="arb-brief__field">
                    <span>Category</span>
                    <input id="p1a-category" placeholder="e.g., Main Course" value={category} onChange={(e) => setCategory(e.target.value)} />
                  </label>
                  <label className="arb-brief__field">
                    <span>Servings</span>
                    <input id="p1a-servings" type="number" min={1} value={servings} onChange={(e) => setServings(Math.max(1, Number(e.target.value) || 1))} />
                  </label>
                  <label className="arb-brief__field">
                    <span>Serving Size</span>
                    <div className="arb-brief__split">
                      <input id="p1a-size" type="number" min={1} value={servingSize} onChange={(e) => setServingSize(Math.max(1, Number(e.target.value) || 100))} />
                      <select aria-label="Serving UOM" value={servingUom} onChange={(e) => setServingUom(e.target.value)}>
                        <option value="G">G</option>
                        <option value="ML">ML</option>
                        <option value="EA">EA</option>
                      </select>
                    </div>
                  </label>
                  <label className="arb-brief__field">
                    <span>Recipe Type</span>
                    <select id="p1a-rtype" value={recipeType} onChange={(e) => setRecipeType(e.target.value)}>
                      <option value="STANDARD_RECIPE">Standard Recipe</option>
                      <option value="SUB_RECIPE">Sub-Recipe / Base</option>
                      <option value="BANQUET_BATCH">Banquet / Buffet Batch</option>
                    </select>
                  </label>
                  <label className="arb-brief__field">
                    <span>Spice Level</span>
                    <select id="p1a-spice" value={spiceLevel} onChange={(e) => setSpiceLevel(e.target.value)}>
                      <option value="MILD">Mild</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="SPICY">Spicy</option>
                      <option value="NONE">None</option>
                    </select>
                  </label>
                  <label className="arb-brief__field">
                    <span>Prep Style</span>
                    <input id="p1a-prepstyle" placeholder="e.g., Scratch" value={prepStyle} onChange={(e) => setPrepStyle(e.target.value)} />
                  </label>
                  <label className="arb-brief__field">
                    <span>Cooking Method</span>
                    <input id="p1a-method" placeholder="e.g., Simmer / Grill" value={cookingMethod} onChange={(e) => setCookingMethod(e.target.value)} />
                  </label>
                </div>
              </section>

              <section className="arb-brief__panel">
                <div className="arb-brief__panel-head">
                  <h3>Constraints &amp; preferences</h3>
                  <span>Dietary rules, ingredients, and chef notes</span>
                </div>
                <div className="arb-brief__grid">
                  <label className="arb-brief__field arb-brief__field--wide">
                    <span>Dietary Preferences</span>
                    <input id="p1a-dietary" placeholder="e.g., Halal, Gluten-free" value={dietaryText} onChange={(e) => setDietaryText(e.target.value)} />
                  </label>
                  <label className="arb-brief__field">
                    <span>Ingredients to Include</span>
                    <input id="p1a-include" placeholder="e.g., Boneless chicken, Cream" value={includeText} onChange={(e) => setIncludeText(e.target.value)} />
                  </label>
                  <label className="arb-brief__field">
                    <span>Ingredients to Exclude</span>
                    <input id="p1a-exclude" placeholder="e.g., Cashews, Garlic" value={excludeText} onChange={(e) => setExcludeText(e.target.value)} />
                  </label>
                  <label className="arb-brief__field">
                    <span>Allergens to Avoid</span>
                    <input id="p1a-allergens" placeholder="e.g., Peanuts, Shellfish" value={allergensAvoidText} onChange={(e) => setAllergensAvoidText(e.target.value)} />
                  </label>
                  <label className="arb-brief__field">
                    <span>Preferred Ingredients</span>
                    <input id="p1a-preferred" placeholder="e.g., Kashmiri chilli, Ghee" value={preferredText} onChange={(e) => setPreferredText(e.target.value)} />
                  </label>
                  <label className="arb-brief__field arb-brief__field--wide">
                    <span>Additional Instructions</span>
                    <textarea id="p1a-notes" rows={3} placeholder="Plating, buffet hold, equipment constraints..." value={additionalInstructions} onChange={(e) => setAdditionalInstructions(e.target.value)} />
                  </label>
                  <label className="arb-brief__field arb-brief__field--wide">
                    <span>AI Engine</span>
                    <select
                      id="p1a-provider"
                      disabled={!context?.canSelectProvider}
                      value={preferredProvider}
                      onChange={(e) => setPreferredProvider(e.target.value)}
                    >
                      <option value="AUTO">Configured Default ({context?.operatingMode ?? "LOCAL"})</option>
                      {(context?.enabledProviders ?? []).map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                    {!context?.canSelectProvider ? (
                      <em className="arb-brief__hint">Using administrator-configured engine ({context?.operatingMode ?? "LOCAL"}).</em>
                    ) : null}
                  </label>
                </div>
              </section>

              <footer className="arb-brief__footer">
                <div className="arb-brief__footer-status" aria-live="polite">
                  {generationStage ? (
                    <span className={generating ? "is-active" : "is-done"}>
                      {generating ? "●" : "✓"} {generationStage}
                    </span>
                  ) : (
                    <span>Ready when you are</span>
                  )}
                </div>
                <div className="arb-brief__footer-actions">
                  {generating ? (
                    <button type="button" className="arb-brief__ghost" onClick={handleCancelGeneration}>
                      Cancel
                    </button>
                  ) : null}
                  <button
                    type="submit"
                    className="arb-brief__generate"
                    disabled={generating}
                    data-testid="p1a-generate-btn"
                  >
                    {generating ? "Generating..." : "Generate Recipe"}
                  </button>
                </div>
              </footer>

              {generationError ? (
                <div className="cs2-banner cs2-banner--warn" role="alert">
                  <div style={{ fontSize: 12 }}>
                    <strong>Generation notice:</strong> {generationError}
                  </div>
                  <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => handleGenerate()}>
                    Retry
                  </button>
                </div>
              ) : null}
            </form>
          ) : (
          activeDraft && payload ? (
            <div className="rcs-with-drafts">
            <SilaRecipeCreationStudio
              draft={activeDraft}
              payload={payload}
              locations={context?.locations ?? []}
              selectedLocationIds={locationIds.length ? locationIds : activeDraft.locationId ? [activeDraft.locationId] : []}
              currency={context?.currency ?? "AED"}
              costing={studioCosting}
              menuPrice={menuPrice}
              posCode={posCode}
              targetFoodCostPercent={targetFoodCostPercent || "30"}
              lineByTempRef={materialOps.lineByTempRef}
              materialWorkspace={materialOps.workspace}
              matchingMaterials={materialOps.matching || materialOps.loading}
              matchSummary={materialOps.matchSummary}
              intelCollapsed={intelCollapsed}
              onIntelCollapsedChange={setIntelCollapsed}
              saving={saving}
              dirty={dirty}
              lastSavedLabel={activeDraft.updatedOnUtc ? new Date(activeDraft.updatedOnUtc).toLocaleString() : "Saved"}
              refineInstruction={refineInstruction}
              refining={refining}
              onRefineInstructionChange={setRefineInstruction}
              onRefine={(prompt) => { void handleRefine(prompt); }}
              onPayloadHeaderChange={handlePayloadHeaderChange}
              onIngredientChange={handleIngredientChange}
              onIngredientRemove={handleRemoveIngredient}
              onIngredientDuplicate={handleDuplicateIngredient}
              onAddIngredient={handleAddIngredient}
              classicIngredientsPage={autoCreateManualDraft}
              onAddCatalogMaterials={autoCreateManualDraft ? handleAddCatalogMaterials : undefined}
              onAddCatalogSubRecipe={handleAddCatalogSubRecipe}
              onRemoveCatalogSubRecipe={handleRemoveCatalogSubRecipe}
              onMenuPriceChange={setMenuPrice}
              onPosCodeChange={setPosCode}
              onTargetFoodCostPercentChange={setTargetFoodCostPercent}
              onLocationIdsChange={(ids) => { void handleLocationIdsChange(ids); }}
              onRecalculateCosting={() => { void handleRecalculateStudioCosting(); }}
              onSaveDraft={() => { void handleSaveDraft("CHEF_REVIEW"); }}
              onSubmitApproval={() => { void handleSaveDraft("READY_FOR_MATERIAL_MAPPING"); }}
              onCancel={() => { void handleCancelDraft(); }}
              onExport={(format) => { void handleExport(format); }}
              onDuplicate={() => { void handleDuplicateDraft(); }}
              onNewRecipe={handleNewRecipe}
              onCreateMaterial={(index) => setCreateMaterialFor(payload.ingredients[index] ?? null)}
              onCreatePo={(line) => setCreatePoFor(line)}
              recentDrafts={drafts}
              deletingDraftId={deletingDraftId}
              onOpenRecentDraft={(draftId) => { void handleOpenDraft(draftId); }}
              onDeleteRecentDraft={(draftId) => { void handleDeleteDraft(draftId); }}
              coverBusy={coverBusy}
              onGenerateCover={() => { void handleGenerateCover(); }}
              onUploadCover={(file) => handleUploadCover(file)}
              onRemoveCover={handleRemoveCover}
              outletDrafts={outletCostingDrafts}
              onOutletDraftsChange={setOutletCostingDrafts}
              pendingRefine={pendingRefine}
              onAcceptRefine={handleAcceptProposed}
              onRejectRefine={handleRejectProposed}
              onAiMatchAll={() => {
                void (async () => {
                  try {
                    const ws = await materialOps.matchAll();
                    toastService.success(
                      ws
                        ? `AI Match All complete — ${ws.kpis.confirmedMappings + ws.kpis.exactMatches} matched, ${ws.kpis.pendingReview} need review, ${ws.kpis.missingMaterials} unresolved.`
                        : "AI Match All complete.",
                    );
                    await handleRecalculateStudioCosting();
                  } catch (err) {
                    toastService.error(err instanceof Error ? err.message : "AI Match All failed.");
                  }
                })();
              }}
              onConfirmMaterialMapping={(index, material) => {
                void (async () => {
                  const ingredient = payload.ingredients[index];
                  if (!activeDraft?.id || !ingredient) return;
                  try {
                    const line = materialOps.lineByTempRef.get(ingredient.temp_ref);
                    await confirmMaterialMapping(activeDraft.id, ingredient.temp_ref, {
                      expectedMappingRevision: line?.mappingRevision,
                      materialId: material.materialId,
                      materialCode: material.materialCode,
                      reason: `Chef confirmed ${ingredient.description} → ${material.materialCode}`,
                      suggestAlias: true,
                    });
                    await materialOps.refresh();
                    await handleRecalculateStudioCosting();
                    toastService.success(`Mapped ${ingredient.description} to ${material.materialCode}.`);
                  } catch (err) {
                    toastService.error(err instanceof Error ? err.message : "Unable to confirm material mapping.");
                  }
                })();
              }}
              prepSlot={
                <div className="rcs-panel">
                  {(payload.instructions ?? []).map((step, idx) => (
                    <div key={`prep-${idx}`} className="cs2-step-card" style={{ marginBottom: 8 }}>
                      <strong>Step {step.step_number}: {step.step_title}</strong>
                      <p style={{ margin: "6px 0 0", color: "#5b6b7c" }}>{step.instruction}</p>
                    </div>
                  ))}
                  {!payload.instructions?.length ? <div className="rcs-empty">No preparation steps yet.</div> : null}
                </div>
              }
              subrecipesSlot={
                <LinkedSubRecipePicker
                  linked={payload.sub_recipes || []}
                  onAdd={handleAddCatalogSubRecipe}
                  onRemove={handleRemoveCatalogSubRecipe}
                />
              }
            />
            </div>
          ) : (
            <div className="cs2-card">
              <p className="cs2-subtitle">Open or generate a recipe draft to enter Recipe Creation Studio.</p>
            </div>
          )
          )}
        </>
      )}

      <CulinaryAiBuilderMaterialCreateModal
        open={Boolean(createMaterialFor)}
        ingredient={createMaterialFor}
        draftId={activeDraft?.id ?? ""}
        propertyId={activeDraft?.propertyId ?? context?.locations.find((l) => l.locationId === locationId)?.propertyId}
        currency={context?.currency ?? "AED"}
        onClose={() => setCreateMaterialFor(null)}
        onSubmitted={(request) => {
          if (createMaterialFor) {
            materialOps.rememberRequest(createMaterialFor.temp_ref, request);
            setPayload((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                ingredients: prev.ingredients.map((ing) =>
                  ing.temp_ref === createMaterialFor.temp_ref
                    ? { ...ing, material_mapping_status: "MATERIAL_REQUEST_SUBMITTED" }
                    : ing,
                ),
              };
            });
            setDirty(true);
          }
          void materialOps.refresh();
        }}
      />
      <CulinaryAiBuilderCreatePoModal
        open={Boolean(createPoFor)}
        line={createPoFor}
        plantCode={materialOps.workspace?.plantCode}
        currency={context?.currency ?? "AED"}
        onClose={() => setCreatePoFor(null)}
        onCreated={() => {
          void materialOps.refresh();
        }}
      />
    </div>
  );
};

export default CulinaryRecipePlannerWorkspace;
