import type { Property } from "../../../api/propertyApi";
import type { SilaLocation } from "../../../api/silaMe/silaInventoryApi";
import type { SilaPlant } from "../../../api/silaMe/silaOrganizationApi";
import { orderLocationsByHierarchy, type LocationTreeRow } from "./silaLocationFormat";

/** Company Code -> Plant -> Property -> Locations, built from the lists the page already holds. */

export interface PropertyNode {
  property: Property;
  rows: LocationTreeRow[];
}

export interface PlantNode {
  key: string;
  plantCode: string;
  plantName: string;
  plantId: string | null;
  status: string;
  properties: PropertyNode[];
}

export interface CompanyNode {
  companyCode: string;
  plants: PlantNode[];
}

const byText = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

export const buildOrganizationTree = (plants: SilaPlant[], properties: Property[], locations: SilaLocation[]): CompanyNode[] => {
  const companies = new Map<string, Map<string, PlantNode>>();
  const plantNode = (companyCode: string, plantCode: string, plantName: string, plantId: string | null, status: string): PlantNode => {
    const company = companies.get(companyCode) ?? new Map<string, PlantNode>();
    companies.set(companyCode, company);
    const existing = company.get(plantCode);
    if (existing) return existing;
    const node: PlantNode = { key: `${companyCode}|${plantCode}`, plantCode, plantName, plantId, status, properties: [] };
    company.set(plantCode, node);
    return node;
  };

  plants.forEach((plant) => plantNode(plant.companyCode, plant.plantCode, plant.plantName, plant.id, plant.status));
  const locationsOf = new Map<string, SilaLocation[]>();
  locations.forEach((location) => locationsOf.set(location.propertyId, [...(locationsOf.get(location.propertyId) ?? []), location]));

  properties.forEach((property) => {
    const node = plantNode(property.companyCode || "—", property.plantCode || "—", property.plantName ?? property.plantCode ?? "", property.plantId ?? null, "ACTIVE");
    node.properties.push({ property, rows: orderLocationsByHierarchy(locationsOf.get(property.id) ?? []) });
  });

  return Array.from(companies.entries())
    .sort((a, b) => byText(a[0], b[0]))
    .map(([companyCode, plantMap]) => ({
      companyCode,
      plants: Array.from(plantMap.values())
        .sort((a, b) => byText(a.plantCode, b.plantCode))
        .map((plant) => ({ ...plant, properties: [...plant.properties].sort((a, b) => byText(a.property.propertyName, b.property.propertyName)) })),
    }));
};

export interface LocationFilters {
  companyCode: string;
  plantCode: string;
  propertyId: string;
  typeCode: string;
  category: string;
  businessUnit: string;
  managerUserId: string;
  capability: string;
  term: string;
  readiness: string;
}

export const emptyLocationFilters: LocationFilters = {
  companyCode: "", plantCode: "", propertyId: "", typeCode: "", category: "", businessUnit: "", managerUserId: "", capability: "", term: "", readiness: "",
};

/** The type of a location for filtering: its template code, or its base type for a location saved before templates. */
export const locationTypeKey = (location: Pick<SilaLocation, "locationTypeCode" | "locationType">): string => location.locationTypeCode || location.locationType;

export const matchesLocationFilters = (
  location: SilaLocation,
  filters: LocationFilters,
  enabledCapabilities: ReadonlySet<string> | undefined,
  readinessStatus: string | undefined,
  managerName: string | undefined,
): boolean => {
  if (filters.companyCode && (location.companyCode ?? "") !== filters.companyCode) return false;
  if (filters.plantCode && (location.plantCode ?? "") !== filters.plantCode) return false;
  if (filters.propertyId && location.propertyId !== filters.propertyId) return false;
  if (filters.typeCode && locationTypeKey(location) !== filters.typeCode) return false;
  if (filters.category && (location.locationCategory ?? "") !== filters.category) return false;
  if (filters.businessUnit && (location.businessUnit ?? "") !== filters.businessUnit) return false;
  if (filters.managerUserId && location.managerUserId !== filters.managerUserId) return false;
  if (filters.capability && !(enabledCapabilities?.has(filters.capability) ?? false)) return false;
  if (filters.readiness && readinessStatus !== filters.readiness) return false;
  const term = filters.term.trim().toLowerCase();
  if (!term) return true;
  return [
    location.locationCode, location.locationName, location.shortName, location.storageLocationCode, location.propertyName,
    location.parentLocationName, location.locationCategory, location.businessUnit, location.plantCode, location.companyCode, managerName, location.locationManager,
  ].some((value) => (value ?? "").toLowerCase().includes(term));
};

export const distinctValues = (values: Array<string | null | undefined>): string[] =>
  Array.from(new Set(values.map((value) => (value ?? "").trim()).filter(Boolean))).sort(byText);
