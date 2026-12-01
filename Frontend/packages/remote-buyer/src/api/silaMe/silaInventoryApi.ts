import axios from "axios";
import axiosInstance from "../axiosInstance";
import { readError } from "../readError";
import type { SilaAlert } from "./silaStockCountApi";

/** STORE | OUTLET | VENUE */
export type SilaLocationType = string;

/** A VENUE groups stores and outlets of a property and holds no stock. */
export const SILA_LOCATION_TYPES = ["STORE", "OUTLET", "VENUE"] as const;
export const SILA_STORE_CATEGORIES = ["BEVERAGE", "FOOD", "TOBACCO", "GENERAL"] as const;

export interface SilaLocation {
  id: string;
  locationCode: string;
  locationName: string;
  locationType: SilaLocationType;
  propertyId: string;
  propertyName: string;
  outletId?: string | null;
  outletName?: string | null;
  /** BEVERAGE | FOOD | TOBACCO | GENERAL, stores only. */
  storeCategory?: string | null;
  /** SAP storage location code. */
  storageLocationCode?: string | null;
  transferEnabled: boolean;
  salesEnabled: boolean;
  /** The VENUE the location sits in. */
  parentLocationId?: string | null;
  parentLocationName?: string | null;
  glAccount?: string | null;
  costCenter?: string | null;
  profitCenter?: string | null;
  /** Users assigned to the location directly. */
  userCount?: number;
  description?: string | null;
  inventoryEnabled?: boolean;
  consumptionEnabled?: boolean;
  /** ACTIVE | INACTIVE */
  status?: string;
  /** Company code of the property. Plant 1050 is stored here for SILA ME. */
  companyCode?: string | null;
  /** Plant code of the property (often same as company code). */
  plantCode?: string | null;
  /** The signed-in user's own location. Live inventory opens on it. */
  assigned?: boolean;
  shortName?: string | null;
  locationCategory?: string | null;
  businessUnit?: string | null;
  locationManager?: string | null;
  contactPerson?: string | null;
  contactDetails?: string | null;
  address?: string | null;
  timeZone?: string | null;
  operatingCalendar?: string | null;
  /** HH:mm */
  openingTime?: string | null;
  closingTime?: string | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  purchasingOrganization?: string | null;
  purchasingGroup?: string | null;
  department?: string | null;
  controllingArea?: string | null;
  valuationArea?: string | null;
  defaultCurrency?: string | null;
  /** Location Master 2.1 */
  locationTypeCode?: string | null;
  managerUserId?: string | null;
  managerUserType?: string | null;
  contactUserId?: string | null;
  contactUserType?: string | null;
  physicalAddress?: string | null;
  /** Field name to DEFAULT | INHERITED | MANUAL */
  fieldOrigins?: Record<string, string> | null;
  plantId?: string | null;
  plantName?: string | null;
  companyCodeId?: string | null;
  hasNestedParent?: boolean;
}

export interface SilaLocationWrite {
  propertyId: string;
  locationCode: string;
  locationName: string;
  locationType: SilaLocationType;
  outletId: string | null;
  storeCategory: string | null;
  storageLocationCode: string | null;
  transferEnabled: boolean;
  salesEnabled: boolean;
  /** STORE / OUTLET only: a VENUE of the same property. */
  parentLocationId: string | null;
  glAccount: string | null;
  costCenter: string | null;
  profitCenter: string | null;
  /** Omit to keep the saved value. */
  description?: string | null;
  inventoryEnabled?: boolean | null;
  consumptionEnabled?: boolean | null;
  shortName?: string | null;
  locationCategory?: string | null;
  businessUnit?: string | null;
  locationManager?: string | null;
  contactPerson?: string | null;
  contactDetails?: string | null;
  address?: string | null;
  timeZone?: string | null;
  operatingCalendar?: string | null;
  /** HH:mm */
  openingTime?: string | null;
  closingTime?: string | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  purchasingOrganization?: string | null;
  purchasingGroup?: string | null;
  department?: string | null;
  controllingArea?: string | null;
  valuationArea?: string | null;
  defaultCurrency?: string | null;
  receivingEnabled?: boolean | null;
  procurementEnabled?: boolean | null;
  goodsIssueEnabled?: boolean | null;
  recipeEnabled?: boolean | null;
  menuEngineeringEnabled?: boolean | null;
  productionEnabled?: boolean | null;
  posEnabled?: boolean | null;
  wasteManagementEnabled?: boolean | null;
  aiIntelligenceEnabled?: boolean | null;
  /** Capability keys that fall back to the parent location or the default again. */
  inheritCapabilities?: string[] | null;
  /** Location Master 2.1: the template code. */
  locationTypeCode?: string | null;
  /** Omit to keep; the empty id clears. */
  managerUserId?: string | null;
  managerUserType?: string | null;
  contactUserId?: string | null;
  contactUserType?: string | null;
  physicalAddress?: string | null;
  fieldOrigins?: Record<string, string> | null;
}

