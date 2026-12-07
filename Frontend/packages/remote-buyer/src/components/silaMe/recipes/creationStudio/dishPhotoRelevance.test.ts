import assert from "node:assert/strict";
import { isDishPhotoTitleRelevant, scoreDishPhotoTitle } from "./dishPhotoRelevance";

assert.equal(isDishPhotoTitleRelevant("Mango Fish Curry", "File:Fish Mango curry.jpg"), true);
assert.equal(isDishPhotoTitleRelevant("Mango Fish Curry", "File:2025 Image of fish mango curry.jpg"), true);
assert.equal(isDishPhotoTitleRelevant("Mango Fish Curry", "Puttu"), false);
assert.equal(isDishPhotoTitleRelevant("Mango Fish Curry", "Burmese curry"), false);
assert.equal(isDishPhotoTitleRelevant("Mango Fish Curry", "Fish head curry"), false);
assert.equal(isDishPhotoTitleRelevant("Mango Fish Curry", "South Asian pickle"), false);
assert.ok(
  scoreDishPhotoTitle("Mango Fish Curry", "File:Fish Mango curry.jpg") >
    scoreDishPhotoTitle("Mango Fish Curry", "File:Fish curry.jpg"),
);
assert.ok(
  scoreDishPhotoTitle("Mango Fish Curry", "File:Fish Mango curry.jpg") >
    scoreDishPhotoTitle(
      "Mango Fish Curry",
      "File:Steamed Rice with Prawn Mango Curry & Masala Fish Fry.jpg",
    ),
);
assert.equal(isDishPhotoTitleRelevant("Butter Chicken", "Butter chicken"), true);
assert.equal(isDishPhotoTitleRelevant("Butter Chicken", "Chicken curry"), false);

console.log("dishPhotoRelevance.test.ts passed");
