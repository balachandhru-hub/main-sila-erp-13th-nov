import axiosInstance from "../axiosInstance";
import { readError } from "../readError";

export type SilaSwapScope = "TEMPORARY" | "LOCATION" | "PERMANENT";
export type SilaSwapMode =
  | "BEST_OVERALL"
  | "LOWEST_COST"
  | "AVAILABLE_IN_STORE"
  | "SAME_BRAND"
  | "ALTERNATIVE_BRAND"
  | "APPROVED_SUBSTITUTE"
  | "REDUCE_WASTE"
  | "NUTRITIONAL"
  | "DIETARY";

export interface SilaSwapIngredientLine {
  ingredientId?: string | null;
  materialId?: string | null;
  subRecipeId?: string | null;
  itemCode: string;
  itemName: string;
  materialGroup?: string | null;
  quantity: number;
  uom: string;
  unitCost?: number | null;
  extendedCost?: number | null;
  currency?: string | null;
  availableStock?: number | null;
  hasApprovedSubstitute: boolean;
  isSubRecipe: boolean;
}

export interface SilaSwapRecommendation {
  materialId: string;
  materialCode: string;
  description: string;
  materialGroup?: string | null;
  brand?: string | null;
  baseUom: string;
  unitCost?: number | null;
  currency?: string | null;
  availableStock: number;
  suggestedQuantity: number;
  suggestedUom: string;
  lineCost?: number | null;
  costDelta?: number | null;
  isApprovedSubstitute: boolean;
  approvedRatio?: number | null;
  recommendationReason?: string | null;
  culinaryEvidence?: string | null;
  allergenValidation: string;
  dietaryValidation: string;
  approvalRequired: boolean;
  mode?: string | null;
  dataLimitations: string[];
}

export interface SilaSwapPreviewRequest {
  recipeId: string;
  originalMaterialId: string;
  replacementMaterialId: string;
  replacementQuantity?: number | null;
  replacementUom?: string | null;
  locationId?: string | null;
  propertyId?: string | null;
  scope?: SilaSwapScope;
  submitForApproval?: boolean;
  reason?: string | null;
  recommendationMode?: string | null;
  fromAiRecommendation?: boolean;
  ruleId?: string | null;
  proposalId?: string | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
}

export interface SilaSwapPreview {
  recipeId: string;
  recipeCode: string;
  recipeName: string;
  recipeStatus: string;
  activeVersion: number;
  latestVersion: number;
  currency?: string | null;
  current: SilaSwapIngredientLine;
  replacement: SilaSwapRecommendation;
  recipeCostBefore: number;
  recipeCostAfter: number;
  costDelta: number;
  savingPerPortion?: number | null;
  costChangePercent?: number | null;
  servingQty: number;
  conversionConfirmed: boolean;
  manualQuantityRequired: boolean;
  stockSufficient: boolean;
  approvalRequired: boolean;
  scope: SilaSwapScope | string;
  validationMessages: string[];
  blockingIssues: string[];
  priceSource?: string | null;
  posCode?: string | null;
  posMappingPreserved: boolean;
}

export interface SilaSwapApplyResult {
  swapId: string;
  swapNumber: string;
  recipeId: string;
  recipeCode: string;
  revisedRecipeVersion?: number | null;
  status: string;
  scope: string;
  submittedForApproval: boolean;
  preview: SilaSwapPreview;
}

export interface SilaBulkSwapRequest {
  originalMaterialId: string;
  replacementMaterialId: string;
  replacementRatio?: number | null;
  replacementUom?: string | null;
  propertyId?: string | null;
  locationId?: string | null;
  recipeCategory?: string | null;
  recipeIds?: string[] | null;
  scope?: SilaSwapScope;
  submitForApproval?: boolean;
  reason?: string | null;
  simulateOnly?: boolean;
}

