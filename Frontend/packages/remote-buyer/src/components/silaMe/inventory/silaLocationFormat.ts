import type { SilaLocation } from "../../../api/silaMe/silaInventoryApi";

/** The ids of every location below the given one in the hierarchy. */
export const descendantIds = (locationId: string, locations: Pick<SilaLocation, "id" | "parentLocationId">[]): Set<string> => {
  const found = new Set<string>();
  const queue = [locationId];
  while (queue.length > 0) {
    const current = queue.pop() as string;
    locations.forEach((row) => {
      if (row.parentLocationId === current && !found.has(row.id)) {
        found.add(row.id);
        queue.push(row.id);
      }
    });
  }
  return found;
};

export const readinessLabel = (status: string): string =>
  status === "READY" ? "Ready" : status === "ATTENTION" ? "Needs attention" : "Not ready";

export const readinessTone = (status: string): "green" | "amber" | "red" =>
  status === "READY" ? "green" : status === "ATTENTION" ? "amber" : "red";

export interface LocationTreeRow {
  location: SilaLocation;
  depth: number;
}

/** Locations in hierarchy order (parents before their children, siblings by name); a location whose parent is not in the list is a root. */
export const orderLocationsByHierarchy = (locations: SilaLocation[]): LocationTreeRow[] => {
  const ids = new Set(locations.map((row) => row.id));
  const byName = (a: SilaLocation, b: SilaLocation) => a.locationName.localeCompare(b.locationName);
  const children = new Map<string, SilaLocation[]>();
  const roots: SilaLocation[] = [];
  locations.forEach((row) => {
    if (row.parentLocationId && ids.has(row.parentLocationId) && row.parentLocationId !== row.id) {
      children.set(row.parentLocationId, [...(children.get(row.parentLocationId) ?? []), row]);
    } else {
      roots.push(row);
    }
  });
  const rows: LocationTreeRow[] = [];
  const seen = new Set<string>();
  const walk = (row: SilaLocation, depth: number) => {
    if (seen.has(row.id)) return;
    seen.add(row.id);
    rows.push({ location: row, depth });
    (children.get(row.id) ?? []).sort(byName).forEach((child) => walk(child, depth + 1));
  };
  roots.sort(byName).forEach((row) => walk(row, 0));
  // A cycle in corrupt data has no root; still show those locations rather than hide them.
  locations.filter((row) => !seen.has(row.id)).sort(byName).forEach((row) => walk(row, 0));
  return rows;
};