export interface SilaUomConversion {
  /** Present on conversions read from the server. */
  id?: string;
  fromUom: string;
  toUom: string;
  /** 1 fromUom = factor toUom. */
  factor: number;
}

/** STOCK | NON_STOCK | SERVICE */
export const SILA_INVENTORY_TYPES = ["STOCK", "NON_STOCK", "SERVICE"] as const;

/** APPROVED | MISSING | PENDING_APPROVAL */
export const SILA_PRICE_STATUSES = ["APPROVED", "MISSING", "PENDING_APPROVAL"] as const;

export interface SilaMaterial {
  id: string;
  materialCode: string;
  description: string;
  materialGroup?: string | null;
  baseUom: string;
  /** Approved cost per base unit. */
  unitCost?: number | null;
  currency?: string | null;
  barcode?: string | null;
  isInventoryItem: boolean;
  inventoryType?: string | null;
  batchManaged?: boolean;
  expiryManaged?: boolean;
  shelfLifeDays?: number | null;
  serialManaged?: boolean;
  standardPrice?: number | null;
  movingAveragePrice?: number | null;
  /** APPROVED | MISSING | PENDING_APPROVAL */
  priceStatus?: string;
  pendingPriceChangeId?: string | null;
  proposedUnitCost?: number | null;
  proposedPriceUom?: string | null;
  conversions: SilaUomConversion[];
  /** ERP | ITEM_MASTER */
  source?: string;
  updatedAt?: string;
  /** Price unit of the last approved price (the base unit when none). */
  approvedPriceUom?: string | null;
  priceApprovedOn?: string | null;
  companyCode?: string | null;
  /** S (standard) | V (moving average) */
  priceControl?: string | null;
  valuationClass?: string | null;
  materialType?: string | null;
  /** Hospitality category (Beverage, Food, Tobacco, Minibar, General) - from the ERP or predicted from the name. */
  productCategory?: string | null;
  /** ERP product type code (e.g. 0002) or the predicted type. */
  productType?: string | null;
  /** Descriptions of the material group, product type and product category codes. */
  materialGroupDescription?: string | null;
  productTypeDescription?: string | null;
  productCategoryDescription?: string | null;
  category?: string | null;
  alternateUom?: string | null;
  orderUom?: string | null;
  /** Plant codes of the storage locations the material is stocked at. */
  plants?: string[];
  /** Storage locations the material is stocked at (active). */
  storageLocations?: SilaMaterialLocation[];
}

/** A plant / storage location a material is, or can be, stocked at. */
export interface SilaMaterialLocation {
  locationId: string;
  locationCode: string;
  locationName: string;
  locationType?: string | null;
  propertyId: string;
  plantCode: string;
  propertyName?: string | null;
  assigned: boolean;
  onHandQty: number;
}

/** Inventory fields of a material; the unit price changes only through an approved price change. */
export interface SilaMaterialInventoryWrite {
  barcode: string | null;
  isInventoryItem: boolean;
  inventoryType: string | null;
  batchManaged: boolean;
  expiryManaged: boolean;
  shelfLifeDays: number | null;
  serialManaged: boolean;
  standardPrice: number | null;
  movingAveragePrice: number | null;
  /** Blank keeps the current value. */
  productCategory?: string | null;
  productType?: string | null;
  materialGroupDescription?: string | null;
  productTypeDescription?: string | null;
  productCategoryDescription?: string | null;
}

/** Filters of the material master list; every value is an exact code. */
export interface SilaMaterialFilters {
  search?: string;
  inventoryOnly?: boolean;
  priceStatus?: string;
  productCategory?: string;
  productType?: string;
  /** Comma separated codes for group / category / type; the match is any of them (OR). */
  materialGroup?: string;
  /** Comma separated values of the Flexi Filter fields; different fields combine with AND. */
  companyCode?: string;
  plant?: string;
  source?: string;
  baseUom?: string;
  noPlant?: boolean;
  /** Comma separated field names whose values are excluded instead of included. */
  exclude?: string;
  materialCode?: string;
  materialCodeOp?: string;
  description?: string;
  descriptionOp?: string;
  minPrice?: string;
  maxPrice?: string;
  createdFrom?: string;
  createdTo?: string;
  modifiedFrom?: string;
  modifiedTo?: string;
}

/** A value of a Flexi Filter lookup (material group, plant, company code...). */
export interface SilaMaterialLookupValue {
  value: string;
  description?: string | null;
  count?: number;
  sample?: string | null;
}

