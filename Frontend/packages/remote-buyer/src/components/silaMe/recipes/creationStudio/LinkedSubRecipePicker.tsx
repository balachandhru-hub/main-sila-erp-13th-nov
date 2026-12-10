import React, { useEffect, useMemo, useState } from "react";
import { Loader } from "@vosox/shared-ui";
import { getRecipes, type SilaRecipeListItem } from "../../../../api/silaMe/silaRecipeApi";
import type { CulinarySubRecipe } from "../../../../api/silaMe/silaCulinaryRecipesApi";
import { formatQty } from "../recipeFormat";

interface LinkedSubRecipePickerProps {
  linked: CulinarySubRecipe[];
  onAdd: (recipe: SilaRecipeListItem) => void;
  onRemove: (subRecipeRef: string) => void;
}

/** Include approved batch / sub-recipes into an AI Recipe Builder draft. */
const LinkedSubRecipePicker: React.FC<LinkedSubRecipePickerProps> = ({ linked, onAdd, onRemove }) => {
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<SilaRecipeListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState("");

  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      getRecipes({ active: true, limit: 100, search: search.trim() || undefined })
        .then((page) => {
          if (!current) return;
          setItems(
            (page.items || []).filter((recipe) => {
              const mode = (recipe.itemMode || "").toUpperCase();
              return mode === "BATCH" || mode === "RECIPE";
            }),
          );
        })
        .catch((err: unknown) => {
          if (current) setError(err instanceof Error ? err.message : "Could not load recipes.");
        })
        .finally(() => {
          if (current) setLoading(false);
        });
    }, 200);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [search]);

  const linkedIds = useMemo(
    () => new Set(linked.map((sub) => (sub.existing_recipe_reference || "").toLowerCase()).filter(Boolean)),
    [linked],
  );

  const options = items.filter((recipe) => !linkedIds.has(recipe.id.toLowerCase()));
  const selected = options.find((recipe) => recipe.id === selectedId) || null;

  return (
    <div className="rcs-panel" data-testid="linked-sub-recipe-picker">
      <div className="rcs-toolbar" style={{ marginBottom: 12 }}>
        <div>
          <strong>Include batch / sub-recipe</strong>
          <div className="rcs-header__meta">
            Link an approved Recipe Master batch or component. Promotion writes it as a parent `subRecipeId` line.
          </div>
        </div>
      </div>

      <div className="srec-filters srec-filters--flush" style={{ marginBottom: 12 }}>
        <div className="sila-field srec-grow">
          <label className="sila-label" htmlFor="linked-sub-search">Search approved recipes</label>
          <input
            id="linked-sub-search"
            className="sila-input"
            value={search}
            placeholder="Code or name"
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="sila-field srec-grow">
          <label className="sila-label" htmlFor="linked-sub-select">Select</label>
          <select
            id="linked-sub-select"
            className="sila-select"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            data-testid="linked-sub-recipe-select"
          >
            <option value="">Choose a batch / sub-recipe</option>
            {options.map((recipe) => (
              <option key={recipe.id} value={recipe.id}>
                {recipe.recipeCode} {recipe.name} · {recipe.itemMode} · {formatQty(recipe.servingQty)} {recipe.servingUom}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="sila-btn sila-btn--secondary"
          disabled={!selected}
          data-testid="linked-sub-recipe-add"
          onClick={() => {
            if (!selected) return;
            onAdd(selected);
            setSelectedId("");
          }}
        >
          Include
        </button>
      </div>

      {loading ? <Loader size={18} message="Loading recipes..." /> : null}
      {error ? <div className="sila-alert sila-alert--danger" role="alert">{error}</div> : null}

      {(linked || []).length === 0 ? (
        <div className="rcs-empty">No batch / sub-recipes linked yet.</div>
      ) : (
        <div className="rcs-classic-ingredients__list">
          {linked.map((sub) => (
            <div key={sub.sub_recipe_ref} className="cs2-step-card" style={{ marginBottom: 8 }}>
              <strong>{sub.sub_recipe_name}</strong>
              <p style={{ margin: "6px 0 0", color: "#5b6b7c" }}>
                {sub.description || "Linked Recipe Master component"}
                {` · ${sub.required_qty_in_parent} ${sub.required_uom_in_parent}`}
              </p>
              <button
                type="button"
                className="sila-btn sila-btn--ghost sila-btn--sm"
                style={{ marginTop: 8 }}
                onClick={() => onRemove(sub.sub_recipe_ref)}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default LinkedSubRecipePicker;
