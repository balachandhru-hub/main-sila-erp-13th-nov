import axiosInstance from "../axiosInstance";
import { readError } from "../readError";
import type { SilaUomConversion } from "./silaInventoryApi";
import { readSuccessId } from "./readSuccessId";
import { canStartRevision, writeFromDetail } from "../../components/silaMe/recipes/recipeWriteModel";

export { readSuccessId } from "./readSuccessId";
export { canStartRevision, writeFromDetail };

/** DIRECT (one material) | RECIPE (several materials) | BATCH (may contain another recipe). */
export type SilaRecipeMode = "DIRECT" | "RECIPE" | "BATCH";

/** Hospitality product class (Food / Beverage / Minibar / Tobacco). */
export type SilaProductClass = "FOOD" | "BEVERAGE" | "MINIBAR" | "TOBACCO";

/** Display/format layer on top of ItemMode. */
export type SilaRecipeFormat =
  | "STANDARD_RECIPE"
  | "DIRECT_ITEM"
  | "BATCH_RECIPE"
  | "SUB_RECIPE"
  | "COMBO"
  | "VARIANT_RECIPE";

/** DRAFT | PENDING_APPROVAL | APPROVED | REJECTED | INACTIVE */
export type SilaRecipeStatus = string;

/** APPROVED | MISSING | PENDING_APPROVAL */
export type SilaPriceStatus = string;

export interface SilaRecipeListItem {
  id: string;
  recipeCode: string;
  name: string;
  /** Category name (display). */
  category?: string | null;
  familyId?: string | null;
  familyName?: string | null;
  categoryId?: string | null;
  itemMode: SilaRecipeMode;
  /** FOOD | BEVERAGE | MINIBAR | TOBACCO (inferred for legacy rows). */
  productClass?: SilaProductClass | string;
  recipeFormat?: SilaRecipeFormat | string;
  subcategory?: string | null;
  servingQty: number;
  servingUom: string;
  sellingUom: string;
  posCode?: string | null;
  /** Status of the latest version. */
  status: SilaRecipeStatus;
  /** The latest version. */
  version: number;
  /** The approved version POS sales use; 0 when never approved. */
  activeVersion: number;
  /** The latest version has no readiness issue. */
  ready: boolean;
  issueCount: number;
  costComplete: boolean;
  /** Cost of the selling (active) version; of the latest version when nothing was approved yet. */
  totalCost: number;
  /** Cost of the pending version of an approved recipe; null when there is none. */
  draftTotalCost?: number | null;
  /** totalCost / servingQty. */
  costPerServing?: number;
  /** Lowest outlet menu price of this version; null when no outlet is priced. */
  menuPrice?: number | null;
  /** Cost of one serving / menu price x 100. Null until cost is complete and a menu price exists. */
  costPercent?: number | null;
  /** Menu price minus the cost of one serving. */
  marginAmount?: number | null;
  /** ACTIVE | INACTIVE | PENDING APPROVAL | READY FOR APPROVAL | NOT READY (n). */
  readinessStatus?: string;
  /** POS item description. */
  posItem?: string | null;
  /** Business date of the last POS sale consumed for the recipe. */
  lastSaleDate?: string | null;
  /** Approval list only: CREATE | CHANGE, the current level of the levels, its approver and role. */
  approvalEvent?: string | null;
  approvalLevel?: number | null;
  approvalLevelCount?: number | null;
  approverName?: string | null;
  approverRole?: string | null;
  currency?: string | null;
  ingredientCount: number;
  outletCount: number;
  submittedOn?: string | null;
  approvedOn?: string | null;
  dateUpdated?: string | null;
  /** Catalog/selling picture exists in managed file storage. */
  hasPicture?: boolean;
  /** When set, this card is an AI Recipe Builder culinary draft (not a Recipe Master row yet). */
  culinaryDraftId?: string | null;
}

export interface SilaRecipePage {
  items: SilaRecipeListItem[];
  total: number;
  index: number;
  limit: number;
}