export type SilaMaterialLookupField = "materialGroup" | "productCategory" | "productType" | "companyCode" | "plant" | "source" | "baseUom";

export interface SilaMaterialFacetValue {
  value: string;
  description?: string | null;
  count: number;
  /** A material of the value, to help to name a material group. */
  sample?: string | null;
}

/** Matching total and the counts behind the category / type / group filters. */
export interface SilaMaterialFacets {
  total: number;
  categories: SilaMaterialFacetValue[];
  types: SilaMaterialFacetValue[];
  groups: SilaMaterialFacetValue[];
}

/** A stocking row of a location. */
export interface SilaLocationMaterial {
  materialId: string;
  materialCode: string;
  description: string;
  baseUom: string;
  minimumStock?: number | null;
  parLevel?: number | null;
  reorderPoint?: number | null;
  /** REGULAR | ON_DEMAND */
  stockingType?: string;
  maximumStock?: number | null;
  safetyStock?: number | null;
  active?: boolean;
  onHandQty: number;
  /** Month overrides of the minimum stock and reorder point. */
  monthlyThresholds?: SilaMonthlyThreshold[];
}

/** A month override of a stocking row (month 1 = January). */
export interface SilaMonthlyThreshold {
  month: number;
  minimumStock: number | null;
  reorderPoint: number | null;
}

export interface SilaLocationMaterialWrite {
  materialId: string;
  minimumStock: number | null;
  parLevel: number | null;
  reorderPoint: number | null;
  /** REGULAR | ON_DEMAND; omit to keep the saved type. */
  stockingType?: string | null;
  maximumStock?: number | null;
  safetyStock?: number | null;
  /** Omit to keep the saved month overrides; an empty list removes them. */
  monthlyThresholds?: SilaMonthlyThreshold[];
}

export interface SilaLiveInventoryRow {
  materialId: string;
  materialCode: string;
  description: string;
  baseUom: string;
  onHandQty: number;
  inTransitQty: number;
  locationCount: number;
  /** Stock at other transferable locations; only when other locations were requested. */
  otherLocationsQty?: number;
  otherLocationCount?: number;
  /** Single-location search: reserved on open outbound ITOs. */
  reservedQty?: number;
  /** On hand minus reserved (single-location) or on hand (cross-location). */
  availableQty?: number;
  /** NEGATIVE | OUT | LOW | HEALTHY | EXCESS | IN_STOCK */
  stockStatus?: string | null;
  reorderPoint?: number | null;
  lastMovementOn?: string | null;
  materialGroup?: string | null;
  materialGroupDescription?: string | null;
  /** BEVERAGE | FOOD | MINIBAR | TOBACCO | GENERAL */
  productClass?: SilaProductClass;
  barcode?: string | null;
  unitCost?: number | null;
  currency?: string | null;
  parLevel?: number | null;
  maximumStock?: number | null;
  /** Issued quantity per day over the last 7 days, oldest first (single-location search). */
  last7DayIssues?: number[];
}

export type SilaProductClass = "BEVERAGE" | "FOOD" | "MINIBAR" | "TOBACCO" | "GENERAL";

export interface SilaLiveInventoryLocation {
  locationId: string;
  locationCode: string;
  locationName: string;
  locationType: SilaLocationType;
  propertyId: string;
  propertyName: string;
  onHandQty: number;
  inTransitQty: number;
  minimumStock?: number | null;
  transferEnabled: boolean;
  /** What this location can give to the current location. */
  transferableQty?: number;
  /** The caller works at this location. */
  isMine: boolean;
  lastMovementOn?: string | null;
  /** Plant code of the property. */
  propertyCode?: string | null;
  /** On open transfers out of this location not yet dispatched. */
  reservedQty?: number;
  /** On hand minus reserved. */
  availableQty?: number;
  /** NEGATIVE | OUT | LOW | HEALTHY | EXCESS | IN_STOCK */
  stockStatus?: string;
  /** ACTIVE | INACTIVE | NOT_STOCKED */
  stockingStatus?: string;
  /** REGULAR | ON_DEMAND */
  stockingType?: string | null;
  transferableBasis?: string;
}

