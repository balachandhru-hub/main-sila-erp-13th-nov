/**
 * Run: npx --yes tsx src/components/silaMe/inventory/silaMoneyFormat.test.ts
 */
import assert from "node:assert/strict";
import { compactMoney, exactMoney } from "./silaMoneyFormat";

assert.equal(compactMoney(18457904380, "AED"), "AED 18.46B");
assert.equal(exactMoney(18457904380, "AED"), "AED 18,457,904,380");
assert.equal(compactMoney(244938990, "AED"), "AED 244.94M");
assert.equal(compactMoney(48250, "AED"), "AED 48.25K");
assert.equal(compactMoney(950, "AED"), "AED 950");
assert.equal(compactMoney(0), "0");
assert.equal(compactMoney(-1500000, "AED"), "-AED 1.50M");
assert.equal(exactMoney(1234.6), "1,235");

console.log("silaMoneyFormat.test.ts: ok");
