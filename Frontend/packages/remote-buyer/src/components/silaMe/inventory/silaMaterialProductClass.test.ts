/**
 * Guards for the Material Master Product Category / Product Type fields.
 * Run: npx --yes tsx src/components/silaMe/inventory/silaMaterialProductClass.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { productTypeLabel } from "../materials/materialFormat";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

const api = read("../../../api/silaMe/silaInventoryApi.ts");
assert.match(api, /productCategory\?: string \| null/);
assert.match(api, /productType\?: string \| null/);

const inventory = read("SilaMaterialInventory.tsx");
assert.match(inventory, /Product category/);
assert.doesNotMatch(inventory, /filled from FIVE S4/);
assert.match(inventory, /Product type/);
assert.match(inventory, /productTypeLabel\(material\.productType\)/);

const dialog = read("SilaMaterialDialog.tsx");
assert.match(dialog, /sinv-mat-category/);
assert.match(dialog, /productCategory: productCategory\.trim\(\) \|\| null/);

assert.equal(productTypeLabel("0002"), "0002");
assert.equal(productTypeLabel("fert"), "Finished product (FERT)");
assert.equal(productTypeLabel(null), "\u2014");

console.log("silaMaterialProductClass.test.ts: ok");