export interface SilaLiveInventoryDetail {
  materialId: string;
  materialCode: string;
  description: string;
  baseUom: string;
  unitCost?: number | null;
  currency?: string | null;
  onHandQty: number;
  inTransitQty: number;
  locations: SilaLiveInventoryLocation[];
  /** Codes of active recipes that use the material. */
  linkedRecipes?: string[];
  /** The location the recommendation is for. */
  currentLocationId?: string | null;
  requiredQty?: number;
  localAvailable?: number;
  shortage?: number;
  /** SUFFICIENT | REQUEST_TRANSFER | CREATE_PR | NO_LOCATION */
  recommendation?: string;
  recommendationReason?: string;
  /** REQUEST_TRANSFER | QUICK_TRANSFER | ADD_TO_LOCATION | ONE_TIME_TRANSFER | REDISTRIBUTE_STOCK | CREATE_PR | REQUEST_ITEM | REQUEST_PHYSICAL_INVENTORY */
  nextActions?: string[];
  bestSourceLocationId?: string | null;
  bestSourceName?: string | null;
  bestSourceTransferableQty?: number;
  /** STOCK | NON_STOCK | SERVICE */
  inventoryType?: string | null;
  inventoryItem?: boolean;
  batchManaged?: boolean;
  expiryManaged?: boolean;
  serialManaged?: boolean;
  /** The current location does not stock the material (no active stocking row). */
  notStockedAtLocation?: boolean;
  /** ACTIVE | INACTIVE | NOT_STOCKED at the current location. */
  localStockingStatus?: string | null;
  /** REDISTRIBUTE_STOCK target. */
  redistributeToLocationId?: string | null;
  redistributeToName?: string | null;
  redistributeQty?: number;
}

export interface SilaInventoryTransaction {
  id: string;
  transactionNumber: string;
  transactionType: string;
  /** IN | OUT */
  direction: string;
  locationId: string;
  locationCode?: string | null;
  locationName?: string | null;
  materialId: string;
  materialCode?: string | null;
  materialDescription?: string | null;
  /** Base quantity, always positive. */
  quantity: number;
  baseUom: string;
  enteredQuantity: number;
  enteredUom: string;
  unitCost?: number | null;
  value?: number | null;
  referenceType: string;
  referenceId: string;
  referenceNumber?: string | null;
  reason?: string | null;
  businessDate: string;
  dateCreated: string;
}

export interface SilaInventoryTransactionFilter {
  locationId?: string;
  materialId?: string;
  type?: string;
  /** yyyy-mm-dd */
  from?: string;
  /** yyyy-mm-dd */
  to?: string;
  index?: number;
  limit?: number;
}

export interface SilaInventoryHome {
  /** null when the caller has no location. */
  locationId?: string | null;
  locationCode?: string | null;
  locationName?: string | null;
  locationType?: string | null;
  propertyName?: string | null;
  plantCode?: string | null;
  storageLocationCode?: string | null;
  pendingTransferApprovals: number;
  inTransitToReceive: number;
  openStockCounts: number;
  openEnquiries: number;
  openAlerts: number;
  lowStockItems: number;
  stockItems?: number;
  pendingActions?: number;
  /** On hand valued at Item Master unit cost. */
  stockValue?: number;
  stockCurrency?: string | null;
}

/** The ledger's transaction types, for filters. */
export const SILA_TRANSACTION_TYPES = [
  "OPENING_STOCK",
  "GOODS_RECEIPT",
  "TRANSFER_OUT",
  "TRANSFER_IN",
  "GOODS_ISSUE_OUT",
  "GOODS_ISSUE_IN",
  "RECIPE_CONSUMPTION",
  "WASTE",
  "DAMAGE",
  "BREAKAGE",
  "SPOILAGE",
  "EXPIRED",
  "STOCK_COUNT_ADJUSTMENT",
  "MANUAL_ADJUSTMENT",
] as const;

/** Page size of the live inventory search. */
export const SILA_LIVE_PAGE_SIZE = 20;

const BASE = "/api/v1/buyer/sila";

const list = <T>(value: T[] | null | undefined): T[] => (Array.isArray(value) ? value : []);

const normalizeMaterial = (material: SilaMaterial): SilaMaterial => ({
  ...material,
  conversions: list(material.conversions),
  plants: list(material.plants),
  storageLocations: list(material.storageLocations),
});

/** Every plant / storage location that can stock the material, flagged with the ones it is stocked at. */
export const getMaterialLocations = async (materialId: string): Promise<SilaMaterialLocation[]> => {
  try {
    const response = await axiosInstance.get<SilaMaterialLocation[]>(`${BASE}/materials/${materialId}/locations`);
    return list(response.data);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the plants and storage locations of the material."));
  }
};

/** Saves the full set of storage locations the material is stocked at. */
export const setMaterialLocations = async (materialId: string, locationIds: string[]): Promise<void> => {
  try {
    await axiosInstance.put(`${BASE}/materials/${materialId}/locations`, { locationIds });
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not save the plants and storage locations."));
  }
};

/** Locations the caller can work with (assigned, outlet locations of his outlets, or all for admin / store manager). */
export const getMyLocations = async (): Promise<SilaLocation[]> => {
  try {
    const response = await axiosInstance.get<SilaLocation[]>(`${BASE}/locations/mine`);
    return list(response.data);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load your locations."));
  }
};

