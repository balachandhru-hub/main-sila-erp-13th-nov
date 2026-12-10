import React, { useMemo, useState } from "react";
import type { CulinaryIngredientLine, CulinarySubRecipe } from "../../../../api/silaMe/silaCulinaryRecipesApi";
import type { SilaCulinaryMaterialMappingLine } from "../../../../api/silaMe/silaCulinaryMaterialsApi";
import type { SilaRecipeListItem } from "../../../../api/silaMe/silaRecipeApi";
import type { SilaIngredientOption } from "../../../../api/silaMe/silaRecipeToolsApi";
import SilaRecipeMaterialLibrary from "../SilaRecipeMaterialLibrary";
import { mapIngredientStatus } from "./RecipeCreationIngredientGrid";
import "../SilaRecipeStudio.css";
import "./RecipeCreationStudio.css";

interface ClassicCreationIngredientsPageProps {
  ingredients: CulinaryIngredientLine[];
  linkedSubRecipes?: CulinarySubRecipe[];
  lineByTempRef: Map<string, SilaCulinaryMaterialMappingLine>;
  currency: string;
  matchingMaterials?: boolean;
  onChange: (index: number, patch: Partial<CulinaryIngredientLine>) => void;
  onRemove: (index: number) => void;
  onDuplicate: (index: number) => void;
  onAddMaterials: (materials: SilaIngredientOption[]) => void;
  onAddSubRecipe?: (recipe: SilaRecipeListItem) => void;
  onRemoveSubRecipe?: (subRecipeRef: string) => void;
  onOpenDetails: (index: number) => void;
  onFindMaterial: (index: number) => void;
  onAiMatchAll?: () => void;
  onOpenNutrition?: () => void;
}

/**
 * Classic Recipe Studio ingredients page (Material Catalog + ingredient canvas)
 * used as the first tab of Recipe Creation Studio for Create Recipe.
 */
