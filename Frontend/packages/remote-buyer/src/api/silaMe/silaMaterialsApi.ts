import axios from "axios";
import axiosInstance from "../axiosInstance";
import { readError } from "../readError";
import { getMaterialLocations, type SilaMaterial, type SilaMaterialLocation } from "./silaInventoryApi";

const BASE = "/api/v1/buyer/sila";

export interface SilaPriceChangeWrite {
  /** Price per price UOM, greater than zero. */
  unitPrice: number;
  currency: string | null;
  priceUom: string | null;
  /** yyyy-MM-dd */
  effectiveFrom: string | null;
  reason: string;
  /** Outlet the price is for; empty changes the default price used by outlets without their own. */
  outletLocationId?: string | null;
}

export interface SilaPriceApprovalStep {
  userId: string;
  name?: string | null;
  order: number;
  status: string;
  comment?: string | null;
  actedOn?: string | null;
}

export interface SilaPriceChange {
  id: string;
  requestNumber: string;
  materialId: string;
  materialCode: string;
  description: string;
  baseUom: string;
  currentUnitCost?: number | null;
  proposedUnitCost: number;
  currency?: string | null;
  priceUom?: string | null;
  /** Outlet the price is for; empty for the default price. */
  outletLocationId?: string | null;
  outletName?: string | null;
  effectiveFrom?: string | null;
  reason: string;
  /** PENDING_APPROVAL | APPROVED | REJECTED */
  status: string;
  requestedBy: string;
  requestedByName?: string | null;
  requestedOn: string;
  decidedOn?: string | null;
  currentLevel?: number | null;
  steps: SilaPriceApprovalStep[];
}

export interface SilaMaterialImportRow {
  sheet: string;
  rowNumber: number;
  materialCode: string;
  /** CHANGE | UNCHANGED | CONVERSION | STOCK | INVALID */
  action: string;
  priceChange: boolean;
  messages: string[];
}

export interface SilaMaterialImportResult {
  fileName: string;
  applied: boolean;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  changedRows: number;
  unchangedRows: number;
  priceChanges: number;
  conversions: number;
  locationAssignments: number;
  /** Optional Inventory sheet rows that set or change on-hand by location. */
  stockUpdates: number;
  fileErrors: string[];
  rows: SilaMaterialImportRow[];
}

export interface SilaMaterialErpRoute {
  configured: boolean;
  companyCode?: string | null;
  configurationName?: string | null;
  systemName?: string | null;
  entityCode?: string | null;
  lastSyncAt?: string | null;
  lastError?: string | null;
}

export interface SilaMaterialErpPullResult {
  configurationName: string;
  read: number;
  new: number;
  changed: number;
  unchanged: number;
  failed: number;
  priceChanges: number;
  descriptionsUpdated?: number;
  descriptionsMissing?: number;
  skippedNotFound?: number;
  failures: string[];
}

const list = <T>(value: T[] | null | undefined): T[] => (Array.isArray(value) ? value : []);

const call = async <T>(request: () => Promise<{ data: T }>, fallback: string): Promise<T> => {
  try {
    const response = await request();
    return response.data;
  } catch (error: unknown) {
    throw new Error(readError(error, fallback));
  }
};

/** A failed file download carries its JSON error inside a Blob. */
const readBlobError = async (error: unknown, fallback: string): Promise<string> => {
  if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      const data = JSON.parse(await error.response.data.text()) as { message?: string; description?: string };
      return data.description || data.message || fallback;
    } catch {
      return fallback;
    }
  }
  return readError(error, fallback);
};

const download = async (url: string, params: Record<string, unknown>, fileName: string, fallback: string): Promise<void> => {
  try {
    const response = await axiosInstance.get<Blob>(url, { params, responseType: "blob" });
    const link = document.createElement("a");
    const href = URL.createObjectURL(response.data);
    link.href = href;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(href);
  } catch (error: unknown) {
    throw new Error(await readBlobError(error, fallback));
  }
};

export const submitPriceChange = (materialId: string, payload: SilaPriceChangeWrite): Promise<unknown> =>
  call(() => axiosInstance.post(`${BASE}/materials/${materialId}/price-changes`, payload), "Could not submit the price change.");

export const getPriceHistory = async (materialId: string, index = 0, limit = 20): Promise<SilaPriceChange[]> =>
  list(await call(
    () => axiosInstance.get<SilaPriceChange[]>(`${BASE}/materials/${materialId}/price-changes`, { params: { index, limit } }),
    "Could not load the price history.",
  ));

export const getPriceApprovals = async (index = 0, limit = 50): Promise<SilaPriceChange[]> =>
  list(await call(
    () => axiosInstance.get<SilaPriceChange[]>(`${BASE}/price-approvals`, { params: { index, limit } }),
    "Could not load the price approvals.",
  ));