/** All active locations of the organization. */
/** Active locations by default; status INACTIVE or ALL lists deactivated ones too. */
/** A capability of a location with the value in force and where it comes from. */
export interface SilaLocationCapability {
  /** INVENTORY | RECEIVING | PROCUREMENT | GOODS_ISSUE | STOCK_TRANSFER | RECIPE | MENU_ENGINEERING | PRODUCTION | POS | WASTE_MANAGEMENT | AI_INTELLIGENCE */
  key: string;
  enabled: boolean;
  /** LOCATION | PARENT | DEFAULT */
  source: string;
  sourceLocationName?: string | null;
  /** The location carries its own value that overrides the inherited one. */
  explicit: boolean;
}

export interface SilaLocationReadinessCheck {
  code: string;
  /** general | organization | stockLevels | goodsIssue | access */
  tab: string;
  /** ERROR | WARNING */
  severity: string;
  passed: boolean;
  message: string;
  action?: string | null;
}

export interface SilaLocationReadiness {
  /** READY | ATTENTION | NOT_READY */
  status: string;
  errorCount: number;
  warningCount: number;
  checks: SilaLocationReadinessCheck[];
}

export interface SilaLocationConfiguration {
  locationId: string;
  capabilities: SilaLocationCapability[];
  readiness: SilaLocationReadiness;
  childCount: number;
  stockLevelCount: number;
}

/** The cost center Goods Issue uses for a location and the rule that decided it. */
export interface SilaLocationCostCenterPreview {
  locationId: string;
  costCenter?: string | null;
  /** STORAGE_MAPPING | PLANT_MAPPING | LOCATION | NONE */
  source: string;
  mappingId?: string | null;
}

export const getLocationConfigurations = async (
  status?: "ACTIVE" | "INACTIVE" | "ALL",
): Promise<SilaLocationConfiguration[]> => {
  try {
    const response = await axiosInstance.get<SilaLocationConfiguration[]>(`${BASE}/locations/configuration`, {
      params: status ? { status } : undefined,
    });
    return Array.isArray(response.data) ? response.data : [];
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the location configuration."));
  }
};

export const getLocationCostCenterPreview = async (locationId: string): Promise<SilaLocationCostCenterPreview> => {
  try {
    const response = await axiosInstance.get<SilaLocationCostCenterPreview>(
      `${BASE}/locations/${locationId}/goods-issue-cost-center`,
    );
    return response.data;
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not determine the Goods Issue cost center."));
  }
};

export const getLocations = async (status?: "ACTIVE" | "INACTIVE" | "ALL"): Promise<SilaLocation[]> => {
  try {
    const response = await axiosInstance.get<SilaLocation[]>(`${BASE}/locations`, { params: status ? { status } : undefined });
    return list(response.data);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the locations."));
  }
};

/** Item Master materials with their inventory fields, searched by code, description or barcode. */
export const searchMaterials = async (search: string): Promise<SilaMaterial[]> => {
  try {
    const response = await axiosInstance.get<SilaMaterial[]>(`${BASE}/materials`, {
      params: search.trim() ? { search: search.trim() } : undefined,
    });
    return list(response.data).map(normalizeMaterial);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the materials."));
  }
};

/** The query parameters of every material list call, so the page, the count and the export share one filter. */
export const materialParams = (filters: SilaMaterialFilters) => ({
  search: filters.search?.trim() || undefined,
  inventoryOnly: filters.inventoryOnly || undefined,
  priceStatus: filters.priceStatus || undefined,
  productCategory: filters.productCategory || undefined,
  productType: filters.productType || undefined,
  materialGroup: filters.materialGroup || undefined,
  companyCode: filters.companyCode || undefined,
  plant: filters.plant || undefined,
  source: filters.source || undefined,
  baseUom: filters.baseUom || undefined,
  noPlant: filters.noPlant || undefined,
  exclude: filters.exclude || undefined,
  materialCode: filters.materialCode?.trim() || undefined,
  materialCodeOp: filters.materialCodeOp || undefined,
  description: filters.description?.trim() || undefined,
  descriptionOp: filters.descriptionOp || undefined,
  minPrice: filters.minPrice || undefined,
  maxPrice: filters.maxPrice || undefined,
  createdFrom: filters.createdFrom || undefined,
  createdTo: filters.createdTo || undefined,
  modifiedFrom: filters.modifiedFrom || undefined,
  modifiedTo: filters.modifiedTo || undefined,
});

