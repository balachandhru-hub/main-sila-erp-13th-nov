/**
 * Bounded code-level checks for New Recipe create path (route parse + success id).
 * Run: npx --yes tsx src/components/silaMe/recipes/silaRecipeCreatePath.test.ts
 */
import assert from "node:assert/strict";
import { readSuccessId } from "../../../api/silaMe/readSuccessId";
import {
  isRecipeId,
  isSilaRecipePath,
  parseSilaRecipePath,
  resolveSilaRecipeBackPath,
  silaRecipeCatalogPath,
  silaRecipeEditPath,
  silaRecipeNewPath,
  silaRecipeOverviewPath,
  withSilaRecipeReturnTo,
} from "./silaRecipeRoutes";

const guid = "a1b2c3d4-e5f6-4789-a012-3456789abcde";

assert.equal(parseSilaRecipePath("/sila-recipes").kind, "overview");
assert.equal(parseSilaRecipePath("/sila-recipes/master").kind, "list");
assert.equal(parseSilaRecipePath("/sila-recipes/new").kind, "new");
assert.equal(parseSilaRecipePath("/sila-recipes/NEW").kind, "new");
assert.equal(parseSilaRecipePath("/sila-recipes/new/").kind, "new");
assert.equal(parseSilaRecipePath("/sila-recipes/new?x=1").kind, "new");
assert.deepEqual(parseSilaRecipePath(`/sila-recipes/${guid}`), { kind: "detail", recipeId: guid });
assert.deepEqual(parseSilaRecipePath(`/sila-recipes/${guid}/edit`), { kind: "edit", recipeId: guid });
// "new" must never be treated as a recipe id
assert.equal(isRecipeId("new"), false);
assert.equal(parseSilaRecipePath("/sila-recipes/undefined").kind, "overview");
assert.equal(parseSilaRecipePath("/sila-recipes/not-a-guid").kind, "overview");

assert.equal(silaRecipeNewPath(), "/sila-recipes/new");
assert.equal(silaRecipeEditPath(guid), `/sila-recipes/${guid}/edit`);

assert.equal(readSuccessId({ id: guid }), guid);
assert.equal(readSuccessId({ Id: guid }), guid);
assert.equal(readSuccessId({ id: "  " }), "");
assert.equal(readSuccessId({ statusCode: 200, message: "Success" }), "");
assert.equal(readSuccessId(null), "");
assert.equal(readSuccessId("not-json"), "");

assert.equal(isSilaRecipePath("/sila-recipes/ai-planner"), true);
assert.equal(isSilaRecipePath("/buyer-home"), false);
assert.equal(
  resolveSilaRecipeBackPath("/sila-recipes/new", { from: "/sila-recipes/master" }, silaRecipeCatalogPath()),
  "/sila-recipes/master",
);
assert.equal(
  resolveSilaRecipeBackPath("/sila-recipes/ai-planner", { from: "/buyer-home" }, silaRecipeOverviewPath()),
  silaRecipeOverviewPath(),
);
assert.equal(
  resolveSilaRecipeBackPath("/sila-recipes/ai-planner", null, silaRecipeOverviewPath()),
  silaRecipeOverviewPath(),
);
assert.deepEqual(withSilaRecipeReturnTo("/sila-recipes/master", ""), { from: "/sila-recipes/master" });
assert.deepEqual(
  withSilaRecipeReturnTo("/sila-recipes/ai-planner", "", { from: "/sila-recipes/master" }),
  { from: "/sila-recipes/master" },
);

console.log("silaRecipeCreatePath.test.ts: all assertions passed");