export const decidePriceChange = (priceChangeId: string, approve: boolean, comment: string): Promise<unknown> =>
  call(
    () => axiosInstance.post(`${BASE}/price-approvals/${priceChangeId}/${approve ? "approve" : "reject"}`, { comment: comment.trim() || null }),
    approve ? "Could not approve the price change." : "Could not reject the price change.",
  );

export interface SilaApprover {
  userId: string;
  name: string;
  email?: string | null;
  roleName?: string | null;
}

/** MATERIAL_PRICE | RECIPE: the document types whose pending approval level can be handed to another approver. */
export type SilaReassignReference = "MATERIAL_PRICE" | "RECIPE";

export const getApprovalApprovers = async (referenceType: SilaReassignReference): Promise<SilaApprover[]> =>
  list(await call(
    () => axiosInstance.get<SilaApprover[]>("/api/v1/buyer/sila/approvals/approvers", { params: { referenceType } }),
    "Could not load the approvers.",
  ));

export const reassignApproval = (referenceType: SilaReassignReference, referenceId: string, newApproverId: string): Promise<unknown> =>
  call(
    () => axiosInstance.post("/api/v1/buyer/sila/approvals/reassign", { referenceType, referenceId, newApproverId }),
    "Could not reassign the approval.",
  );

export const downloadMaterialTemplate = (): Promise<void> =>
  download(`${BASE}/materials/excel/template`, {}, "material-template.xlsx", "Could not download the template.");

export const exportMaterials = (search: string, priceStatus: string, inventoryOnly: boolean): Promise<void> =>
  download(
    `${BASE}/materials/excel/export`,
    { search: search.trim() || undefined, priceStatus: priceStatus || undefined, inventoryOnly: inventoryOnly || undefined },
    "materials.xlsx",
    "Could not export the materials.",
  );

const upload = (path: string, file: File, fallback: string): Promise<SilaMaterialImportResult> => {
  const form = new FormData();
  form.append("file", file);
  return call(
    () => axiosInstance.post<SilaMaterialImportResult>(`${BASE}/materials/excel/${path}`, form, { headers: { "Content-Type": "multipart/form-data" } }),
    fallback,
  ).then((result) => ({ ...result, fileErrors: list(result.fileErrors), rows: list(result.rows) }));
};

/** Validates the file without saving anything. */
export const previewMaterialImport = (file: File): Promise<SilaMaterialImportResult> =>
  upload("preview", file, "Could not read the material file.");

/** Applies the file; nothing is saved unless every row is valid. */
export const confirmMaterialImport = (file: File): Promise<SilaMaterialImportResult> =>
  upload("import", file, "Could not import the material file.");

export const getMaterialErpRoute = (companyCode: string): Promise<SilaMaterialErpRoute> =>
  call(
    () => axiosInstance.get<SilaMaterialErpRoute>(`${BASE}/materials/erp-route`, { params: { companyCode: companyCode.trim() || undefined } }),
    "Could not load the ERP material API.",
  );

/** Plant-first ERP pull; optional Product ID filters A_Product at SAP. Leading zeros preserved (string). */
export const pullMaterialsFromErp = async (
  plantCodes: string[],
  companyCode = "",
  productId = "",
): Promise<SilaMaterialErpPullResult> => {
  const trimmedProductId = productId.trim();
  const result = await call(
    () => axiosInstance.post<SilaMaterialErpPullResult>(`${BASE}/materials/erp-pull`, {
      plantCodes: plantCodes.map((code) => code.trim()).filter(Boolean),
      companyCode: companyCode.trim() || undefined,
      productId: trimmedProductId || undefined,
    }),
    "Could not pull the materials from the ERP.",
  );
  return { ...result, failures: list(result.failures) };
};

export interface SilaMaterialDetail {
  id: string;
  materialCode: string;
  description: string;
  materialGroup?: string | null;
  baseUom: string;
  unitCost?: number | null;
  currency?: string | null;
  materialType?: string | null;
  category?: string | null;
  valuationClass?: string | null;
  priceControl?: string | null;
  standardPrice?: number | null;
  movingAveragePrice?: number | null;
  source?: string | null;
  companyCode?: string | null;
  conversions: { id?: string; fromUom: string; toUom: string; factor: number }[];
  plants: {
    id: string;
    plantCode: string;
    propertyName?: string | null;
    plantStatus?: string | null;
    purchasingGroup?: string | null;
    mrpType?: string | null;
    procurementType?: string | null;
    reorderPoint?: number | null;
    safetyStock?: number | null;
    lastSyncedOn?: string | null;
  }[];
  storageLocations: {
    id: string;
    plantCode: string;
    storageLocationCode: string;
    inventoryLocationId?: string | null;
    silaLocationName?: string | null;
    silaLocationType?: string | null;
    assignmentStatus?: string | null;
    mapped: boolean;
    lastSyncedOn?: string | null;
  }[];
  inventory: {
    inventoryLocationId?: string | null;
    locationName?: string | null;
    plantCode?: string | null;
    storageLocationCode?: string | null;
    onHandQty: number;
    inTransitQty: number;
    availableQty: number;
    baseUom: string;
    unitCost?: number | null;
    lastMovementOn?: string | null;
    erpSnapshotOn?: string | null;
    erpUnrestrictedQty?: number | null;
    stockFreshness: string;
  }[];
  valuation: {
    valuationArea?: string | null;
    priceControl?: string | null;
    standardPrice?: number | null;
    movingAveragePrice?: number | null;
    approvedUnitCost?: number | null;
    currency?: string | null;
    valuationClass?: string | null;
    lastValuationRefresh?: string | null;
  };
  integration: {
    lastMaterialSync?: string | null;
    lastStockSync?: string | null;
    lastValuationSync?: string | null;
    sourceSystem?: string | null;
    openExceptions: number;
    exceptionMessages: string[];
  };
}

