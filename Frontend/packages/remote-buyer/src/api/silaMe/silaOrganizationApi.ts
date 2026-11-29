import axiosInstance from "../axiosInstance";
import { readError } from "../readError";

/** Location Master 2.1: plants, location type templates, lookups, defaults, users, impact and remediation. */

const BASE = "/api/v1/buyer/sila";

const list = <T>(value: T[] | null | undefined): T[] => (Array.isArray(value) ? value : []);

const call = async <T>(request: () => Promise<{ data: T }>, fallback: string): Promise<T> => {
  try {
    return (await request()).data;
  } catch (error: unknown) {
    throw new Error(readError(error, fallback));
  }
};

export interface SilaLocationTypeTemplate {
  code: string;
  name: string;
  /** PROPERTY | STORE | OUTLET */
  baseType: string;
  /** COMPANY_CODE | PROPERTY */
  parentType: string;
  defaultCategory: string;
  defaultBusinessUnit: string;
  defaultStoreCategory?: string | null;
  capabilities: string[];
  features: string[];
  /** NOT_APPLICABLE | OPTIONAL | REQUIRED */
  storageLocation: string;
  sortOrder: number;
  isActive: boolean;
  isCustomized: boolean;
}

export interface SilaLocationLookup {
  id?: string | null;
  code: string;
  name: string;
  description?: string | null;
  isActive: boolean;
  /** Not saved yet: it comes from a location type template or from values already in use. */
  isSuggested: boolean;
}

export interface SilaLocationLookupWrite {
  code?: string;
  name: string;
  description?: string | null;
  isActive?: boolean;
}

export interface SilaPlantProperty {
  id: string;
  propertyName: string;
  locationCount: number;
}

export interface SilaPlant {
  id: string;
  companyCodeId: string;
  companyCode: string;
  plantCode: string;
  plantName: string;
  description?: string | null;
  country?: string | null;
  address?: string | null;
  timeZone?: string | null;
  currency?: string | null;
  externalPlantCode?: string | null;
  integrationSource?: string | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  /** ACTIVE | INACTIVE */
  status: string;
  propertyCount: number;
  locationCount: number;
  properties: SilaPlantProperty[];
}

export interface SilaPlantWrite {
  plantCode: string;
  plantName: string;
  description?: string | null;
  country?: string | null;
  address?: string | null;
  timeZone?: string | null;
  currency?: string | null;
  externalPlantCode?: string | null;
  integrationSource?: string | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
}

/** DEFAULT: defaulted by the system; INHERITED: from the parent; MANUAL: entered by the user. */
export type SilaFieldOrigin = "DEFAULT" | "INHERITED" | "MANUAL";

export interface SilaDefaultValue {
  value?: string | null;
  origin: string;
  source?: string | null;
}

export interface SilaOrganizationDefaults {
  template?: SilaLocationTypeTemplate | null;
  parentType: string;
  companyCodeId?: string | null;
  companyCode?: string | null;
  companyName?: string | null;
  plantId?: string | null;
  plantCode?: string | null;
  plantName?: string | null;
  propertyId?: string | null;
  propertyName?: string | null;
  country?: string | null;
  currency?: string | null;
  category: SilaDefaultValue;
  businessUnit: SilaDefaultValue;
  timeZone: SilaDefaultValue;
  address: SilaDefaultValue;
  description: SilaDefaultValue;
  contactUser?: SilaUserLookup | null;
  categoryExists: boolean;
  businessUnitExists: boolean;
  timeZoneRequired: boolean;
  warnings: string[];
}

export interface SilaOrganizationDefaultsRequest {
  locationTypeCode?: string | null;
  companyCodeId?: string | null;
  plantId?: string | null;
  propertyId?: string | null;
  locationName?: string | null;
  storageLocationCode?: string | null;
  storageLocationName?: string | null;
  contactUserId?: string | null;
}

export interface SilaUserLookup {
  userId: string;
  userName: string;
  name: string;
  email: string;
  /** CLOUD | MOBILE */
  userType: string;
  roleName?: string | null;
  designation?: string | null;
  mobileNumber?: string | null;
  telephoneNumber?: string | null;
  isActive: boolean;
}

export interface SilaImpactItem {
  area: string;
  count: number;
  blocking: boolean;
  detail: string;
}

export interface SilaOrganizationImpact {
  subject: string;
  blocked: boolean;
  items: SilaImpactItem[];
  summary?: string | null;
}

export interface SilaRemediationItem {
  code: string;
  /** ERROR | WARNING */
  severity: string;
  entityType: string;
  entityId?: string | null;
  reference: string;
  message: string;
  action: string;
}

export interface SilaOrganizationRemediation {
  generatedOn: string;
  errorCount: number;
  warningCount: number;
  items: SilaRemediationItem[];
}

export interface SilaLocationRecommendation {
  key: string;
  category: string;
  title: string;
  detail: string;
  /** CAPABILITY | FEATURE | CATEGORY | BUSINESS_UNIT | MISSING_CONFIGURATION | DUPLICATE | ORGANIZATION */
  kind: string;
  /** INFO | WARNING */
  severity: string;
  /** When set, applying the recommendation switches this capability on. */
  capabilityKey?: string | null;
}

