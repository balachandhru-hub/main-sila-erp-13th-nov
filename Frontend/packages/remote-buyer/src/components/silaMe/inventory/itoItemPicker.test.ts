/**
 * Guards for the ITO product picker.
 * Run: npx --yes tsx src/components/silaMe/inventory/itoItemPicker.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildPickList, matchesTerm, type ItoPickItem } from "./itoItemPicker";

const item = (code: string, description: string, available: number | null, barcode: string | null = null): ItoPickItem => ({
  materialId: code,
  code,
  description,
  uom: "KG",
  available,
  barcode,
});

const loaded = [item("RM100", "Basmati Rice", 40), item("RM200", "Rice Flour", 5), item("RM300", "Olive Oil", 0), item("RM400", "Sugar", 12, "8901234")];

assert.ok(matchesTerm(loaded[0], "rice basmati"));
assert.ok(!matchesTerm(loaded[0], "oil"));
assert.ok(matchesTerm(loaded[3], "8901234"));

assert.deepEqual(buildPickList(loaded, [], "", "send").map((i) => i.code), ["RM100", "RM400", "RM200"], "send hides zero stock, most stock first");
assert.deepEqual(buildPickList(loaded, [], "", "request").map((i) => i.code).includes("RM300"), true, "request offers zero-stock items");
assert.equal(buildPickList(loaded, [], "rm2", "send")[0].code, "RM200", "code prefix ranks first");
assert.equal(buildPickList(loaded, [item("RM100", "Basmati Rice", 40), item("RM900", "Rice Bran", 3)], "rice", "send").length, 3, "remote hits merge without duplicates");

const dir = dirname(fileURLToPath(import.meta.url));
const modal = readFileSync(join(dir, "SilaItoModal.tsx"), "utf8");
assert.match(modal, /SilaItoItemPicker/);
assert.doesNotMatch(modal, /Choose from the loaded items/);
console.log("itoItemPicker tests passed");
