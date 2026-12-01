import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)));
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

const api = readFileSync(join(root, "../../../api/silaMe/silaRecipeApi.ts"), "utf8");
const recipes = read("SilaRecipes.tsx");
const detail = read("SilaRecipeDetailView.tsx");
const catalog = read("SilaRecipeCatalogGrid.tsx");
const proto = read("SilaRecipeStudioProto.tsx");
const backendRoot = join(root, "../../../../../../../Backend/src/Modules/Buyer");
const controller = readFileSync(join(backendRoot, "Buyer.API/Controller/SilaRecipeController.cs"), "utf8");
const handler = readFileSync(
  join(backendRoot, "Buyer.Application/Features/Commands/CloneSilaRecipe/CloneSilaRecipeCommandHandler.cs"),
  "utf8",
);

assert.match(api, /cloneRecipe/);
assert.match(api, /copyRecipe/);
assert.match(api, /\/recipes\/\$\{recipeId\}\/clone/);
assert.match(api, /\/recipes\/\$\{recipeId\}\/copy/);
assert.match(recipes, /duplicateRecipe\(row, "CLONE"\)/);
assert.match(recipes, /duplicateRecipe\(row, "COPY"\)/);
assert.match(detail, /recipe-detail-clone/);
assert.match(detail, /recipe-detail-copy/);
assert.match(catalog, /Clone Recipe/);
assert.match(catalog, /Copy Recipe/);
assert.match(proto, /recipe-card-clone/);
assert.match(proto, /recipe-card-copy/);
assert.match(controller, /recipes\/\{recipeId\}\/clone/);
assert.match(controller, /recipes\/\{recipeId\}\/copy/);
assert.match(handler, /MODE_CLONE/);
assert.match(handler, /MODE_COPY/);
assert.match(handler, /PosCode = null/);

console.log("silaRecipeCloneCopy.test.ts: ok");