/** One page of Item Master materials; `index` is the row offset. */
export const getMaterialsPage = async (
  filters: SilaMaterialFilters | string,
  index: number,
  limit: number,
  inventoryOnly = false,
  priceStatus = "",
): Promise<SilaMaterial[]> => {
  const resolved: SilaMaterialFilters = typeof filters === "string" ? { search: filters, inventoryOnly, priceStatus } : filters;
  try {
    const response = await axiosInstance.get<SilaMaterial[]>(`${BASE}/materials`, {
      params: { ...materialParams(resolved), index, limit },
    });
    return list(response.data).map(normalizeMaterial);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the materials."));
  }
};

/** Matching total plus category / type / group counts, for paging and filtering large catalogs. */
export const getMaterialFacets = async (filters: SilaMaterialFilters): Promise<SilaMaterialFacets> => {
  try {
    const response = await axiosInstance.get<SilaMaterialFacets>(`${BASE}/materials/facets`, { params: materialParams(filters) });
    const data = response.data;
    return {
      total: data?.total ?? 0,
      categories: list(data?.categories),
      types: list(data?.types),
      groups: list(data?.groups),
    };
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the material filters."));
  }
};

/** The number of materials matching every filter (no facet lists): the live preview of "Apply Filters". */
export const getMaterialCount = async (filters: SilaMaterialFilters, signal?: AbortSignal): Promise<number> => {
  try {
    const response = await axiosInstance.get<{ total?: number }>(`${BASE}/materials/count`, { params: materialParams(filters), signal });
    return response.data?.total ?? 0;
  } catch (error: unknown) {
    if (axios.isCancel(error)) throw error;
    throw new Error(readError(error, "Could not count the materials."));
  }
};

/** One page of the values a Flexi Filter dropdown can pick from, searched on the server by code or description. */
export const lookupMaterialField = async (
  field: SilaMaterialLookupField,
  search: string,
  index: number,
  limit: number,
  signal?: AbortSignal,
): Promise<{ items: SilaMaterialLookupValue[]; total: number }> => {
  try {
    const response = await axiosInstance.get<{ items?: SilaMaterialLookupValue[]; total?: number }>(`${BASE}/materials/lookup`, {
      params: { field, search: search.trim() || undefined, index, limit },
      signal,
    });
    return { items: list(response.data?.items), total: response.data?.total ?? 0 };
  } catch (error: unknown) {
    if (axios.isCancel(error)) throw error;
    throw new Error(readError(error, "Could not load the filter values."));
  }
};

/** Names material groups (Beer, Whisky, Appetizer...); every material of the group gets the description. */
export const updateMaterialGroupDescriptions = async (items: Array<{ group: string; description: string }>): Promise<void> => {
  try {
    await axiosInstance.put(`${BASE}/materials/group-descriptions`, { items });
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not save the material group names."));
  }
};

export const createLocation = async (payload: SilaLocationWrite): Promise<void> => {
  try {
    await axiosInstance.post(`${BASE}/locations`, payload);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not create the location."));
  }
};

export const updateLocation = async (locationId: string, payload: SilaLocationWrite): Promise<void> => {
  try {
    await axiosInstance.put(`${BASE}/locations/${locationId}`, payload);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not update the location."));
  }
};

/** Only a location without stock can be deactivated. */
export const deactivateLocation = async (locationId: string): Promise<void> => {
  try {
    await axiosInstance.delete(`${BASE}/locations/${locationId}`);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not deactivate the location."));
  }
};

/** A user assigned to a location, with name and email from Identity (empty when Identity is unavailable). */
export interface SilaLocationUser {
  userId: string;
  name?: string | null;
  email?: string | null;
  roleName?: string | null;
}

export const getLocationUsers = async (locationId: string): Promise<SilaLocationUser[]> => {
  try {
    const response = await axiosInstance.get<{ locationId: string; userIds: string[]; users?: SilaLocationUser[] }>(
      `${BASE}/locations/${locationId}/users`,
    );
    const users = list(response.data?.users);
    return users.length > 0 ? users : list(response.data?.userIds).map((userId) => ({ userId }));
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the users of the location."));
  }
};

export const getLocationUserIds = async (locationId: string): Promise<string[]> => {
  try {
    const response = await axiosInstance.get<{ locationId: string; userIds: string[] }>(`${BASE}/locations/${locationId}/users`);
    return list(response.data?.userIds);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the users of the location."));
  }
};

/** Replaces the users assigned to the location. */
export const setLocationUsers = async (locationId: string, userIds: string[]): Promise<void> => {
  try {
    await axiosInstance.put(`${BASE}/locations/${locationId}/users`, { userIds });
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not assign the users."));
  }
};

export const getLocationMaterials = async (locationId: string): Promise<SilaLocationMaterial[]> => {
  try {
    const response = await axiosInstance.get<SilaLocationMaterial[]>(`${BASE}/locations/${locationId}/materials`);
    return list(response.data);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the stocking levels."));
  }
};