export interface SilaBulkSwapRecipeImpact {
  recipeId: string;
  recipeCode: string;
  recipeName: string;
  currentQuantity: number;
  currentUom: string;
  proposedQuantity: number;
  proposedUom: string;
  currentPortionCost: number;
  revisedPortionCost: number;
  costVariance: number;
  viaSubRecipe: boolean;
  sharedSubRecipeId?: string | null;
  sharedSubRecipeCode?: string | null;
  eligible: boolean;
  validationStatus: string;
  issues: string[];
  affectedMenuCount: number;
}

export interface SilaBulkSwapPreview {
  originalMaterialId: string;
  replacementMaterialId: string;
  affectedRecipeCount: number;
  eligibleCount: number;
  sharedSubRecipeCount: number;
  totalCostVariance: number;
  recipes: SilaBulkSwapRecipeImpact[];
}

export interface SilaBulkSwapApplyResult {
  bulkBatchId: string;
  applied: number;
  skipped: number;
  submittedForApproval: number;
  results: SilaSwapApplyResult[];
  messages: string[];
}

export interface SilaApprovedSubstitution {
  id: string;
  originalMaterialId: string;
  originalCode?: string | null;
  originalName?: string | null;
  replacementMaterialId: string;
  replacementCode?: string | null;
  replacementName?: string | null;
  ratio: number;
  applicableUom?: string | null;
  recipeId?: string | null;
  recipeCategory?: string | null;
  cookingMethod?: string | null;
  propertyId?: string | null;
  locationId?: string | null;
  allergenValidation: string;
  dietaryValidation: string;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  approvalStatus: string;
  notes?: string | null;
}

export interface SilaSwapHistoryItem {
  id: string;
  swapNumber: string;
  recipeId: string;
  recipeCode: string;
  recipeName: string;
  originalRecipeVersion?: number | null;
  revisedRecipeVersion?: number | null;
  originalCode: string;
  originalName: string;
  replacementCode: string;
  replacementName: string;
  originalQuantity: number;
  originalUom: string;
  replacementQuantity: number;
  replacementUom: string;
  scope: string;
  propertyName?: string | null;
  locationName?: string | null;
  reason?: string | null;
  estimatedCostImpact?: number | null;
  status: string;
  fromAiRecommendation: boolean;
  dateCreated?: string | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
}

export interface SilaIngredientIntelligence {
  materialsBelowMinimum: number;
  outOfStockMaterials: number;
  predictedShortages: number;
  affectedUniqueRecipes: number;
  availableAlternatives: number;
  pendingUserConfirmations: number;
  pendingRecipeApprovals: number;
  activeTemporarySubstitutions: number;
  originalIngredientsRestored: number;
  estimatedSavings: number;
  validatedRealizedSavings: number;
  openProposals: Array<{
    id: string;
    proposalNumber: string;
    recipeCode: string;
    recipeName: string;
    ingredientCode: string;
    ingredientName: string;
    suggestedCode: string;
    suggestedName: string;
    reason: string;
    status: string;
  }>;
  recentSwaps: SilaSwapHistoryItem[];
}

export interface SilaLocationSwapSettings {
  id?: string;
  locationId?: string | null;
  aiIngredientSwapEnabled: boolean;
  temporarySubstitutionEnabled: boolean;
  locationSpecificSwapEnabled: boolean;
  permanentSwapEnabled: boolean;
  approvedSubstitutesOnly: boolean;
  recipeApprovalRequired: boolean;
  defaultReplacementScope: string;
  lowStockAlerts: boolean;
  zeroStockAlerts: boolean;
  predictedShortageAlerts: boolean;
  ingredientSwapRecommendations: boolean;
  consolidatedStockAlerts: boolean;
  notificationFrequencyMinutes: number;
  responsibleRoles?: string | null;
  escalationRules?: string | null;
}

const root = "/api/v1/buyer/sila/ingredient-swap";

export async function getSwapIngredients(recipeId: string, opts?: { propertyId?: string; locationId?: string }) {
  try {
    const { data } = await axiosInstance.get<SilaSwapIngredientLine[]>(`${root}/recipes/${recipeId}/ingredients`, { params: opts });
    return data;
  } catch (error) {
    throw new Error(readError(error));
  }
}

