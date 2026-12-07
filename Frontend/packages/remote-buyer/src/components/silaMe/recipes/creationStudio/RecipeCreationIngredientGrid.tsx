import React, { useMemo, useState } from "react";
import { MoreHorizontal, Pencil, Replace, Search } from "lucide-react";
import type { CulinaryIngredientLine } from "../../../../api/silaMe/silaCulinaryRecipesApi";
import type { SilaCulinaryMaterialMappingLine } from "../../../../api/silaMe/silaCulinaryMaterialsApi";
import { resolveMappingUi, type MappingUiStatus } from "./recipeCreationLabels";

export type { MappingUiStatus };

export function mapIngredientStatus(
  ingredient: CulinaryIngredientLine,
  line?: SilaCulinaryMaterialMappingLine,
): { status: MappingUiStatus; label: string } {
  const ui = resolveMappingUi({
    materialCode: line?.materialCode ?? ingredient.material_reference,
    materialDescription: line?.materialDescription,
    mappingStatus: line?.mappingStatus || ingredient.material_mapping_status,
    missingClassification: line?.missingClassification,
    stockStatus: line?.stockStatus,
    indicativeShortage: line?.indicativeShortage,
    availableStock: line?.availableStock,
    priceStatus: line?.priceStatus,
    unitPrice: line?.unitPrice,
    uomCompatible: line?.uomCompatible,
    candidatesCount: line?.candidates?.length ?? 0,
  });
  return { status: ui.status, label: ui.label };
}

interface RecipeCreationIngredientGridProps {
  ingredients: CulinaryIngredientLine[];
  lineByTempRef: Map<string, SilaCulinaryMaterialMappingLine>;
  currency: string;
  pageSize?: number;
  onChange: (index: number, patch: Partial<CulinaryIngredientLine>) => void;
  onRemove: (index: number) => void;
  onDuplicate: (index: number) => void;
  onOpenDetails: (index: number) => void;
  onFindMaterial: (index: number) => void;
  onCreateMaterial: (index: number) => void;
  onCreatePo: (line: SilaCulinaryMaterialMappingLine) => void;
  onSwap?: (index: number) => void;
  onRegenerate?: (index: number) => void;
}