const normalizeDetail = (result: SilaMaterialDetail): SilaMaterialDetail => ({
  ...result,
  conversions: list(result.conversions),
  plants: list(result.plants),
  storageLocations: list(result.storageLocations),
  inventory: list(result.inventory),
  valuation: result.valuation ?? {},
  integration: {
    ...(result.integration ?? { openExceptions: 0, exceptionMessages: [] }),
    exceptionMessages: list(result.integration?.exceptionMessages),
  },
});

/** Compose Material Master detail from the list row + assigned locations when /detail is unavailable. */
export const buildMaterialDetailFallback = (
  material: SilaMaterial,
  locations: SilaMaterialLocation[],
): SilaMaterialDetail => {
  const assigned = locations.filter((row) => row.assigned);
  const plantCodes = Array.from(new Set(assigned.map((row) => row.plantCode).filter(Boolean))).sort();
  return {
    id: material.id,
    materialCode: material.materialCode,
    description: material.description,
    materialType: material.productType ?? null,
    materialGroup: material.materialGroup ?? null,
    category: material.productCategory ?? null,
    baseUom: material.baseUom,
    barcode: material.barcode ?? null,
    standardPrice: material.standardPrice ?? null,
    movingAveragePrice: material.movingAveragePrice ?? null,
    source: material.source ?? null,
    companyCode: material.companyCode ?? null,
    conversions: list(material.conversions).map((row) => ({
      id: row.id,
      fromUom: row.fromUom,
      toUom: row.toUom,
      factor: row.factor,
    })),
    plants: plantCodes.map((plantCode) => {
      const sample = assigned.find((row) => row.plantCode === plantCode);
      return {
        id: `${material.id}:${plantCode}`,
        plantCode,
        propertyName: sample?.propertyName ?? null,
        plantStatus: null,
        purchasingGroup: null,
        mrpType: null,
        procurementType: null,
        reorderPoint: null,
        safetyStock: null,
        lastSyncedOn: null,
      };
    }),
    storageLocations: assigned.map((row) => ({
      id: row.locationId,
      plantCode: row.plantCode,
      storageLocationCode: row.locationCode,
      inventoryLocationId: row.locationId,
      silaLocationName: row.locationName,
      silaLocationType: row.locationType ?? null,
      assignmentStatus: "ASSIGNED",
      mapped: true,
      lastSyncedOn: null,
    })),
    inventory: assigned.map((row) => ({
      inventoryLocationId: row.locationId,
      locationName: row.locationName,
      plantCode: row.plantCode,
      storageLocationCode: row.locationCode,
      onHandQty: row.onHandQty,
      inTransitQty: 0,
      availableQty: row.onHandQty,
      baseUom: material.baseUom,
      unitCost: material.unitCost ?? null,
      lastMovementOn: null,
      erpSnapshotOn: null,
      erpUnrestrictedQty: null,
      stockFreshness: "LEDGER",
    })),
    valuation: {
      valuationArea: null,
      priceControl: null,
      standardPrice: material.standardPrice ?? null,
      movingAveragePrice: material.movingAveragePrice ?? null,
      approvedUnitCost: material.unitCost ?? null,
      currency: material.currency ?? null,
      valuationClass: null,
      lastValuationRefresh: null,
    },
    integration: {
      lastMaterialSync: null,
      lastStockSync: null,
      lastValuationSync: null,
      sourceSystem: material.source ?? null,
      openExceptions: 0,
      exceptionMessages: [],
    },
  };
};

export const getMaterialDetail = async (
  materialId: string,
  seed?: SilaMaterial | null,
): Promise<SilaMaterialDetail> => {
  try {
    const result = await call(
      () => axiosInstance.get<SilaMaterialDetail>(`${BASE}/materials/${materialId}/detail`),
      "Could not load the material detail.",
    );
    return normalizeDetail(result);
  } catch (err) {
    if (seed && seed.id === materialId) {
      const locations = await getMaterialLocations(materialId);
      return buildMaterialDetailFallback(seed, locations);
    }
    throw err;
  }
};