export interface SilaRecipeIngredient {
  id: string;
  /** Recipe code + -I1, -I2 ... */
  ingredientCode: string;
  materialId?: string | null;
  subRecipeId?: string | null;
  itemCode: string;
  itemName: string;
  quantity: number;
  uom: string;
  baseQuantity: number;
  baseUom: string;
  unitCost?: number | null;
  cost: number;
  sequence: number;
  /** Today's material price status; empty for a sub-recipe. */
  priceStatus?: SilaPriceStatus | null;
  currentUnitCost?: number | null;
  currency?: string | null;
  /** Outlet prices that replace currentUnitCost at those outlets. */
  outletPrices?: SilaMaterialOutletPrice[];
  /** Unit the price is per (the material's base unit). */
  priceUom?: string | null;
  /** Unit cost waiting for approval. */
  proposedUnitPrice?: number | null;
  /** "1 CS = 12 EA" */
  packSummary?: string | null;
  /** A material price change can be requested (none waiting). */
  canUpdatePrice?: boolean;
  conversions: SilaUomConversion[];
  /** Readiness problem of the line, e.g. "Price missing". */
  issue?: string | null;
}

/** The approved unit cost (per base unit) of a material at one outlet; it replaces the default price there. */
export interface SilaMaterialOutletPrice {
  outletLocationId: string;
  unitCost: number;
  currency?: string | null;
}

export interface SilaRecipeOutletPrice {
  id: string;
  outletLocationId: string;
  locationCode?: string | null;
  locationName?: string | null;
  menuPrice: number;
  currency?: string | null;
  /** POS code for this outlet assignment. */
  posCode?: string | null;
  /** POS item for this outlet assignment. */
  posItem?: string | null;
  /** Cost of one serving (recipe cost / serving qty). */
  costPerServing?: number;
  /** costPerServing / menuPrice x 100. */
  costPercent?: number | null;
  /** menuPrice - costPerServing. */
  marginAmount?: number | null;
  marginPercent?: number | null;
}

export interface SilaRecipeApprovalStep {
  userId: string;
  name?: string | null;
  email?: string | null;
  /** Approver's role. */
  roleName?: string | null;
  version: number;
  order: number;
  /** PENDING | APPROVED | REJECTED | CANCELLED */
  status: string;
  comment?: string | null;
  actedOn?: string | null;
}

export interface SilaRecipeEvent {
  action: string;
  comment?: string | null;
  actorUserId: string;
  actorName?: string | null;
  dateCreated: string;
}

export interface SilaRecipeVersion {
  version: number;
  /** ACTIVE | DRAFT | PENDING_APPROVAL | REJECTED | APPROVED | INACTIVE | SUPERSEDED */
  status: string;
}

export interface SilaRecipeReadiness {
  ready: boolean;
  costComplete: boolean;
  issues: string[];
  /** ACTIVE | INACTIVE | PENDING APPROVAL | READY FOR APPROVAL | NOT READY (n). */
  status?: string;
}

export interface SilaRecipeDetail
  extends Omit<SilaRecipeListItem, "ingredientCount" | "outletCount" | "dateUpdated" | "ready" | "issueCount" | "costComplete"> {
  description?: string | null;
  categoryName?: string | null;
  trimLossPercent?: number | null;
  cookingLossPercent?: number | null;
  wasteFactorPercent?: number | null;
  prepTimeMinutes?: number | null;
  cookTimeMinutes?: number | null;
  preparationSteps?: string | null;
  /** totalCost / servingQty of the shown version. */
  costPerServing?: number;
  /** The version shown. */
  viewVersion: number;
  /** Status of the version shown. */
  viewStatus: string;
  versions: SilaRecipeVersion[];
  readiness: SilaRecipeReadiness;
  submittedBy?: string | null;
  submittedByName?: string | null;
  /** The signed-in user is the approver whose turn it is. */
  canDecide: boolean;
  ingredients: SilaRecipeIngredient[];
  outletPrices: SilaRecipeOutletPrice[];
  /** Every version, newest first. */
  approvalSteps: SilaRecipeApprovalStep[];
  history: SilaRecipeEvent[];
  /** Picture for the shown version (draft slot when revising). */
  hasPicture?: boolean;
  /** active | draft */
  pictureSlot?: string | null;
}

