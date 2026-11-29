import assert from "node:assert/strict";
import type { SilaLocation } from "../../../api/silaMe/silaInventoryApi";
import {
  buildLocationTree,
  defaultSelection,
  propertyState,
  rootState,
  selectionSummary,
  selectionToFilter,
  toggleProperty,
  toggleRoot,
} from "./silaLocationTree";

const loc = (id: string, code: string, type: string, propertyId: string, assigned = false): SilaLocation =>
  ({
    id, locationCode: code, locationName: code, locationType: type, propertyId, propertyName: `Hotel ${propertyId}`,
    transferEnabled: true, salesEnabled: true, assigned,
  }) as unknown as SilaLocation;

const data = [
  loc("a1", "A01", "STORE", "A"), loc("a2", "A02", "OUTLET", "A"), loc("a3", "A03", "OUTLET", "A"),
  loc("b1", "B01", "STORE", "B"), loc("b2", "B02", "OUTLET", "B"),
  loc("v1", "V01", "VENUE", "A"),
];
const tree = buildLocationTree(data);

assert.equal(tree.length, 2);
assert.deepEqual(tree[0].leaves.map((l) => l.id), ["a1", "a2", "a3"], "venues are not leaves; stores come first");

// Admin sees everything selected; the whole set sends no narrowing filter.
const all = defaultSelection(tree, data, { canViewAll: true, isAdmin: true });
assert.equal(all.size, 5);
assert.deepEqual(selectionToFilter(tree, all), {});
assert.equal(rootState(tree, all), "all");

// Admin with a single "home" marker still starts on everything.
const homeOnly = data.map((l) => ({ ...l, assigned: l.id === "a1" }));
assert.equal(defaultSelection(tree, homeOnly, { canViewAll: true, isAdmin: true }).size, 5);

// A GM (admin mapped to several locations of one property) starts on his property.
const gm = data.map((l) => ({ ...l, assigned: l.propertyId === "A" && l.locationType !== "VENUE" }));
assert.deepEqual([...defaultSelection(tree, gm, { canViewAll: true, isAdmin: true })].sort(), ["a1", "a2", "a3"]);

// Cost controller and similar roles see all even with a partial mapping.
assert.equal(defaultSelection(tree, gm, { canViewAll: true, isAdmin: false }).size, 5);

// Outlet / store manager: only the assigned location.
const outletUser = data.map((l) => ({ ...l, assigned: l.id === "b2" }));
assert.deepEqual([...defaultSelection(tree, outletUser, { canViewAll: false, isAdmin: false })], ["b2"]);

// Tri-state, toggling and filter compaction.
const pickB = toggleProperty(tree[1], new Set());
assert.equal(propertyState(tree[1], pickB), "all");
assert.equal(propertyState(tree[0], pickB), "none");
assert.equal(rootState(tree, pickB), "some");
assert.deepEqual(selectionToFilter(tree, pickB), { propertyIds: "B", locationIds: undefined });
assert.deepEqual(selectionToFilter(tree, new Set(["a1", "b1", "b2"])), { propertyIds: "B", locationIds: "a1" });
assert.equal(toggleRoot(tree, all).size, 0);
assert.equal(toggleRoot(tree, new Set()).size, 5);
assert.equal(selectionSummary(tree, new Set(["b2"])), "B02 (B02)");
assert.equal(selectionSummary(tree, pickB), "Hotel B · 2 locations");
assert.match(selectionSummary(tree, all), /All properties/);

console.log("silaLocationTree.test.ts: ok");
