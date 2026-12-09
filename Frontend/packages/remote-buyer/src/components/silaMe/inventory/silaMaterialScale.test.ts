/**
 * Guards for the Material Master views, large catalog paging and bulk approvals.
 * Run: npx --yes tsx src/components/silaMe/inventory/silaMaterialScale.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

const api = read("../../../api/silaMe/silaInventoryApi.ts");
assert.match(api, /materials\/facets/);
assert.match(api, /getMaterialFacets/);
assert.match(api, /productCategory/);
assert.match(api, /materialGroup/);

const inventory = read("SilaMaterialInventory.tsx");
for (const view of ["table", "cards", "compact"]) assert.match(inventory, new RegExp(`id: "${view}"`));
assert.match(inventory, /PAGE_SIZES = \[25, 50, 100, 200\]/, "page size selector for big catalogs");
assert.match(inventory, /First page/);
assert.match(inventory, /Last page/);
assert.match(inventory, /Page number/);
assert.match(inventory, /localStorage/, "the chosen view is remembered");
assert.match(inventory, /getMaterialCount/);
assert.match(inventory, /SilaMaterialDetailPanel/);
assert.match(inventory, /onDisplay=/);
assert.match(inventory, /initialTab="inventory"/);
assert.match(inventory, /canEditInventory=/);

const detail = read("../materials/SilaMaterialDetailPanel.tsx");
assert.match(detail, /initialTab = "inventory"/);
assert.match(detail, /SilaMaterialStockByLocationPanel/);
assert.match(detail, /id: "inventory"/);

const stockPanel = read("../materials/SilaMaterialStockByLocationPanel.tsx");
assert.match(stockPanel, /createLiveStockCount/);
assert.match(stockPanel, /getMaterialLocations/);
assert.match(stockPanel, /material-inventory-tab/);
assert.match(stockPanel, /material-inventory-save/);

const excelPanel = read("../materials/SilaMaterialExcelPanel.tsx");
assert.match(excelPanel, /stockUpdates/);
assert.match(excelPanel, /optional Inventory/);
assert.match(excelPanel, /smat-excel-actions/);
assert.match(excelPanel, /lic-icon-btn/);
assert.match(excelPanel, /Download template/);
assert.match(excelPanel, /Export Excel/);
assert.match(excelPanel, /<Download size/);
assert.match(excelPanel, /<FileSpreadsheet size/);
assert.doesNotMatch(excelPanel, />Download template</, "template is an icon button, not a text label");
assert.doesNotMatch(excelPanel, />Export Excel</, "export is an icon button, not a text label");

const materialsApi = read("../../../api/silaMe/silaMaterialsApi.ts");
assert.match(materialsApi, /stockUpdates/);
assert.match(materialsApi, /locationAssignments/);

const list = read("SilaMaterialList.tsx");
assert.match(list, /lic-icon-btn/);
assert.match(list, /<Tag size/);
assert.match(list, /<Eye size/);
assert.match(list, /Display material/);
assert.match(list, /onDisplay/);
assert.match(list, /<Pencil size/);
assert.match(list, /<MapPin size/);
assert.doesNotMatch(list, /Update unit price<\/button>/, "row actions are icon buttons, not text");
assert.match(list, /aria-expanded/);

const prices = read("../materials/SilaPriceApprovals.tsx");
const recipes = read("../recipes/SilaRecipeApprovals.tsx");
for (const screen of [prices, recipes]) {
  assert.match(screen, /SilaApprovalBulkBar/);
  assert.match(screen, /reassignApproval/);
  assert.match(screen, /Re-assign/);
  assert.match(screen, /lic-icon-btn--ok/);
  assert.match(screen, /lic-icon-btn--bad/);
}
const bar = read("../approvals/SilaApprovalBulkBar.tsx");
assert.match(bar, /Select all/);
assert.match(bar, /Approve selected/);
assert.match(bar, /Reject selected/);
assert.match(bar, /Re-assign approver/);
const decision = read("../approvals/SilaApprovalDecisionModal.tsx");
assert.match(decision, /!approve && !comment\.trim\(\)/, "a reason is required to reject");

const workspace = read("../SilaMeWorkspace.tsx");
assert.match(workspace, /SETUP_SCREENS/);
assert.match(workspace, /lic-setup/);

console.log("silaMaterialScale.test.ts: ok");
