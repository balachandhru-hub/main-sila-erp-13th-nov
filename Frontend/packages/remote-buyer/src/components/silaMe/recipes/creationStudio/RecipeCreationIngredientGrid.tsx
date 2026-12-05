import React from "react";
import { Copy, MoreHorizontal, Pencil, Replace, Trash2 } from "lucide-react";
import type { CulinaryIngredientLine } from "../../../../api/silaMe/silaCulinaryRecipesApi";
import type { SilaCulinaryMaterialMappingLine } from "../../../../api/silaMe/silaCulinaryMaterialsApi";

export type MappingUiStatus = "matched" | "review" | "missing" | "stock";

export function mapIngredientStatus(
  ingredient: CulinaryIngredientLine,
  line?: SilaCulinaryMaterialMappingLine,
): { status: MappingUiStatus; label: string } {
  if (line?.materialCode || /CONFIRMED|MAPPED/i.test(ingredient.material_mapping_status || "")) {
    if (line && (line.stockStatus === "SHORTAGE" || line.stockStatus === "LOW" || (line.indicativeShortage ?? 0) > 0)) {
      return { status: "stock", label: "Low stock" };
    }
    return { status: "matched", label: line?.materialCode ? `Matched · ${line.materialCode}` : "Matched" };
  }
  if (line?.candidates?.length) {
    return { status: "review", label: "Multiple matches" };
  }
  if (line?.missingClassification === "MISSING_MATERIAL" || /MISSING|PENDING/i.test(ingredient.material_mapping_status || "")) {
    return { status: "missing", label: "No material found" };
  }
  return { status: "review", label: "Review required" };
}

const humanize = (value: string) => {
  const key = (value || "").toUpperCase();
  if (key === "AI_GENERATED" || key === "AI_SUGGESTED") return "AI Suggested";
  if (key === "LINEAR") return "Proportional Scaling";
  if (key === "EDIBLE") return "Edible Quantity";
  if (key === "RAW") return "Raw Quantity";
  return value || "—";
};

interface RecipeCreationIngredientGridProps {
  ingredients: CulinaryIngredientLine[];
  lineByTempRef: Map<string, SilaCulinaryMaterialMappingLine>;
  currency: string;
  onChange: (index: number, patch: Partial<CulinaryIngredientLine>) => void;
  onRemove: (index: number) => void;
  onDuplicate: (index: number) => void;
  onOpenDetails: (index: number) => void;
  onCreateMaterial: (index: number) => void;
  onCreatePo: (line: SilaCulinaryMaterialMappingLine) => void;
  onSearchMaterial?: (index: number) => void;
}

const RecipeCreationIngredientGrid: React.FC<RecipeCreationIngredientGridProps> = ({
  ingredients,
  lineByTempRef,
  currency,
  onChange,
  onRemove,
  onDuplicate,
  onOpenDetails,
  onCreateMaterial,
  onCreatePo,
}) => {
  if (!ingredients.length) {
    return <div className="rcs-empty">No ingredients yet. Add a line or ask Culinary Intelligence to suggest ingredients.</div>;
  }

  return (
    <div className="rcs-grid-wrap" data-testid="recipe-creation-ingredient-grid">
      <table className="rcs-grid">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Ingredient</th>
            <th scope="col">Mapped Material</th>
            <th scope="col">Qty</th>
            <th scope="col">UOM</th>
            <th scope="col">Yield %</th>
            <th scope="col">Stock</th>
            <th scope="col">Ext. Cost</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {ingredients.map((ing, index) => {
            const mapping = lineByTempRef.get(ing.temp_ref);
            const status = mapIngredientStatus(ing, mapping);
            const stock =
              mapping?.availableStock != null
                ? `${mapping.availableStock} ${mapping.stockUom || mapping.recipeUom || ""}`
                : "—";
            const extCost =
              mapping?.extendedLineCost != null
                ? `${mapping.extendedLineCost.toFixed(2)} ${mapping.currency || currency}`
                : "—";
            return (
              <tr key={`${ing.temp_ref}-${index}`}>
                <td className="rcs-grid__num">{index + 1}</td>
                <td className="rcs-grid__ingredient">
                  <input
                    value={ing.description}
                    aria-label={`Ingredient ${index + 1}`}
                    onChange={(e) => onChange(index, { description: e.target.value })}
                  />
                  <small>
                    {ing.temp_ref} · {humanize(ing.quantity_basis)} · {humanize(ing.scaling_method)}
                  </small>
                </td>
                <td>
                  <div style={{ display: "grid", gap: 6 }}>
                    <span className={`rcs-status rcs-status--${status.status}`}>{status.label}</span>
                    <span style={{ fontSize: 12, color: "#5b6b7c" }}>
                      {mapping?.materialDescription || mapping?.materialCode || "Not mapped"}
                    </span>
                    {status.status === "missing" ? (
                      <button type="button" className="rcs-secondary" style={{ minHeight: "1.8rem", fontSize: "0.72rem" }} onClick={() => onCreateMaterial(index)}>
                        Request New Material
                      </button>
                    ) : null}
                    {status.status === "stock" && mapping ? (
                      <button type="button" className="rcs-secondary" style={{ minHeight: "1.8rem", fontSize: "0.72rem" }} onClick={() => onCreatePo(mapping)}>
                        Create PO
                      </button>
                    ) : null}
                  </div>
                </td>
                <td style={{ width: 96 }}>
                  <input
                    type="number"
                    min={0.0001}
                    step="0.001"
                    value={ing.quantity}
                    aria-label={`Quantity for ${ing.description}`}
                    onChange={(e) =>
                      onChange(index, { quantity: Math.max(0.0001, Number(e.target.value) || 0.001) })
                    }
                  />
                </td>
                <td style={{ width: 88 }}>
                  <input
                    value={ing.recipe_uom}
                    aria-label={`UOM for ${ing.description}`}
                    onChange={(e) => onChange(index, { recipe_uom: e.target.value.toUpperCase() })}
                  />
                </td>
                <td style={{ width: 88 }}>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={ing.yield_percent}
                    aria-label={`Yield for ${ing.description}`}
                    onChange={(e) =>
                      onChange(index, {
                        yield_percent: Math.min(100, Math.max(1, Number(e.target.value) || 100)),
                        yield_source: "CHEF_CONFIRMED",
                      })
                    }
                  />
                </td>
                <td style={{ fontVariantNumeric: "tabular-nums", fontSize: 13 }}>{stock}</td>
                <td style={{ fontVariantNumeric: "tabular-nums", fontSize: 13 }}>{extCost}</td>
                <td>
                  <div className="rcs-row-actions">
                    <button type="button" className="rcs-icon-btn" title="Edit details" onClick={() => onOpenDetails(index)}>
                      <Pencil size={14} />
                    </button>
                    <button type="button" className="rcs-icon-btn" title="Duplicate" onClick={() => onDuplicate(index)}>
                      <Copy size={14} />
                    </button>
                    <button type="button" className="rcs-icon-btn" title="More details" onClick={() => onOpenDetails(index)}>
                      <MoreHorizontal size={14} />
                    </button>
                    <button type="button" className="rcs-icon-btn" title="Remove" onClick={() => onRemove(index)}>
                      <Trash2 size={14} />
                    </button>
                    <span className="rcs-icon-btn" title="Swap via Smart Ingredient Swap" aria-hidden>
                      <Replace size={14} />
                    </span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default RecipeCreationIngredientGrid;