export interface SilaRecipePictureInfo {
  hasPicture: boolean;
  slot?: string | null;
}

export interface SilaRecipeIngredientWrite {
  materialId?: string | null;
  subRecipeId?: string | null;
  quantity: number;
  uom?: string | null;
}

export interface SilaRecipeOutletPriceWrite {
  outletLocationId: string;
  menuPrice: number;
  currency?: string | null;
  /** Outlet-specific POS code (defaults to recipe header when omitted). */
  posCode?: string | null;
  /** Outlet-specific POS item (defaults to recipe header when omitted). */
  posItem?: string | null;
}

export interface SilaRecipeWrite {
  name: string;
  description?: string | null;
  familyId?: string | null;
  categoryId?: string | null;
  itemMode: SilaRecipeMode;
  productClass?: SilaProductClass | string | null;
  recipeFormat?: SilaRecipeFormat | string | null;
  subcategory?: string | null;
  servingQty: number;
  servingUom: string;
  sellingUom?: string | null;
  posCode?: string | null;
  /** POS item description (display only). */
  posItem?: string | null;
  currency?: string | null;
  trimLossPercent?: number | null;
  cookingLossPercent?: number | null;
  wasteFactorPercent?: number | null;
  prepTimeMinutes?: number | null;
  cookTimeMinutes?: number | null;
  preparationSteps?: string | null;
  ingredients: SilaRecipeIngredientWrite[];
  outletPrices: SilaRecipeOutletPriceWrite[];
}

export interface SilaRecipeFilters {
  status?: string;
  itemMode?: string;
  productClass?: string;
  search?: string;
  familyId?: string;
  categoryId?: string;
  /** Recipes assigned under this property. */
  propertyId?: string;
  /** Recipes assigned to locations for this commercial outlet. */
  outletId?: string;
  /** Recipes assigned to this kitchen / outlet location. */
  locationId?: string;
  /** Only recipes with an approved version that sells. */
  active?: boolean;
  index?: number;
  limit?: number;
}

const BASE = "/api/v1/buyer/sila";

const list = <T>(value: T[] | null | undefined): T[] => (Array.isArray(value) ? value : []);

const normalizeDetail = (detail: SilaRecipeDetail): SilaRecipeDetail => ({
  ...detail,
  versions: list(detail.versions),
  readiness: {
    ready: Boolean(detail.readiness?.ready),
    costComplete: Boolean(detail.readiness?.costComplete),
    issues: list(detail.readiness?.issues),
    status: detail.readiness?.status,
  },
  ingredients: list(detail.ingredients).map((ingredient) => ({ ...ingredient, conversions: list(ingredient.conversions) })),
  outletPrices: list(detail.outletPrices),
  approvalSteps: list(detail.approvalSteps),
  history: list(detail.history),
});

export const getRecipes = async (filters: SilaRecipeFilters = {}): Promise<SilaRecipePage> => {
  try {
    const params: Record<string, string | number | boolean> = { index: filters.index ?? 0, limit: filters.limit ?? 50 };
    if (filters.status) params.status = filters.status;
    if (filters.itemMode) params.itemMode = filters.itemMode;
    if (filters.productClass) params.productClass = filters.productClass;
    if (filters.search?.trim()) params.search = filters.search.trim();
    if (filters.familyId) params.familyId = filters.familyId;
    if (filters.categoryId) params.categoryId = filters.categoryId;
    if (filters.propertyId) params.propertyId = filters.propertyId;
    if (filters.outletId) params.outletId = filters.outletId;
    if (filters.locationId) params.locationId = filters.locationId;
    if (filters.active) params.active = true;
    const response = await axiosInstance.get<SilaRecipePage>(`${BASE}/recipes`, { params });
    return { ...response.data, items: list(response.data?.items) };
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the recipes."));
  }
};

