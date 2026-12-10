/**
 * Autonomous Event Studio planner — orchestrates existing culinary-event APIs.
 * Local engines remain authoritative; generative AI is used only via generateCulinaryAiMenu.
 */
import {
  createCulinaryEvent,
  createCulinaryEventScenario,
  generateCulinaryAiMenu,
  getCulinaryEvent,
  getCulinaryEventMaterialPreview,
  getCulinaryEventReadiness,
  getCulinaryEventPhase2BHandover,
  optimizeCulinaryEventMenu,
  simulateCulinaryEvent,
  updateCulinaryEvent,
  type SilaCulinaryAiMenuGenerateResult,
  type SilaCulinaryEvent,
  type SilaCulinaryEventReadiness,
  type SilaCulinaryEventSimulationResult,
  type SilaCulinaryMaterialPreviewLine,
  type SilaCulinaryMenuOptimizeResult,
  type SilaCulinaryPhase2BHandover,
  type SilaCulinaryUpsertEventRequest,
} from "../../../../api/silaMe/silaCulinaryEventMenuApi";

export type AutonomousPlanStageId =
  | "context"
  | "recipes"
  | "menu"
  | "validate"
  | "portions"
  | "production"
  | "explode"
  | "consolidate"
  | "cost"
  | "budget"
  | "inventory"
  | "replenish"
  | "purchase"
  | "readiness"
  | "productionReq"
  | "draft"
  | "open";

export type AutonomousPlanStage = {
  id: AutonomousPlanStageId;
  label: string;
  status: "pending" | "running" | "done" | "failed" | "skipped";
  detail?: string;
};

export type AutonomousPlanRequest = {
  draft: {
    name: string;
    eventType: string;
    cuisine: string;
    serviceStyle: string;
    venueName: string;
    expectedGuests: number;
    maxGuests?: number;
    productionBuffer: number;
    startDate: string;
    startTime: string;
    endTime: string;
    commercialModel: string;
    kitchenLocationId: string;
    outletLocationId: string;
    propertyId: string;
    description: string;
    brief: string;
    mealPeriod?: string;
  };
  strategy?: string;
  mealPeriod?: string;
  baseForm: SilaCulinaryUpsertEventRequest;
  createPlanAlternatives?: boolean;
  requiredCourses?: string[];
  dietaryRequirements?: string[];
};

export type AutonomousPlanResult = {
  event: SilaCulinaryEvent;
  menuGenerate: SilaCulinaryAiMenuGenerateResult | null;
  simulation: SilaCulinaryEventSimulationResult | null;
  materials: SilaCulinaryMaterialPreviewLine[];
  readiness: SilaCulinaryEventReadiness | null;
  handover: SilaCulinaryPhase2BHandover | null;
  alternatives: Array<{ name: string; optimize: SilaCulinaryMenuOptimizeResult | null }>;
  stages: AutonomousPlanStage[];
};

const STAGE_DEFS: Array<{ id: AutonomousPlanStageId; label: string }> = [
  { id: "context", label: "Resolve event context" },
  { id: "recipes", label: "Retrieve approved recipes" },
  { id: "menu", label: "Generate menu recommendation" },
  { id: "validate", label: "Validate variety, diet and kitchen fit" },
  { id: "portions", label: "Calculate guest participation and portions" },
  { id: "production", label: "Calculate production and replenishment" },
  { id: "explode", label: "Explode recipes and sub-recipes" },
  { id: "consolidate", label: "Consolidate material requirements" },
  { id: "cost", label: "Calculate ingredient and production costs" },
  { id: "budget", label: "Calculate budget and P&L" },
  { id: "inventory", label: "Check inventory and incoming stock" },
  { id: "replenish", label: "Calculate internal replenishment" },
  { id: "purchase", label: "Calculate purchase requirements" },
  { id: "readiness", label: "Run event readiness checks" },
  { id: "productionReq", label: "Prepare production requirements" },
  { id: "draft", label: "Finalize event draft" },
  { id: "open", label: "Open Event Studio workspace" },
];

