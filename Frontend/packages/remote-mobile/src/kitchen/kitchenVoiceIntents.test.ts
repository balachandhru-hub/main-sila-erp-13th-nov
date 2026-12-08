/**
 * Run: npx --yes tsx src/kitchen/kitchenVoiceIntents.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveKitchenVoiceIntent } from "./kitchenVoiceIntents";

const stock = resolveKitchenVoiceIntent("Show chicken stock in my kitchen.");
assert.equal(stock.intent, "SHOW_STOCK");
assert.equal(stock.requiresConfirmation, false);

const request = resolveKitchenVoiceIntent("Request 5 kilos of chicken.");
assert.equal(request.intent, "REQUEST_MATERIAL");
assert.equal(request.requiresConfirmation, true);
assert.equal(request.quantity, 5);
assert.equal(request.materialHint, "Chicken");

const confirm = resolveKitchenVoiceIntent("Confirm chicken stock is zero.");
assert.equal(confirm.intent, "CONFIRM_PHYSICAL_STOCK");
assert.equal(confirm.quantity, 0);
assert.equal(confirm.requiresConfirmation, true);

const waste = resolveKitchenVoiceIntent("Record 0.5 kilo of chicken waste.");
assert.equal(waste.intent, "RECORD_WASTE");
assert.ok((waste.quantity ?? 0) > 0);

const offlineSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "kitchenOfflineQueue.ts"), "utf8");
assert.match(offlineSrc, /PENDING_SYNCHRONIZATION/);
assert.match(offlineSrc, /clientOperationId/);
assert.match(offlineSrc, /CONFLICT/);

console.log("kitchenVoiceIntents.test.ts: OK");