/** A recipe at a version (the latest when omitted). */
export const getRecipe = async (recipeId: string, version?: number): Promise<SilaRecipeDetail> => {
  try {
    const response = await axiosInstance.get<SilaRecipeDetail>(`${BASE}/recipes/${recipeId}`, {
      params: version ? { version } : undefined,
    });
    return normalizeDetail(response.data);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the recipe."));
  }
};

/** Creates a DRAFT recipe (version 1) and returns its persisted id. */
export const createRecipe = async (request: SilaRecipeWrite): Promise<string> => {
  try {
    const response = await axiosInstance.post(`${BASE}/recipes`, request);
    const id = readSuccessId(response.data);
    if (!id) {
      throw new Error("Recipe was created but the server did not return a persisted id.");
    }
    return id;
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not create the recipe."));
  }
};

export type SilaRecipeCloneMode = "CLONE" | "COPY";

export interface SilaRecipeCloneRequest {
  name?: string | null;
  version?: number | null;
}

/**
 * Creates a new DRAFT recipe from an existing one.
 * CLONE keeps outlet menu prices; COPY clears outlet prices. Both clear POS bindings.
 */
export const cloneRecipe = async (
  recipeId: string,
  mode: SilaRecipeCloneMode = "CLONE",
  request: SilaRecipeCloneRequest = {},
): Promise<string> => {
  const path = mode === "COPY" ? `${BASE}/recipes/${recipeId}/copy` : `${BASE}/recipes/${recipeId}/clone`;
  try {
    const response = await axiosInstance.post(path, {
      mode,
      name: request.name ?? null,
      version: request.version ?? null,
    });
    const id = readSuccessId(response.data);
    if (!id) {
      throw new Error(`Recipe was ${mode === "COPY" ? "copied" : "cloned"} but the server did not return a persisted id.`);
    }
    return id;
  } catch (error: unknown) {
    throw new Error(readError(error, mode === "COPY" ? "Could not copy the recipe." : "Could not clone the recipe."));
  }
};

export const copyRecipe = async (recipeId: string, request: SilaRecipeCloneRequest = {}): Promise<string> =>
  cloneRecipe(recipeId, "COPY", request);

/** Saves a recipe; an approved or rejected recipe becomes a new draft version (the active version keeps selling). */
export const updateRecipe = async (recipeId: string, request: SilaRecipeWrite): Promise<void> => {
  try {
    await axiosInstance.put(`${BASE}/recipes/${recipeId}`, request);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not save the recipe."));
  }
};

/**
 * Starts a new draft version from an APPROVED/REJECTED recipe by saving the current latest rows.
 * The selling ActiveVersion is unchanged until the draft is approved.
 */
export const createRecipeRevision = async (detail: SilaRecipeDetail): Promise<number> => {
  if (!canStartRevision(detail.status)) {
    throw new Error("Only an approved or rejected recipe can start a new revision.");
  }
  if (!list(detail.ingredients).length) {
    throw new Error("This recipe has no ingredients to copy into the new revision.");
  }
  const nextVersion = detail.version + 1;
  await updateRecipe(detail.id, writeFromDetail(detail));
  return nextVersion;
};

export const submitRecipe = async (recipeId: string): Promise<void> => {
  try {
    await axiosInstance.post(`${BASE}/recipes/${recipeId}/submit`);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not send the recipe for approval."));
  }
};

export const approveRecipe = async (recipeId: string, comment: string): Promise<void> => {
  try {
    await axiosInstance.post(`${BASE}/recipes/${recipeId}/approve`, { comment: comment.trim() || null });
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not approve the recipe."));
  }
};

export const rejectRecipe = async (recipeId: string, comment: string): Promise<void> => {
  try {
    await axiosInstance.post(`${BASE}/recipes/${recipeId}/reject`, { comment: comment.trim() || null });
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not reject the recipe."));
  }
};

