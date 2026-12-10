import {
  createRecipeRevision,
  getRecipe,
  updateRecipe,
  type SilaRecipeListItem,
} from "../../../../api/silaMe/silaRecipeApi";
import { canStartRevision, writeFromDetail } from "../recipeWriteModel";

export interface ApplySubRecipeSwapArgs {
  recipeId: string;
  /** Material line being replaced (standard Smart Swap source). */
  originalMaterialId: string;
  replacement: SilaRecipeListItem;
  quantity: number;
  uom: string;
}

/**
 * Replace a material ingredient line with an approved batch / sub-recipe.
 * Uses Recipe Master update (revision when approved) because the swap engine is material→material.
 */
export const applySubRecipeSwap = async (args: ApplySubRecipeSwapArgs): Promise<{ version: number; status: string }> => {
  let detail = await getRecipe(args.recipeId);
  if (canStartRevision(detail.status)) {
    await createRecipeRevision(detail);
    detail = await getRecipe(args.recipeId);
  }
  const write = writeFromDetail(detail);
  let replaced = false;
  write.ingredients = (write.ingredients || []).map((line) => {
    if (!line.materialId || line.materialId.toLowerCase() !== args.originalMaterialId.toLowerCase()) {
      return line;
    }
    replaced = true;
    return {
      materialId: null,
      subRecipeId: args.replacement.id,
      quantity: args.quantity > 0 ? args.quantity : 1,
      uom: args.uom || args.replacement.servingUom || "EA",
    };
  });
  if (!replaced) {
    throw new Error("Could not find that material line on the recipe to replace with a sub-recipe.");
  }
  // Parent recipes that include components should be RECIPE or BATCH (not DIRECT).
  if (write.itemMode === "DIRECT") {
    write.itemMode = "BATCH";
    write.recipeFormat = write.recipeFormat === "DIRECT_ITEM" ? "BATCH_RECIPE" : write.recipeFormat;
  }
  await updateRecipe(args.recipeId, write);
  const refreshed = await getRecipe(args.recipeId);
  return { version: refreshed.version, status: refreshed.status };
};
