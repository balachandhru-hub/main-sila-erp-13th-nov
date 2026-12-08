/**
 * Run: npx --yes tsx src/components/silaMe/recipes/culinary/culinaryRecurringOccurrence.test.ts
 */
import assert from "node:assert/strict";
import {
  buildOccurrenceIdempotencyKey,
  generateRecurringOccurrences,
  type RecurringPlanDraft,
} from "./culinaryRecurringOccurrence";

const plan: RecurringPlanDraft = {
  planCode: "STAFF-LUNCH",
  planName: "Daily Staff Lunch",
  mealPeriod: "Lunch",
  eventType: "Staff Lunch",
  serviceStyle: "BUFFET",
  frequency: "SELECTED_WEEKDAYS",
  weekdays: [1, 2, 3, 4, 5], // Mon-Fri
  startDate: "2026-03-01",
  endDate: null,
  serviceStartTime: "12:00",
  serviceEndTime: "14:00",
  defaultGuests: 800,
  productionBufferPercent: 5,
  guestVarianceTolerancePercent: 10,
  planningHorizonDays: 7,
  currency: "AED",
};

// Sunday 2026-03-08 → next 7 days should include Mon-Fri only (5 occurrences)
const keys = generateRecurringOccurrences(plan, { today: new Date("2026-03-08T10:00:00Z") });
assert.equal(keys.length, 5);
assert.equal(keys[0].occurrenceDate, "2026-03-09");
assert.equal(keys[4].occurrenceDate, "2026-03-13");
assert.equal(
  keys[0].idempotencyKey,
  buildOccurrenceIdempotencyKey("STAFF-LUNCH", "2026-03-09", "Lunch"),
);

const again = generateRecurringOccurrences(plan, { today: new Date("2026-03-08T10:00:00Z") });
assert.deepEqual(
  again.map((k) => k.idempotencyKey),
  keys.map((k) => k.idempotencyKey),
  "idempotent keys must be stable across scheduler retries",
);

console.log("culinaryRecurringOccurrence.test.ts: ok");
