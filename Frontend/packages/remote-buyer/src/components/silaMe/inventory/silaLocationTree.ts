import type { SilaLocation } from "../../../api/silaMe/silaInventoryApi";

/** Registered properties -> property -> stores and outlets. */
export interface SilaPropertyNode {
  propertyId: string;
  propertyName: string;
  stores: SilaLocation[];
  outlets: SilaLocation[];
  /** Stores first, then outlets. */
  leaves: SilaLocation[];
}

export type SilaTreeState = "all" | "some" | "none";

const byCode = (a: SilaLocation, b: SilaLocation) => a.locationCode.localeCompare(b.locationCode);

/** Activated stock-holding locations (venues only group outlets) grouped under their property. */
export const buildLocationTree = (locations: SilaLocation[]): SilaPropertyNode[] => {
  const nodes = new Map<string, SilaPropertyNode>();
  for (const location of locations) {
    if (location.locationType === "VENUE") continue;
    if (location.status === "INACTIVE" || location.inventoryEnabled === false) continue;
    let node = nodes.get(location.propertyId);
    if (!node) {
      node = { propertyId: location.propertyId, propertyName: location.propertyName || "Property", stores: [], outlets: [], leaves: [] };
      nodes.set(location.propertyId, node);
    }
    (location.locationType === "STORE" ? node.stores : node.outlets).push(location);
  }
  return [...nodes.values()]
    .map((node) => {
      node.stores.sort(byCode);
      node.outlets.sort(byCode);
      node.leaves = [...node.stores, ...node.outlets];
      return node;
    })
    .sort((a, b) => a.propertyName.localeCompare(b.propertyName));
};

export const treeLeafIds = (tree: SilaPropertyNode[]): string[] => tree.flatMap((node) => node.leaves.map((leaf) => leaf.id));

export const propertyState = (node: SilaPropertyNode, selected: ReadonlySet<string>): SilaTreeState => {
  const count = node.leaves.filter((leaf) => selected.has(leaf.id)).length;
  return count === 0 ? "none" : count === node.leaves.length ? "all" : "some";
};

export const rootState = (tree: SilaPropertyNode[], selected: ReadonlySet<string>): SilaTreeState => {
  const ids = treeLeafIds(tree);
  const count = ids.filter((id) => selected.has(id)).length;
  return count === 0 ? "none" : count === ids.length ? "all" : "some";
};

export const toggleLeaf = (selected: ReadonlySet<string>, id: string): Set<string> => {
  const next = new Set(selected);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
};

export const toggleProperty = (node: SilaPropertyNode, selected: ReadonlySet<string>): Set<string> => {
  const next = new Set(selected);
  const clear = propertyState(node, selected) === "all";
  for (const leaf of node.leaves) {
    if (clear) next.delete(leaf.id);
    else next.add(leaf.id);
  }
  return next;
};

export const toggleRoot = (tree: SilaPropertyNode[], selected: ReadonlySet<string>): Set<string> =>
  rootState(tree, selected) === "all" ? new Set() : new Set(treeLeafIds(tree));

/** Who sees what by default: admins everything, a property GM his property, store/outlet users their own locations. */
export interface SilaDefaultScopeInput {
  /** admin | cost-controller | fnb-director | finance-manager see the whole organization. */
  canViewAll: boolean;
  /** The caller's role is the buyer admin (his single-location "home" marker does not narrow the view). */
  isAdmin: boolean;
}

export const defaultSelection = (tree: SilaPropertyNode[], locations: SilaLocation[], input: SilaDefaultScopeInput): Set<string> => {
  const all = new Set(treeLeafIds(tree));
  const assigned = locations.filter((location) => location.assigned && location.locationType !== "VENUE" && all.has(location.id));
  const partial = assigned.length > 0 && assigned.length < all.size;

  if (!partial) return all;

  const assignedProperties = new Set(assigned.map((location) => location.propertyId));
  if (input.canViewAll) {
    // A GM is a wide-access user mapped to several locations of one property: his whole property is selected.
    if (input.isAdmin && assignedProperties.size === 1 && assigned.length > 1) {
      const node = tree.find((item) => item.propertyId === [...assignedProperties][0]);
      return new Set(node ? node.leaves.map((leaf) => leaf.id) : assigned.map((location) => location.id));
    }
    return all;
  }

  return new Set(assigned.map((location) => location.id));
};

/** The dashboard query: whole properties collapse to their id so the URL stays short. */
export const selectionToFilter = (
  tree: SilaPropertyNode[],
  selected: ReadonlySet<string>,
): { propertyIds?: string; locationIds?: string } => {
  if (rootState(tree, selected) === "all") return {};
  const properties: string[] = [];
  const singles: string[] = [];
  for (const node of tree) {
    const state = propertyState(node, selected);
    if (state === "all") properties.push(node.propertyId);
    else if (state === "some") singles.push(...node.leaves.filter((leaf) => selected.has(leaf.id)).map((leaf) => leaf.id));
  }
  if (properties.length === 0 && singles.length === 0) return { locationIds: "00000000-0000-0000-0000-000000000000" };
  return {
    propertyIds: properties.length > 0 ? properties.join(",") : undefined,
    locationIds: singles.length > 0 ? singles.join(",") : undefined,
  };
};

export const selectionSummary = (tree: SilaPropertyNode[], selected: ReadonlySet<string>): string => {
  const total = treeLeafIds(tree).length;
  const chosen = treeLeafIds(tree).filter((id) => selected.has(id));
  if (total === 0) return "All my locations";
  if (chosen.length === 0) return "No location selected";
  if (chosen.length === total) return tree.length > 1 ? `All properties · ${total} locations` : `All my locations · ${total}`;
  const whole = tree.filter((node) => propertyState(node, selected) === "all");
  if (chosen.length === 1) {
    const leaf = tree.flatMap((node) => node.leaves).find((item) => item.id === chosen[0]);
    return leaf ? `${leaf.locationName} (${leaf.locationCode})` : "1 location";
  }
  if (whole.length === 1 && whole[0].leaves.length === chosen.length) return `${whole[0].propertyName} · ${chosen.length} locations`;
  return `${chosen.length} of ${total} locations`;
};