export const getLocationTypes = async (): Promise<SilaLocationTypeTemplate[]> =>
  list(await call(() => axiosInstance.get<SilaLocationTypeTemplate[]>(`${BASE}/location-types`), "Could not load the location types."));

export const updateLocationType = async (code: string, request: SilaLocationTypeTemplate): Promise<SilaLocationTypeTemplate> =>
  call(() => axiosInstance.put<SilaLocationTypeTemplate>(`${BASE}/location-types/${code}`, request), "Could not save the location type.");

export const getLocationLookups = async (kind: "category" | "business-unit"): Promise<SilaLocationLookup[]> =>
  list(await call(() => axiosInstance.get<SilaLocationLookup[]>(`${BASE}/location-lookups/${kind}`), "Could not load the list."));

export const createLocationLookup = async (kind: "category" | "business-unit", request: SilaLocationLookupWrite): Promise<SilaLocationLookup> =>
  call(() => axiosInstance.post<SilaLocationLookup>(`${BASE}/location-lookups/${kind}`, request), "Could not save the entry.");

export const getPlants = async (params: { companyCodeId?: string; search?: string; status?: string } = {}): Promise<SilaPlant[]> =>
  list(await call(() => axiosInstance.get<SilaPlant[]>(`${BASE}/plants`, {
    params: { companyCodeId: params.companyCodeId || undefined, search: params.search?.trim() || undefined, status: params.status || undefined },
  }), "Could not load the plants.")).map((plant) => ({ ...plant, properties: list(plant.properties) }));

export const createPlant = async (companyCodeId: string, request: SilaPlantWrite): Promise<SilaPlant> =>
  call(() => axiosInstance.post<SilaPlant>(`${BASE}/company-codes/${companyCodeId}/plants`, request), "Could not save the plant.");

export const updatePlant = async (plantId: string, request: SilaPlantWrite): Promise<SilaPlant> =>
  call(() => axiosInstance.put<SilaPlant>(`${BASE}/plants/${plantId}`, request), "Could not save the plant.");

export const setPlantActive = async (plantId: string, active: boolean): Promise<SilaPlant> =>
  call(() => axiosInstance.post<SilaPlant>(`${BASE}/plants/${plantId}/${active ? "activate" : "deactivate"}`), `Could not ${active ? "activate" : "deactivate"} the plant.`);

export const getPlantHistory = async (plantId: string): Promise<string[]> =>
  list(await call(() => axiosInstance.get<string[]>(`${BASE}/plants/${plantId}/history`), "Could not load the plant history."));

export const getPlantStorageLocations = async (plantId: string): Promise<string[]> =>
  list(await call(() => axiosInstance.get<string[]>(`${BASE}/plants/${plantId}/storage-locations`), "Could not load the storage locations."));

export const createPlantStorageLocation = async (plantId: string, request: { code: string; name?: string }): Promise<string> =>
  call(() => axiosInstance.post<string>(`${BASE}/plants/${plantId}/storage-locations`, request), "Could not add the storage location.");

export const getOrganizationDefaults = async (request: SilaOrganizationDefaultsRequest): Promise<SilaOrganizationDefaults> =>
  call(() => axiosInstance.post<SilaOrganizationDefaults>(`${BASE}/locations/defaults`, request), "Could not load the defaults.");

export const searchLocationUsers = async (search: string, limit = 25): Promise<SilaUserLookup[]> =>
  list(await call(() => axiosInstance.get<SilaUserLookup[]>(`${BASE}/location-users`, { params: { search: search.trim() || undefined, limit } }), "Could not search the users."));

export const getLocationUsersByIds = async (ids: string[]): Promise<SilaUserLookup[]> =>
  ids.length === 0
    ? []
    : list(await call(() => axiosInstance.get<SilaUserLookup[]>(`${BASE}/location-users`, { params: { ids: ids.join(",") } }), "Could not load the users."));

export const getOrganizationImpact = async (params: {
  subject: "LOCATION_TYPE" | "PROPERTY" | "PLANT";
  locationId?: string;
  propertyId?: string;
  plantId?: string;
  newCode?: string;
}): Promise<SilaOrganizationImpact> =>
  call(() => axiosInstance.get<SilaOrganizationImpact>(`${BASE}/organization/impact`, { params }), "Could not assess the impact.");

export const getOrganizationRemediation = async (): Promise<SilaOrganizationRemediation> =>
  call(() => axiosInstance.get<SilaOrganizationRemediation>(`${BASE}/organization/remediation`), "Could not load the remediation report.");

export const getLocationTypeRecommendations = async (code: string): Promise<SilaLocationRecommendation[]> =>
  list(await call(() => axiosInstance.get<SilaLocationRecommendation[]>(`${BASE}/location-types/${code}/recommendations`), "Could not load the recommendations."));

export const activateLocation = async (locationId: string): Promise<void> => {
  await call(() => axiosInstance.post(`${BASE}/locations/${locationId}/activate`), "Could not activate the location.");
};