const ClassicCreationIngredientsPage: React.FC<ClassicCreationIngredientsPageProps> = ({
  ingredients,
  linkedSubRecipes = [],
  lineByTempRef,
  currency,
  matchingMaterials,
  onChange,
  onRemove,
  onDuplicate,
  onAddMaterials,
  onAddSubRecipe,
  onRemoveSubRecipe,
  onOpenDetails,
  onFindMaterial,
  onAiMatchAll,
  onOpenNutrition,
}) => {
  const [catalogExpanded, setCatalogExpanded] = useState(false);
  const addedIds = useMemo(
    () =>
      ingredients
        .map((ing) => {
          const mapped = lineByTempRef.get(ing.temp_ref);
          return mapped?.confirmedMaterialId || mapped?.suggestedMaterialId || ing.material_reference || "";
        })
        .filter(Boolean),
    [ingredients, lineByTempRef],
  );
  const addedSubRecipeIds = useMemo(
    () =>
      linkedSubRecipes
        .map((sub) => sub.existing_recipe_reference || "")
        .filter(Boolean),
    [linkedSubRecipes],
  );

  return (
    <div
      className={`rcs-classic-ingredients${catalogExpanded ? " is-catalog-expanded" : ""}`}
      data-testid="classic-creation-ingredients"
    >
      <section className="rstudio-panel rstudio-panel--recipe" aria-label="My Recipe ingredients">
        <div>
          <h2 className="rstudio-panel__title">My Recipe</h2>
          <p className="rstudio-panel__hint">
            Start with materials or include approved batch / sub-recipes from the catalog. Quantity and UOM stay editable here.
          </p>
        </div>

        <div className="rstudio-section rstudio-section--canvas">
          <div className="rcs-classic-ingredients__toolbar">
            <p className="rstudio-section__label">Ingredient canvas · {ingredients.length} ingredient(s)</p>
            <div className="rcs-classic-ingredients__actions">
              {onOpenNutrition ? (
                <button
                  type="button"
                  className="sila-btn sila-btn--sm sila-btn--secondary"
                  onClick={onOpenNutrition}
                  data-testid="classic-open-nutrition"
                >
                  Nutrition & Allergens
                </button>
              ) : null}
              {onAiMatchAll ? (
                <button
                  type="button"
                  className="sila-btn sila-btn--sm sila-btn--secondary"
                  disabled={matchingMaterials}
                  onClick={() => onAiMatchAll()}
                  data-testid="classic-ai-match-all"
                >
                  {matchingMaterials ? "Matching…" : "AI Match All"}
                </button>
              ) : null}
            </div>
          </div>

          {linkedSubRecipes.length > 0 ? (
            <div className="rcs-classic-ingredients__subs" data-testid="classic-linked-sub-recipes">
              <p className="rstudio-section__label">Linked batch / sub-recipes · {linkedSubRecipes.length}</p>
              <ul className="rcs-classic-ingredients__list">
                {linkedSubRecipes.map((sub) => (
                  <li key={sub.sub_recipe_ref} className="rcs-classic-ingredients__row">
                    <div className="rcs-classic-ingredients__main">
                      <strong>{sub.sub_recipe_name}</strong>
                      <span className="rcs-classic-ingredients__meta">
                        Batch / sub-recipe
                        {sub.existing_recipe_reference ? ` · linked ${sub.existing_recipe_reference.slice(0, 8)}…` : ""}
                        {` · ${sub.required_qty_in_parent} ${sub.required_uom_in_parent}`}
                      </span>
                    </div>
                    {onRemoveSubRecipe ? (
                      <button
                        type="button"
                        className="sila-btn sila-btn--ghost sila-btn--sm"
                        onClick={() => onRemoveSubRecipe(sub.sub_recipe_ref)}
                      >
                        Remove
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {ingredients.length === 0 && linkedSubRecipes.length === 0 ? (
            <div className="rstudio-canvas-empty" data-testid="classic-ingredients-empty">
              <p>Drag ingredients here or browse the Material Catalog / Batch &amp; Sub-recipes tab.</p>
              <p className="rstudio-panel__hint">No ingredients yet. Search the library and add materials or approved batch recipes.</p>
            </div>
          ) : ingredients.length === 0 ? null : (
            <ul className="rcs-classic-ingredients__list">
              {ingredients.map((ing, index) => {
                const mapping = lineByTempRef.get(ing.temp_ref);
                const status = mapIngredientStatus(ing, mapping);
                const code =
                  mapping?.confirmedMaterialCode ||
                  mapping?.suggestedMaterialCode ||
                  mapping?.confirmedMaterialId ||
                  "";
                return (
                  <li key={ing.temp_ref} className="rcs-classic-ingredients__row">
                    <div className="rcs-classic-ingredients__main">
                      <strong>{ing.description || "Untitled ingredient"}</strong>
                      <span className="rcs-classic-ingredients__meta">
                        {code ? `${code} · ` : ""}
                        <em className={`rcs-chip rcs-chip--${status.tone}`}>{status.label}</em>
                        {mapping?.unitCost != null ? ` · ${mapping.unitCost.toFixed(2)} ${currency}` : ""}
                      </span>
                    </div>
                    <label className="rcs-classic-ingredients__field">
                      <span>Qty</span>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={ing.quantity}
                        onChange={(e) =>
                          onChange(index, {
                            quantity: Number(e.target.value) || 0,
                            raw_quantity: Number(e.target.value) || 0,
                          })
                        }
                      />
                    </label>
                    <label className="rcs-classic-ingredients__field">
                      <span>UOM</span>
                      <input
                        value={ing.recipe_uom}
                        onChange={(e) => onChange(index, { recipe_uom: e.target.value.toUpperCase() })}
                      />
                    </label>
                    <div className="rcs-classic-ingredients__row-actions">
                      <button type="button" className="sila-btn sila-btn--ghost sila-btn--sm" onClick={() => onOpenDetails(index)}>
                        Details
                      </button>
                      <button type="button" className="sila-btn sila-btn--ghost sila-btn--sm" onClick={() => onFindMaterial(index)}>
                        Find
                      </button>
                      <button type="button" className="sila-btn sila-btn--ghost sila-btn--sm" onClick={() => onDuplicate(index)}>
                        Duplicate
                      </button>
                      <button type="button" className="sila-btn sila-btn--ghost sila-btn--sm" onClick={() => onRemove(index)}>
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <aside
        className={`rstudio-panel rstudio-panel--catalog${catalogExpanded ? " is-expanded" : ""}`}
        aria-label="Material Catalog"
      >
        <div className="rstudio-panel__head">
          <div>
            <h2 className="rstudio-panel__title">Material &amp; Sub-recipe Catalog</h2>
            <p className="rstudio-panel__hint">
              Pick materials or include approved batch / sub-recipes. Expand for fullscreen browsing.
            </p>
          </div>
          <button
            type="button"
            className="sila-btn sila-btn--secondary sila-btn--sm"
            onClick={() => setCatalogExpanded((open) => !open)}
            data-testid="classic-catalog-expand"
          >
            {catalogExpanded ? "Collapse" : "Expand"}
          </button>
        </div>
        <div className="rstudio-section rstudio-section--mint rstudio-section--catalog-live">
          <SilaRecipeMaterialLibrary
            addedIds={addedIds}
            addedSubRecipeIds={addedSubRecipeIds}
            allowSubRecipes
            onAdd={(material) => onAddMaterials([material])}
            onAddMany={onAddMaterials}
            onAddSubRecipe={onAddSubRecipe}
          />
        </div>
      </aside>
    </div>
  );
};

export default ClassicCreationIngredientsPage;
