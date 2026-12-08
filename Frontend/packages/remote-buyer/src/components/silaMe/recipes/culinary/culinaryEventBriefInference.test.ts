/**
 * Run: npx --yes tsx src/components/silaMe/recipes/culinary/culinaryEventBriefInference.test.ts
 */
import assert from "node:assert/strict";
import {
  inferCulinaryEventBriefFromPrompt,
  resolveEventLocationFromHint,
} from "./culinaryEventBriefInference";

const brief = inferCulinaryEventBriefFromPrompt(
  "Planning for a staff party in JBR for 1000 guests, Continental food.",
);

assert.equal(brief.expectedGuests, 1000);
assert.equal(brief.eventType, "Staff Party");
assert.equal(brief.cuisine, "Continental");
assert.equal(brief.commercialModel, "INTERNAL");
assert.equal(brief.serviceStyle, "BUFFET");
assert.ok(brief.eventName.toLowerCase().includes("jbr") || brief.eventName.toLowerCase().includes("staff"));
assert.ok(brief.missingMandatory.includes("eventDate"), "must not invent event date");
assert.equal(brief.fieldSources.expectedGuests, "CALCULATED DATA");
assert.equal(brief.fieldSources.venueHint, "REQUIRES VERIFICATION");

const withDate = inferCulinaryEventBriefFromPrompt(
  "Staff lunch for 800 people next Monday buffet",
  { now: new Date("2026-03-08T10:00:00Z") }, // Sunday
);
assert.equal(withDate.expectedGuests, 800);
assert.equal(withDate.startDateHint, "2026-03-09");
assert.ok(!withDate.missingMandatory.includes("eventDate"));

const locations = [
  {
    locationId: "loc-1",
    propertyId: "prop-jbr",
    locationCode: "JBR-KIT",
    locationName: "JBR Main Kitchen",
    locationType: "Kitchen",
  },
  {
    locationId: "loc-2",
    propertyId: "prop-dxb",
    locationCode: "DXB-01",
    locationName: "Downtown Kitchen",
    locationType: "Kitchen",
  },
];

const matched = resolveEventLocationFromHint("JBR", locations);
assert.equal(matched?.locationId, "loc-1");

const unmatched = resolveEventLocationFromHint("Atlantis Made Up", locations);
assert.equal(unmatched, null, "must not invent unauthorized locations");

console.log("culinaryEventBriefInference.test.ts: ok");
