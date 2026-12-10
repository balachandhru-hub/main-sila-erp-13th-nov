import React, { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  MoreHorizontal,
  Sparkles,
} from "lucide-react";
import type {
  CulinaryIngredientLine,
  CulinaryLocationContext,
  CulinaryRecipeDraftDetail,
  CulinaryRecipeDraftSummary,
  CulinaryRefineResponse,
  CulinaryStructuredRecipePayload,
} from "../../../../api/silaMe/silaCulinaryRecipesApi";
import RecentRecipeDraftsAside from "../culinary/RecentRecipeDraftsAside";
import type { OutletCostingDraft } from "../culinary/CulinaryAiBuilderOps";
import type { SilaCulinaryCostingResult } from "../../../../api/silaMe/silaCulinaryLifecycleApi";
import type {
  SilaCulinaryMaterialMappingLine,
  SilaCulinaryMaterialWorkspace,
} from "../../../../api/silaMe/silaCulinaryMaterialsApi";
import { getProperties, type Property } from "../../../../api/propertyApi";
import type { SilaIngredientOption } from "../../../../api/silaMe/silaRecipeToolsApi";
import MaterialResolutionDrawer from "./MaterialResolutionDrawer";
import RecipeCreationCover from "./RecipeCreationCover";
import ClassicCreationIngredientsPage from "./ClassicCreationIngredientsPage";
import RecipeCreationIngredientGrid, { mapIngredientStatus } from "./RecipeCreationIngredientGrid";
import RecipeCreationNutritionPanel from "./RecipeCreationNutritionPanel";
import {
  displayDraftStatus,
  displayValidationStatus,
  resolveMappingUi,
} from "./recipeCreationLabels";
import "./RecipeCreationStudio.css";

export type RecipeCreationStudioTab =
  | "ingredients"
  | "prep"
  | "subrecipes"
  | "costing"
  | "outlet-pos"
  | "usage"
  | "nutrition"
  | "ai";

const TABS: Array<{ id: RecipeCreationStudioTab; label: string }> = [
  { id: "ingredients", label: "Ingredients" },
  { id: "prep", label: "Preparation & Cooking" },
  { id: "subrecipes", label: "Sub-recipes" },
  { id: "costing", label: "Costing & Margin" },
  { id: "outlet-pos", label: "Outlet & POS Assignment" },
  { id: "usage", label: "Menu, Buffet & Event Usage" },
  { id: "nutrition", label: "Nutrition & Allergens" },
  { id: "ai", label: "AI Intelligence" },
];

/** Create Recipe: surface Nutrition & AI immediately after Ingredients. */
const CREATE_RECIPE_TABS: Array<{ id: RecipeCreationStudioTab; label: string }> = [
  { id: "ingredients", label: "Ingredients" },
  { id: "nutrition", label: "Nutrition & Allergens" },
  { id: "ai", label: "AI Intelligence" },
  { id: "prep", label: "Preparation & Cooking" },
  { id: "subrecipes", label: "Sub-recipes" },
  { id: "costing", label: "Costing & Margin" },
  { id: "outlet-pos", label: "Outlet & POS Assignment" },
  { id: "usage", label: "Menu, Buffet & Event Usage" },
];

const QUICK_AI = [
  "Reduce the cost to AED 10.",
  "Make this recipe for 500 guests.",
  "Use ingredients available in my store.",
  "Recommend a selling price.",
  "Find matching POS items.",
  "Replace unavailable ingredients.",
];

const OPERATIONAL_USAGE = [
  { id: "A_LA_CARTE", label: "A La Carte" },
  { id: "BUFFET", label: "Buffet" },
  { id: "BANQUET", label: "Banquet" },
  { id: "EVENT", label: "Event" },
  { id: "SET_MENU", label: "Set Menu" },
  { id: "ROOM_SERVICE", label: "Room Service" },
  { id: "RESTAURANT", label: "Restaurant" },
  { id: "BAR", label: "Bar" },
  { id: "CENTRAL_KITCHEN", label: "Central Kitchen Production" },
];

const toggleUsage = (current: string[] | null | undefined, id: string): string[] => {
  const list = current ?? [];
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
};

const buffetExpectedServings = (header: CulinaryStructuredRecipePayload["header"]): number | null => {
  const guests = Number(header.guest_count ?? 0);
  const participation = Number(header.participation_percent ?? 0) / 100;
  const perGuest = Number(header.servings_per_participant ?? 0);
  if (guests <= 0 || participation <= 0 || perGuest <= 0) return null;
  return guests * participation * perGuest;
};

interface SilaRecipeCreationStudioProps {
  draft: CulinaryRecipeDraftDetail;
  payload: CulinaryStructuredRecipePayload;
  locations: CulinaryLocationContext[];
  selectedLocationIds: string[];
  currency: string;
  costing: SilaCulinaryCostingResult | null;
  menuPrice: string;
  posCode: string;
  targetFoodCostPercent: string;
  lineByTempRef: Map<string, SilaCulinaryMaterialMappingLine>;
  materialWorkspace?: SilaCulinaryMaterialWorkspace | null;
  matchingMaterials?: boolean;
  matchSummary?: {
    totalIngredients: number;
    successfullyMatched: number;
    suggestedMatches: number;
    needsReview: number;
    noEligibleMaterial: number;
  } | null;
  intelCollapsed: boolean;
  onIntelCollapsedChange: (collapsed: boolean) => void;
  saving: boolean;
  dirty: boolean;
  lastSavedLabel?: string;
  refineInstruction: string;
  refining: boolean;
  onRefineInstructionChange: (value: string) => void;
  onRefine: (prompt?: string) => void;
  onPayloadHeaderChange: (patch: Partial<CulinaryStructuredRecipePayload["header"]>) => void;
  onIngredientChange: (index: number, patch: Partial<CulinaryIngredientLine>) => void;
  onIngredientRemove: (index: number) => void;
  onIngredientDuplicate: (index: number) => void;
  onAddIngredient: () => void;
  /** When set (Create Recipe), Ingredients tab uses classic Material Catalog page. */
  classicIngredientsPage?: boolean;
  onAddCatalogMaterials?: (materials: SilaIngredientOption[]) => void;
  onMenuPriceChange: (value: string) => void;
  onPosCodeChange: (value: string) => void;
  onTargetFoodCostPercentChange: (value: string) => void;
  onLocationIdsChange: (ids: string[]) => void;
  onRecalculateCosting: () => void;
  onSaveDraft: () => void;
  onSubmitApproval: () => void;
  onCancel: () => void;
  onExport: (format: "JSON" | "CSV") => void;
  onDuplicate: () => void;
  onNewRecipe?: () => void;
  onCreateMaterial: (index: number) => void;
  onCreatePo: (line: SilaCulinaryMaterialMappingLine) => void;
  onAiMatchAll?: () => void;
  onConfirmMaterialMapping?: (index: number, material: { materialId: string; materialCode: string; description: string }) => void;
  coverBusy?: boolean;
  onGenerateCover?: () => void;
  onUploadCover?: (file: File) => void | Promise<void>;
  onRemoveCover?: () => void;
  outletDrafts?: OutletCostingDraft[];
  onOutletDraftsChange?: (drafts: OutletCostingDraft[]) => void;
  pendingRefine?: CulinaryRefineResponse | null;
  onAcceptRefine?: () => void;
  onRejectRefine?: () => void;
  recentDrafts?: CulinaryRecipeDraftSummary[];
  deletingDraftId?: string | null;
  onOpenRecentDraft?: (draftId: string) => void;
  onDeleteRecentDraft?: (draftId: string) => void;
  prepSlot?: React.ReactNode;
  subrecipesSlot?: React.ReactNode;
  nutritionSlot?: React.ReactNode;
}