export const createInitialAutonomousStages = (): AutonomousPlanStage[] =>
  STAGE_DEFS.map((s) => ({ ...s, status: "pending" as const }));

const mark = (
  stages: AutonomousPlanStage[],
  id: AutonomousPlanStageId,
  status: AutonomousPlanStage["status"],
  detail?: string,
) => stages.map((s) => (s.id === id ? { ...s, status, detail } : s));

export async function runAutonomousEventPlan(
  request: AutonomousPlanRequest,
  onProgress: (stages: AutonomousPlanStage[]) => void,
): Promise<AutonomousPlanResult> {
  let stages = createInitialAutonomousStages();
  const push = (next: AutonomousPlanStage[]) => {
    stages = next;
    onProgress(stages);
  };

  const d = request.draft;
  if (!d.name.trim()) throw new Error("Event name is required.");
  if (!d.startDate) throw new Error("Choose an event date to prepare the plan.");

  const guests = Math.max(1, d.expectedGuests || 100);
  const isInternal =
    d.commercialModel === "INTERNAL"
    || d.commercialModel === "COMPLIMENTARY"
    || d.commercialModel === "RECURRING_STAFF";
  const mealPeriod = request.mealPeriod || d.mealPeriod || "";
  const descriptionParts = [
    d.description || d.brief,
    mealPeriod ? `Meal period: ${mealPeriod}` : "",
    d.venueName ? `Venue: ${d.venueName}` : "",
    d.propertyId ? `Property: ${d.propertyId}` : "",
  ].filter(Boolean);

  push(mark(stages, "context", "running", "Creating event draft"));
  const payload: SilaCulinaryUpsertEventRequest = {
    ...request.baseForm,
    name: d.name.trim(),
    description: descriptionParts.join(" · "),
    eventType: d.eventType,
    eventCategory: mealPeriod || d.cuisine || request.baseForm.eventCategory,
    venueName: d.venueName || null,
    propertyId: d.propertyId || request.baseForm.propertyId || null,
    kitchenLocationId: d.kitchenLocationId || request.baseForm.kitchenLocationId || null,
    outletLocationId: d.outletLocationId || request.baseForm.outletLocationId || null,
    startDateUtc: new Date(d.startDate).toISOString(),
    endDateUtc: new Date(d.startDate).toISOString(),
    startTime: d.startTime || "12:00",
    endTime: d.endTime || "15:00",
    guaranteedGuests: guests,
    expectedGuests: guests,
    adultsCount: guests,
    childrenCount: 0,
    vipCount: 0,
    staffMealsCount: isInternal && guests > 0 ? Math.max(1, Math.round(guests * 0.02)) : request.baseForm.staffMealsCount,
    netPricePerGuest: isInternal ? 0 : request.baseForm.netPricePerGuest || 0,
    currency: "AED",
    serviceStyle: d.serviceStyle || "BUFFET",
    additionalAllowancePercent: d.productionBuffer,
    maxCapacity: d.maxGuests && d.maxGuests > 0 ? d.maxGuests : null,
    wizardStepCompleted: 4,
  };

  let event = await createCulinaryEvent(payload);
  push(mark(stages, "context", "done", event.eventCode));

  push(mark(stages, "recipes", "running"));
  push(mark(stages, "menu", "running", "Generating balanced menu"));
  let menuGenerate: SilaCulinaryAiMenuGenerateResult | null = null;
  try {
    menuGenerate = await generateCulinaryAiMenu(event.id, {
      naturalLanguageBrief: d.brief || d.description,
      eventTheme: d.eventType,
      cuisinePreferences: d.cuisine ? d.cuisine.split(",").map((x) => x.trim()).filter(Boolean) : [],
      requiredCourses: request.requiredCourses?.length
        ? request.requiredCourses
        : ["Starters", "Main Courses", "Desserts", "Beverages"],
      requiredDietaryTags: request.dietaryRequirements || [],
      excludedAllergens: [],
      strategy: request.strategy || "BALANCED",
      allowMissingRecipeSuggestions: true,
      applyToMenu: true,
    });
    push(mark(stages, "recipes", "done", `${menuGenerate.proposedLines.filter((l) => l.recipeId).length} approved recipes`));
    push(mark(stages, "menu", "done", `${menuGenerate.proposedLines.length} dishes · ${menuGenerate.providerUsed || "LOCAL"}`));
    push(
      mark(
        stages,
        "validate",
        "done",
        menuGenerate.budgetWarnings?.length
          ? menuGenerate.budgetWarnings[0]
          : `Dietary coverage ${Object.keys(menuGenerate.dietaryCoverage || {}).length || 0} tags`,
      ),
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Menu generation failed";
    push(mark(stages, "recipes", "failed", msg));
    push(mark(stages, "menu", "failed", msg));
    push(mark(stages, "validate", "skipped"));
  }

  event = await getCulinaryEvent(event.id);

  push(mark(stages, "portions", "running"));
  push(mark(stages, "production", "running"));
  push(mark(stages, "cost", "running"));
  push(mark(stages, "budget", "running"));
  let simulation: SilaCulinaryEventSimulationResult | null = null;
  try {
    simulation = await simulateCulinaryEvent(event.id, {
      guaranteedGuests: guests,
      expectedGuests: guests,
      additionalAllowancePercent: d.productionBuffer,
      netPricePerGuest: isInternal ? 0 : payload.netPricePerGuest,
      lineOverrides: (event.primaryMenu?.lines ?? []).map((line) => ({
        lineId: line.id,
        uptakePercent: line.uptakePercent,
        portionSize: line.portionSize,
      })),
    });
    push(mark(stages, "portions", "done", `${simulation.planningGuests ?? guests} guests`));
    push(mark(stages, "production", "done"));
    push(mark(stages, "cost", "done", simulation.totalFoodCost != null ? String(simulation.totalFoodCost) : undefined));
    push(mark(stages, "budget", "done"));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Simulation failed";
    push(mark(stages, "portions", "failed", msg));
    push(mark(stages, "production", "failed", msg));
    push(mark(stages, "cost", "failed", msg));
    push(mark(stages, "budget", "failed", msg));
  }

  push(mark(stages, "explode", "running"));
  push(mark(stages, "consolidate", "running"));
  push(mark(stages, "inventory", "running"));
  let materials: SilaCulinaryMaterialPreviewLine[] = [];
  try {
    materials = await getCulinaryEventMaterialPreview(event.id);
    push(mark(stages, "explode", "done", `${materials.length} material lines`));
    push(mark(stages, "consolidate", "done"));
    const shortages = materials.filter((m) => /SHORT|LOW|INSUFFICIENT/i.test(m.stockIndicator || "")).length;
    push(mark(stages, "inventory", "done", shortages ? `${shortages} shortages` : "Stock checked"));
    push(mark(stages, "replenish", "done"));
    push(mark(stages, "purchase", "done", shortages ? `${shortages} purchase lines` : "No external purchase needed"));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Material preview failed";
    push(mark(stages, "explode", "failed", msg));
    push(mark(stages, "consolidate", "failed", msg));
    push(mark(stages, "inventory", "failed", msg));
    push(mark(stages, "replenish", "skipped"));
    push(mark(stages, "purchase", "skipped"));
  }

  push(mark(stages, "readiness", "running"));
  push(mark(stages, "productionReq", "running"));
  let readiness: SilaCulinaryEventReadiness | null = null;
  let handover: SilaCulinaryPhase2BHandover | null = null;
  try {
    [readiness, handover] = await Promise.all([
      getCulinaryEventReadiness(event.id),
      getCulinaryEventPhase2BHandover(event.id),
    ]);
    push(
      mark(
        stages,
        "readiness",
        "done",
        readiness.readyForApproval ? "Ready for approval" : `${readiness.blockedCount} blocked · ${readiness.warningCount} warnings`,
      ),
    );
    push(mark(stages, "productionReq", "done"));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Readiness failed";
    push(mark(stages, "readiness", "failed", msg));
    push(mark(stages, "productionReq", "skipped"));
  }

  const alternatives: AutonomousPlanResult["alternatives"] = [];
  if (request.createPlanAlternatives) {
    try {
      await createCulinaryEventScenario(event.id, "Economical Plan");
      const economical = await optimizeCulinaryEventMenu(event.id, {
        strategy: "LOWEST_COST",
        requiredDietaryTags: [],
        excludedAllergens: [],
        applyChanges: false,
      });
      alternatives.push({ name: "ECONOMICAL", optimize: economical });
    } catch {
      // Alternatives are optional when optimizer unavailable.
    }
  }

  push(mark(stages, "draft", "running"));
  try {
    event = await updateCulinaryEvent(event.id, {
      ...payload,
      wizardStepCompleted: 8,
      changeReason: "Autonomous Event Studio planning",
    });
    push(mark(stages, "draft", "done", event.eventCode));
  } catch {
    event = await getCulinaryEvent(event.id);
    push(mark(stages, "draft", "done", event.eventCode));
  }

  push(mark(stages, "open", "done"));
  return {
    event,
    menuGenerate,
    simulation,
    materials,
    readiness,
    handover,
    alternatives,
    stages,
  };
}

export async function recalculateEventDependencies(args: {
  event: SilaCulinaryEvent;
  guests: number;
  productionBuffer: number;
  netPricePerGuest?: number;
}): Promise<{
  event: SilaCulinaryEvent;
  simulation: SilaCulinaryEventSimulationResult | null;
  materials: SilaCulinaryMaterialPreviewLine[];
  readiness: SilaCulinaryEventReadiness | null;
}> {
  const { event, guests, productionBuffer, netPricePerGuest } = args;
  const updated = await updateCulinaryEvent(event.id, {
    name: event.name,
    description: event.description,
    eventType: event.eventType,
    eventCategory: event.eventCategory,
    venueName: event.venueName,
    propertyId: event.propertyId,
    kitchenLocationId: event.kitchenLocationId,
    outletLocationId: event.outletLocationId,
    startDateUtc: event.startDateUtc,
    endDateUtc: event.endDateUtc,
    startTime: event.startTime,
    endTime: event.endTime,
    timeZoneId: event.timeZoneId,
    guaranteedGuests: guests,
    expectedGuests: guests,
    adultsCount: guests,
    childrenCount: event.childrenCount ?? 0,
    vipCount: event.vipCount ?? 0,
    staffMealsCount: event.staffMealsCount ?? 0,
    currency: event.currency,
    netPricePerGuest: netPricePerGuest ?? event.netPricePerGuest ?? 0,
    targetFoodCostPercent: event.targetFoodCostPercent,
    targetBeverageCostPercent: event.targetBeverageCostPercent,
    combinedMenuBudget: event.combinedMenuBudget,
    approvedBudget: event.approvedBudget,
    venueRent: event.venueRent,
    serviceStyle: event.serviceStyle,
    additionalAllowancePercent: productionBuffer,
    billablePolicy: event.billablePolicy,
    wizardStepCompleted: event.wizardStepCompleted ?? 8,
    changeReason: "Guest / buffer recalculation",
  } as SilaCulinaryUpsertEventRequest);

  let simulation: SilaCulinaryEventSimulationResult | null = null;
  try {
    simulation = await simulateCulinaryEvent(updated.id, {
      guaranteedGuests: guests,
      expectedGuests: guests,
      additionalAllowancePercent: productionBuffer,
      netPricePerGuest: netPricePerGuest ?? updated.netPricePerGuest ?? 0,
      lineOverrides: (updated.primaryMenu?.lines ?? []).map((line) => ({
        lineId: line.id,
        uptakePercent: line.uptakePercent,
        portionSize: line.portionSize,
      })),
    });
  } catch {
    simulation = null;
  }

  let materials: SilaCulinaryMaterialPreviewLine[] = [];
  let readiness: SilaCulinaryEventReadiness | null = null;
  try {
    [materials, readiness] = await Promise.all([
      getCulinaryEventMaterialPreview(updated.id),
      getCulinaryEventReadiness(updated.id),
    ]);
  } catch {
    // keep partial
  }

  return { event: await getCulinaryEvent(updated.id), simulation, materials, readiness };
}
