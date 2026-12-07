/**
 * Guards for the Flexi Filter framework and its Material Master schema.
 * Run: npx --yes tsx src/components/silaMe/inventory/silaFlexiFilter.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  activeFieldCount,
  buildChips,
  compactValues,
  datePresetRange,
  defaultLayout,
  moveField,
  normalizeLayout,
  orderedVisibleFields,
  removeChip,
  sameValues,
  sanitizePreferences,
  togglePinned,
  toggleVisible,
  type FlexiValues,
} from "../flexiFilter/flexiFilterTypes";
import {
  MATERIAL_BUILT_IN_VIEWS,
  MATERIAL_FLEXI_FIELDS,
  MATERIAL_QUICK_FILTERS,
  isQuickFilterOn,
  parseMaterialSmartFilter,
  toMaterialFilters,
  toggleQuickFilter,
} from "./materialFlexiSchema";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");
const defs = MATERIAL_FLEXI_FIELDS;

// Default fields of the spec are visible; the rest is available through Adapt Filters.
const layout = defaultLayout(defs);
assert.deepEqual(
  orderedVisibleFields(defs, layout).map((def) => def.id),
  ["materialGroup", "productCategory", "productType", "companyCode", "plant", "priceStatus"],
);
const moved = moveField(layout, "priceStatus", -1);
assert.equal(moved.order.indexOf("priceStatus"), layout.order.indexOf("priceStatus") - 1);
const shown = toggleVisible(layout, "baseUom");
assert.ok(orderedVisibleFields(defs, shown).some((def) => def.id === "baseUom"));
const pinned = togglePinned(layout, "baseUom");
assert.equal(orderedVisibleFields(defs, pinned)[0].id, "baseUom");
assert.deepEqual(toggleVisible(pinned, "baseUom"), pinned, "a pinned field cannot be hidden");
assert.deepEqual(normalizeLayout(defs, { order: ["gone", "plant"], visible: ["gone", "plant"], pinned: [] }).visible, ["plant"]);
assert.equal(normalizeLayout(defs, { order: ["plant"], visible: [], pinned: [] }).order.length, defs.length);

// Chips: per value up to three, then one summary; removing keeps the other values.
const values: FlexiValues = {
  materialGroup: { op: "in", values: ["01", "02"], labels: { "01": "01 · Beer", "02": "02 · Wine" } },
  plant: { values: ["1", "2", "3", "4", "5", "6", "7", "8"], labels: {} },
  priceStatus: { values: ["APPROVED"] },
  noPlant: { flag: true },
  unitPrice: { min: "5", max: "" },
};
const chips = buildChips(defs, values);
assert.ok(chips.some((chip) => chip.text === "Material Group: 01 · Beer"));
assert.ok(chips.some((chip) => chip.text === "Plant: 8 selected" && chip.summaryValues?.length === 8));
assert.ok(chips.some((chip) => chip.text === "Material Status: Approved"));
assert.ok(chips.some((chip) => chip.text === "Unit Price: ≥ 5"));
const beer = chips.find((chip) => chip.value === "01")!;
assert.deepEqual(removeChip(values, beer).materialGroup?.values, ["02"]);
assert.equal(removeChip({ priceStatus: values.priceStatus }, chips.find((chip) => chip.fieldId === "priceStatus")!).priceStatus, undefined);
const plantChip = chips.find((chip) => chip.fieldId === "plant")!;
assert.equal(removeChip(values, plantChip, "3").plant?.values?.length, 7);
assert.equal(activeFieldCount(defs, values), 5);
assert.deepEqual(compactValues(defs, { plant: { values: [] }, noPlant: { flag: false } }), {});
assert.ok(sameValues(defs, { plant: { values: ["2", "1"] } }, { plant: { values: ["1", "2"], labels: { 1: "x" } } }));

// Server filter: OR inside a field, exclude as a list, validated operators.
const filters = toMaterialFilters(
  {
    materialGroup: { op: "notIn", values: ["01", "02"] },
    plant: { op: "in", values: ["1051"] },
    priceStatus: { values: ["PENDING_APPROVAL"] },
    description: { op: "startsWith", text: " Gin " },
    unitPrice: { min: "1", max: "9" },
    createdDate: { op: "custom", from: "2026-01-01", to: "2026-02-01" },
    inventoryOnly: { flag: true },
    noPlant: { flag: true },
  },
  " vodka ",
);
assert.equal(filters.materialGroup, "01,02");
assert.equal(filters.exclude, "materialGroup");
assert.equal(filters.plant, "1051");
assert.equal(filters.priceStatus, "PENDING_APPROVAL");
assert.equal(filters.description, "Gin");
assert.equal(filters.descriptionOp, "startsWith");
assert.equal(filters.minPrice, "1");
assert.equal(filters.createdFrom, "2026-01-01");
assert.equal(filters.search, "vodka");
assert.equal(filters.inventoryOnly, true);
assert.equal(filters.noPlant, true);
assert.equal(toMaterialFilters({ materialCode: { op: "isEmpty" } }, "").materialCodeOp, "isEmpty");
assert.equal(toMaterialFilters({}, "").materialCode, undefined);

// Dates and quick filters.
assert.deepEqual(datePresetRange("last7", new Date(2026, 11, 10)), { from: "2026-12-04", to: "2026-12-10" });
assert.deepEqual(datePresetRange("today", new Date(2026, 0, 5)), { from: "2026-01-05", to: "2026-01-05" });
const quick = MATERIAL_QUICK_FILTERS.find((entry) => entry.id === "missing-plant")!;
assert.equal(isQuickFilterOn(quick, {}), false);
assert.equal(isQuickFilterOn(quick, toggleQuickFilter(quick, {})), true);
assert.deepEqual(toggleQuickFilter(quick, toggleQuickFilter(quick, {})), {});
assert.ok(MATERIAL_BUILT_IN_VIEWS.every((view) => view.builtIn && view.id.startsWith("builtin:")));

// Preferences from the server are made safe.
const prefs = sanitizePreferences(defs, {
  layout: { order: ["plant", "nope"], visible: ["plant", "nope"], pinned: [] },
  views: [{ id: "a", name: "Mine", values: { plant: { values: ["1"] }, nope: { values: ["x"] } } }, { id: 5 }, null],
  defaultViewId: "a",
});
assert.deepEqual(prefs.layout?.visible, ["plant"]);
assert.equal(prefs.views.length, 1);
assert.deepEqual(Object.keys(prefs.views[0].values), ["plant"]);
assert.equal(sanitizePreferences(defs, "oops").views.length, 0);

// Smart Filter: structured values only for supported fields, review notes for the rest.
const lookups: string[] = [];
const smart = await parseMaterialSmartFilter(
  "approved inventory items without a plant, company code 1000, plant 1051 and 1060, price above 20, created last 30 days, with images, whisky",
  async (field, search) => {
    lookups.push(`${field}:${search}`);
    return field === "productCategory" && search === "whisky" ? [{ value: "WH", description: "Whisky", count: 3 }] : [];
  },
  new Date(2026, 11, 10),
);
assert.equal(smart.values.priceStatus?.values?.[0], "APPROVED");
assert.equal(smart.values.inventoryOnly?.flag, true);
assert.equal(smart.values.noPlant?.flag, true);
assert.deepEqual(smart.values.plant?.values, ["1051", "1060"]);
assert.deepEqual(smart.values.companyCode?.values, ["1000"]);
assert.equal(smart.values.unitPrice?.min, "20");
assert.equal(smart.values.createdDate?.op, "last30");
assert.deepEqual(smart.values.productCategory?.values, ["WH"]);
assert.ok(smart.notes.some((note) => /Image availability/.test(note)));
assert.ok(lookups.every((entry) => /^(materialGroup|productCategory|productType):/.test(entry)), "only master data lookups are searched");
const none = await parseMaterialSmartFilter("gibberishword", async () => []);
assert.deepEqual(none.values, {});
assert.ok(none.notes.length > 0);

// Source guards.
const inventory = read("SilaMaterialInventory.tsx");
assert.match(inventory, /Flexi Filter/);
assert.doesNotMatch(inventory, /Advanced filters/);
assert.match(inventory, /aria-expanded=\{panelOpen\}/);
assert.match(inventory, /useState\(false\)/);
assert.match(inventory, /Export|SilaMaterialExcelPanel/);
assert.match(inventory, /No materials match the selected filters\./);
assert.match(inventory, /Clear Filters/);
assert.match(inventory, /Modify Filters/);
assert.match(inventory, /setPage\(0\)/);
const panel = read("../flexiFilter/SilaFlexiFilter.tsx");
for (const text of ["Adapt Filters", "Save View", "Reset", "Cancel", "Apply Filters"]) assert.ok(panel.includes(text), `panel has ${text}`);
const select = read("../flexiFilter/FlexiMultiSelect.tsx");
assert.match(select, /createPortal/);
assert.match(select, /Select all matching/);
assert.match(select, /Clear selection/);
assert.match(select, /AbortController/);
assert.match(select, /Escape/);
assert.match(select, /mousedown/);
const excel = read("../materials/SilaMaterialExcelPanel.tsx");
assert.match(excel, /Export Filtered Results/);
assert.match(excel, /Export All Authorized Materials/);
const api = read("../../../api/silaMe/silaInventoryApi.ts");
assert.match(api, /materials\/lookup/);
assert.match(api, /materials\/count/);

console.log("silaFlexiFilter.test.ts: ok");
