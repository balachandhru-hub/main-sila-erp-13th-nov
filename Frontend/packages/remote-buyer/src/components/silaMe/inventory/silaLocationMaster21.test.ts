/**
 * Guards for Location Master 2.1: origin tracking, defaults that never overwrite manual values, template filtering,
 * the organization tree and the list filters.
 * Run: npx --yes tsx src/components/silaMe/inventory/silaLocationMaster21.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  EMPTY_GUID,
  applyOrganizationDefaults,
  canApplyDefault,
  contactDetailsOf,
  effectiveOrigin,
  findTemplate,
  legacyTemplateCode,
  locationToWrite,
  markManual,
  normalizeOrigins,
  operationalTemplates,
  slugCode,
  templatesForChange,
  userPayload,
} from "./silaOrganizationModel";
import { buildOrganizationTree, emptyLocationFilters, matchesLocationFilters } from "./silaOrganizationTree";
import type { SilaLocationTypeTemplate, SilaPlant } from "../../../api/silaMe/silaOrganizationApi";
import type { SilaLocation } from "../../../api/silaMe/silaInventoryApi";
import type { Property } from "../../../api/propertyApi";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

const tpl = (code: string, baseType: string, isActive = true): SilaLocationTypeTemplate => ({
  code, name: code, baseType, parentType: "PROPERTY", defaultCategory: code, defaultBusinessUnit: code, capabilities: [], features: [],
  storageLocation: "OPTIONAL", sortOrder: 1, isActive, isCustomized: false,
});
const templates = [tpl("PROPERTY", "PROPERTY"), tpl("MAIN_STORE", "STORE"), tpl("KITCHEN", "STORE"), tpl("OLD_STORE", "STORE", false), tpl("BAR", "OUTLET")];

// A property is not an operational location; inactive templates are not offered for a new location.
assert.deepEqual(operationalTemplates(templates).map((row) => row.code), ["MAIN_STORE", "KITCHEN", "BAR"]);
// A saved location changes within its base type only, and keeps its own template even when inactive.
assert.deepEqual(templatesForChange(templates, "OLD_STORE", "STORE").map((row) => row.code), ["MAIN_STORE", "KITCHEN", "OLD_STORE"]);
assert.equal(findTemplate(templates, "BAR")?.baseType, "OUTLET");
assert.equal(findTemplate(templates, null), null);
assert.equal(legacyTemplateCode("VENUE"), null);
assert.equal(legacyTemplateCode("OUTLET"), "OUTLET");
assert.equal(legacyTemplateCode("STORE", "BEVERAGE"), "BEVERAGE_STORE");

// Origins: a value without an origin counts as manual; only defaulted or inherited values can be replaced.
assert.deepEqual(normalizeOrigins({ a: "DEFAULT", b: "MANUAL", c: "bogus" }), { a: "DEFAULT", b: "MANUAL" });
assert.equal(effectiveOrigin({}, "locationCategory", "Dry Store"), "MANUAL");
assert.equal(effectiveOrigin({}, "locationCategory", ""), null);
assert.equal(canApplyDefault({}, "x", ""), true);
assert.equal(canApplyDefault({}, "x", "typed"), false);
assert.equal(canApplyDefault({ x: "DEFAULT" }, "x", "old default"), true);
assert.equal(canApplyDefault({ x: "MANUAL" }, "x", "typed"), false);
assert.deepEqual(markManual({}, "x", "v"), { x: "MANUAL" });
assert.deepEqual(markManual({ x: "MANUAL" }, "x", " "), {});

// Defaults fill empty and defaulted fields and never replace a manual value.
const defaults = {
  category: { value: "Kitchen", origin: "DEFAULT" },
  businessUnit: { value: "Kitchen", origin: "DEFAULT" },
  timeZone: { value: "Asia/Dubai", origin: "INHERITED" },
  address: { value: "1050 / FH10 / Kitchen", origin: "DEFAULT" },
  description: { value: "Kitchen of FH10", origin: "DEFAULT" },
};
const applied = applyOrganizationDefaults(
  { locationCategory: "Bar Special", businessUnit: "", timeZone: "", address: "old", description: "", fieldOrigins: { address: "DEFAULT", locationCategory: "MANUAL" } as Record<string, string> },
  defaults,
);
assert.equal(applied.locationCategory, "Bar Special", "a manual category is kept");
assert.equal(applied.businessUnit, "Kitchen");
assert.equal(applied.timeZone, "Asia/Dubai");
assert.equal(applied.address, "1050 / FH10 / Kitchen", "a defaulted address is regenerated");
assert.deepEqual(applied.fieldOrigins, { address: "DEFAULT", locationCategory: "MANUAL", businessUnit: "DEFAULT", timeZone: "INHERITED", description: "DEFAULT" });
// A saved value without an origin is the user's: it is not replaced.
assert.equal(applyOrganizationDefaults({ locationCategory: "Legacy", fieldOrigins: {} }, defaults).locationCategory, "Legacy");

// User payload: a cleared user is sent as the empty id so the server clears it, an untouched empty one as null.
assert.deepEqual(userPayload({ userId: "u1", userType: "CLOUD" }, null), { id: "u1", type: "CLOUD" });
assert.deepEqual(userPayload(null, "u1"), { id: EMPTY_GUID, type: null });
assert.deepEqual(userPayload(null, null), { id: null, type: null });
assert.equal(contactDetailsOf({ email: "a@b.c", mobileNumber: "", telephoneNumber: null }), "a@b.c");
assert.equal(contactDetailsOf(null), "");
assert.equal(slugCode(" Fine Dining & Bar "), "FINE_DINING_BAR");

const location = (id: string, over: Partial<SilaLocation>): SilaLocation => ({
  id, locationCode: id, locationName: id, locationType: "STORE", propertyId: "p1", propertyName: "Hotel", transferEnabled: true, salesEnabled: false, ...over,
});
const moved = locationToWrite(location("L1", { parentLocationId: "x", outletId: "o" }), "p2");
assert.equal(moved.propertyId, "p2");
assert.equal(moved.parentLocationId, null);
assert.equal(moved.outletId, null);

// Organization tree: company code, plant, property, locations; a plant without a property still shows.
const plants = [{ id: "pl1", companyCodeId: "c1", companyCode: "1050", plantCode: "1050", plantName: "Main", status: "ACTIVE" }, { id: "pl2", companyCodeId: "c1", companyCode: "1050", plantCode: "1060", plantName: "Second", status: "ACTIVE" }] as SilaPlant[];
const properties = [{ id: "p1", companyCode: "1050", plantCode: "1050", propertyName: "Hotel", plantId: "pl1" }] as Property[];
const tree = buildOrganizationTree(plants, properties, [location("L1", {}), location("L2", { parentLocationId: "L1" })]);
assert.equal(tree.length, 1);
assert.deepEqual(tree[0].plants.map((row) => row.plantCode), ["1050", "1060"]);
assert.equal(tree[0].plants[0].properties[0].rows.length, 2);
assert.equal(tree[0].plants[0].properties[0].rows[1].depth, 1);
assert.equal(tree[0].plants[1].properties.length, 0);

// List filters.
const row = location("L1", { companyCode: "1050", plantCode: "1050", locationTypeCode: "KITCHEN", locationCategory: "Kitchen", businessUnit: "F&B", managerUserId: "u1" });
const filters = (over: Partial<typeof emptyLocationFilters>) => ({ ...emptyLocationFilters, ...over });
assert.equal(matchesLocationFilters(row, filters({}), undefined, undefined), true);
assert.equal(matchesLocationFilters(row, filters({ companyCode: "1060" }), undefined, undefined), false);
assert.equal(matchesLocationFilters(row, filters({ typeCode: "KITCHEN", category: "Kitchen", businessUnit: "F&B", managerUserId: "u1" }), undefined, undefined), true);
assert.equal(matchesLocationFilters(row, filters({ capability: "RECEIVING" }), new Set(["INVENTORY"]), undefined), false);
assert.equal(matchesLocationFilters(row, filters({ capability: "INVENTORY" }), new Set(["INVENTORY"]), undefined), true);
assert.equal(matchesLocationFilters(row, filters({ term: "alice" }), undefined, "Alice Ng"), true);
assert.equal(matchesLocationFilters(location("L9", { locationType: "STORE" }), filters({ typeCode: "STORE" }), undefined, undefined), true, "a legacy location filters by its base type");

// The screens keep the Material Master look and the LM 2.0 tabs.
const detail = read("SilaLocationDetail.tsx");
assert.ok(detail.includes("lic-lm-panel") && detail.includes("visibleLocationTabs"));
assert.ok(detail.includes("+ Add New Category") && detail.includes("Same as Location Manager") && detail.includes("Regenerate"));
assert.ok(!detail.includes("SILA_LOCATION_TYPES"), "location types come from the API templates, not a hardcoded list");
const master = read("SilaLocationMaster.tsx");
assert.ok(master.includes('"org"') && master.includes("New property"));
assert.ok(!master.includes("READINESS_CHIPS") && !master.includes("sinv-loc-readiness-label"), "readiness is shown as a column, not a filter");
assert.ok(master.includes("lic-mm-filteractions") && master.includes("lic-mm-facets"));
const css = read("SilaInventoryCommandCenter.css");
assert.ok(!/\.lic-lm[\w-]*-filters\b/.test(css), "class names ending in -filters are forced to flex by SilaProtoSkin.css");
assert.ok(read("../receiving/SilaCompanyCodeForm.tsx").includes("SilaPlantsPanel"));

console.log("silaLocationMaster21 guards passed");
