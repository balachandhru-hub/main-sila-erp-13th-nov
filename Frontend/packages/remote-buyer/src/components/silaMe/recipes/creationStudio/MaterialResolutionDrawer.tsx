import React, { useEffect, useState } from "react";
import type { CulinaryIngredientLine } from "../../../../api/silaMe/silaCulinaryRecipesApi";
import {
  searchMaterialsForMapping,
  type SilaCulinaryMaterialCandidate,
  type SilaCulinaryMaterialMappingLine,
  type SilaCulinaryMaterialSearchItem,
} from "../../../../api/silaMe/silaCulinaryMaterialsApi";

interface MaterialResolutionDrawerProps {
  ingredient: CulinaryIngredientLine;
  mapping?: SilaCulinaryMaterialMappingLine;
  propertyId?: string | null;
  currency: string;
  busy?: boolean;
  onClose: () => void;
  onSelectMaterial: (material: {
    materialId: string;
    materialCode: string;
    description: string;
  }) => void;
  onRequestNewMaterial: () => void;
  onUseAlternative?: (candidate: SilaCulinaryMaterialCandidate) => void;
}

const MaterialResolutionDrawer: React.FC<MaterialResolutionDrawerProps> = ({
  ingredient,
  mapping,
  propertyId,
  currency,
  busy,
  onClose,
  onSelectMaterial,
  onRequestNewMaterial,
  onUseAlternative,
}) => {
  const [query, setQuery] = useState(ingredient.description || "");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SilaCulinaryMaterialSearchItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const runSearch = async (q: string) => {
    const term = q.trim();
    if (!term) {
      setResults([]);
      return;
    }
    setSearching(true);
    setError(null);
    try {
      const items = await searchMaterialsForMapping(term, propertyId, 20);
      setResults(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Material Master search failed.");
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    void runSearch(ingredient.description || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ingredient.temp_ref, ingredient.description]);

  const candidates = mapping?.candidates ?? [];

  return (
    <div className="rcs-drawer" role="dialog" aria-modal="true" aria-label="Find Material">
      <div className="rcs-drawer__panel rcs-drawer__panel--resolve">
        <div className="rcs-drawer__head">
          <div>
            <h3>Find Material</h3>
            <p>Match against authorized Material Master — do not invent codes.</p>
          </div>
          <button type="button" className="rcs-ghost" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="rcs-drawer__body">
          <section className="rcs-drawer__section">
            <h4>Generated Ingredient</h4>
            <div className="rcs-resolve-summary">
              <strong>{ingredient.description}</strong>
              <span>
                {ingredient.quantity} {ingredient.recipe_uom}
              </span>
              <span>{ingredient.notes || ingredient.category || "No extra specification"}</span>
            </div>
          </section>

          {candidates.length ? (
            <section className="rcs-drawer__section">
              <h4>Recommended Materials</h4>
              <div className="rcs-resolve-list">
                {candidates.slice(0, 8).map((c) => (
                  <article key={c.materialId} className="rcs-resolve-card">
                    <div>
                      <strong>
                        {c.materialCode} · {c.description}
                      </strong>
                      <div className="rcs-grid__muted">
                        Score {(c.finalScore * 100).toFixed(0)}% · {c.matchMethod}
                        {c.materialGroup ? ` · ${c.materialGroup}` : ""}
                      </div>
                      <div className="rcs-grid__muted">
                        Stock: {c.stock?.availableQty ?? "—"} {c.stock?.inventoryUom || c.baseUom} · Cost:{" "}
                        {c.price?.price != null ? `${c.price.price} ${c.price.currency || currency}` : "—"}
                      </div>
                      <div className="rcs-grid__muted">
                        UOM: {c.uomCompatible ? "Compatible" : c.uomReason || "Conversion Required"} · Plant:{" "}
                        {c.plantEligible ? "Eligible" : "Assignment required"}
                      </div>
                      {c.evidence?.[0] ? <div className="rcs-grid__muted">{c.evidence[0]}</div> : null}
                    </div>
                    <div className="rcs-resolve-card__actions">
                      <button
                        type="button"
                        className="rcs-primary"
                        disabled={busy || !c.materialActive}
                        onClick={() =>
                          onSelectMaterial({
                            materialId: c.materialId,
                            materialCode: c.materialCode,
                            description: c.description,
                          })
                        }
                      >
                        Select Material
                      </button>
                      {onUseAlternative ? (
                        <button
                          type="button"
                          className="rcs-secondary"
                          disabled={busy}
                          onClick={() => onUseAlternative(c)}
                        >
                          Use Approved Alternative
                        </button>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          <section className="rcs-drawer__section">
            <h4>Search Material Master</h4>
            <div className="rcs-resolve-search">
              <input
                value={query}
                aria-label="Search Material Master"
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void runSearch(query);
                  }
                }}
              />
              <button type="button" className="rcs-secondary" disabled={searching} onClick={() => void runSearch(query)}>
                {searching ? "Searching…" : "Search"}
              </button>
            </div>
            {error ? <div className="rcs-status rcs-status--missing">{error}</div> : null}
            <div className="rcs-resolve-list">
              {results.map((item) => (
                <article key={item.materialId} className="rcs-resolve-card">
                  <div>
                    <strong>
                      {item.materialCode} · {item.description}
                    </strong>
                    <div className="rcs-grid__muted">
                      {item.baseUom}
                      {item.plantEligible ? " · Plant eligible" : " · Location assignment required"}
                      {item.isActive ? "" : " · Inactive"}
                    </div>
                    <div className="rcs-grid__muted">
                      Stock: {item.stock?.availableQty ?? "—"} · Cost:{" "}
                      {item.price?.price != null ? `${item.price.price} ${item.price.currency || currency}` : "—"}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="rcs-primary"
                    disabled={busy || !item.isActive}
                    onClick={() =>
                      onSelectMaterial({
                        materialId: item.materialId,
                        materialCode: item.materialCode,
                        description: item.description,
                      })
                    }
                  >
                    Select Material
                  </button>
                </article>
              ))}
              {!searching && !results.length ? (
                <div className="rcs-empty">No eligible materials for this search in authorized Material Master.</div>
              ) : null}
            </div>
          </section>

          <section className="rcs-drawer__section">
            <h4>Still unresolved?</h4>
            <button type="button" className="rcs-secondary" onClick={onRequestNewMaterial}>
              Request New Material
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};

export default MaterialResolutionDrawer;
