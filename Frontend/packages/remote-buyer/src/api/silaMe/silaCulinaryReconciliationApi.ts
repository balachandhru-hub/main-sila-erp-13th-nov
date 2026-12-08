import axiosInstance from "../axiosInstance";

const BASE = "/api/v1/buyer/sila/culinary-reconciliation";

const readError = (err: unknown, fallback: string): string => {
  if (typeof err === "object" && err && "response" in err) {
    const data = (err as { response?: { data?: { detail?: string; title?: string; message?: string } } }).response?.data;
    return data?.detail || data?.title || data?.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
};

export type CulinaryWasteDomain = "RAW_INGREDIENT" | "FINISHED_PRODUCT" | "PLATE_WASTE" | "PACKAGING";

export interface SilaRecordWasteEventRequest {
  propertyId?: string | null;
  kitchenId?: string | null;
  outletId?: string | null;
  productionOrderId?: string | null;
  productionBatchId?: string | null;
  eventId?: string | null;
  materialId?: string | null;
  recipeId?: string | null;
  itemDomain?: CulinaryWasteDomain | string;
  isNormalRecipeYieldLoss?: boolean;
  alreadyDeductedFromInventory?: boolean;
  itemCode?: string;
  itemName: string;
  inventoryBatchNumber?: string;
  wasteCategory?: string;
  wasteQty: number;
  uom?: string;
  estimatedWasteCost?: number;
  wasteReason?: string;
  disposalMethod?: string;
  photoEvidenceRef?: string | null;
  sourceChannel?: string;
  idempotencyKey?: string | null;
}

export interface SilaWasteEvent {
  id: string;
  wasteCode: string;
  itemDomain: string;
  isNormalRecipeYieldLoss: boolean;
  alreadyDeductedFromInventory: boolean;
  secondDeductionPrevented: boolean;
  itemCode: string;
  itemName: string;
  wasteCategory: string;
  wasteQty: number;
  uom: string;
  estimatedWasteCost: number;
  approvalStatus: string;
  recordedAtUtc: string;
}

export interface SilaFoodLeftoverRequest {
  propertyId?: string | null;
  productionBatchId?: string | null;
  eventId?: string | null;
  recipeId?: string | null;
  sourceType?: string;
  finishedProductName: string;
  originalProductionQty: number;
  servedQty: number;
  remainingQty: number;
  uom?: string;
  holdingConditions?: string;
  productionTimestampUtc?: string | null;
  approvedUseByUtc?: string | null;
  storageConditions?: string;
  allergenInfo?: string;
  qualityStatus?: string;
  foodSafetyApproved?: boolean;
  disposition?: string;
}

export interface SilaFoodLeftover {
  id: string;
  leftoverNumber: string;
  sourceType: string;
  finishedProductName: string;
  originalProductionQty: number;
  servedQty: number;
  remainingQty: number;
  uom: string;
  qualityStatus: string;
  foodSafetyApproved: boolean;
  disposition: string;
  approvedUseByUtc: string;
}

export interface SilaEventClosureRequest {
  propertyId?: string | null;
  eventId: string;
  eventName: string;
  expectedGuestCount: number;
  confirmedGuestCount: number;
  actualGuestCount: number;
  currency?: string;
  originalBudgetCost?: number;
  revisedBudgetCost?: number;
  forecastCost?: number;
  netRevenueActual?: number;
  directMaterialCostActual?: number;
  directLaborCostActual?: number;
  externalExpenseActual?: number;
  allocatedOverheadActual?: number;
  pendingAccruedCost?: number;
  authoritativeRevenueSource?: string;
  allServiceCompleted?: boolean;
  allMaterialsReconciled?: boolean;
  allInvoicesConfirmed?: boolean;
  pendingCostDescription?: string | null;
}

export interface SilaCulinaryEventClosureSummary {
  id: string;
  eventId: string;
  closureNumber: string;
  eventName: string;
  expectedGuestCount: number;
  confirmedGuestCount: number;
  actualGuestCount: number;
  currency: string;
  operationalStatus: string;
  financialStatus: string;
  settlementVersion: number;
  netRevenueActual: number;
  totalVariableCostActual: number;
  contributionMarginActual: number;
  fullyLoadedProfitActual: number;
  pendingAccruedCost: number;
}

export interface SilaHistoricalLearningSnapshot {
  id: string;
  snapshotNumber?: string | null;
  datasetVersion?: string | null;
  dataMaturity?: string | null;
  validatedForTraining?: boolean;
  eventType?: string | null;
  mealPeriod?: string | null;
  expectedGuestCount?: number | null;
  actualGuestCount?: number | null;
  plannedFoodCost?: number | null;
  actualFoodCost?: number | null;
  actualRevenue?: number | null;
  totalWasteCost?: number | null;
  capturedAtUtc?: string | null;
}

export interface SilaPhase4BDashboard {
  currency: string;
  plannedProductionCost: number;
  actualProductionCost: number;
  productionCostVariance: number;
  totalWasteCost: number;
  pendingSettlementCount: number;
  pendingEventClosureCount: number;
  wasteEvents: SilaWasteEvent[];
  leftovers: SilaFoodLeftover[];
  eventClosures: SilaCulinaryEventClosureSummary[];
  historicalSnapshots: SilaHistoricalLearningSnapshot[];
}

export async function getCulinaryReconciliationDashboard(propertyId?: string | null): Promise<SilaPhase4BDashboard> {
  try {
    const res = await axiosInstance.get<SilaPhase4BDashboard>(`${BASE}/dashboard`, {
      params: propertyId ? { propertyId } : undefined,
    });
    return res.data;
  } catch (err) {
    throw new Error(readError(err, "Unable to load culinary reconciliation dashboard."));
  }
}

export async function recordCulinaryReconWaste(
  request: SilaRecordWasteEventRequest,
  options?: { approveDecision?: boolean; wasteId?: string },
): Promise<SilaWasteEvent> {
  try {
    const res = await axiosInstance.post<SilaWasteEvent>(`${BASE}/waste`, request, {
      params: {
        approveDecision: options?.approveDecision,
        wasteId: options?.wasteId,
      },
    });
    return res.data;
  } catch (err) {
    throw new Error(readError(err, "Unable to record culinary waste."));
  }
}

export async function recordCulinaryLeftover(request: SilaFoodLeftoverRequest): Promise<SilaFoodLeftover> {
  try {
    const res = await axiosInstance.post<SilaFoodLeftover>(`${BASE}/leftovers`, request);
    return res.data;
  } catch (err) {
    throw new Error(readError(err, "Unable to record leftovers."));
  }
}

export async function upsertCulinaryEventClosure(
  request: SilaEventClosureRequest,
  options?: { closeOperational?: boolean; closeFinancial?: boolean },
): Promise<SilaCulinaryEventClosureSummary> {
  try {
    const res = await axiosInstance.post<SilaCulinaryEventClosureSummary>(`${BASE}/event-closures`, request, {
      params: {
        closeOperational: options?.closeOperational ?? false,
        closeFinancial: options?.closeFinancial ?? false,
      },
    });
    return res.data;
  } catch (err) {
    throw new Error(readError(err, "Unable to upsert event closure."));
  }
}

export async function captureCulinaryLearningSnapshot(closureId: string): Promise<SilaHistoricalLearningSnapshot> {
  try {
    const res = await axiosInstance.post<SilaHistoricalLearningSnapshot>(
      `${BASE}/event-closures/${closureId}/learning-snapshot`,
    );
    return res.data;
  } catch (err) {
    throw new Error(readError(err, "Unable to capture historical learning snapshot."));
  }
}