export async function recommendIngredientSwap(body: {
  recipeId: string;
  originalMaterialId: string;
  locationId?: string | null;
  propertyId?: string | null;
  mode?: SilaSwapMode | string;
  limit?: number;
}) {
  try {
    const { data } = await axiosInstance.post<SilaSwapRecommendation[]>(`${root}/recommend`, body);
    return data;
  } catch (error) {
    throw new Error(readError(error));
  }
}

export async function previewIngredientSwap(body: SilaSwapPreviewRequest) {
  try {
    const { data } = await axiosInstance.post<SilaSwapPreview>(`${root}/preview`, body);
    return data;
  } catch (error) {
    throw new Error(readError(error));
  }
}

export async function applyIngredientSwap(body: SilaSwapPreviewRequest) {
  try {
    const { data } = await axiosInstance.post<SilaSwapApplyResult>(`${root}/apply`, body);
    return data;
  } catch (error) {
    throw new Error(readError(error));
  }
}

export async function previewBulkIngredientSwap(body: SilaBulkSwapRequest) {
  try {
    const { data } = await axiosInstance.post<SilaBulkSwapPreview>(`${root}/bulk/preview`, body);
    return data;
  } catch (error) {
    throw new Error(readError(error));
  }
}

export async function applyBulkIngredientSwap(body: SilaBulkSwapRequest) {
  try {
    const { data } = await axiosInstance.post<SilaBulkSwapApplyResult>(`${root}/bulk/apply`, body);
    return data;
  } catch (error) {
    throw new Error(readError(error));
  }
}

export async function getSwapHistory(recipeId?: string, limit = 50) {
  try {
    const { data } = await axiosInstance.get<SilaSwapHistoryItem[]>(`${root}/history`, { params: { recipeId, limit } });
    return data;
  } catch (error) {
    throw new Error(readError(error));
  }
}

export async function getIngredientIntelligence() {
  try {
    const { data } = await axiosInstance.get<SilaIngredientIntelligence>(`${root}/intelligence`);
    return data;
  } catch (error) {
    throw new Error(readError(error));
  }
}

export async function listApprovedSubstitutions(originalMaterialId?: string) {
  try {
    const { data } = await axiosInstance.get<SilaApprovedSubstitution[]>(`${root}/rules`, { params: { originalMaterialId } });
    return data;
  } catch (error) {
    throw new Error(readError(error));
  }
}

export async function upsertApprovedSubstitution(body: Omit<SilaApprovedSubstitution, "id" | "originalCode" | "originalName" | "replacementCode" | "replacementName"> & { id?: string }) {
  try {
    const { data } = await axiosInstance.post<SilaApprovedSubstitution>(`${root}/rules`, body, { params: { id: body.id } });
    return data;
  } catch (error) {
    throw new Error(readError(error));
  }
}

export async function deleteApprovedSubstitution(id: string) {
  try {
    await axiosInstance.delete(`${root}/rules/${id}`);
  } catch (error) {
    throw new Error(readError(error));
  }
}

export async function getLocationSwapSettings(locationId?: string | null) {
  try {
    const { data } = await axiosInstance.get<SilaLocationSwapSettings>(`${root}/settings`, { params: { locationId } });
    return data;
  } catch (error) {
    throw new Error(readError(error));
  }
}

export async function upsertLocationSwapSettings(body: SilaLocationSwapSettings) {
  try {
    const { data } = await axiosInstance.put<SilaLocationSwapSettings>(`${root}/settings`, body);
    return data;
  } catch (error) {
    throw new Error(readError(error));
  }
}

export async function confirmProactiveSwap(proposalId: string, body?: Partial<SilaSwapPreviewRequest>) {
  try {
    const { data } = await axiosInstance.post<SilaSwapApplyResult>(`${root}/proposals/${proposalId}/confirm`, body ?? {});
    return data;
  } catch (error) {
    throw new Error(readError(error));
  }
}
