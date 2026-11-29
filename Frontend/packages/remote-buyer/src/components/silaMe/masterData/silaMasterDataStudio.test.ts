/**
 * Guard: Master Data Studio sits under Setup and holds every master-data screen.
 * Run: npx --yes tsx src/components/silaMe/masterData/silaMasterDataStudio.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  canOpenMasterDataItem,
  MASTER_DATA_ITEM_ACCESS,
  MASTER_DATA_ORGANIZATION_ACTIONS,
  MASTER_DATA_POLICY_ACTIONS,
  MASTER_DATA_PROCUREMENT_ACTIONS,
} from "./silaMasterDataStudioModel";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

const nav = read("../silaMeNav.tsx");
const setupBlock = nav.slice(nav.indexOf('label: "Setup"'), nav.indexOf('label: "Setup"') + 900);
assert.match(setupBlock, /MASTER_DATA_STUDIO_NAV_KEY, label: "Master Data Studio"/);
for (const movedKey of [
  "silaLocations",
  "silaMaterials",
  "silaRecipeMasterData",
  "silaSuppliers",
  "silaCompanyCodes",
  "silaPoImport",
  "silaQuickTransferPolicy",
  "silaUserPoDefaults",
  "silaOcrSettings",
  "silaApprovalFlows",
]) {
  assert.doesNotMatch(setupBlock, new RegExp(`"${movedKey}"`), `${movedKey} must live inside the studio, not the Setup menu`);
  assert.ok(MASTER_DATA_ITEM_ACCESS[movedKey as keyof typeof MASTER_DATA_ITEM_ACCESS], `${movedKey} must be gated by the studio`);
}
assert.match(setupBlock, /"silaMeTracker"/);
assert.match(setupBlock, /"silaPriceApprovals"/);
assert.match(setupBlock, /"silaAuditLog"/);
assert.match(nav, /silaMasterDataStudio: "sila-master-data-studio"/);

const workspace = read("../SilaMeWorkspace.tsx");
assert.match(workspace, /case "silaMasterDataStudio":/);
assert.match(workspace, /<SilaMasterDataStudio/);
assert.match(workspace, /navKey === MASTER_DATA_STUDIO_NAV_KEY/);
assert.match(workspace, /canOpenMasterDataItem\(key, homeCaps\.admin, can\)/);

const studio = read("SilaMasterDataStudio.tsx");
assert.match(studio, /<RspHeader/);
assert.match(studio, /cs2-shell rsp-overview/);
assert.match(studio, /rsp-ov-bento/);
assert.match(studio, /rsp-ov-filters/);
assert.match(studio, /rsp-ov-card__actions/);
assert.match(studio, /StudioShell/);

const actionKeys = [
  ...MASTER_DATA_ORGANIZATION_ACTIONS,
  ...MASTER_DATA_PROCUREMENT_ACTIONS,
  ...MASTER_DATA_POLICY_ACTIONS,
].map((action) => action.key);
assert.deepEqual(
  [...actionKeys].sort(),
  Object.keys(MASTER_DATA_ITEM_ACCESS).sort(),
  "every master-data screen must appear once in a studio card",
);

const admin = { manageLocation: false, manageMasterData: false };
assert.equal(canOpenMasterDataItem("silaCompanyCodes", true, admin), true, "admin may open setup screens");
assert.equal(canOpenMasterDataItem("silaCompanyCodes", false, admin), false, "no setup rights, no setup screens");
assert.equal(canOpenMasterDataItem("silaLocations", false, { manageLocation: true, manageMasterData: false }), true);
assert.equal(canOpenMasterDataItem("silaPoImport", false, { manageLocation: true, manageMasterData: false }), false);
assert.equal(canOpenMasterDataItem("silaPoImport", false, { manageLocation: false, manageMasterData: true }), true);
assert.equal(canOpenMasterDataItem("silaMeTracker", true, { manageLocation: true, manageMasterData: true }), false);

console.log("silaMasterDataStudio guards passed");
