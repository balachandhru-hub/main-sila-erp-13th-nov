import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const read = (name: string) => readFileSync(join(here, name), "utf8");

const proto = read("SilaRecipeStudioProto.tsx");
assert.match(proto, /Pass Mode/);
assert.match(proto, /Margin Matrix/);
assert.match(proto, /id: "pass"/);
assert.match(proto, /id: "matrix"/);

const visuals = read("recipeStudioVisuals.tsx");
assert.match(visuals, /"pass"/);
assert.match(visuals, /"matrix"/);

const recipes = read("SilaRecipes.tsx");
assert.match(recipes, /RspPassModeView/);
assert.match(recipes, /RspMarginMatrixView/);
assert.match(recipes, /viewMode === "pass"/);
assert.match(recipes, /viewMode === "matrix"/);

const pass = read("RspPassModeView.tsx");
assert.match(pass, /Live Kitchen Pass/);
assert.match(pass, /Mise-en-Place Checklist/);
assert.match(pass, /getRecipe/);

const matrix = read("RspMarginMatrixView.tsx");
assert.match(matrix, /Menu Engineering Profit Quadrant/);
assert.match(matrix, /lastSaleDate/);
assert.match(matrix, /Gross margin/);

console.log("rspLuxuryViews.test.ts: ok");
