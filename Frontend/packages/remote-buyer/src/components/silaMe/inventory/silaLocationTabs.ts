import type { SilaLocationCapability } from "../../../api/silaMe/silaInventoryApi";

export type LocationTabId =
  | "general"
  | "organization"
  | "inventory"
  | "consumption"
  | "shortage"
  | "recipe"
  | "event"
  | "stockLevels"
  | "goodsIssue"
  | "access"
  | "alerts";

export interface LocationTab {
  id: LocationTabId;
  label: string;
}

export const CAP = {
  INVENTORY: "INVENTORY",
  RECEIVING: "RECEIVING",
  PROCUREMENT: "PROCUREMENT",
  GOODS_ISSUE: "GOODS_ISSUE",
  STOCK_TRANSFER: "STOCK_TRANSFER",
  RECIPE: "RECIPE",
  MENU_ENGINEERING: "MENU_ENGINEERING",
  PRODUCTION: "PRODUCTION",
  POS: "POS",
  WASTE_MANAGEMENT: "WASTE_MANAGEMENT",
  AI_INTELLIGENCE: "AI_INTELLIGENCE",
} as const;

export const capabilityEnabled = (capabilities: SilaLocationCapability[], key: string): boolean =>
  capabilities.some((capability) => capability.key === key && capability.enabled);

/**
 * The configuration tabs a location shows. They follow the location type and the capabilities in force: a venue holds
 * no stock, so it has no inventory, stock level or Goods Issue tabs; stock levels need the inventory capability and
 * the Goods Issue tab needs the Goods Issue capability. A new location has no configuration to read yet and shows
 * the general tab only.
 */
export const visibleLocationTabs = (
  locationType: string,
  capabilities: SilaLocationCapability[],
  saved: boolean,
): LocationTab[] => {
  const tabs: LocationTab[] = [{ id: "general", label: "General" }];
  if (!saved) return tabs;
  tabs.push({ id: "organization", label: "Organization" });
  if (locationType !== "VENUE") {
    tabs.push({ id: "inventory", label: "Inventory configuration" });
    tabs.push({ id: "consumption", label: "Consumption control" });
    tabs.push({ id: "shortage", label: "Shortage control" });
    tabs.push({ id: "recipe", label: "Recipe and menu" });
    tabs.push({ id: "event", label: "Event and production" });
    if (capabilityEnabled(capabilities, CAP.INVENTORY)) tabs.push({ id: "stockLevels", label: "Product stock levels" });
    if (capabilityEnabled(capabilities, CAP.GOODS_ISSUE)) tabs.push({ id: "goodsIssue", label: "Goods Issue & cost center" });
  }
  tabs.push({ id: "access", label: "User access and approvals" });
  tabs.push({ id: "alerts", label: "Alerts and automation" });
  return tabs;
};

export const CAPABILITY_LABELS: Record<string, { label: string; help: string }> = {
  INVENTORY: { label: "Inventory", help: "The location holds stock and its balances are tracked." },
  RECEIVING: { label: "Receiving", help: "Goods receipts against purchase orders can be posted here." },
  PROCUREMENT: { label: "Procurement", help: "The location raises purchase requests and orders." },
  GOODS_ISSUE: { label: "Goods Issue", help: "Consumption and issues are posted from here and need a cost center." },
  STOCK_TRANSFER: { label: "Stock transfer", help: "Transfers to and from other locations are allowed." },
  RECIPE: { label: "Recipes", help: "Recipes are costed and consumed at this location." },
  MENU_ENGINEERING: { label: "Menu engineering", help: "Menu performance is analysed for this location." },
  PRODUCTION: { label: "Production", help: "Production batches are produced at this location." },
  POS: { label: "POS sales", help: "Sales from the point of sale deplete this location." },
  WASTE_MANAGEMENT: { label: "Waste management", help: "Waste and spoilage are recorded here." },
  AI_INTELLIGENCE: { label: "AI intelligence", help: "SILA AI analyses and recommends for this location." },
};

export const COST_CENTER_SOURCE_LABELS: Record<string, string> = {
  STORAGE_MAPPING: "Storage location mapping",
  PLANT_MAPPING: "Plant mapping",
  LOCATION: "Cost center saved on the location",
  NONE: "No cost center found",
};