const RecipeCreationIngredientGrid: React.FC<RecipeCreationIngredientGridProps> = ({
  ingredients,
  lineByTempRef,
  currency,
  pageSize = 40,
  onChange,
  onRemove,
  onDuplicate,
  onOpenDetails,
  onFindMaterial,
  onCreateMaterial,
  onCreatePo,
  onSwap,
  onRegenerate,
}) => {
  const [page, setPage] = useState(0);
  const [menuIndex, setMenuIndex] = useState<number | null>(null);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const totalPages = Math.max(1, Math.ceil(ingredients.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = useMemo(() => {
    const start = safePage * pageSize;
    return ingredients.slice(start, start + pageSize).map((ing, offset) => ({
      ing,
      index: start + offset,
    }));
  }, [ingredients, pageSize, safePage]);

  if (!ingredients.length) {
    return (
      <div className="rcs-empty">
        No ingredients yet. Add a line or ask Culinary Intelligence to suggest ingredients.
      </div>
    );
  }

  return (
    <div className="rcs-grid-wrap" data-testid="recipe-creation-ingredient-grid">
      <table className="rcs-grid">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Ingredient / Mapped Material</th>
            <th scope="col">Quantity</th>
            <th scope="col">UOM</th>
            <th scope="col">Yield %</th>
            <th scope="col">Available Stock</th>
            <th scope="col">Unit Cost</th>
            <th scope="col">Total Cost</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {pageRows.map(({ ing, index }) => {
            const mapping = lineByTempRef.get(ing.temp_ref);
            const status = mapIngredientStatus(ing, mapping);
            const stock =
              mapping?.availableStock != null
                ? `${mapping.availableStock} ${mapping.stockUom || mapping.recipeUom || ""}`.trim()
                : "—";
            const unitCost =
              mapping?.unitPrice != null
                ? `${mapping.unitPrice.toFixed(2)} ${mapping.currency || currency}`
                : mapping?.uomCompatible === false
                  ? "Conversion Required"
                  : "—";
            const extCost =
              mapping?.extendedLineCost != null
                ? `${mapping.extendedLineCost.toFixed(2)} ${mapping.currency || currency}`
                : "—";
            const mappedSecondary = mapping?.materialCode
              ? `${mapping.materialCode}${mapping.materialDescription ? ` · ${mapping.materialDescription}` : ""}`
              : null;
            const showFind =
              status.status === "missing" ||
              status.status === "review" ||
              status.status === "suggested" ||
              status.status === "location" ||
              !mapping?.materialCode;

            return (
              <React.Fragment key={`${ing.temp_ref}-${index}`}>
                <tr className="rcs-grid__row">
                  <td className="rcs-grid__num">{index + 1}</td>
                  <td className="rcs-grid__ingredient">
                    <div className="rcs-grid__ing-primary">
                      <input
                        value={ing.description}
                        aria-label={`Ingredient ${index + 1}`}
                        onChange={(e) => onChange(index, { description: e.target.value })}
                      />
                      <span className={`rcs-status rcs-status--${status.status}`}>{status.label}</span>
                    </div>
                    <div className="rcs-grid__ing-secondary">
                      {mappedSecondary ? (
                        <span title={mappedSecondary}>{mappedSecondary}</span>
                      ) : (
                        <span className="rcs-grid__muted">Not mapped</span>
                      )}
                      {showFind ? (
                        <button
                          type="button"
                          className="rcs-link-btn"
                          onClick={() => onFindMaterial(index)}
                        >
                          <Search size={12} /> Find Material
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="rcs-link-btn"
                        onClick={() => setExpandedIndex(expandedIndex === index ? null : index)}
                      >
                        {expandedIndex === index ? "Hide details" : "Details"}
                      </button>
                    </div>
                  </td>
                  <td className="rcs-grid__qty">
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
                  <td className="rcs-grid__uom">
                    <input
                      value={ing.recipe_uom}
                      aria-label={`UOM for ${ing.description}`}
                      onChange={(e) => onChange(index, { recipe_uom: e.target.value.toUpperCase() })}
                    />
                  </td>
                  <td className="rcs-grid__yield">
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
                  <td className="rcs-grid__numcell">{stock}</td>
                  <td className="rcs-grid__numcell">{unitCost}</td>
                  <td className="rcs-grid__numcell">{extCost}</td>
                  <td>
                    <div className="rcs-row-actions">
                      <button
                        type="button"
                        className="rcs-icon-btn"
                        title="Edit"
                        aria-label="Edit"
                        onClick={() => onOpenDetails(index)}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="rcs-icon-btn"
                        title="Swap"
                        aria-label="Swap"
                        onClick={() => (onSwap ? onSwap(index) : onFindMaterial(index))}
                      >
                        <Replace size={14} />
                      </button>
                      <div className="rcs-more rcs-more--row">
                        <button
                          type="button"
                          className="rcs-icon-btn"
                          title="More"
                          aria-label="More"
                          onClick={() => setMenuIndex(menuIndex === index ? null : index)}
                        >
                          <MoreHorizontal size={14} />
                        </button>
                        {menuIndex === index ? (
                          <div className="rcs-more__menu">
                            <button
                              type="button"
                              onClick={() => {
                                setMenuIndex(null);
                                onDuplicate(index);
                              }}
                            >
                              Duplicate
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMenuIndex(null);
                                onRemove(index);
                              }}
                            >
                              Remove
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMenuIndex(null);
                                onOpenDetails(index);
                              }}
                            >
                              Advanced Details
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMenuIndex(null);
                                onRegenerate?.(index);
                              }}
                              disabled={!onRegenerate}
                            >
                              Regenerate Ingredient
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMenuIndex(null);
                                onFindMaterial(index);
                              }}
                            >
                              View Material
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMenuIndex(null);
                                onCreateMaterial(index);
                              }}
                            >
                              Request New Material
                            </button>
                            {status.status === "stock" && mapping ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuIndex(null);
                                  onCreatePo(mapping);
                                }}
                              >
                                Create PO
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </td>
                </tr>
                {expandedIndex === index ? (
                  <tr className="rcs-grid__details">
                    <td colSpan={9}>
                      <div className="rcs-grid__details-body">
                        <span>ID: {ing.temp_ref}</span>
                        <span>Basis: {ing.quantity_basis || "RAW"}</span>
                        <span>Scaling: {ing.scaling_method || "LINEAR"}</span>
                        <span>Yield source: {ing.yield_source || "—"}</span>
                        <span>Mapping: {mapping?.mappingStatus || ingredientStatusFallback(ing)}</span>
                        <span>Costing: {mapping?.priceStatus || "—"}</span>
                      </div>
                    </td>
                  </tr>
                ) : null}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
      {ingredients.length > pageSize ? (
        <div className="rcs-grid-pager">
          <button
            type="button"
            className="rcs-secondary"
            disabled={safePage <= 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            Previous
          </button>
          <span>
            Page {safePage + 1} of {totalPages}
          </span>
          <button
            type="button"
            className="rcs-secondary"
            disabled={safePage >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
};

function ingredientStatusFallback(ing: CulinaryIngredientLine): string {
  return ing.material_mapping_status || "UNMATCHED";
}

export default RecipeCreationIngredientGrid;