/** Saves the full list of stocking rows; rows left out are removed. */
export const setLocationMaterials = async (locationId: string, items: SilaLocationMaterialWrite[]): Promise<void> => {
  try {
    await axiosInstance.put(`${BASE}/locations/${locationId}/materials`, { items });
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not save the stocking levels."));
  }
};

export const updateMaterialInventory = async (materialId: string, payload: SilaMaterialInventoryWrite): Promise<void> => {
  try {
    await axiosInstance.put(`${BASE}/materials/${materialId}`, payload);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not update the material."));
  }
};

/** Adds or changes the conversion of a unit pair; one unit must be the base unit. */
export const saveMaterialConversion = async (materialId: string, conversion: SilaUomConversion): Promise<void> => {
  try {
    await axiosInstance.put(`${BASE}/materials/${materialId}/conversions`, {
      fromUom: conversion.fromUom,
      toUom: conversion.toUom,
      factor: conversion.factor,
    });
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not save the conversion."));
  }
};

export const deleteMaterialConversion = async (materialId: string, conversionId: string): Promise<void> => {
  try {
    await axiosInstance.delete(`${BASE}/materials/${materialId}/conversions/${conversionId}`);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not delete the conversion."));
  }
};

export interface SilaPendingOutletRequirement {
  requirementId: string;
  requirementSource: string;
  sourceReference?: string | null;
  weeklyBucketId?: string | null;
  weeklyBucketItemId?: string | null;
  wishlistId?: string | null;
  wishlistItemId?: string | null;
  requestedDate?: string | null;
  destinationOutletId?: string | null;
  destinationOutletName?: string | null;
  destinationLocationId?: string | null;
  destinationLocationCode?: string | null;
  materialId: string;
  materialCode: string;
  materialDescription: string;
  requestedQuantity: number;
  fulfilledQuantity: number;
  outstandingQuantity: number;
  allocatedToActiveItos: number;
  availableForNewIto: number;
  uom: string;
  availableSourceStock: number;
  requirementStatus: string;
}

export interface SilaPendingOutletRequirements {
  count: number;
  items: SilaPendingOutletRequirement[];
}

export interface SilaLiveStockCountWrite {
  locationId: string;
  materialId?: string | null;
  materialCodeOrBarcode?: string | null;
  physicalQty: number;
  uom?: string | null;
  reason?: string | null;
}

export interface SilaLiveStockCountResult {
  adjustmentId: string;
  adjustmentNumber: string;
  postingId?: string | null;
  materialCode: string;
  onHandQty: number;
  physicalQty: number;
  varianceQty: number;
  movementType: string;
  message: string;
}

/** Live Inventory stock count → local ledger + SAP Z01 (surplus) / Z02 (shortage). */
export const createLiveStockCount = async (request: SilaLiveStockCountWrite): Promise<SilaLiveStockCountResult> => {
  try {
    const response = await axiosInstance.post<SilaLiveStockCountResult>(`${BASE}/inventory/live-stock-count`, {
      locationId: request.locationId,
      materialId: request.materialId || undefined,
      materialCodeOrBarcode: request.materialCodeOrBarcode?.trim() || undefined,
      physicalQty: request.physicalQty,
      uom: request.uom || undefined,
      reason: request.reason || undefined,
    });
    return response.data;
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not post the stock count."));
  }
};

/** Compact pending Weekly Bucket / Wishlist requirements for demand-based ITO. */
export const getPendingOutletRequirements = async (filters: {
  destinationOutletId?: string;
  weeklyBucketId?: string;
  wishlistId?: string;
  materialId?: string;
  sourceLocationId?: string;
  countOnly?: boolean;
} = {}): Promise<SilaPendingOutletRequirements> => {
  try {
    const response = await axiosInstance.get<SilaPendingOutletRequirements>(`${BASE}/inventory/pending-requirements`, {
      params: {
        destinationOutletId: filters.destinationOutletId || undefined,
        weeklyBucketId: filters.weeklyBucketId || undefined,
        wishlistId: filters.wishlistId || undefined,
        materialId: filters.materialId || undefined,
        sourceLocationId: filters.sourceLocationId || undefined,
        countOnly: filters.countOnly || undefined,
      },
    });
    return {
      count: response.data?.count ?? 0,
      items: list(response.data?.items),
    };
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load pending outlet requirements."));
  }
};

