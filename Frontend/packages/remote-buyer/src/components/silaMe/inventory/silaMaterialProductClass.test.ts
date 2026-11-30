/**
 * Guards for the Material Master Product Category / Product Type fields.
 * Run: npx --yes tsx src/components/silaMe/inventory/silaMaterialProductClass.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { productTypeLabel } from "../materials/materialFormat";
import { codeWithDescription } from "./silaMaterialLabel";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

const api = read("../../../api/silaMe/silaInventoryApi.ts");
assert.match(api, /productCategory\?: string \| null/);
assert.match(api, /productType\?: string \| null/);

const inventory = read("SilaMaterialInventory.tsx");
const list = read("SilaMaterialList.tsx");
const advanced = read("SilaMaterialAdvancedFilters.tsx");
assert.match(advanced, /Product category/);
assert.doesNotMatch(inventory, /filled from FIVE S4/);
assert.match(advanced, /Product type/);
assert.match(inventory, /Advanced filters/);
assert.match(advanced, /Material group/);
assert.match(list, /productTypeLabel\(material\.productType\)/);
assert.match(list, /codeWithDescription\(material\.materialGroup, material\.materialGroupDescription\)/);
assert.match(list, /codeWithDescription\(material\.productCategory, material\.productCategoryDescription\)/);
assert.match(api, /productTypeDescription\?: string \| null/);
assert.match(api, /materialGroupDescription\?: string \| null/);
assert.match(api, /productCategoryDescription\?: string \| null/);

const dialog = read("SilaMaterialDialog.tsx");
assert.match(dialog, /sinv-mat-category/);
assert.match(dialog, /sinv-mat-category-desc/);
assert.match(dialog, /sinv-mat-product-type-desc/);
assert.match(dialog, /sinv-mat-group-desc/);
assert.match(dialog, /productTypeDescription: productTypeDescription\.trim\(\) \|\| null/);
assert.match(dialog, /productCategory: productCategory\.trim\(\) \|\| null/);

assert.equal(codeWithDescription("0203", "Spirits"), "0203 \u00b7 Spirits");
assert.equal(codeWithDescription("0203", "0203"), "0203");
assert.equal(codeWithDescription("0203", null), "0203");
assert.equal(codeWithDescription(null, "Spirits"), "Spirits");
assert.equal(codeWithDescription(null, null), "\u2014");

assert.equal(productTypeLabel("0002"), "0002");
assert.equal(productTypeLabel("fert"), "Finished product (FERT)");
assert.equal(productTypeLabel(null), "\u2014");

console.log("silaMaterialProductClass.test.ts: ok");
