import type { SilaMeNavKey } from "../silaMeNav";
import type { SilaMePermissions } from "../silaMePermissions";

export const MASTER_DATA_STUDIO_NAV_KEY = "silaMasterDataStudio" as const;

/**
 * Who may open a master-data screen: "setup" screens need the Setup menu (admin, location or master-data
 * manager); "masterData" screens need the master-data manager role.
 */
type MasterDataAccess = "setup" | "masterData";

export const MASTER_DATA_ITEM_ACCESS: Partial<Record<SilaMeNavKey, MasterDataAccess>> = {
  silaLocations: "setup",
  silaMaterials: "setup",
  silaRecipeMasterData: "setup",
  silaSuppliers: "setup",
  silaCompanyCodes: "setup",
  silaApprovalFlows: "setup",
  silaPoImport: "masterData",
  silaQuickTransferPolicy: "masterData",
  silaUserPoDefaults: "masterData",
  silaOcrSettings: "masterData",
};

export const isMasterDataSetupVisible = (
  isAdmin: boolean,
  can: Pick<SilaMePermissions, "manageLocation" | "manageMasterData">,
): boolean => isAdmin || can.manageLocation || can.manageMasterData;

export const canOpenMasterDataItem = (
  key: SilaMeNavKey,
  isAdmin: boolean,
  can: Pick<SilaMePermissions, "manageLocation" | "manageMasterData">,
): boolean => {
  const access = MASTER_DATA_ITEM_ACCESS[key];
  if (!access) return false;
  if (access === "setup") return isMasterDataSetupVisible(isAdmin, can);
  return can.manageMasterData;
};

export interface MasterDataStudioAction {
  key: SilaMeNavKey;
  label: string;
}

export const MASTER_DATA_ORGANIZATION_ACTIONS: MasterDataStudioAction[] = [
  { key: "silaCompanyCodes", label: "Company Codes" },
  { key: "silaLocations", label: "Location Master" },
  { key: "silaMaterials", label: "Material Inventory" },
  { key: "silaRecipeMasterData", label: "Recipe Master Data" },
];

export const MASTER_DATA_PROCUREMENT_ACTIONS: MasterDataStudioAction[] = [
  { key: "silaSuppliers", label: "Suppliers" },
  { key: "silaUserPoDefaults", label: "PO Defaults & Account Assignment" },
  { key: "silaPoImport", label: "Purchase Order Import" },
];

export const MASTER_DATA_POLICY_ACTIONS: MasterDataStudioAction[] = [
  { key: "silaQuickTransferPolicy", label: "Quick Transfer Policy" },
  { key: "silaOcrSettings", label: "Invoice OCR Settings" },
  { key: "silaApprovalFlows", label: "Approval flow" },
];

/** Server lists stop at this many rows, so a count at the cap is shown as "200+". */
export const MASTER_DATA_LIST_CAP = 200;