export const deactivateRecipe = async (recipeId: string): Promise<void> => {
  try {
    await axiosInstance.post(`${BASE}/recipes/${recipeId}/deactivate`);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not deactivate the recipe."));
  }
};

/**
 * Deletes a DRAFT recipe (soft-delete) or discards a Draft revision of an approved recipe.
 * Server refuses PENDING_APPROVAL / APPROVED / REJECTED / INACTIVE.
 */
export const deleteRecipeDraft = async (recipeId: string): Promise<void> => {
  try {
    await axiosInstance.post(`${BASE}/recipes/${recipeId}/draft/delete`);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not delete the draft recipe."));
  }
};

/**
 * Permanently deletes an INACTIVE recipe (and its ingredient / outlet-price rows).
 * Server refuses any status other than INACTIVE.
 * Uses POST (same as draft/delete) so gateways that block HTTP DELETE do not return 405.
 */
export const deleteInactiveRecipe = async (recipeId: string): Promise<void> => {
  try {
    await axiosInstance.post(`${BASE}/recipes/${recipeId}/inactive/delete`);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not permanently delete the inactive recipe."));
  }
};

/** Uploads or replaces the recipe picture (JPEG/PNG/WebP ≤ 5 MB) via managed file storage. */
export const setRecipePicture = async (recipeId: string, file: File | Blob): Promise<SilaRecipePictureInfo> => {
  const form = new FormData();
  form.append("file", file, file instanceof File ? file.name : "recipe.webp");
  try {
    const response = await axiosInstance.post<SilaRecipePictureInfo>(`${BASE}/recipes/${recipeId}/picture`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not save the recipe picture."));
  }
};

/** Authenticated recipe picture blob (catalog uses preferDraft=false so approved images stay unchanged). */
export const getRecipePicture = async (recipeId: string, preferDraft = false): Promise<Blob> => {
  try {
    const response = await axiosInstance.get<Blob>(`${BASE}/recipes/${recipeId}/picture`, {
      params: preferDraft ? { preferDraft: true } : undefined,
      responseType: "blob",
    });
    return response.data;
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the recipe picture."));
  }
};

export const removeRecipePicture = async (recipeId: string): Promise<SilaRecipePictureInfo> => {
  try {
    const response = await axiosInstance.delete<SilaRecipePictureInfo>(`${BASE}/recipes/${recipeId}/picture`);
    return response.data;
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not remove the recipe picture."));
  }
};

/** Recipes whose current approval level is the signed-in user. */
export const getRecipeApprovals = async (): Promise<SilaRecipeListItem[]> => {
  try {
    const response = await axiosInstance.get<SilaRecipeListItem[]>(`${BASE}/recipe-approvals`);
    return list(response.data);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the recipes waiting for you."));
  }
};

export interface SilaApprovalWorkflowLevel {
  level: number;
  userId: string;
  name?: string | null;
  roleName?: string | null;
}

/** An active RECIPE approval flow with its scope and levels. */
export interface SilaApprovalWorkflow {
  id: string;
  code?: string | null;
  name?: string | null;
  /** ALL | PROPERTY | OUTLET | STORE | COMPANY_CODE */
  scopeKind?: string | null;
  scopeId?: string | null;
  scopeCode?: string | null;
  levelCount: number;
  levels: SilaApprovalWorkflowLevel[];
}

/** The RECIPE approval flows (workflow summary of the approvals page). */
export const getRecipeWorkflows = async (): Promise<SilaApprovalWorkflow[]> => {
  try {
    const response = await axiosInstance.get<SilaApprovalWorkflow[]>(`${BASE}/recipe-approvals/workflows`);
    return list(response.data).map((flow) => ({ ...flow, levels: list(flow.levels) }));
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the recipe approval workflows."));
  }
};

/** Units of measure for the serving UOM select: Item Master units, conversion units and serving defaults. */
export const getRecipeUoms = async (): Promise<string[]> => {
  try {
    const response = await axiosInstance.get<string[]>(`${BASE}/recipes/uoms`);
    return list(response.data);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the units of measure."));
  }
};
