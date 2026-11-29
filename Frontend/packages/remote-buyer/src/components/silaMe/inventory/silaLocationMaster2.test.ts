/**
 * Guards for Location Master 2.0: tab visibility, hierarchy helpers and the Material Master look.
 * Run: npx --yes tsx src/components/silaMe/inventory/silaLocationMaster2.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { capabilityEnabled, visibleLocationTabs } from "./silaLocationTabs";
import { descendantIds, orderLocationsByHierarchy, readinessLabel, readinessTone } from "./silaLocationFormat";
import type { SilaLocation, SilaLocationCapability } from "../../../api/silaMe/silaInventoryApi";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

const cap = (key: string, enabled: boolean): SilaLocationCapability => ({ key, enabled, source: "DEFAULT", explicit: false });
const ids = (tabs: { id: string }[]) => tabs.map((tab) => tab.id);

// A location that is not saved yet only has the general tab.
assert.deepEqual(ids(visibleLocationTabs("STORE", [], false)), ["general"]);

// A venue holds no stock: no inventory, stock level or Goods Issue tabs.
assert.deepEqual(ids(visibleLocationTabs("VENUE", [cap("INVENTORY", true), cap("GOODS_ISSUE", true)], true)), ["general", "organization", "access"]);

// Stock levels need the inventory capability, Goods Issue needs the Goods Issue capability.
assert.deepEqual(
  ids(visibleLocationTabs("STORE", [cap("INVENTORY", true), cap("GOODS_ISSUE", true)], true)),
  ["general", "organization", "inventory", "stockLevels", "goodsIssue", "access"],
);
assert.deepEqual(
  ids(visibleLocationTabs("OUTLET", [cap("INVENTORY", false), cap("GOODS_ISSUE", false)], true)),
  ["general", "organization", "inventory", "access"],
);
assert.equal(capabilityEnabled([cap("RECIPE", true)], "RECIPE"), true);
assert.equal(capabilityEnabled([cap("RECIPE", false)], "RECIPE"), false);
assert.equal(capabilityEnabled([], "RECIPE"), false);

const location = (id: string, name: string, parent: string | null = null): SilaLocation =>
  ({ id, locationName: name, parentLocationId: parent } as SilaLocation);
const tree = [location("c", "Cold Line", "b"), location("a", "Central Kitchen"), location("b", "Hot Section", "a"), location("z", "Bar")];

assert.deepEqual([...descendantIds("a", tree)].sort(), ["b", "c"]);
assert.deepEqual([...descendantIds("z", tree)], []);
assert.deepEqual(
  orderLocationsByHierarchy(tree).map((row) => `${row.depth}:${row.location.id}`),
  ["0:z", "0:a", "1:b", "2:c"],
);

// A location whose parent is outside the list is a root; a cycle in corrupt data still shows every location.
assert.deepEqual(orderLocationsByHierarchy([location("x", "X", "missing")]).map((row) => row.depth), [0]);
const cycle = [location("p", "P", "q"), location("q", "Q", "p")];
assert.equal(orderLocationsByHierarchy(cycle).length, 2);

assert.equal(readinessLabel("READY"), "Ready");
assert.equal(readinessLabel("ATTENTION"), "Needs attention");
assert.equal(readinessLabel("NOT_READY"), "Not ready");
assert.equal(readinessTone("READY"), "green");
assert.equal(readinessTone("NOT_READY"), "red");

// The list copies the Material Master pattern and stays on the existing stylesheet and protected routes.
const master = read("SilaLocationMaster.tsx");
assert.match(master, /className="lic-header"/);
assert.match(master, /lic-omni lic-card/);
assert.match(master, /lic-mm-filterline/);
assert.match(master, /lic-mm-facets/);
assert.match(master, /lic-mm-pager/);
assert.match(master, /data-testid="location-table"/);
assert.doesNotMatch(master, /className="[^"]*-filters[" ]/);

const detail = read("SilaLocationDetail.tsx");
assert.match(detail, /role="tablist"/);
assert.match(detail, /visibleLocationTabs/);
assert.match(detail, /SilaLocationStockingDialog/);
assert.match(detail, /SilaLocationUsersDialog/);
assert.match(detail, /getLocationCostCenterPreview/);

// Writes keep the existing contract: unsent fields are kept, so the older callers still work.
const api = read("../../../api/silaMe/silaInventoryApi.ts");
assert.match(api, /locations\/configuration/);
assert.match(api, /goods-issue-cost-center/);
assert.match(api, /inheritCapabilities\?: string\[\] \| null/);

console.log("silaLocationMaster2 guards passed");