/** Needs a search of two characters or more, or a location. `index` is the row offset. */
export const searchLiveInventory = async (
  search: string,
  locationId: string | null,
  index = 0,
  health?: string | null,
  productClass?: string | null,
  scope: { allLocations?: boolean; includeOthers?: boolean; locationIds?: string; propertyIds?: string } = {},
): Promise<SilaLiveInventoryRow[]> => {
  try {
    const response = await axiosInstance.get<SilaLiveInventoryRow[]>(`${BASE}/inventory/live`, {
      params: {
        search: search.trim() || undefined,
        locationId: locationId || undefined,
        health: health || undefined,
        productClass: productClass || undefined,
        allLocations: scope.allLocations || undefined,
        includeOthers: scope.includeOthers || undefined,
        locationIds: scope.locationIds || undefined,
        propertyIds: scope.propertyIds || undefined,
        index,
        limit: SILA_LIVE_PAGE_SIZE,
      },
    });
    return list(response.data);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not search the inventory."));
  }
};

/**
 * The material's stock per location, within the properties of the caller's locations, and the recommendation for the
 * required quantity at the current location.
 */
export const getLiveInventoryDetail = async (
  materialId: string,
  options?: { requiredQty?: number; currentLocationId?: string },
): Promise<SilaLiveInventoryDetail> => {
  try {
    const response = await axiosInstance.get<SilaLiveInventoryDetail>(`${BASE}/inventory/live/${materialId}`, {
      params: {
        requiredQty: options?.requiredQty || undefined,
        currentLocationId: options?.currentLocationId || undefined,
      },
    });
    return { ...response.data, locations: list(response.data?.locations), nextActions: list(response.data?.nextActions) };
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the stock of the material."));
  }
};

export const getInventoryTransactions = async (filter: SilaInventoryTransactionFilter): Promise<SilaInventoryTransaction[]> => {
  try {
    const response = await axiosInstance.get<SilaInventoryTransaction[]>(`${BASE}/inventory/transactions`, {
      params: {
        locationId: filter.locationId || undefined,
        materialId: filter.materialId || undefined,
        type: filter.type || undefined,
        from: filter.from || undefined,
        to: filter.to || undefined,
        index: filter.index ?? 0,
        limit: filter.limit ?? 50,
      },
    });
    return list(response.data);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the inventory transactions."));
  }
};

/** The work waiting at the caller's location (the given one, otherwise the first). */
export const getInventoryHome = async (locationId?: string): Promise<SilaInventoryHome> => {
  try {
    const response = await axiosInstance.get<SilaInventoryHome>(`${BASE}/inventory/home`, {
      params: locationId ? { locationId } : undefined,
    });
    return response.data;
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the inventory summary."));
  }
};

/** The newest NEW alerts for the dashboard; null when the alerts endpoint is not available (404). */
export const getRecentAlerts = async (take = 5): Promise<SilaAlert[] | null> => {
  try {
    const response = await axiosInstance.get<SilaAlert[]>(`${BASE}/alerts`, { params: { status: "NEW", take } });
    return list(response.data);
  } catch (error: unknown) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return null;
    throw new Error(readError(error, "Could not load the alerts."));
  }
};

/** Readable label of an upper-case code, e.g. GOODS_ISSUE_OUT -> Goods issue out. */
export const silaLabel = (code: string | null | undefined): string => {
  if (!code) return "—";
  const text = code.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Quantity with up to 3 decimals. */
export const formatQty = (value: number | null | undefined): string =>
  value === null || value === undefined ? "—" : Number(value).toLocaleString(undefined, { maximumFractionDigits: 3 });

export interface SilaBottleVision {
  bottleDetected: boolean;
  /** Liquid left as a fraction of a sealed bottle (0 to 1); null when no level could be read. */
  fillRatio: number | null;
  remainingMl: number | null;
  consumedMl: number | null;
  nominalMl: number;
  /** SEALED | OPENED | UNKNOWN */
  sealStatus: "SEALED" | "OPENED" | "UNKNOWN";
  isOpened: boolean | null;
  confidence: number;
  /** CV_HEURISTIC | LLM_VISION | LLM_VISION+CV | NONE */
  method: string;
  provider?: string | null;
  model?: string | null;
  cvFillRatio?: number | null;
  llmFillRatio?: number | null;
  levelLineRatio?: number | null;
  bottleBox?: number[] | null;
  labelText?: string;
  needsManualReview: boolean;
  warnings: string[];
  notices?: string[];
}

/** Vision AI: estimates the liquid left in one photographed bottle. Posts nothing; the caller confirms a count. */
export const analyzeBottleLevel = async (
  file: Blob,
  options: { nominalMl?: number | null; description?: string | null } = {},
): Promise<SilaBottleVision> => {
  try {
    const form = new FormData();
    form.append("file", file, file instanceof File ? file.name : "bottle.jpg");
    if (options.nominalMl && options.nominalMl > 0) form.append("nominalMl", String(options.nominalMl));
    if (options.description) form.append("description", options.description);
    const response = await axiosInstance.post<SilaBottleVision>(`${BASE}/inventory/vision/bottle-level`, form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60000,
    });
    return response.data;
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not read the bottle photo."));
  }
};
