import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader, toastService } from "@vosox/shared-ui";
import {
  cancelCulinaryGeneration,
  cancelCulinaryRecipeDraft,
  duplicateCulinaryRecipeDraft,
  exportCulinaryRecipeDraft,
  extractCulinaryRecipeDocument,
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
  type CulinaryValidationWarning,
} from "../../../../api/silaMe/silaCulinaryRecipesApi";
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
  CulinaryAiBuilderCostingPanel,
  CulinaryAiBuilderCreatePoModal,
  CulinaryAiBuilderMaterialCreateModal,
  resolveIngredientOpsStatus,
  useAiBuilderMaterialWorkspace,
  type OutletCostingDraft,
} from "./CulinaryAiBuilderOps";
import type { SilaCulinaryMaterialMappingLine } from "../../../../api/silaMe/silaCulinaryMaterialsApi";
import "../SilaRecipeStudio.css";
import "./CulinarySuite.css";
import "./CulinaryAiRecipeBuilderLanding.css";

interface CulinaryRecipePlannerWorkspaceProps {
  onOpenWorkspace: (target: CulinaryWorkspaceKind) => void;
  onContinueToMaterialMapping?: (draftId: string) => void;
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
}) => {
  // Switch between Live AI Recipe Builder and Scaling Simulator (preview / AI Setup adjacent)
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

  // Left Panel Inputs (Modes A-G)
  const [generationMode, setGenerationMode] = useState<CulinaryGenerationMode>("DISH_NAME");
  const [locationIds, setLocationIds] = useState<string[]>([]);
  const locationId = locationIds[0] ?? "";
  const [menuPrice, setMenuPrice] = useState("");
  const [posCode, setPosCode] = useState("");
  const [outletCostingDrafts, setOutletCostingDrafts] = useState<OutletCostingDraft[]>([]);
  const [createMaterialFor, setCreateMaterialFor] = useState<CulinaryIngredientLine | null>(null);
  const [createPoFor, setCreatePoFor] = useState<SilaCulinaryMaterialMappingLine | null>(null);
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
    setDirty(false);
  }, []);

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
      additionalInstructions: string;
      servings: number;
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
          recipeDescription: recipeDescription.trim(),
          cuisine: cuisine.trim(),
          category: category.trim(),
          recipeType,
          servings: portionCount,
          servingSize: Math.max(1, servingSize),
          servingUom,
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

      setGenerationStage("Ready for chef review");
      hydrateDraft(result);
      setShowAdvancedBrief(false);
      setDraftWorkspaceTab("ingredients");
      await refreshHistory();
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
    const prompt =
      action === "stock" && !landingPrompt.trim()
        ? "What can I cook with available kitchen stock?"
        : landingPrompt.trim();
    if (!prompt) {
      toastService.error("Enter a dish name or culinary brief first.");
      return;
    }

    const inferred = inferCulinaryBriefFromPrompt(prompt, { forceMode });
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

    setRecipeName(inferred.recipeName);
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
      recipeName: inferred.recipeName,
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

  const handleRemoveIngredient = (idx: number) => {
    updatePayload((prev) => ({
      ...prev,
      ingredients: prev.ingredients.filter((_, i) => i !== idx),
    }));
  };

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
      toastService.success(`Saved draft ${saved.draftReference} (Rev ${saved.revisionNumber}).`);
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
    if (!activeDraft) return;
    try {
      const cancelled = await cancelCulinaryRecipeDraft(activeDraft.id);
      hydrateDraft(cancelled);
      await refreshHistory();
      toastService.info(`Draft ${cancelled.draftReference} marked CANCELLED.`);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Failed to cancel draft.");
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

  return (
    <div className="cs2-shell" data-testid="culinary-recipe-planner-workspace">
      {activeDraft ? (
        <div className="cs2-header cs2-header--compact">
          <p className="cs2-subtitle" style={{ margin: 0 }}>
            Enter a dish name — SILA Culinary Intelligence prepares ingredients, mapping, stock checks, and costing for chef review.
          </p>
          <div className="cs2-actions-row">
            <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={handleNewRecipe}>
              New Recipe
            </button>
          </div>
        </div>
      ) : null}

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

          {activeDraft ? (
            <div className="arb-compact-draft" role="status">
              Draft · Isolated from Recipe Master until approved · {activeDraft.status}
            </div>
          ) : null}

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
          <div className="cs2-planner-grid cs2-planner-grid--focused">
            {/* CENTER PANEL — MAIN WORKSPACE (RECIPE OUTPUT & EDITOR) */}
            <div className="cs2-shell arb-workspace" data-testid="culinary-planner-editor">
              {!payload ? (
                <section className="cs2-card">
                  <div className="cs2-card__head">
                    <h3 className="cs2-card__title">Interactive Recipe Workspace</h3>
                    <span className="cs2-badge cs2-badge--planned">Awaiting generation</span>
                  </div>
                  <p className="cs2-subtitle">
                    Use the AI Recipe Builder landing or this advanced brief to generate a structured draft.
                  </p>
                </section>
              ) : (
                <>
                  <section className="arb-workspace__top" data-testid="ai-recipe-workspace-header">
                    <div>
                      <div className="arb-workspace__meta">
                        <span className="arb-compact-draft">
                          {activeDraft?.status ?? "GENERATED"} · Rev {activeDraft?.revisionNumber ?? 1}
                        </span>
                        {dirty ? <span className="cs2-badge cs2-badge--warn">Unsaved</span> : null}
                        <span>{payload.header.cuisine || "Cuisine TBD"}</span>
                        <span>·</span>
                        <span>{payload.header.category || "Category TBD"}</span>
                        {context?.locations.find((l) => l.locationId === locationId)?.locationName ? (
                          <>
                            <span>·</span>
                            <span>{context.locations.find((l) => l.locationId === locationId)?.locationName}</span>
                          </>
                        ) : null}
                      </div>
                      <h2>{payload.header.proposed_name}</h2>
                      <p className="cs2-subtitle" style={{ margin: 0 }}>
                        {payload.header.description || "AI-generated draft ready for chef review."}
                      </p>
                      <div className="arb-workspace__tabs" role="tablist" aria-label="Recipe sections">
                        {(
                          [
                            ["ingredients", "Ingredients"],
                            ["prep", "Preparation & Cooking"],
                            ["subrecipes", "Sub-recipes"],
                            ["costing", "Costing"],
                            ["nutrition", "Nutrition & Allergens"],
                            ["ai", "AI Recommendations"],
                          ] as Array<[DraftWorkspaceTab, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            role="tab"
                            aria-selected={draftWorkspaceTab === id}
                            className={draftWorkspaceTab === id ? "is-active" : undefined}
                            onClick={() => setDraftWorkspaceTab(id)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="arb-workspace__metrics">
                      <div>
                        <em>Portions</em>
                        <strong>{scaleTargetServings}</strong>
                      </div>
                      <div>
                        <em>Scale factor</em>
                        <strong>{activeScalingDisplay?.linear_factor ?? 1}x</strong>
                      </div>
                      <div>
                        <em>Costing</em>
                        <strong>
                          {payload.cost_validation_note?.includes("pending")
                            ? "Incomplete"
                            : "Mapped prices"}
                        </strong>
                      </div>
                      <div>
                        <em>Prep / Cook</em>
                        <strong>
                          {payload.header.prep_duration_minutes || 0} / {payload.header.cook_duration_minutes || 0} min
                        </strong>
                      </div>
                      <div>
                        <em>Ingredients</em>
                        <strong>{payload.ingredients.length}</strong>
                      </div>
                    </div>
                  </section>

                  <div className="cs2-actions-row" style={{ flexWrap: "wrap" }}>
                    {[1, 10, 25, 50, 100, 250, 500].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`sila-btn sila-btn--sm ${scaleTargetServings === n ? "sila-btn--primary" : "sila-btn--secondary"}`}
                        onClick={() => setScaleTargetServings(n)}
                      >
                        {n}
                      </button>
                    ))}
                    <label className="cs2-checkbox-row" style={{ fontSize: 12 }}>
                      Custom
                      <input
                        type="number"
                        min={1}
                        max={5000}
                        className="sila-input"
                        style={{ width: 88, marginLeft: 6 }}
                        value={scaleTargetServings}
                        onChange={(e) => setScaleTargetServings(Math.max(1, Number(e.target.value) || 1))}
                      />
                    </label>
                  </div>

                  <div className="cs2-actions-row" style={{ flexWrap: "wrap" }} aria-label="Recipe options">
                    {(
                      [
                        ["Standard", "Keep a balanced standard culinary composition for this dish."],
                        ["Premium", "Create a premium variant using higher-quality eligible ingredients and refined plating."],
                        ["Economical", "Create an economical variant that lowers cost without breaking culinary requirements."],
                        ["Stock Optimized", "Optimize this recipe to prioritize ingredients already available in authorized kitchen stock."],
                        ["Authentic", "Create an authentic traditional variant of this recipe."],
                        ["Healthy", "Create a healthier composition aligned with defined nutritional preferences."],
                      ] as Array<[string, string]>
                    ).map(([label, instruction]) => (
                      <button
                        key={label}
                        type="button"
                        className="sila-btn sila-btn--sm sila-btn--secondary"
                        disabled={refining}
                        onClick={() => void handleRefine(instruction)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Header & Provenance (editable fields) */}
                  <section className="cs2-card">
                    <div className="cs2-card__head">
                      <div>
                        <span className="cs2-badge cs2-badge--indigo">SILA Culinary Intelligence</span>
                        {dirty && (
                          <span className="cs2-badge cs2-badge--warn" style={{ marginLeft: 6 }}>Unsaved Edits</span>
                        )}
                      </div>
                    </div>

                    <div className="cs2-form-grid">
                      <div className="sila-field">
                        <label className="sila-label" htmlFor="p1a-edit-name">Recipe Title</label>
                        <input
                          id="p1a-edit-name"
                          className="sila-input"
                          value={payload.header.proposed_name}
                          onChange={(e) =>
                            updatePayload((p) => ({ ...p, header: { ...p.header, proposed_name: e.target.value } }))
                          }
                        />
                      </div>
                      <div className="sila-field">
                        <label className="sila-label" htmlFor="p1a-edit-cuisine">Cuisine</label>
                        <input
                          id="p1a-edit-cuisine"
                          className="sila-input"
                          value={payload.header.cuisine}
                          onChange={(e) =>
                            updatePayload((p) => ({ ...p, header: { ...p.header, cuisine: e.target.value } }))
                          }
                        />
                      </div>
                      <div className="sila-field">
                        <label className="sila-label" htmlFor="p1a-edit-cat">Category</label>
                        <input
                          id="p1a-edit-cat"
                          className="sila-input"
                          value={payload.header.category}
                          onChange={(e) =>
                            updatePayload((p) => ({ ...p, header: { ...p.header, category: e.target.value } }))
                          }
                        />
                      </div>
                      <div className="sila-field">
                        <label className="sila-label" htmlFor="p1a-edit-prepmin">Prep / Cook (min)</label>
                        <div style={{ display: "flex", gap: 6 }}>
                          <input
                            id="p1a-edit-prepmin"
                            type="number"
                            min={0}
                            className="sila-input"
                            value={payload.header.prep_duration_minutes}
                            onChange={(e) => {
                              const prep = Math.max(0, Number(e.target.value) || 0);
                              updatePayload((p) => ({
                                ...p,
                                header: {
                                  ...p.header,
                                  prep_duration_minutes: prep,
                                  total_duration_minutes: prep + p.header.cook_duration_minutes,
                                },
                              }));
                            }}
                          />
                          <input
                            aria-label="Cook duration minutes"
                            type="number"
                            min={0}
                            className="sila-input"
                            value={payload.header.cook_duration_minutes}
                            onChange={(e) => {
                              const cook = Math.max(0, Number(e.target.value) || 0);
                              updatePayload((p) => ({
                                ...p,
                                header: {
                                  ...p.header,
                                  cook_duration_minutes: cook,
                                  total_duration_minutes: p.header.prep_duration_minutes + cook,
                                },
                              }));
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="sila-field" style={{ marginTop: 10 }}>
                      <label className="sila-label" htmlFor="p1a-edit-desc">Description</label>
                      <textarea
                        id="p1a-edit-desc"
                        className="sila-input"
                        rows={2}
                        value={payload.header.description}
                        onChange={(e) =>
                          updatePayload((p) => ({ ...p, header: { ...p.header, description: e.target.value } }))
                        }
                      />
                    </div>

                    <div className="cs2-actions-row" style={{ marginTop: 10 }}>
                      <span className="cs2-badge cs2-badge--warn">{payload.cost_validation_note}</span>
                      <span className="cs2-badge cs2-badge--planned">
                        Nutrition: {payload.header.nutrition_status}
                      </span>
                      {payload.header.chef_verification_required && (
                        <span className="cs2-badge cs2-badge--warn">Chef Verification Required</span>
                      )}
                    </div>

                    {payload.visually_observed_characteristics.length > 0 && (
                      <div className="cs2-banner" style={{ marginTop: 10 }}>
                        <div>
                          <strong>Dish Image Visual vs Inferred Separation:</strong>
                          <div style={{ fontSize: 12 }}>
                            Observed: {payload.visually_observed_characteristics.join("; ")}
                          </div>
                          {payload.inferred_uncertain_items.length > 0 && (
                            <div style={{ fontSize: 12 }}>
                              AI-Inferred / Uncertain Quantities: {payload.inferred_uncertain_items.join("; ")}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </section>

                  {draftWorkspaceTab === "costing" && activeDraft ? (
                    <CulinaryAiBuilderCostingPanel
                      draftId={activeDraft.id}
                      locations={context?.locations ?? []}
                      selectedLocationIds={locationIds.length ? locationIds : activeDraft.locationId ? [activeDraft.locationId] : []}
                      currency={context?.currency ?? "AED"}
                      targetFoodCostPercent={targetFoodCostPercent || "30"}
                      menuPrice={menuPrice}
                      posCode={posCode}
                      onMenuPriceChange={setMenuPrice}
                      onPosCodeChange={setPosCode}
                      onTargetFoodCostPercentChange={setTargetFoodCostPercent}
                      outletDrafts={outletCostingDrafts}
                      onOutletDraftChange={setOutletCostingDrafts}
                    />
                  ) : null}

                  {draftWorkspaceTab === "ingredients" && (
                  <>
                  {/* Interactive Recipe Scaling Bar */}
                  <section className="cs2-card" data-testid="p1a-scaling-panel">
                    <div className="cs2-card__head">
                      <h3 className="cs2-card__title">Interactive Recipe Scaling &amp; Yield Engine</h3>
                      <div className="cs2-actions-row">
                        <span className="cs2-badge cs2-badge--demo">
                          Factor: {activeScalingDisplay?.linear_factor ?? 1}x
                        </span>
                        <button
                          type="button"
                          className="sila-btn sila-btn--sm sila-btn--secondary"
                          onClick={() => {
                            setScaleTargetServings(payload.header.base_servings || 10);
                            setScaleTargetServingSize(payload.header.serving_size || 180);
                            setScalePrepBufferPct(0);
                            setServerScaleResult(null);
                          }}
                        >
                          Reset to Base
                        </button>
                        <button
                          type="button"
                          className="sila-btn sila-btn--sm sila-btn--secondary"
                          disabled={scalingBusy}
                          onClick={handleSyncServerScale}
                        >
                          {scalingBusy ? "Verifying..." : "Verify via Python Engine"}
                        </button>
                      </div>
                    </div>

                    <div className="cs2-form-grid">
                      <div className="cs2-slider-row">
                        <label className="sila-label" htmlFor="p1a-scale-srv">
                          Target Servings: <strong>{scaleTargetServings}</strong> (base: {payload.header.base_servings})
                        </label>
                        <input
                          id="p1a-scale-srv"
                          type="range"
                          min={1}
                          max={500}
                          value={scaleTargetServings}
                          onChange={(e) => {
                            setScaleTargetServings(Number(e.target.value));
                            setServerScaleResult(null);
                          }}
                        />
                        <input
                          type="number"
                          className="sila-input"
                          aria-label="Target servings numeric"
                          min={1}
                          max={5000}
                          value={scaleTargetServings}
                          onChange={(e) => {
                            setScaleTargetServings(Math.max(1, Number(e.target.value) || 1));
                            setServerScaleResult(null);
                          }}
                        />
                      </div>
                      <div className="cs2-slider-row">
                        <label className="sila-label" htmlFor="p1a-scale-sz">
                          Serving Size ({payload.header.serving_uom}): <strong>{scaleTargetServingSize}</strong> (base: {payload.header.serving_size})
                        </label>
                        <input
                          id="p1a-scale-sz"
                          type="number"
                          min={1}
                          className="sila-input"
                          value={scaleTargetServingSize}
                          onChange={(e) => {
                            setScaleTargetServingSize(Math.max(1, Number(e.target.value) || 1));
                            setServerScaleResult(null);
                          }}
                        />
                      </div>
                      <div className="cs2-slider-row">
                        <label className="sila-label" htmlFor="p1a-scale-buf">
                          Prep Buffer %: <strong>{scalePrepBufferPct}%</strong>
                        </label>
                        <input
                          id="p1a-scale-buf"
                          type="range"
                          min={0}
                          max={30}
                          value={scalePrepBufferPct}
                          onChange={(e) => {
                            setScalePrepBufferPct(Number(e.target.value));
                            setServerScaleResult(null);
                          }}
                        />
                        <label className="cs2-checkbox-row">
                          <input
                            type="checkbox"
                            checked={scaleUseNonlinear}
                            onChange={(e) => {
                              setScaleUseNonlinear(e.target.checked);
                              setServerScaleResult(null);
                            }}
                          />
                          Flag non-linear spices &amp; seasonings above 2x
                        </label>
                      </div>
                    </div>
                  </section>

                  {/* Editable Ingredients — Recipe Studio card catalogue */}
                  <section className="cs2-card rstudio-cookbook-section">
                    <div className="cs2-card__head">
                      <h3 className="cs2-card__title">
                        Ingredients ({payload.ingredients.length}) · Material Mapping Ready
                      </h3>
                      <div className="cs2-actions-row">
                        <div className="cs2-ing-view-toggle" role="group" aria-label="Ingredient view mode">
                          {(
                            [
                              ["cards", "Cards"],
                              ["compact", "Compact"],
                              ["list", "List"],
                            ] as Array<["cards" | "compact" | "list", string]>
                          ).map(([modeKey, label]) => (
                            <button
                              key={modeKey}
                              type="button"
                              className={ingredientViewMode === modeKey ? "is-active" : undefined}
                              aria-pressed={ingredientViewMode === modeKey}
                              onClick={() => setIngredientViewMode(modeKey)}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="sila-btn sila-btn--sm sila-btn--secondary"
                          onClick={handleAddIngredient}
                        >
                          + Add Ingredient
                        </button>
                      </div>
                    </div>
                    <div
                      className={`cs2-ing-catalog${
                        ingredientViewMode === "compact"
                          ? " cs2-ing-catalog--compact"
                          : ingredientViewMode === "list"
                            ? " cs2-ing-catalog--list"
                            : ""
                      }`}
                      data-testid="p1a-ingredients-table"
                    >
                      {payload.ingredients.length === 0 ? (
                        <div className="cs2-ing-empty">No ingredients yet. Add a line or regenerate the draft.</div>
                      ) : (
                        payload.ingredients.map((ing, idx) => {
                          const scaledRow = activeScalingDisplay?.ingredients.find(
                            (s) => s.temp_ref === ing.temp_ref
                          );
                          const mappingLine = materialOps.lineByTempRef.get(ing.temp_ref);
                          const ops = resolveIngredientOpsStatus(
                            ing,
                            mappingLine,
                            materialOps.submittedRequests[ing.temp_ref],
                          );
                          return (
                            <article
                              key={`${ing.temp_ref}-${idx}`}
                              className={`cs2-ing-card cs2-ing-card--editor${ops.tone === "green" ? " is-material-ready" : ""}`}
                              data-testid="p1a-ingredient-card"
                            >
                              <header className="cs2-ing-card__top">
                                <div className="cs2-ing-card__media">
                                  <StudioCover
                                    compact
                                    kind={resolveStudioKind(ing.description, ing.normalized_description, ing.recipe_uom)}
                                    title={ing.description || ing.temp_ref}
                                  />
                                </div>
                                <div className="cs2-ing-card__identity">
                                  <div className="cs2-ing-card__title-row">
                                    <input
                                      className="sila-input cs2-ing-card__name"
                                      aria-label={`Ingredient ${idx + 1} description`}
                                      value={ing.description}
                                      onChange={(e) =>
                                        handleIngredientChange(idx, { description: e.target.value })
                                      }
                                    />
                                    <label className="cs2-ing-card__lock">
                                      <input
                                        type="checkbox"
                                        title="Lock ingredient during selective regeneration"
                                        aria-label={`Lock ${ing.description}`}
                                        checked={ing.locked}
                                        onChange={(e) =>
                                          handleIngredientChange(idx, { locked: e.target.checked })
                                        }
                                      />
                                      <span>Lock</span>
                                    </label>
                                  </div>
                                  <p className="cs2-ing-card__sub">
                                    <span>{ing.temp_ref}</span>
                                    <span>Norm: {ing.normalized_description || "—"}</span>
                                    <span>{ing.provenance}</span>
                                  </p>
                                </div>
                              </header>

                              <div className="cs2-ing-card__fields">
                                <label className="cs2-ing-field">
                                  <span>Qty</span>
                                  <input
                                    type="number"
                                    step="0.001"
                                    min={0.0001}
                                    aria-label={`Quantity for ${ing.description}`}
                                    value={ing.quantity}
                                    onChange={(e) =>
                                      handleIngredientChange(idx, {
                                        quantity: Math.max(0.0001, Number(e.target.value) || 0.001),
                                      })
                                    }
                                  />
                                </label>
                                <label className="cs2-ing-field">
                                  <span>UOM</span>
                                  <input
                                    aria-label={`UOM for ${ing.description}`}
                                    value={ing.recipe_uom}
                                    onChange={(e) =>
                                      handleIngredientChange(idx, {
                                        recipe_uom: e.target.value.toUpperCase(),
                                      })
                                    }
                                  />
                                </label>
                                <label className="cs2-ing-field">
                                  <span>Basis</span>
                                  <select
                                    aria-label={`Basis for ${ing.description}`}
                                    value={ing.quantity_basis}
                                    onChange={(e) =>
                                      handleIngredientChange(idx, { quantity_basis: e.target.value })
                                    }
                                  >
                                    <option value="RAW">RAW</option>
                                    <option value="EDIBLE">EDIBLE</option>
                                  </select>
                                </label>
                                <label className="cs2-ing-field">
                                  <span>Yield %</span>
                                  <input
                                    type="number"
                                    min={1}
                                    max={100}
                                    aria-label={`Yield % for ${ing.description}`}
                                    value={ing.yield_percent}
                                    onChange={(e) =>
                                      handleIngredientChange(idx, {
                                        yield_percent: Math.min(
                                          100,
                                          Math.max(1, Number(e.target.value) || 100)
                                        ),
                                        yield_source: "CHEF_CONFIRMED",
                                      })
                                    }
                                  />
                                </label>
                                <label className="cs2-ing-field cs2-ing-field--wide">
                                  <span>Scaling</span>
                                  <select
                                    aria-label={`Scaling method for ${ing.description}`}
                                    value={ing.scaling_method}
                                    onChange={(e) =>
                                      handleIngredientChange(idx, { scaling_method: e.target.value })
                                    }
                                  >
                                    {SCALING_METHODS.map((m) => (
                                      <option key={m} value={m}>
                                        {m}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              </div>

                              <div className="cs2-ing-card__metrics">
                                <div>
                                  <em>Edible</em>
                                  <strong>
                                    {scaledRow?.scaled_edible_qty ?? ing.quantity} {ing.recipe_uom}
                                  </strong>
                                </div>
                                <div>
                                  <em>Raw</em>
                                  <strong>
                                    {scaledRow?.scaled_raw_qty ?? ing.quantity} {ing.recipe_uom}
                                  </strong>
                                </div>
                                {mappingLine?.availableStock != null ? (
                                  <div>
                                    <em>Stock</em>
                                    <strong>
                                      {mappingLine.availableStock} {mappingLine.stockUom || mappingLine.recipeUom}
                                    </strong>
                                  </div>
                                ) : (
                                  <div>
                                    <em>Yield source</em>
                                    <strong>{ing.yield_source}</strong>
                                  </div>
                                )}
                              </div>

                              {scaledRow?.requires_manual_review ? (
                                <div className="cs2-badge cs2-badge--warn">
                                  Review: {scaledRow.note || "Manual taste check"}
                                </div>
                              ) : null}

                              <footer className="cs2-ing-card__footer">
                                <span className={`arb-ops-badge arb-ops-badge--${ops.tone}`}>
                                  {ops.label}
                                </span>
                                <div className="cs2-ing-card__actions">
                                  {ops.canCreateMaterial ? (
                                    <button
                                      type="button"
                                      className="cs2-ing-action cs2-ing-action--primary"
                                      onClick={() => setCreateMaterialFor(ing)}
                                    >
                                      Create material
                                    </button>
                                  ) : null}
                                  {ops.canCreatePo && mappingLine ? (
                                    <button
                                      type="button"
                                      className="cs2-ing-action"
                                      onClick={() => setCreatePoFor(mappingLine)}
                                    >
                                      Create PO
                                    </button>
                                  ) : null}
                                  <button
                                    type="button"
                                    className="cs2-ing-action"
                                    onClick={() => handleRemoveIngredient(idx)}
                                    title="Remove ingredient"
                                  >
                                    Remove
                                  </button>
                                </div>
                              </footer>
                            </article>
                          );
                        })
                      )}
                    </div>
                  </section>
                  </>
                  )}

                  {(draftWorkspaceTab === "prep") && (
                  <>
                  {/* Preparation Instructions Editor */}
                  <section className="cs2-card">
                    <div className="cs2-card__head">
                      <h3 className="cs2-card__title">Preparation &amp; Cooking Instructions ({payload.instructions.length})</h3>
                      <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={handleAddStep}>
                        + Add Step
                      </button>
                    </div>
                    <div className="cs2-shell" style={{ gap: 10 }}>
                      {payload.instructions.map((step, idx) => (
                        <div key={`step-${idx}`} className="cs2-step-card">
                          <div className="cs2-card__head" style={{ marginBottom: 4 }}>
                            <div className="cs2-actions-row">
                              <span className="cs2-badge cs2-badge--indigo">Step {step.step_number}</span>
                              <input
                                className="sila-input"
                                style={{ width: 220 }}
                                value={step.step_title}
                                onChange={(e) => handleStepChange(idx, { step_title: e.target.value })}
                              />
                              <label className="cs2-checkbox-row" style={{ fontSize: 12 }}>
                                <input
                                  type="checkbox"
                                  checked={step.locked}
                                  onChange={(e) => handleStepChange(idx, { locked: e.target.checked })}
                                />
                                Lock Step
                              </label>
                            </div>
                            <div className="cs2-actions-row">
                              <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" disabled={idx === 0} onClick={() => handleMoveStep(idx, -1)}>↑</button>
                              <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" disabled={idx === payload.instructions.length - 1} onClick={() => handleMoveStep(idx, 1)}>↓</button>
                              <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => handleRemoveStep(idx)}>×</button>
                            </div>
                          </div>
                          <textarea
                            className="sila-input"
                            rows={2}
                            value={step.instruction}
                            onChange={(e) => handleStepChange(idx, { instruction: e.target.value })}
                          />
                          <div className="cs2-form-grid" style={{ gridTemplateColumns: "110px 1fr 1fr" }}>
                            <input
                              type="number"
                              min={0}
                              className="sila-input"
                              placeholder="Min"
                              value={step.estimated_duration_minutes}
                              onChange={(e) =>
                                handleStepChange(idx, { estimated_duration_minutes: Math.max(0, Number(e.target.value) || 0) })
                              }
                            />
                            <input
                              className="sila-input"
                              placeholder="Equipment suggestion"
                              value={step.equipment_suggestion}
                              onChange={(e) => handleStepChange(idx, { equipment_suggestion: e.target.value })}
                            />
                            <input
                              className="sila-input"
                              placeholder="Food safety / quality checkpoint"
                              value={step.food_safety_verification || step.quality_checkpoint}
                              onChange={(e) =>
                                handleStepChange(idx, { food_safety_verification: e.target.value })
                              }
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  </>
                  )}

                  {(draftWorkspaceTab === "subrecipes" || draftWorkspaceTab === "nutrition" || draftWorkspaceTab === "ai") && (
                  <>
                  {/* Sub-Recipes & Dietary / Allergens */}
                  <div className="cs2-grid-2">
                    <section className="cs2-card" hidden={draftWorkspaceTab === "nutrition"}>
                      <div className="cs2-card__head">
                        <h3 className="cs2-card__title">Sub-Recipe Suggestions ({payload.sub_recipes.length})</h3>
                        <span className="cs2-badge cs2-badge--planned">Draft Suggestions Only</span>
                      </div>
                      {payload.sub_recipes.length === 0 ? (
                        <p className="cs2-empty-note">
                          No sub-recipes suggested yet. Ask the assistant: &ldquo;Separate the sauce as a sub-recipe&rdquo;.
                        </p>
                      ) : (
                        <div className="cs2-shell" style={{ gap: 10 }}>
                          {payload.sub_recipes.map((sr, idx) => (
                            <div key={sr.sub_recipe_ref || idx} className="cs2-step-card">
                              <div className="cs2-card__head" style={{ marginBottom: 4 }}>
                                <strong>{sr.sub_recipe_name}</strong>
                                <span className="cs2-badge cs2-badge--demo">
                                  Batch: {sr.batch_yield_qty} {sr.batch_yield_uom} · Parent Req: {sr.required_qty_in_parent} {sr.required_uom_in_parent}
                                </span>
                              </div>
                              <p className="cs2-empty-note">{sr.description}</p>
                              <div style={{ fontSize: 12 }}>
                                {sr.ingredients.map((si) => `${si.description} (${si.quantity} ${si.recipe_uom})`).join(", ")}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    <section className="cs2-card">
                      <div className="cs2-card__head">
                        <h3 className="cs2-card__title">Dietary Tags &amp; Potential Allergens</h3>
                        <span className="cs2-badge cs2-badge--warn">Requires Chef Verification</span>
                      </div>
                      <div className="sila-field">
                        <label className="sila-label" htmlFor="p1a-edit-diet">Dietary Tags (comma-separated)</label>
                        <input
                          id="p1a-edit-diet"
                          className="sila-input"
                          value={payload.header.dietary_tags.join(", ")}
                          onChange={(e) =>
                            updatePayload((p) => ({
                              ...p,
                              header: { ...p.header, dietary_tags: splitCsvList(e.target.value) },
                            }))
                          }
                        />
                      </div>
                      <div className="sila-field" style={{ marginTop: 8 }}>
                        <label className="sila-label" htmlFor="p1a-edit-allergens">Potential Allergens (comma-separated)</label>
                        <input
                          id="p1a-edit-allergens"
                          className="sila-input"
                          value={payload.header.potential_allergens.join(", ")}
                          onChange={(e) =>
                            updatePayload((p) => ({
                              ...p,
                              header: { ...p.header, potential_allergens: splitCsvList(e.target.value) },
                            }))
                          }
                        />
                      </div>
                      <div className="sila-field" style={{ marginTop: 8 }}>
                        <label className="sila-label" htmlFor="p1a-edit-chefnotes">Chef Notes</label>
                        <textarea
                          id="p1a-edit-chefnotes"
                          className="sila-input"
                          rows={2}
                          value={payload.chef_notes}
                          onChange={(e) =>
                            updatePayload((p) => ({ ...p, chef_notes: e.target.value }))
                          }
                        />
                      </div>
                      <p className="cs2-empty-note" style={{ marginTop: 8 }}>
                        AI-suggested dietary tags and allergen warnings are not certified allergen-free or Halal certifications.
                        {payload.header.cross_contact_warnings.length > 0 && (
                          <> Cross-contact: {payload.header.cross_contact_warnings.join("; ")}</>
                        )}
                      </p>
                    </section>
                  </div>
                  {draftWorkspaceTab === "ai" ? (
                    <section className="cs2-card">
                      <div className="cs2-card__head">
                        <h3 className="cs2-card__title">AI Recommendations</h3>
                      </div>
                      <div className="cs2-actions-row" style={{ flexWrap: "wrap" }}>
                        {QUICK_REFINEMENTS.map((q) => (
                          <button
                            key={q}
                            type="button"
                            className="sila-btn sila-btn--sm sila-btn--secondary"
                            onClick={() => {
                              setRightTab("ASSISTANT");
                              setRefineInstruction(q);
                            }}
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                      <p className="cs2-empty-note" style={{ marginTop: 8 }}>
                        Use the assistant panel to apply proposed changes with Apply / Undo. Selective regeneration is available for section-level edits.
                      </p>
                    </section>
                  ) : null}
                  </>
                  )}
                </>
              )}
            </div>

            {/* RIGHT PANEL — CULINARY AI ASSISTANT, REGEN & HISTORY */}
            <aside className="cs2-card cs2-planner-assistant" data-testid="culinary-planner-assistant">
              <div className="cs2-nav-tabs" style={{ marginBottom: 12 }}>
                <button
                  type="button"
                  className={`cs2-nav-tab ${rightTab === "ASSISTANT" ? "is-active" : ""}`}
                  onClick={() => setRightTab("ASSISTANT")}
                >
                  AI Assistant
                </button>
                <button
                  type="button"
                  className={`cs2-nav-tab ${rightTab === "REGEN" ? "is-active" : ""}`}
                  onClick={() => setRightTab("REGEN")}
                >
                  Selective Regen
                </button>
                <button
                  type="button"
                  className={`cs2-nav-tab ${rightTab === "HISTORY" ? "is-active" : ""}`}
                  onClick={() => {
                    setRightTab("HISTORY");
                    refreshHistory();
                  }}
                >
                  History ({drafts.length})
                </button>
              </div>

              {rightTab === "ASSISTANT" && (
                <div className="cs2-shell" style={{ gap: 10 }}>
                  <div className="cs2-chip-row">
                    {QUICK_REFINEMENTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        className="cs2-chip"
                        disabled={!payload || refining}
                        onClick={() => handleRefine(prompt)}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>

                  <div className="cs2-chat-log">
                    {conversation.length === 0 ? (
                      <p className="cs2-empty-note">
                        Generate or load a recipe, then refine it conversationally (e.g., &ldquo;Replace chicken with paneer&rdquo;).
                      </p>
                    ) : (
                      conversation.map((turn, idx) => (
                        <div
                          key={idx}
                          className={`cs2-chat-turn ${turn.role === "CHEF" ? "cs2-chat-turn--chef" : "cs2-chat-turn--ai"}`}
                        >
                          <div style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.75 }}>
                            {turn.role}
                            {turn.provider ? ` · ${turn.provider}/${turn.model}` : ""}
                          </div>
                          <div>{turn.message}</div>
                        </div>
                      ))
                    )}
                  </div>

                  {pendingRefine && (
                    <div className="cs2-diff-box" data-testid="p1a-refine-preview">
                      <div style={{ fontWeight: 700, fontSize: 12.5 }}>
                        Proposed Change Preview ({pendingRefine.diffSummary.length} diff(s))
                      </div>
                      <div style={{ fontSize: 11.5, color: "#312e81" }}>
                        {pendingRefine.provider} / {pendingRefine.model} · {pendingRefine.summaryMessage}
                      </div>
                      {pendingRefine.diffSummary.slice(0, 8).map((d, i) => (
                        <div key={i} style={{ fontSize: 11.5, borderTop: "1px solid #e0e7ff", paddingTop: 4 }}>
                          <strong>[{d.section}] {d.field}:</strong>{" "}
                          <span style={{ textDecoration: "line-through", color: "#991b1b" }}>{d.before}</span>{" "}
                          → <span style={{ color: "#065f46" }}>{d.after}</span>
                        </div>
                      ))}
                      <div className="cs2-actions-row">
                        <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={handleAcceptProposed}>
                          Accept Proposed
                        </button>
                        <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={handleRejectProposed}>
                          Reject
                        </button>
                      </div>
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      className="sila-input"
                      aria-label="Conversational refinement instruction"
                      placeholder="Ask AI to refine active recipe..."
                      disabled={!payload || refining}
                      value={refineInstruction}
                      onChange={(e) => setRefineInstruction(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleRefine();
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="sila-btn sila-btn--sm sila-btn--primary"
                      disabled={!payload || refining || !refineInstruction.trim()}
                      onClick={() => handleRefine()}
                    >
                      {refining ? "..." : "Send"}
                    </button>
                  </div>

                  {previousPayload && (
                    <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={handleUndoLastEdit}>
                      Undo Last Change
                    </button>
                  )}

                  {validationWarnings.length > 0 && (
                    <div className="cs2-banner cs2-banner--warn" style={{ flexDirection: "column", gap: 4 }}>
                      <strong style={{ fontSize: 12 }}>Validation Warnings ({validationWarnings.length})</strong>
                      {validationWarnings.map((w, i) => (
                        <div key={i} style={{ fontSize: 11.5 }}>
                          [{w.severity}] {w.message}
                        </div>
                      ))}
                    </div>
                  )}

                  {payload && payload.assumptions.length > 0 && (
                    <div style={{ fontSize: 12, color: "#475569" }}>
                      <strong>AI Assumptions:</strong>
                      <ul style={{ margin: "4px 0 0 16px", padding: 0 }}>
                        {payload.assumptions.map((a, i) => (
                          <li key={i}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {rightTab === "REGEN" && (
                <div className="cs2-shell" style={{ gap: 10 }}>
                  <p className="cs2-empty-note">
                    Select sections to regenerate while preserving locked fields and locked ingredients.
                  </p>
                  <div>
                    <div className="sila-label" style={{ marginBottom: 4 }}>Sections to Regenerate</div>
                    {REGEN_SECTIONS.map((sec) => (
                      <label key={sec.id} className="cs2-checkbox-row" style={{ marginBottom: 4, fontSize: 12.5 }}>
                        <input
                          type="checkbox"
                          checked={regenSections.includes(sec.id)}
                          onChange={(e) =>
                            setRegenSections((prev) =>
                              e.target.checked ? [...prev, sec.id] : prev.filter((s) => s !== sec.id)
                            )
                          }
                        />
                        {sec.label}
                      </label>
                    ))}
                  </div>
                  <div>
                    <div className="sila-label" style={{ marginBottom: 4 }}>Locked Fields</div>
                    {[
                      ["base_servings", "Keep serving count unchanged"],
                      ["serving_size", "Keep serving size unchanged"],
                      ["instructions", "Keep approved preparation instructions"],
                    ].map(([fieldId, label]) => (
                      <label key={fieldId} className="cs2-checkbox-row" style={{ marginBottom: 4, fontSize: 12.5 }}>
                        <input
                          type="checkbox"
                          checked={lockedFields.includes(fieldId)}
                          onChange={(e) =>
                            setLockedFields((prev) =>
                              e.target.checked ? [...prev, fieldId] : prev.filter((f) => f !== fieldId)
                            )
                          }
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  <div className="sila-field">
                    <label className="sila-label" htmlFor="p1a-regen-guide">Chef Guidance</label>
                    <textarea
                      id="p1a-regen-guide"
                      className="sila-input"
                      rows={2}
                      placeholder="Optional guidance for selected sections..."
                      value={regenGuidance}
                      onChange={(e) => setRegenGuidance(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="sila-btn sila-btn--sm sila-btn--primary"
                    disabled={!payload || refining || regenSections.length === 0}
                    onClick={handleRegenerateSelected}
                  >
                    {refining ? "Regenerating..." : "Regenerate Selected Sections"}
                  </button>
                </div>
              )}

              {rightTab === "HISTORY" && (
                <div className="cs2-shell" style={{ gap: 10 }}>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      className="sila-input"
                      placeholder="Search drafts..."
                      value={draftSearch}
                      onChange={(e) => setDraftSearch(e.target.value)}
                    />
                    <select
                      className="sila-select"
                      aria-label="Filter draft status"
                      value={draftStatusFilter}
                      onChange={(e) => setDraftStatusFilter(e.target.value)}
                      style={{ width: 125 }}
                    >
                      <option value="">All Status</option>
                      <option value="GENERATED">Generated</option>
                      <option value="CHEF_REVIEW">Chef Review</option>
                      <option value="READY_FOR_MATERIAL_MAPPING">Ready 1B</option>
                      <option value="CANCELLED">Cancelled</option>
                    </select>
                  </div>
                  <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={refreshHistory}>
                    Refresh History
                  </button>
                  <div style={{ maxHeight: 280, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
                    {drafts.map((d) => (
                      <div key={d.id} className="cs2-step-card" style={{ padding: 8 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                          <strong style={{ fontSize: 12.5 }}>{d.recipeName}</strong>
                          <span className="cs2-badge cs2-badge--indigo">Rev {d.revisionNumber}</span>
                        </div>
                        <div style={{ fontSize: 11, color: "#64748b" }}>
                          {d.draftReference} · {d.provider}/{d.model} · {d.baseServings} srv · {d.ingredientCount} ing · {d.status}
                        </div>
                        <div className="cs2-actions-row">
                          <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => handleOpenDraft(d.id)}>
                            Open
                          </button>
                        </div>
                      </div>
                    ))}
                    {drafts.length === 0 && <p className="cs2-empty-note">No AI recipe drafts found yet.</p>}
                  </div>

                  {activeDraft && activeDraft.revisions.length > 0 && (
                    <div style={{ borderTop: "1px solid #e2e8f0", paddingTop: 8 }}>
                      <div className="sila-label" style={{ marginBottom: 4 }}>
                        Active Draft Revisions ({activeDraft.revisions.length})
                      </div>
                      <div style={{ maxHeight: 170, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4 }}>
                        {activeDraft.revisions.map((r) => (
                          <div key={r.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11.5 }}>
                            <span>
                              Rev #{r.revisionNumber} · {r.changeType} ({r.actorName})
                            </span>
                            <div className="cs2-actions-row">
                              <button
                                type="button"
                                className="cs2-chip"
                                onClick={() => setCompareRevisionNumber(r.revisionNumber)}
                              >
                                Compare
                              </button>
                              <button
                                type="button"
                                className="cs2-chip"
                                onClick={() => handleRestoreRevision(r.revisionNumber)}
                              >
                                Restore
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      {revisionComparison && (
                        <div className="cs2-diff-box" style={{ marginTop: 8 }}>
                          <strong style={{ fontSize: 12 }}>
                            Diff: Rev #{compareRevisionNumber} → Current ({revisionComparison.length})
                          </strong>
                          {revisionComparison.length === 0 ? (
                            <span className="cs2-empty-note">No differences detected.</span>
                          ) : (
                            revisionComparison.map((d, i) => (
                              <div key={i} style={{ fontSize: 11 }}>
                                <strong>{d.field}:</strong> {d.before} → {d.after}
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </aside>
          </div>
          )}

          {/* STICKY CONTEXTUAL ACTION BAR */}
          {activeDraft && payload && (
            <div className="cs2-footer-bar" data-testid="p1a-action-bar">
              <div className="cs2-actions-row">
                <button
                  type="button"
                  className="sila-btn sila-btn--sm sila-btn--primary"
                  disabled={saving}
                  onClick={() => handleSaveDraft("CHEF_REVIEW")}
                >
                  {saving ? "Saving..." : "Save Draft"}
                </button>
                <button
                  type="button"
                  className="sila-btn sila-btn--sm sila-btn--secondary"
                  disabled={saving}
                  onClick={() => handleSaveDraft("READY_FOR_MATERIAL_MAPPING")}
                >
                  Submit for Approval
                </button>
                <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={handleDuplicateDraft}>
                  Duplicate
                </button>
                <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => handleExport("JSON")}>
                  Export JSON
                </button>
                <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => handleExport("CSV")}>
                  Export CSV
                </button>
                <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={handleCancelDraft}>
                  Cancel Draft
                </button>
              </div>
              <div className="cs2-actions-row">
                <button
                  type="button"
                  className="sila-btn sila-btn--sm sila-btn--primary"
                  data-testid="p1a-continue-material-mapping"
                  disabled={saving}
                  onClick={() => {
                    if (onContinueToMaterialMapping) {
                      onContinueToMaterialMapping(activeDraft.id);
                    } else {
                      onOpenWorkspace("materials");
                    }
                  }}
                >
                  Continue to Material Mapping
                </button>
              </div>
            </div>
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