const SilaRecipeCreationStudio: React.FC<SilaRecipeCreationStudioProps> = ({
  draft,
  payload,
  locations,
  selectedLocationIds,
  currency,
  costing,
  menuPrice,
  posCode,
  targetFoodCostPercent,
  lineByTempRef,
  materialWorkspace,
  matchingMaterials,
  matchSummary,
  intelCollapsed,
  onIntelCollapsedChange,
  saving,
  dirty,
  lastSavedLabel,
  refineInstruction,
  refining,
  onRefineInstructionChange,
  onRefine,
  onPayloadHeaderChange,
  onIngredientChange,
  onIngredientRemove,
  onIngredientDuplicate,
  onAddIngredient,
  classicIngredientsPage = false,
  onAddCatalogMaterials,
  onMenuPriceChange,
  onPosCodeChange,
  onTargetFoodCostPercentChange,
  onLocationIdsChange,
  onRecalculateCosting,
  onSaveDraft,
  onSubmitApproval,
  onCancel,
  onExport,
  onDuplicate,
  onNewRecipe,
  onCreateMaterial,
  onCreatePo,
  onAiMatchAll,
  onConfirmMaterialMapping,
  coverBusy,
  onGenerateCover,
  onUploadCover,
  onRemoveCover,
  outletDrafts = [],
  onOutletDraftsChange,
  pendingRefine = null,
  onAcceptRefine,
  onRejectRefine,
  recentDrafts,
  deletingDraftId,
  onOpenRecentDraft,
  onDeleteRecentDraft,
  prepSlot,
  subrecipesSlot,
  nutritionSlot,
}) => {
  const [tab, setTab] = useState<RecipeCreationStudioTab>("ingredients");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [drawerIndex, setDrawerIndex] = useState<number | null>(null);
  const [resolveIndex, setResolveIndex] = useState<number | null>(null);
  const studioTabs = classicIngredientsPage ? CREATE_RECIPE_TABS : TABS;
  const [resolveIssuesMode, setResolveIssuesMode] = useState(false);
  const [activeOutletLocationId, setActiveOutletLocationId] = useState<string>(
    selectedLocationIds[0] ?? "",
  );
  const [outletAddSearch, setOutletAddSearch] = useState("");
  const [outletPropertyFilter, setOutletPropertyFilter] = useState("");
  const [properties, setProperties] = useState<Property[]>([]);

  useEffect(() => {
    getProperties()
      .then(setProperties)
      .catch(() => setProperties([]));
  }, []);

  const selectedLocations = useMemo(
    () => locations.filter((loc) => selectedLocationIds.includes(loc.locationId)),
    [locations, selectedLocationIds],
  );

  const outletPropertyOptions = useMemo(() => {
    const nameById = new Map(properties.map((property) => [property.id, property.propertyName]));
    const byId = new Map<string, string>();
    for (const loc of locations) {
      if (!loc.propertyId || byId.has(loc.propertyId)) continue;
      byId.set(loc.propertyId, nameById.get(loc.propertyId) || loc.propertyId);
    }
    return [...byId.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [locations, properties]);

  const outletAddHits = useMemo(() => {
    const q = outletAddSearch.trim().toUpperCase();
    if (q.length < 1) return [];
    return locations
      .filter((loc) => !selectedLocationIds.includes(loc.locationId))
      .filter((loc) => !outletPropertyFilter || loc.propertyId === outletPropertyFilter)
      .filter((loc) =>
        `${loc.locationCode} ${loc.locationName} ${loc.outletName ?? ""}`.toUpperCase().includes(q),
      )
      .slice(0, 10);
  }, [locations, selectedLocationIds, outletAddSearch, outletPropertyFilter]);

  useEffect(() => {
    if (!selectedLocationIds.length) return;
    if (!selectedLocationIds.includes(activeOutletLocationId)) {
      setActiveOutletLocationId(selectedLocationIds[0]);
    }
  }, [selectedLocationIds, activeOutletLocationId]);

  useEffect(() => {
    if (!onOutletDraftsChange) return;
    const next = selectedLocations.map((loc) => {
      const existing = outletDrafts.find((d) => d.locationId === loc.locationId);
      return (
        existing ?? {
          locationId: loc.locationId,
          outletId: loc.outletId,
          label: `${loc.locationName}${loc.outletName ? ` · ${loc.outletName}` : ""}`,
          menuPrice,
          posCode: posCode || "",
          targetFoodCostPercent: targetFoodCostPercent || "30",
        }
      );
    });
    const changed =
      next.length !== outletDrafts.length ||
      next.some((row, idx) => row.locationId !== outletDrafts[idx]?.locationId);
    if (changed) onOutletDraftsChange(next);
  }, [
    selectedLocations,
    outletDrafts,
    menuPrice,
    posCode,
    targetFoodCostPercent,
    onOutletDraftsChange,
  ]);

  const activeOutlet =
    outletDrafts.find((d) => d.locationId === activeOutletLocationId) ?? outletDrafts[0];

  const updateOutletDraft = (locationId: string, patch: Partial<OutletCostingDraft>) => {
    if (!onOutletDraftsChange) return;
    const next = outletDrafts.map((d) => (d.locationId === locationId ? { ...d, ...patch } : d));
    onOutletDraftsChange(next);
    if (locationId === (activeOutlet?.locationId ?? activeOutletLocationId)) {
      if (patch.menuPrice != null) onMenuPriceChange(patch.menuPrice);
      if (patch.posCode != null) onPosCodeChange(patch.posCode);
      if (patch.targetFoodCostPercent != null) onTargetFoodCostPercentChange(patch.targetFoodCostPercent);
    }
  };

  const saveOutletAssignments = () => {
    const assignments = outletDrafts.map((d) => ({
      location_id: d.locationId,
      outlet_id: d.outletId ?? null,
      label: d.label,
      menu_price: d.menuPrice ? Number(d.menuPrice) : null,
      pos_code: d.posCode.trim() || null,
      target_food_cost_percent: d.targetFoodCostPercent ? Number(d.targetFoodCostPercent) : null,
    }));
    const primary = outletDrafts[0];
    onPayloadHeaderChange({
      outlet_assignments: assignments,
      location_ids: selectedLocationIds,
      menu_price: primary?.menuPrice ? Number(primary.menuPrice) : menuPrice ? Number(menuPrice) : null,
      pos_code: primary?.posCode?.trim() || posCode.trim() || null,
      target_food_cost_percent: primary?.targetFoodCostPercent
        ? Number(primary.targetFoodCostPercent)
        : targetFoodCostPercent
          ? Number(targetFoodCostPercent)
          : null,
    });
    if (primary?.menuPrice != null) onMenuPriceChange(primary.menuPrice);
    if (primary?.posCode != null) onPosCodeChange(primary.posCode);
    if (primary?.targetFoodCostPercent != null) onTargetFoodCostPercentChange(primary.targetFoodCostPercent);
    onSaveDraft();
  };

  const refineProposalCard = pendingRefine ? (
    <div className="rcs-ci-proposal" data-testid="culinary-intelligence-proposal">
      <div className="rcs-ci-proposal__head">
        <strong>Culinary Intelligence proposal</strong>
        <span>{pendingRefine.diffSummary?.length ?? 0} change(s)</span>
      </div>
      <p className="rcs-ci-proposal__summary">
        {pendingRefine.summaryMessage || "Review the proposed recipe updates, then accept or reject."}
      </p>
      <ul className="rcs-ci-proposal__diff">
        {(pendingRefine.diffSummary ?? []).slice(0, 8).map((diff, idx) => (
          <li key={`${diff.section}-${diff.field}-${idx}`}>
            <strong>
              {diff.section}
              {diff.field ? ` · ${diff.field}` : ""}
            </strong>
            {diff.before || diff.after ? ` — ${diff.before || "∅"} → ${diff.after || "∅"}` : null}
          </li>
        ))}
      </ul>
      <div className="rcs-ci-proposal__actions">
        <button type="button" className="rcs-primary" onClick={() => onAcceptRefine?.()}>
          Accept &amp; apply
        </button>
        <button type="button" className="rcs-secondary" onClick={() => onRejectRefine?.()}>
          Reject
        </button>
      </div>
    </div>
  ) : null;

  const readiness = useMemo(() => {
    let mapped = 0;
    let stockRisks = 0;
    let missingPrices = 0;
    let missingConversions = 0;
    for (const ing of payload.ingredients) {
      const line = lineByTempRef.get(ing.temp_ref);
      const ui = resolveMappingUi({
        materialCode: line?.materialCode ?? ing.material_reference,
        materialDescription: line?.materialDescription,
        mappingStatus: line?.mappingStatus || ing.material_mapping_status,
        missingClassification: line?.missingClassification,
        stockStatus: line?.stockStatus,
        indicativeShortage: line?.indicativeShortage,
        availableStock: line?.availableStock,
        priceStatus: line?.priceStatus,
        unitPrice: line?.unitPrice,
        uomCompatible: line?.uomCompatible,
        candidatesCount: line?.candidates?.length ?? 0,
      });
      if (ui.mappingLabel === "Matched" || ui.mappingLabel === "Suggested") mapped += 1;
      if (ui.inventoryLabel === "Low Stock" || ui.inventoryLabel === "Out of Stock") stockRisks += 1;
      if (ui.costingLabel === "Price Missing") missingPrices += 1;
      if (ui.costingLabel === "Conversion Required") missingConversions += 1;
    }
    const total = payload.ingredients.length;
    const completeness =
      total === 0 ? 100 : Math.round(((total - missingPrices - missingConversions - (total - mapped)) / Math.max(total, 1)) * 100);
    return {
      total,
      mapped,
      stockRisks,
      missingPrices,
      missingConversions,
      costingCompleteness: Math.max(0, Math.min(100, completeness)),
      unresolved: Math.max(0, total - mapped) + missingConversions,
    };
  }, [lineByTempRef, payload.ingredients]);

  const issueIndexes = useMemo(() => {
    const indexes: number[] = [];
    payload.ingredients.forEach((ing, index) => {
      const line = lineByTempRef.get(ing.temp_ref);
      const ui = mapIngredientStatus(ing, line);
      if (ui.status === "missing" || ui.status === "review" || ui.status === "suggested" || ui.status === "location" || ui.status === "stock") {
        indexes.push(index);
      }
      if (line?.uomCompatible === false || line?.priceStatus === "MISSING") {
        if (!indexes.includes(index)) indexes.push(index);
      }
    });
    return indexes;
  }, [lineByTempRef, payload.ingredients]);

  const foodCostPct = costing?.foodCostPercent ?? null;
  const contribution = costing?.contributionAmount ?? null;
  const contributionPct = costing?.contributionMarginPercent ?? null;
  const totalCost = costing?.totalRecipeCost ?? null;
  const costPerPortion = costing?.totalCostPerPortion ?? null;
  const recommended = costing?.recommendedSellingPriceMarkup ?? costing?.recommendedSellingPriceNet ?? null;

  useEffect(() => {
    if (recommended != null && (!menuPrice || Number(menuPrice) <= 0)) {
      onMenuPriceChange(recommended.toFixed(2));
    }
    // intentionally only when costing result changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recommended]);

  const drawerIngredient = drawerIndex != null ? payload.ingredients[drawerIndex] : null;
  const drawerMapping = drawerIngredient ? lineByTempRef.get(drawerIngredient.temp_ref) : undefined;
  const recipeType = (payload.header.recipe_type || "STANDARD_RECIPE").toUpperCase();
  const isBatch = recipeType.includes("BATCH") || recipeType === "SUB_RECIPE";
  const isBeverage = recipeType.includes("BEVERAGE") || recipeType.includes("COCKTAIL");
  const isBuffetUsage = (payload.header.operational_usage ?? []).some((u) =>
    /BUFFET|BANQUET|EVENT/i.test(u),
  );
  const expectedBuffetServings = buffetExpectedServings(payload.header);
  const portionSize = Number(payload.header.serving_size || 0);
  const bufferPct = Number(payload.header.production_buffer_percent ?? 0) / 100;
  const requiredUsableOutput =
    expectedBuffetServings != null && portionSize > 0
      ? expectedBuffetServings * portionSize * (1 + Math.max(0, bufferPct))
      : null;
  const batchOutput = Number(payload.header.expected_yield_qty ?? payload.header.batch_size ?? 0);
  const costPerOutputUnit =
    totalCost != null && batchOutput > 0 ? totalCost / batchOutput : null;

  const kpiTone = (pct: number | null | undefined): "blue" | "teal" | "amber" | "rose" => {
    if (pct == null) return "blue";
    if (pct < 0) return "rose";
    if (pct > Number(targetFoodCostPercent || 30)) return "amber";
    return "teal";
  };

  return (
    <div
      className={`rcs-shell rcs-shell--ai-draft${intelCollapsed ? " is-intel-collapsed" : ""}`}
      data-testid="recipe-creation-studio"
    >
      <header className="rcs-header">
        <RecipeCreationCover
          title={payload.header.proposed_name}
          cuisine={payload.header.cuisine}
          category={payload.header.category}
          coverUrl={payload.header.cover_image_data_url}
          coverSource={payload.header.cover_image_source}
          busy={coverBusy}
          onGenerateAi={() => onGenerateCover?.()}
          onUploadFile={async (file) => {
            await onUploadCover?.(file);
          }}
          onRemove={() => onRemoveCover?.()}
        />
        <div className="rcs-header__identity">
          <div className="rcs-header__eyebrow">
            <strong>Recipe Creation Studio</strong>
            <span>Intelligent Culinary Workspace</span>
          </div>
          <div className="rcs-header__title-row">
            <input
              value={payload.header.proposed_name}
              aria-label="Recipe name"
              onChange={(e) => onPayloadHeaderChange({ proposed_name: e.target.value })}
            />
            <span className="rcs-chip rcs-chip--status">{displayDraftStatus(draft.status)}</span>
            <span className="rcs-chip">Rev {draft.revisionNumber}</span>
            <span className="rcs-chip">{draft.draftReference}</span>
          </div>
          <div className="rcs-header__meta-row">
            <div className="rcs-header__meta">
              <span>
                Type <strong>{payload.header.recipe_type || "STANDARD_RECIPE"}</strong>
              </span>
              <span>
                Cuisine <strong>{payload.header.cuisine || "—"}</strong>
              </span>
              <span>
                Category <strong>{payload.header.category || "—"}</strong>
              </span>
              <span>
                Portions <strong>{payload.header.base_servings}</strong>
              </span>
              <span>
                Kitchen{" "}
                <strong>
                  {selectedLocations.map((l) => l.locationName).join(", ") || draft.kitchenName || "—"}
                </strong>
              </span>
            </div>
            <button
              type="button"
              className={`rcs-details-toggle${detailsOpen ? " is-open" : ""}`}
              aria-expanded={detailsOpen}
              onClick={() => setDetailsOpen((v) => !v)}
            >
              {detailsOpen ? "Hide details" : "Show details"}
              <ChevronDown size={14} />
            </button>
          </div>
        </div>
        <div className="rcs-header__actions">
          {recentDrafts && onOpenRecentDraft && onDeleteRecentDraft ? (
            <RecentRecipeDraftsAside
              variant="icon"
              drafts={recentDrafts}
              activeDraftId={draft.id}
              deletingId={deletingDraftId}
              onOpenDraft={onOpenRecentDraft}
              onDeleteDraft={onDeleteRecentDraft}
            />
          ) : null}
          <button
            type="button"
            className={`rcs-icon-btn${!intelCollapsed ? " is-active" : ""}`}
            onClick={() => onIntelCollapsedChange(!intelCollapsed)}
            title={intelCollapsed ? "Show Culinary Intelligence" : "Hide Culinary Intelligence"}
            aria-label={intelCollapsed ? "Show Culinary Intelligence" : "Hide Culinary Intelligence"}
            aria-pressed={!intelCollapsed}
          >
            <Sparkles size={16} />
          </button>
        </div>
      </header>

      {detailsOpen ? (
        <div className="rcs-details" data-testid="recipe-creation-details">
          <div className="rcs-details__panel">
            <div className="rcs-form-grid">
              <label>
                Cuisine
                <input
                  value={payload.header.cuisine}
                  onChange={(e) => onPayloadHeaderChange({ cuisine: e.target.value })}
                />
              </label>
              <label>
                Category
                <input
                  value={payload.header.category}
                  onChange={(e) => onPayloadHeaderChange({ category: e.target.value })}
                />
              </label>
              <label>
                Recipe type
                <select
                  value={payload.header.recipe_type}
                  onChange={(e) => onPayloadHeaderChange({ recipe_type: e.target.value })}
                >
                  <option value="STANDARD_RECIPE">Standard Recipe</option>
                  <option value="BATCH_RECIPE">Batch Recipe</option>
                  <option value="SUB_RECIPE">Sub-recipe</option>
                  <option value="BEVERAGE">Beverage / Cocktail</option>
                  <option value="DIRECT_ITEM">Direct Item</option>
                  <option value="COMPOSITE_RECIPE">Composite Recipe</option>
                  <option value="BANQUET_BATCH">Banquet / Buffet Batch</option>
                </select>
              </label>
              <label>
                Cooking method
                <input
                  value={payload.header.cooking_method}
                  onChange={(e) => onPayloadHeaderChange({ cooking_method: e.target.value })}
                />
              </label>
              <div className="rcs-form-row rcs-form-row--3">
                <label>
                  Base portions
                  <input
                    type="number"
                    min={1}
                    value={payload.header.base_servings}
                    onChange={(e) =>
                      onPayloadHeaderChange({ base_servings: Math.max(1, Number(e.target.value) || 1) })
                    }
                  />
                </label>
                <label>
                  Portion size
                  <input
                    type="number"
                    min={0.01}
                    value={payload.header.serving_size}
                    onChange={(e) =>
                      onPayloadHeaderChange({ serving_size: Math.max(0.01, Number(e.target.value) || 0.01) })
                    }
                  />
                </label>
                <label>
                  Portion UOM
                  <input
                    value={payload.header.serving_uom}
                    onChange={(e) => onPayloadHeaderChange({ serving_uom: e.target.value.toUpperCase() })}
                  />
                </label>
              </div>
              <label className="wide">
                Operational usage
                <div className="rcs-usage-chips" role="group" aria-label="Operational usage">
                  {OPERATIONAL_USAGE.map((item) => {
                    const selected = (payload.header.operational_usage ?? []).includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`rcs-usage-chip${selected ? " is-on" : ""}`}
                        aria-pressed={selected}
                        onClick={() =>
                          onPayloadHeaderChange({
                            operational_usage: toggleUsage(payload.header.operational_usage, item.id),
                          })
                        }
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </label>
              {isBatch ? (
                <>
                  <label>
                    Batch / output qty
                    <input
                      type="number"
                      min={0}
                      value={payload.header.expected_yield_qty ?? payload.header.batch_size ?? ""}
                      onChange={(e) => {
                        const value = e.target.value === "" ? null : Number(e.target.value);
                        onPayloadHeaderChange({
                          expected_yield_qty: value,
                          batch_size: value,
                        });
                      }}
                    />
                  </label>
                  <label>
                    Output UOM
                    <input
                      value={payload.header.expected_yield_uom || ""}
                      onChange={(e) => onPayloadHeaderChange({ expected_yield_uom: e.target.value.toUpperCase() })}
                    />
                  </label>
                </>
              ) : null}
              {isBeverage ? (
                <>
                  <label>
                    Bottle size
                    <input
                      type="number"
                      min={0}
                      value={payload.header.bottle_size ?? ""}
                      onChange={(e) =>
                        onPayloadHeaderChange({
                          bottle_size: e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <label>
                    Bottle UOM
                    <input
                      value={payload.header.bottle_uom || ""}
                      onChange={(e) => onPayloadHeaderChange({ bottle_uom: e.target.value.toUpperCase() })}
                    />
                  </label>
                  <label>
                    Serving measure
                    <input
                      type="number"
                      min={0}
                      value={payload.header.serving_measure ?? ""}
                      onChange={(e) =>
                        onPayloadHeaderChange({
                          serving_measure: e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <label>
                    Serving measure UOM
                    <input
                      value={payload.header.serving_measure_uom || ""}
                      onChange={(e) => onPayloadHeaderChange({ serving_measure_uom: e.target.value.toUpperCase() })}
                    />
                  </label>
                </>
              ) : null}
              <label className="wide">
                Description
                <textarea
                  rows={3}
                  value={payload.header.description}
                  onChange={(e) => onPayloadHeaderChange({ description: e.target.value })}
                />
              </label>
            </div>
          </div>
        </div>
      ) : null}

      <section className="rcs-kpi" aria-label="Commercial KPIs">
        <div className="rcs-kpi__card rcs-kpi__card--blue">
          <em>Total recipe cost</em>
          <strong>{totalCost != null ? `${totalCost.toFixed(2)} ${currency}` : "—"}</strong>
        </div>
        <div className="rcs-kpi__card rcs-kpi__card--blue">
          <em>Cost / portion</em>
          <strong>{costPerPortion != null ? `${costPerPortion.toFixed(2)} ${currency}` : "—"}</strong>
        </div>
        <div className="rcs-kpi__card rcs-kpi__card--blue">
          <em>Menu selling price</em>
          <strong>{menuPrice ? `${Number(menuPrice).toFixed(2)} ${currency}` : "—"}</strong>
        </div>
        <div className={`rcs-kpi__card rcs-kpi__card--${kpiTone(foodCostPct)}`}>
          <em>Food cost %</em>
          <strong>{foodCostPct != null ? `${foodCostPct.toFixed(1)}%` : "—"}</strong>
        </div>
        <div className={`rcs-kpi__card rcs-kpi__card--${contribution != null && contribution < 0 ? "rose" : "teal"}`}>
          <em>Contribution / portion</em>
          <strong>{contribution != null ? `${contribution.toFixed(2)} ${currency}` : "—"}</strong>
        </div>
        <div className={`rcs-kpi__card rcs-kpi__card--${contributionPct != null && contributionPct < 0 ? "rose" : "teal"}`}>
          <em>Contribution margin %</em>
          <strong>{contributionPct != null ? `${contributionPct.toFixed(1)}%` : "—"}</strong>
        </div>
        {isBatch ? (
          <div className="rcs-kpi__card rcs-kpi__card--blue">
            <em>Cost / output unit</em>
            <strong>
              {costPerOutputUnit != null
                ? `${costPerOutputUnit.toFixed(2)} ${currency}`
                : "—"}
            </strong>
          </div>
        ) : null}
      </section>

      <nav className="rcs-tabs" aria-label="Recipe Creation Studio tabs">
        {studioTabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className={tab === item.id ? "is-active" : undefined}
            onClick={() => setTab(item.id)}
            data-testid={`recipe-creation-tab-${item.id}`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <main className="rcs-main">
        {tab === "ingredients" ? (
          classicIngredientsPage && onAddCatalogMaterials ? (
            <div className="rcs-panel rcs-panel--classic-ingredients">
              <ClassicCreationIngredientsPage
                ingredients={payload.ingredients}
                lineByTempRef={lineByTempRef}
                currency={currency}
                matchingMaterials={matchingMaterials}
                onChange={onIngredientChange}
                onRemove={onIngredientRemove}
                onDuplicate={onIngredientDuplicate}
                onAddMaterials={onAddCatalogMaterials}
                onOpenDetails={setDrawerIndex}
                onFindMaterial={setResolveIndex}
                onAiMatchAll={onAiMatchAll}
                onOpenNutrition={() => setTab("nutrition")}
                onOpenAi={() => setTab("ai")}
              />
              <section
                className="rcs-classic-followon"
                aria-label="Nutrition and AI Intelligence"
                data-testid="classic-create-nutrition-ai"
              >
                <div className="rcs-classic-followon__card" data-testid="classic-inline-nutrition">
                  <RecipeCreationNutritionPanel
                    payload={payload}
                    onHeaderChange={onPayloadHeaderChange}
                    onSaveDraft={onSaveDraft}
                  />
                </div>
                <div className="rcs-classic-followon__card" data-testid="classic-inline-ai">
                  <div className="rcs-toolbar">
                    <div>
                      <strong>AI Intelligence</strong>
                      <div className="rcs-header__meta">
                        Ask Culinary Intelligence to refine cost, portions, stock, or POS suggestions for this draft.
                      </div>
                    </div>
                  </div>
                  {refineProposalCard}
                  <div className="rcs-intel__prompt">
                    <textarea
                      value={refineInstruction}
                      placeholder="Ask Culinary Intelligence…"
                      onChange={(e) => onRefineInstructionChange(e.target.value)}
                      data-testid="classic-inline-ai-prompt"
                    />
                    <button
                      type="button"
                      className="rcs-primary"
                      disabled={refining}
                      onClick={() => onRefine()}
                      data-testid="classic-inline-ai-send"
                    >
                      {refining ? "Working…" : "Send"}
                    </button>
                    <div className="rcs-intel__chips">
                      {QUICK_AI.map((prompt) => (
                        <button key={prompt} type="button" onClick={() => onRefine(prompt)}>
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          ) : (
          <div className="rcs-panel">
            <div className="rcs-readiness" data-testid="recipe-readiness-summary">
              <div className="rcs-readiness__metrics">
                <span>
                  <em>Total</em>
                  <strong>{readiness.total}</strong>
                </span>
                <span>
                  <em>Mapped</em>
                  <strong>{readiness.mapped}</strong>
                </span>
                <span>
                  <em>Stock Risks</em>
                  <strong>{readiness.stockRisks}</strong>
                </span>
                <span>
                  <em>Missing Prices</em>
                  <strong>{readiness.missingPrices}</strong>
                </span>
                <span>
                  <em>Missing Conversions</em>
                  <strong>{readiness.missingConversions}</strong>
                </span>
                <span>
                  <em>Costing Completeness</em>
                  <strong>{readiness.costingCompleteness}%</strong>
                </span>
              </div>
              <button
                type="button"
                className="rcs-secondary"
                disabled={!issueIndexes.length}
                onClick={() => {
                  setResolveIssuesMode(true);
                  setResolveIndex(issueIndexes[0] ?? null);
                }}
              >
                Resolve Issues
              </button>
            </div>
            {matchSummary ? (
              <div className="rcs-match-summary" data-testid="ai-match-summary">
                <span>Total {matchSummary.totalIngredients}</span>
                <span>Matched {matchSummary.successfullyMatched}</span>
                <span>Suggested {matchSummary.suggestedMatches}</span>
                <span>Needs Review {matchSummary.needsReview}</span>
                <span>No Eligible Material {matchSummary.noEligibleMaterial}</span>
                {materialWorkspace?.readinessStatus ? (
                  <span className="rcs-chip">{displayValidationStatus(materialWorkspace.readinessStatus)}</span>
                ) : null}
              </div>
            ) : null}
            <div className="rcs-toolbar">
              <div className="rcs-toolbar__left">
                <strong>{payload.ingredients.length} ingredients</strong>
                <span className="rcs-chip">Compact material grid</span>
              </div>
              <div className="rcs-toolbar__right">
                {onAiMatchAll ? (
                  <button
                    type="button"
                    className="rcs-primary"
                    disabled={matchingMaterials}
                    onClick={() => onAiMatchAll()}
                    data-testid="ai-match-all"
                  >
                    {matchingMaterials ? "Matching…" : "AI Match All"}
                  </button>
                ) : null}
                <button type="button" className="rcs-secondary" onClick={onAddIngredient}>
                  + Add Ingredient
                </button>
                <button type="button" className="rcs-secondary" onClick={() => onRefine("Suggest missing ingredients")}>
                  AI Suggest Ingredients
                </button>
                <button type="button" className="rcs-secondary" onClick={() => onRefine("Optimize ingredients for available stock")}>
                  Use Available Stock
                </button>
              </div>
            </div>
            <RecipeCreationIngredientGrid
              ingredients={payload.ingredients}
              lineByTempRef={lineByTempRef}
              currency={currency}
              onChange={onIngredientChange}
              onRemove={onIngredientRemove}
              onDuplicate={onIngredientDuplicate}
              onOpenDetails={setDrawerIndex}
              onFindMaterial={setResolveIndex}
              onCreateMaterial={onCreateMaterial}
              onCreatePo={onCreatePo}
              onRegenerate={(index) =>
                onRefine(`Regenerate ingredient line for ${payload.ingredients[index]?.description || "this ingredient"}`)
              }
            />
          </div>
          )
        ) : null}

        {tab === "prep" ? <div className="rcs-panel">{prepSlot}</div> : null}
        {tab === "subrecipes" ? <div className="rcs-panel">{subrecipesSlot}</div> : null}

        {tab === "costing" ? (
          <div className="rcs-panel">
            <div className="rcs-toolbar">
              <div>
                <strong>Costing &amp; margin</strong>
                <div className="rcs-header__meta">Reuse existing culinary costing engine. Defaults menu price from ingredient cost.</div>
              </div>
              <button type="button" className="rcs-secondary" onClick={onRecalculateCosting}>
                Recalculate
              </button>
            </div>
            <div className="rcs-form-grid">
              <label>
                Menu selling price ({currency})
                <input type="number" min={0} step="0.01" value={menuPrice} onChange={(e) => onMenuPriceChange(e.target.value)} />
              </label>
              <label>
                Target food cost %
                <input
                  type="number"
                  min={1}
                  max={90}
                  step="0.5"
                  value={targetFoodCostPercent}
                  onChange={(e) => onTargetFoodCostPercentChange(e.target.value)}
                />
              </label>
              <label>
                Recommended selling price
                <input readOnly value={recommended != null ? recommended.toFixed(2) : "—"} />
              </label>
              <label>
                Cost completeness
                <input readOnly value={costing?.costCompleteness || "Pending material prices"} />
              </label>
            </div>
            {costing?.lines?.length ? (
              <div className="rcs-grid-wrap">
                <table className="rcs-grid">
                  <thead>
                    <tr>
                      <th>Ingredient</th>
                      <th>Qty</th>
                      <th>Unit price</th>
                      <th>Extended</th>
                      <th>Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {costing.lines.map((line) => (
                      <tr key={line.tempRef}>
                        <td>{line.description}</td>
                        <td>
                          {line.recipeQty} {line.recipeUom}
                        </td>
                        <td>{line.unitPrice != null ? `${line.unitPrice.toFixed(2)} ${line.priceCurrency || currency}` : "—"}</td>
                        <td>{line.ingredientCost != null ? `${line.ingredientCost.toFixed(2)} ${currency}` : "—"}</td>
                        <td>{line.priceSource || line.validationStatus}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rcs-empty">Run recalculate after materials are mapped to see the cost breakdown.</div>
            )}
          </div>
        ) : null}

        {tab === "outlet-pos" ? (
          <div className="rcs-panel" data-testid="recipe-creation-outlet-pos">
            <div className="rcs-toolbar">
              <div>
                <strong>Outlet &amp; POS assignment</strong>
                <div className="rcs-header__meta">
                  Assign kitchens, set per-outlet POS code and selling price, then save with the draft.
                </div>
              </div>
              <button type="button" className="rcs-primary" disabled={saving || !outletDrafts.length} onClick={saveOutletAssignments}>
                {saving ? "Saving…" : "Save outlet prices"}
              </button>
            </div>

            <div className="rcs-outlet-assign">
              <div className="rcs-outlet-dropdowns">
                <label>
                  Property
                  <select
                    data-testid="recipe-creation-outlet-property"
                    value={outletPropertyFilter}
                    disabled={!outletPropertyOptions.length}
                    onChange={(event) => {
                      setOutletPropertyFilter(event.target.value);
                      setOutletAddSearch("");
                    }}
                  >
                    <option value="">All properties</option>
                    {outletPropertyOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Add kitchen / outlet
                  <input
                    data-testid="recipe-creation-outlet-add"
                    value={outletAddSearch}
                    disabled={!locations.length}
                    placeholder={
                      !locations.length
                        ? "No kitchens in Location Master"
                        : outletPropertyFilter
                          ? "Search outlet in selected property…"
                          : "Search outlet code or name…"
                    }
                    onChange={(event) => setOutletAddSearch(event.target.value)}
                    autoComplete="off"
                  />
                  {outletAddSearch.trim() ? (
                    <div className="rcs-outlet-search-results" role="listbox" aria-label="Matching outlets">
                      {outletAddHits.length === 0 ? (
                        <div className="rcs-outlet-search-empty">No matching outlets</div>
                      ) : (
                        outletAddHits.map((loc) => (
                          <button
                            key={loc.locationId}
                            type="button"
                            role="option"
                            onClick={() => {
                              onLocationIdsChange([...selectedLocationIds, loc.locationId]);
                              setActiveOutletLocationId(loc.locationId);
                              setOutletAddSearch("");
                            }}
                          >
                            <strong>{loc.locationName}</strong>
                            <span>
                              {loc.locationCode}
                              {loc.outletName ? ` · ${loc.outletName}` : ""}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  ) : null}
                </label>

                <label>
                  Edit assignment for
                  <select
                    data-testid="recipe-creation-outlet-active"
                    value={activeOutlet?.locationId || selectedLocationIds[0] || ""}
                    disabled={!selectedLocationIds.length}
                    onChange={(event) => setActiveOutletLocationId(event.target.value)}
                  >
                    {!selectedLocationIds.length ? <option value="">Assign an outlet first…</option> : null}
                    {selectedLocations.map((loc) => (
                      <option key={loc.locationId} value={loc.locationId}>
                        {loc.locationName}
                        {loc.outletName ? ` · ${loc.outletName}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {activeOutlet || selectedLocations[0] ? (
                <div className="rcs-form-grid rcs-outlet-price-grid">
                  <label className="wide">
                    Active outlet
                    <div className="rcs-outlet-active-row">
                      <input
                        readOnly
                        value={
                          activeOutlet?.label ||
                          `${selectedLocations[0]?.locationName || ""}${
                            selectedLocations[0]?.outletName ? ` · ${selectedLocations[0].outletName}` : ""
                          }`
                        }
                      />
                      {selectedLocationIds.length > 1 ? (
                        <button
                          type="button"
                          className="rcs-secondary"
                          onClick={() => {
                            const removeId = activeOutlet?.locationId ?? selectedLocationIds[0];
                            if (!removeId) return;
                            onLocationIdsChange(selectedLocationIds.filter((id) => id !== removeId));
                          }}
                        >
                          Remove outlet
                        </button>
                      ) : null}
                    </div>
                  </label>
                  <label>
                    POS code
                    <input
                      value={activeOutlet?.posCode ?? posCode}
                      placeholder="e.g. POS-BC-01"
                      onChange={(e) =>
                        updateOutletDraft(activeOutlet?.locationId ?? selectedLocationIds[0], {
                          posCode: e.target.value.toUpperCase(),
                        })
                      }
                    />
                  </label>
                  <label>
                    Menu price ({currency})
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={activeOutlet?.menuPrice ?? menuPrice}
                      onChange={(e) =>
                        updateOutletDraft(activeOutlet?.locationId ?? selectedLocationIds[0], {
                          menuPrice: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    Target food cost %
                    <input
                      type="number"
                      min={1}
                      max={90}
                      step="0.5"
                      value={activeOutlet?.targetFoodCostPercent ?? targetFoodCostPercent}
                      onChange={(e) =>
                        updateOutletDraft(activeOutlet?.locationId ?? selectedLocationIds[0], {
                          targetFoodCostPercent: e.target.value,
                        })
                      }
                    />
                  </label>
                </div>
              ) : (
                <div className="rcs-empty">Choose an outlet from the dropdown to set POS, menu price, and food cost.</div>
              )}

              {outletDrafts.length ? (
                <div className="rcs-outlet-table-wrap">
                  <table className="rcs-outlet-table">
                    <thead>
                      <tr>
                        <th>Outlet</th>
                        <th>POS code</th>
                        <th>Menu price ({currency})</th>
                        <th>Target FC%</th>
                        <th aria-label="Actions" />
                      </tr>
                    </thead>
                    <tbody>
                      {outletDrafts.map((row) => (
                        <tr
                          key={row.locationId}
                          className={row.locationId === activeOutlet?.locationId ? "is-active" : undefined}
                          onClick={() => setActiveOutletLocationId(row.locationId)}
                        >
                          <td>{row.label}</td>
                          <td>
                            <input
                              value={row.posCode}
                              onChange={(e) => updateOutletDraft(row.locationId, { posCode: e.target.value.toUpperCase() })}
                              aria-label={`POS code for ${row.label}`}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={row.menuPrice}
                              onChange={(e) => updateOutletDraft(row.locationId, { menuPrice: e.target.value })}
                              aria-label={`Menu price for ${row.label}`}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min={1}
                              max={90}
                              step="0.5"
                              value={row.targetFoodCostPercent}
                              onChange={(e) =>
                                updateOutletDraft(row.locationId, { targetFoodCostPercent: e.target.value })
                              }
                              aria-label={`Target food cost for ${row.label}`}
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="rcs-secondary"
                              disabled={outletDrafts.length <= 1}
                              onClick={(event) => {
                                event.stopPropagation();
                                onLocationIdsChange(selectedLocationIds.filter((id) => id !== row.locationId));
                              }}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {tab === "usage" ? (
          <div className="rcs-panel">
            <div className="rcs-toolbar">
              <div>
                <strong>Menu, buffet &amp; event usage</strong>
                <div className="rcs-header__meta">
                  Plan buffet/event quantities here. Menu and event masters stay in ME Studio / Event Planner.
                </div>
              </div>
            </div>
            <div className="rcs-form-grid">
              <label>
                Expected guest count
                <input
                  type="number"
                  min={0}
                  value={payload.header.guest_count ?? ""}
                  onChange={(e) =>
                    onPayloadHeaderChange({
                      guest_count: e.target.value === "" ? null : Number(e.target.value),
                      operational_usage: Array.from(
                        new Set([...(payload.header.operational_usage ?? []), "BUFFET"]),
                      ),
                    })
                  }
                />
              </label>
              <label>
                Participation %
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={payload.header.participation_percent ?? ""}
                  onChange={(e) =>
                    onPayloadHeaderChange({
                      participation_percent: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </label>
              <label>
                Servings per participant
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={payload.header.servings_per_participant ?? ""}
                  onChange={(e) =>
                    onPayloadHeaderChange({
                      servings_per_participant: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </label>
              <label>
                Production buffer %
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={payload.header.production_buffer_percent ?? ""}
                  onChange={(e) =>
                    onPayloadHeaderChange({
                      production_buffer_percent: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </label>
              <label>
                Expected servings
                <input readOnly value={expectedBuffetServings != null ? expectedBuffetServings.toFixed(1) : "—"} />
              </label>
              <label>
                Required usable output
                <input
                  readOnly
                  value={
                    requiredUsableOutput != null
                      ? `${requiredUsableOutput.toFixed(1)} ${payload.header.serving_uom || "G"}`
                      : "—"
                  }
                />
              </label>
            </div>
            {isBuffetUsage ? (
              <div className="rcs-chip" style={{ marginTop: 8 }}>
                Expected servings = Guest Count × Participation Rate × Servings Per Participant. Buffet selling price
                profitability is evaluated at buffet menu level in ME Studio.
              </div>
            ) : null}
            <div className="rcs-empty" style={{ marginTop: 12 }}>
              Assign to Menu Item / Buffet / Event reuses existing Menu Engineering and Event Management after approval.
              Do not duplicate recipe masters for each outlet or event.
            </div>
          </div>
        ) : null}

        {tab === "nutrition" ? (
          <div className="rcs-panel">
            {nutritionSlot ?? (
              <RecipeCreationNutritionPanel
                payload={payload}
                onHeaderChange={onPayloadHeaderChange}
                onSaveDraft={onSaveDraft}
              />
            )}
          </div>
        ) : null}

        {tab === "ai" ? (
          <div className="rcs-panel">
            {refineProposalCard}
            <div className="rcs-intel__prompt">
              <textarea
                value={refineInstruction}
                placeholder="Ask Culinary Intelligence…"
                onChange={(e) => onRefineInstructionChange(e.target.value)}
              />
              <button type="button" className="rcs-primary" disabled={refining} onClick={() => onRefine()}>
                {refining ? "Working…" : "Send"}
              </button>
              <div className="rcs-intel__chips">
                {QUICK_AI.map((prompt) => (
                  <button key={prompt} type="button" onClick={() => onRefine(prompt)}>
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </main>

      {!intelCollapsed ? (
        <aside className="rcs-intel" data-testid="recipe-creation-intelligence">
          <div className="rcs-intel__head">
            <h3>Culinary Intelligence</h3>
            <button type="button" className="rcs-ghost" onClick={() => onIntelCollapsedChange(true)}>
              Collapse
            </button>
          </div>
          <div className="rcs-intel__body">
            {refineProposalCard}
            <div className="rcs-intel__prompt">
              <textarea
                value={refineInstruction}
                placeholder="Natural language recipe edits…"
                onChange={(e) => onRefineInstructionChange(e.target.value)}
              />
              <button type="button" className="rcs-primary" disabled={refining} onClick={() => onRefine()}>
                {refining ? "Working…" : "Ask AI"}
              </button>
            </div>
            <div className="rcs-intel__chips">
              {QUICK_AI.map((prompt) => (
                <button key={prompt} type="button" onClick={() => onRefine(prompt)}>
                  {prompt}
                </button>
              ))}
            </div>
            <div className="rcs-chip">Stock risks and cost optimization use live mapping + costing data.</div>
            {payload.ingredients.slice(0, 4).map((ing) => {
              const mapping = lineByTempRef.get(ing.temp_ref);
              const status = mapIngredientStatus(ing, mapping);
              return (
                <div key={ing.temp_ref} className="rcs-chip" style={{ display: "block", padding: "0.55rem 0.7rem" }}>
                  <strong>{ing.description}</strong>
                  <div>{status.label}</div>
                </div>
              );
            })}
          </div>
        </aside>
      ) : null}

      <footer className="rcs-footer">
        <div className="rcs-footer__status" aria-label="Draft readiness">
          <span className="rcs-status-pill">{displayDraftStatus(draft.status)}</span>
          <span className="rcs-status-pill rcs-status-pill--ready">
            {displayValidationStatus(draft.validationStatus || materialWorkspace?.readinessStatus || "VALID")}
          </span>
          <span className={`rcs-status-save${dirty ? " is-dirty" : ""}`}>
            {dirty ? "Unsaved" : lastSavedLabel || "Saved"}
          </span>
        </div>
        <div className="rcs-footer__actions">
          <div className="rcs-more">
            <button
              type="button"
              className="rcs-icon-btn"
              aria-expanded={moreOpen}
              aria-label="More actions"
              title="More actions"
              onClick={() => setMoreOpen((v) => !v)}
            >
              <MoreHorizontal size={16} />
            </button>
            {moreOpen ? (
              <div className="rcs-more__menu" role="menu">
                {onNewRecipe ? (
                  <button type="button" role="menuitem" onClick={() => { setMoreOpen(false); onNewRecipe(); }}>New recipe</button>
                ) : null}
                <button type="button" role="menuitem" onClick={() => { setMoreOpen(false); onDuplicate(); }}>Duplicate</button>
                <button type="button" role="menuitem" onClick={() => { setMoreOpen(false); onExport("JSON"); }}>Export JSON</button>
                <button type="button" role="menuitem" onClick={() => { setMoreOpen(false); onExport("CSV"); }}>Export CSV</button>
              </div>
            ) : null}
          </div>
          <button type="button" className="rcs-btn rcs-btn--ghost" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="rcs-btn rcs-btn--soft" disabled={saving} onClick={onSaveDraft}>
            {saving ? "Saving…" : "Save"}
          </button>
          <button type="button" className="rcs-btn rcs-btn--primary" disabled={saving} onClick={onSubmitApproval}>
            Submit
          </button>
        </div>
      </footer>

      {drawerIngredient && drawerIndex != null ? (
        <div className="rcs-drawer" role="dialog" aria-modal="true" aria-label="Ingredient details">
          <div className="rcs-drawer__panel">
            <div className="rcs-drawer__head">
              <div>
                <h3>{drawerIngredient.description}</h3>
                <p>
                  {drawerIngredient.temp_ref} · {mapIngredientStatus(drawerIngredient, drawerMapping).label}
                </p>
              </div>
              <button type="button" className="rcs-ghost" onClick={() => setDrawerIndex(null)}>
                Close
              </button>
            </div>
            <div className="rcs-drawer__body">
              <section className="rcs-drawer__section">
                <h4>Quantities</h4>
                <div className="rcs-drawer__grid">
                  <label>
                    Quantity
                    <input
                      type="number"
                      value={drawerIngredient.quantity}
                      onChange={(e) =>
                        onIngredientChange(drawerIndex, {
                          quantity: Math.max(0.0001, Number(e.target.value) || 0.001),
                        })
                      }
                    />
                  </label>
                  <label>
                    UOM
                    <input
                      value={drawerIngredient.recipe_uom}
                      onChange={(e) => onIngredientChange(drawerIndex, { recipe_uom: e.target.value.toUpperCase() })}
                    />
                  </label>
                  <label>
                    Quantity basis
                    <select
                      value={drawerIngredient.quantity_basis}
                      onChange={(e) => onIngredientChange(drawerIndex, { quantity_basis: e.target.value })}
                    >
                      <option value="RAW">Raw Quantity</option>
                      <option value="EDIBLE">Edible Quantity</option>
                    </select>
                  </label>
                  <label>
                    Yield %
                    <input
                      type="number"
                      value={drawerIngredient.yield_percent}
                      onChange={(e) =>
                        onIngredientChange(drawerIndex, {
                          yield_percent: Math.min(100, Math.max(1, Number(e.target.value) || 100)),
                          yield_source: "CHEF_CONFIRMED",
                        })
                      }
                    />
                  </label>
                  <label className="wide">
                    Scaling method
                    <select
                      value={drawerIngredient.scaling_method}
                      onChange={(e) => onIngredientChange(drawerIndex, { scaling_method: e.target.value })}
                    >
                      <option value="LINEAR">Proportional Scaling</option>
                      <option value="FIXED_QUANTITY">Fixed Quantity</option>
                      <option value="BATCH_BASED">Batch Based</option>
                      <option value="CHEF_DEFINED_FACTOR">Chef Defined Factor</option>
                      <option value="MANUAL_REVIEW">Manual Review</option>
                    </select>
                  </label>
                </div>
              </section>
              <section className="rcs-drawer__section">
                <h4>Material mapping</h4>
                <div className="rcs-drawer__grid">
                  <label className="wide">
                    Mapped material
                    <input readOnly value={drawerMapping?.materialDescription || drawerMapping?.materialCode || "Not mapped"} />
                  </label>
                  <label>
                    Stock
                    <input
                      readOnly
                      value={
                        drawerMapping?.availableStock != null
                          ? `${drawerMapping.availableStock} ${drawerMapping.stockUom || ""}`
                          : "Unavailable"
                      }
                    />
                  </label>
                  <label>
                    Unit price
                    <input
                      readOnly
                      value={
                        drawerMapping?.unitPrice != null
                          ? `${drawerMapping.unitPrice} ${drawerMapping.currency || currency}`
                          : "—"
                      }
                    />
                  </label>
                </div>
                <div className="rcs-toolbar__right" style={{ justifyContent: "flex-start" }}>
                  <button
                    type="button"
                    className="rcs-primary"
                    onClick={() => {
                      setDrawerIndex(null);
                      setResolveIndex(drawerIndex);
                    }}
                  >
                    Find Material
                  </button>
                  <button type="button" className="rcs-secondary" onClick={() => onCreateMaterial(drawerIndex)}>
                    Request New Material
                  </button>
                </div>
              </section>
            </div>
          </div>
        </div>
      ) : null}

      {resolveIndex != null && payload.ingredients[resolveIndex] ? (
        <MaterialResolutionDrawer
          ingredient={payload.ingredients[resolveIndex]}
          mapping={lineByTempRef.get(payload.ingredients[resolveIndex].temp_ref)}
          propertyId={draft.propertyId}
          currency={currency}
          busy={matchingMaterials || saving}
          onClose={() => {
            if (resolveIssuesMode) {
              const currentPos = issueIndexes.indexOf(resolveIndex);
              const next = issueIndexes[currentPos + 1];
              if (next != null) {
                setResolveIndex(next);
                return;
              }
              setResolveIssuesMode(false);
            }
            setResolveIndex(null);
          }}
          onSelectMaterial={(material) => {
            onConfirmMaterialMapping?.(resolveIndex, material);
            if (resolveIssuesMode) {
              const currentPos = issueIndexes.indexOf(resolveIndex);
              const next = issueIndexes[currentPos + 1];
              setResolveIndex(next ?? null);
              if (next == null) setResolveIssuesMode(false);
            } else {
              setResolveIndex(null);
            }
          }}
          onRequestNewMaterial={() => {
            onCreateMaterial(resolveIndex);
            setResolveIndex(null);
            setResolveIssuesMode(false);
          }}
        />
      ) : null}
    </div>
  );
};

export default SilaRecipeCreationStudio;
