/**
 * Guards for Material Master plant / storage location maintenance.
 * Run: npx --yes tsx src/components/silaMe/inventory/silaMaterialLocations.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

const api = read("../../../api/silaMe/silaInventoryApi.ts");
assert.match(api, /materials\/\$\{materialId\}\/locations/);
assert.match(api, /setMaterialLocations/);
assert.match(api, /storageLocations\?: SilaMaterialLocation\[\]/);

const dialog = read("SilaMaterialLocationsDialog.tsx");
assert.match(dialog, /type="checkbox"/);
assert.match(dialog, /Select shown/);
assert.match(dialog, /Plant \$\{plant\}|Plant \{plant\}/);
assert.match(dialog, /setMaterialLocations/);

const inventory = read("SilaMaterialInventory.tsx");
const list = read("SilaMaterialList.tsx");
assert.match(list, /Plant \/ Location/);
assert.match(list, /Plants and storage locations/);
assert.match(inventory, /SilaMaterialLocationsDialog/);
assert.doesNotMatch(inventory, /semicolon separated/);
assert.match(inventory, /className="lic-header"/);
assert.match(list, /lic-ledger/);

console.log("silaMaterialLocations.test.ts: ok");
