import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Sparkles, X } from "lucide-react";
import { Loader, toastService } from "@vosox/shared-ui";
import { getRecipes, type SilaRecipeListItem } from "../../../../api/silaMe/silaRecipeApi";
import { searchIngredients, type SilaIngredientOption } from "../../../../api/silaMe/silaRecipeToolsApi";
import {
  applyIngredientSwap,
  getSwapIngredients,
  previewIngredientSwap,
  recommendIngredientSwap,
  type SilaSwapIngredientLine,
  type SilaSwapMode,
  type SilaSwapPreview,
  type SilaSwapRecommendation,
  type SilaSwapScope,
} from "../../../../api/silaMe/silaIngredientSwapApi";
import { formatCost, formatQty } from "../recipeFormat";
import { applySubRecipeSwap } from "./applySubRecipeSwap";
import "./SilaSmartIngredientSwap.css";

const MODES: Array<{ id: SilaSwapMode; label: string }> = [
  { id: "BEST_OVERALL", label: "Best overall" },
  { id: "LOWEST_COST", label: "Lowest cost" },
  { id: "AVAILABLE_IN_STORE", label: "In store" },
  { id: "APPROVED_SUBSTITUTE", label: "Approved" },
  { id: "SAME_BRAND", label: "Same type" },
  { id: "ALTERNATIVE_BRAND", label: "Alt. type" },
  { id: "REDUCE_WASTE", label: "Reduce waste" },
];

export interface SilaSmartIngredientSwapProps {
  recipeId: string;
  recipeName?: string;
  initialMaterialId?: string | null;
  locationId?: string | null;
  canManage: boolean;
  onClose: () => void;
  onApplied?: () => void;
}

type Step = "ingredient" | "replacement" | "review";
type PickMode = "ai" | "search" | "subrecipe";

/** Premium three-step Quick Swap drawer: select ingredient → replacement → review impact & confirm. */
const SilaSmartIngredientSwap: React.FC<SilaSmartIngredientSwapProps> = ({
  recipeId,
  recipeName,
  initialMaterialId,
  locationId,
  canManage,
  onClose,
  onApplied,
}) => {
  const [step, setStep] = useState<Step>(initialMaterialId ? "replacement" : "ingredient");
  const [pickMode, setPickMode] = useState<PickMode>("ai");
  const [mode, setMode] = useState<SilaSwapMode>("BEST_OVERALL");
  const [scope, setScope] = useState<SilaSwapScope>("PERMANENT");
  const [submitForApproval, setSubmitForApproval] = useState(true);
  const [reason, setReason] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [effectiveTo, setEffectiveTo] = useState("");
  const [ingredients, setIngredients] = useState<SilaSwapIngredientLine[]>([]);
  const [current, setCurrent] = useState<SilaSwapIngredientLine | null>(null);
  const [recs, setRecs] = useState<SilaSwapRecommendation[]>([]);
  const [selected, setSelected] = useState<SilaSwapRecommendation | null>(null);
  const [qty, setQty] = useState("");
  const [uom, setUom] = useState("");
  const [preview, setPreview] = useState<SilaSwapPreview | null>(null);
  const [search, setSearch] = useState("");
  const [searchHits, setSearchHits] = useState<SilaIngredientOption[]>([]);
  const [subHits, setSubHits] = useState<SilaRecipeListItem[]>([]);
  const [selectedSub, setSelectedSub] = useState<SilaRecipeListItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadIngredients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await getSwapIngredients(recipeId, { locationId: locationId || undefined });
      setIngredients(rows.filter((row) => row.materialId && !row.isSubRecipe));
      if (initialMaterialId) {
        const match = rows.find((row) => row.materialId === initialMaterialId) || null;
        setCurrent(match);
        if (match) setStep("replacement");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load ingredients.");
    } finally {
      setLoading(false);
    }
  }, [recipeId, locationId, initialMaterialId]);

  useEffect(() => {
    loadIngredients();
  }, [loadIngredients]);

  const loadRecs = useCallback(async () => {
    if (!current?.materialId) return;
    setBusy(true);
    setError(null);
    try {
      const rows = await recommendIngredientSwap({
        recipeId,
        originalMaterialId: current.materialId,
        locationId,
        mode,
        limit: 5,
      });
      setRecs(rows);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load recommendations.");
      setRecs([]);
    } finally {
      setBusy(false);
    }
  }, [current, recipeId, locationId, mode]);

  useEffect(() => {
    if (step === "replacement" && pickMode === "ai" && current?.materialId) {
      loadRecs();
    }
  }, [step, pickMode, current, loadRecs]);

  useEffect(() => {
    if (pickMode !== "search" || search.trim().length < 2) {
      setSearchHits([]);
      return;
    }
    const handle = window.setTimeout(() => {
      searchIngredients({ search: search.trim(), limit: 20, outletLocationId: locationId || undefined })
        .then((page) => setSearchHits(page.items || []))
        .catch(() => setSearchHits([]));
    }, 250);
    return () => window.clearTimeout(handle);
  }, [search, pickMode, locationId]);

  useEffect(() => {
    if (pickMode !== "subrecipe") {
      setSubHits([]);
      return;
    }
    const handle = window.setTimeout(() => {
      getRecipes({ active: true, limit: 40, search: search.trim() || undefined })
        .then((page) =>
          setSubHits(
            (page.items || []).filter((recipe) => {
              if (recipe.id === recipeId) return false;
              const mode = (recipe.itemMode || "").toUpperCase();
              return mode === "BATCH" || mode === "RECIPE";
            }),
          ),
        )
        .catch(() => setSubHits([]));
    }, 200);
    return () => window.clearTimeout(handle);
  }, [search, pickMode, recipeId]);

  const refreshPreview = useCallback(async (replacement: SilaSwapRecommendation, quantity: string, unit: string) => {
    if (!current?.materialId) return;
    setBusy(true);
    setError(null);
    try {
      const next = await previewIngredientSwap({
        recipeId,
        originalMaterialId: current.materialId,
        replacementMaterialId: replacement.materialId,
        replacementQuantity: Number(quantity) || undefined,
        replacementUom: unit || undefined,
        locationId,
        scope,
        submitForApproval,
        reason: reason || undefined,
        recommendationMode: mode,
        fromAiRecommendation: pickMode === "ai",
        effectiveFrom: effectiveFrom || undefined,
        effectiveTo: effectiveTo || undefined,
      });
      setPreview(next);
      setQty(String(next.replacement.suggestedQuantity));
      setUom(next.replacement.suggestedUom);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not preview swap.");
      setPreview(null);
    } finally {
      setBusy(false);
    }
  }, [current, recipeId, locationId, scope, submitForApproval, reason, mode, pickMode, effectiveFrom, effectiveTo]);

  const chooseReplacement = async (replacement: SilaSwapRecommendation) => {
    setSelectedSub(null);
    setSelected(replacement);
    setQty(String(replacement.suggestedQuantity));
    setUom(replacement.suggestedUom);
    setStep("review");
    await refreshPreview(replacement, String(replacement.suggestedQuantity), replacement.suggestedUom);
  };

  const chooseSearchHit = async (hit: SilaIngredientOption) => {
    setSelectedSub(null);
    const asRec: SilaSwapRecommendation = {
      materialId: hit.id,
      materialCode: hit.materialCode,
      description: hit.description,
      materialGroup: hit.materialGroup,
      baseUom: hit.baseUom,
      unitCost: hit.unitCost,
      availableStock: hit.stockAvailable ?? hit.stockOnHand ?? 0,
      suggestedQuantity: current?.quantity ?? 1,
      suggestedUom: current?.uom || hit.baseUom,
      isApprovedSubstitute: false,
      allergenValidation: "UNKNOWN",
      dietaryValidation: "UNKNOWN",
      approvalRequired: true,
      recommendationReason: "Material Master search.",
      culinaryEvidence: "Manual selection — no invented compatibility score.",
      dataLimitations: ["Allergen information unknown until validated."],
    };
    await chooseReplacement(asRec);
  };

  const chooseSubRecipeHit = (recipe: SilaRecipeListItem) => {
    setSelected(null);
    setPreview(null);
    setSelectedSub(recipe);
    setQty(String(current?.quantity ?? 1));
    setUom(recipe.servingUom || current?.uom || "EA");
    setStep("review");
  };

  const confirm = async () => {
    if (!canManage || !current?.materialId) return;
    if (selectedSub) {
      setBusy(true);
      try {
        const result = await applySubRecipeSwap({
          recipeId,
          originalMaterialId: current.materialId,
          replacement: selectedSub,
          quantity: Number(qty) || 1,
          uom: uom || selectedSub.servingUom || "EA",
        });
        toastService.getSuccessToast(
          `Replaced with sub-recipe ${selectedSub.recipeCode} on version ${result.version} (${result.status}).`,
        );
        onApplied?.();
        onClose();
      } catch (err: unknown) {
        toastService.getErrorToast(err instanceof Error ? err.message : "Could not apply sub-recipe swap.");
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!selected) return;
    if (preview?.blockingIssues?.length) {
      toastService.getErrorToast(preview.blockingIssues.join(" "));
      return;
    }
    setBusy(true);
    try {
      const result = await applyIngredientSwap({
        recipeId,
        originalMaterialId: current.materialId,
        replacementMaterialId: selected.materialId,
        replacementQuantity: Number(qty) || undefined,
        replacementUom: uom || undefined,
        locationId,
        scope,
        submitForApproval,
        reason: reason || undefined,
        recommendationMode: mode,
        fromAiRecommendation: pickMode === "ai",
        effectiveFrom: effectiveFrom || undefined,
        effectiveTo: effectiveTo || undefined,
      });
      toastService.getSuccessToast(
        result.submittedForApproval
          ? `${result.swapNumber}: version ${result.revisedRecipeVersion} submitted for approval. POS mapping preserved.`
          : `${result.swapNumber}: ${result.scope.toLowerCase()} swap saved (${result.status}).`,
      );
      onApplied?.();
      onClose();
    } catch (err: unknown) {
      toastService.getErrorToast(err instanceof Error ? err.message : "Could not apply swap.");
    } finally {
      setBusy(false);
    }
  };

  const title = useMemo(() => {
    if (step === "ingredient") return "1 · Select ingredient";
    if (step === "replacement") return "2 · Select replacement";
    return "3 · Review impact";
  }, [step]);

  return (
    <>
      <button type="button" className="sis-backdrop" aria-label="Close swap drawer" onClick={onClose} />
      <aside className="sis-drawer" role="dialog" aria-modal="true" aria-label="Smart Ingredient Swap" data-testid="smart-ingredient-swap">
        <header className="sis-drawer__head">
          <div>
            <h2><ArrowLeftRight size={18} aria-hidden style={{ marginRight: 6, verticalAlign: -3 }} />Smart Ingredient Swap</h2>
            <p>{recipeName || "Recipe"} · {title}</p>
          </div>
          <button type="button" className="sila-btn sila-btn--ghost sila-btn--sm" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </header>

        <div className="sis-drawer__body">
          {loading ? (
            <Loader size={22} message="Loading ingredients..." />
          ) : error && step === "ingredient" ? (
            <p className="sis-meta">{error}</p>
          ) : (
            <>
              {step === "ingredient" && (
                <section className="sis-section">
                  <h3>Current ingredient</h3>
                  <div className="sis-ing-list">
                    {ingredients.length === 0 && <p className="sis-meta">No material ingredients on this version.</p>}
                    {ingredients.map((row) => (
                      <button
                        key={row.materialId || row.itemCode}
                        type="button"
                        className={current?.materialId === row.materialId ? "is-on" : ""}
                        onClick={() => { setCurrent(row); setSelected(null); setPreview(null); setStep("replacement"); }}
                      >
                        <span>
                          <strong>{row.itemName}</strong>
                          <span className="sis-meta">{row.itemCode}{row.materialGroup ? ` · ${row.materialGroup}` : ""}</span>
                        </span>
                        <span className="sis-meta">{row.quantity} {row.uom}</span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {step !== "ingredient" && current && (
                <section className="sis-section">
                  <h3>A. Current ingredient</h3>
                  <div className="sis-line">
                    <strong>{current.itemName}</strong>
                    <span className="sis-meta">{current.itemCode}{current.materialGroup ? ` · ${current.materialGroup}` : ""}</span>
                    <span className="sis-meta">
                      {current.quantity} {current.uom}
                      {current.extendedCost != null ? ` · ${formatCost(current.extendedCost, current.currency)}` : ""}
                      {current.availableStock != null ? ` · stock ${current.availableStock}` : ""}
                      {current.hasApprovedSubstitute ? " · approved substitutes available" : ""}
                    </span>
                    {step !== "ingredient" && (
                      <button type="button" className="sila-btn sila-btn--ghost sila-btn--sm" onClick={() => { setStep("ingredient"); setSelected(null); setPreview(null); }}>
                        Change ingredient
                      </button>
                    )}
                  </div>
                </section>
              )}

              {step === "replacement" && current && (
                <section className="sis-section">
                  <h3>B. Replacement ingredient</h3>
                  <div className="sis-tabs" role="tablist" aria-label="Replacement mode">
                    <button type="button" className={pickMode === "ai" ? "is-on" : ""} onClick={() => { setPickMode("ai"); setSelectedSub(null); }}><Sparkles size={14} aria-hidden /> AI recommendations</button>
                    <button type="button" className={pickMode === "search" ? "is-on" : ""} onClick={() => { setPickMode("search"); setSelectedSub(null); }}>Material Master</button>
                    <button
                      type="button"
                      className={pickMode === "subrecipe" ? "is-on" : ""}
                      data-testid="swap-pick-subrecipe"
                      onClick={() => { setPickMode("subrecipe"); setSelected(null); setPreview(null); }}
                    >
                      Batch / Sub-recipe
                    </button>
                  </div>
                  {pickMode === "ai" ? (
                    <>
                      <div className="sis-modes">
                        {MODES.map((item) => (
                          <button key={item.id} type="button" className={`sis-chip${mode === item.id ? " is-on" : ""}`} onClick={() => setMode(item.id)}>
                            {item.label}
                          </button>
                        ))}
                      </div>
                      {busy && !recs.length ? <Loader size={18} message="Ranking alternatives..." /> : null}
                      <div className="sis-rec">
                        {recs.map((rec) => (
                          <button key={rec.materialId} type="button" className="sis-rec__item" onClick={() => chooseReplacement(rec)}>
                            <span>
                              <strong>{rec.description}</strong>
                              <span className="sis-meta">{rec.materialCode} · stock {rec.availableStock} {rec.baseUom}</span>
                              <span className="sis-meta">{rec.recommendationReason}</span>
                              {rec.isApprovedSubstitute && <span className="sis-meta">Approved substitute{rec.approvedRatio != null ? ` · ratio ${rec.approvedRatio}` : ""}</span>}
                              {rec.dataLimitations?.length > 0 && <span className="sis-meta">{rec.dataLimitations[0]}</span>}
                            </span>
                            <span className="sis-meta">
                              {rec.lineCost == null ? "COST PENDING" : formatCost(rec.lineCost, rec.currency)}
                              {rec.costDelta != null ? ` · Δ ${formatCost(rec.costDelta, rec.currency)}` : ""}
                            </span>
                          </button>
                        ))}
                        {!busy && recs.length === 0 && <p className="sis-meta">No eligible alternatives for this mode. Try Material Master search — standard swap works without AI.</p>}
                      </div>
                    </>
                  ) : pickMode === "subrecipe" ? (
                    <div className="sis-search" data-testid="swap-subrecipe-search">
                      <input
                        className="sila-input"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search approved batch / sub-recipe code or name"
                        aria-label="Search batch or sub-recipe"
                      />
                      <div className="sis-search__results">
                        {subHits.map((hit) => (
                          <button key={hit.id} type="button" onClick={() => chooseSubRecipeHit(hit)}>
                            <strong>{hit.name}</strong>
                            <span className="sis-meta">
                              {hit.recipeCode} · {hit.itemMode}
                              {` · yield ${formatQty(hit.servingQty)} ${hit.servingUom}`}
                            </span>
                          </button>
                        ))}
                        {!subHits.length ? (
                          <p className="sis-meta">No approved batch / recipe components matched.</p>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <div className="sis-search">
                      <input
                        className="sila-input"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search code, description, group or barcode"
                        aria-label="Search Material Master"
                      />
                      <div className="sis-search__results">
                        {searchHits.map((hit) => (
                          <button key={hit.id} type="button" onClick={() => chooseSearchHit(hit)}>
                            <strong>{hit.description}</strong>
                            <span className="sis-meta">
                              {hit.materialCode}
                              {hit.materialGroup ? ` · ${hit.materialGroup}` : ""}
                              {hit.unitCost != null ? ` · ${formatCost(hit.unitCost, hit.currency)}` : ""}
                              {hit.stockAvailable != null ? ` · avail ${hit.stockAvailable}` : ""}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {step === "review" && selectedSub && (
                <>
                  <section className="sis-section">
                    <h3>B. Replacement batch / sub-recipe</h3>
                    <div className="sis-line">
                      <strong>{selectedSub.name}</strong>
                      <span className="sis-meta">{selectedSub.recipeCode} · {selectedSub.itemMode}</span>
                      <button
                        type="button"
                        className="sila-btn sila-btn--ghost sila-btn--sm"
                        onClick={() => { setStep("replacement"); setSelectedSub(null); }}
                      >
                        Choose another
                      </button>
                    </div>
                  </section>
                  <section className="sis-section">
                    <h3>C. Quantity &amp; UOM</h3>
                    <div className="sis-qty">
                      <div className="sis-field">
                        <label htmlFor="sis-sub-qty">Qty</label>
                        <input id="sis-sub-qty" className="sila-input" value={qty} onChange={(e) => setQty(e.target.value)} />
                      </div>
                      <div className="sis-field">
                        <label htmlFor="sis-sub-uom">UOM</label>
                        <input id="sis-sub-uom" className="sila-input" value={uom} onChange={(e) => setUom(e.target.value.toUpperCase())} />
                      </div>
                    </div>
                    <p className="sis-meta">
                      Applies as a Recipe Master `subRecipeId` line (revision when the current version is approved).
                    </p>
                  </section>
                  <section className="sis-section">
                    <button
                      type="button"
                      className="sila-btn sila-btn--primary"
                      disabled={!canManage || busy}
                      data-testid="swap-confirm-subrecipe"
                      onClick={() => { void confirm(); }}
                    >
                      {busy ? "Applying…" : "Replace with sub-recipe"}
                    </button>
                  </section>
                </>
              )}

              {step === "review" && selected && (
                <>
                  <section className="sis-section">
                    <h3>B. Replacement ingredient</h3>
                    <div className="sis-line">
                      <strong>{selected.description}</strong>
                      <span className="sis-meta">{selected.materialCode}</span>
                      <button type="button" className="sila-btn sila-btn--ghost sila-btn--sm" onClick={() => { setStep("replacement"); setPreview(null); }}>Choose another</button>
                    </div>
                  </section>

                  <section className="sis-section">
                    <h3>C. Quantity &amp; UOM</h3>
                    <div className="sis-qty">
                      <div className="sis-field">
                        <label htmlFor="sis-qty">Quantity</label>
                        <input id="sis-qty" type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} />
                      </div>
                      <div className="sis-field">
                        <label htmlFor="sis-uom">UOM</label>
                        <input id="sis-uom" value={uom} onChange={(e) => setUom(e.target.value.toUpperCase())} />
                      </div>
                    </div>
                    <button
                      type="button"
                      className="sila-btn sila-btn--secondary sila-btn--sm"
                      disabled={busy}
                      onClick={() => selected && refreshPreview(selected, qty, uom)}
                    >
                      Recalculate impact
                    </button>
                    {preview?.manualQuantityRequired && <p className="sis-meta">Conversion unavailable — confirm quantity manually. Do not assume 1 g = 1 ml.</p>}
                  </section>

                  <section className="sis-section">
                    <h3>D. Live cost impact</h3>
                    {busy && !preview ? <Loader size={18} message="Calculating..." /> : preview ? (
                      <div className="sis-impact">
                        <div><em>Original line</em><strong>{formatCost(preview.current.extendedCost, preview.currency)}</strong></div>
                        <div><em>Replacement line</em><strong>{formatCost(preview.replacement.lineCost, preview.currency)}</strong></div>
                        <div><em>Recipe before</em><strong>{formatCost(preview.recipeCostBefore, preview.currency)}</strong></div>
                        <div><em>Recipe after</em><strong>{formatCost(preview.recipeCostAfter, preview.currency)}</strong></div>
                        <div>
                          <em>Δ / portion (est.)</em>
                          <strong className={(preview.savingPerPortion ?? 0) >= 0 ? "is-down" : "is-up"}>
                            {formatCost(preview.savingPerPortion, preview.currency)}
                          </strong>
                        </div>
                        <div>
                          <em>Cost change %</em>
                          <strong className={(preview.costChangePercent ?? 0) <= 0 ? "is-down" : "is-up"}>
                            {preview.costChangePercent == null ? "—" : `${preview.costChangePercent}%`}
                          </strong>
                        </div>
                      </div>
                    ) : <p className="sis-meta">No preview yet.</p>}
                    {preview && <p className="sis-meta">Price source: {preview.priceSource || "—"}. Estimated savings are not realized savings. POS {preview.posCode || "mapping"} preserved.</p>}
                  </section>

                  <section className="sis-section">
                    <h3>E. Availability &amp; validation</h3>
                    {preview && (
                      <>
                        <p className="sis-meta">
                          Stock {preview.replacement.availableStock} · {preview.stockSufficient ? "sufficient for suggested qty" : "may be insufficient"} · allergen {preview.replacement.allergenValidation} · dietary {preview.replacement.dietaryValidation}
                        </p>
                        {preview.validationMessages.length > 0 && (
                          <ul className="sis-flags">{preview.validationMessages.map((msg) => <li key={msg}>{msg}</li>)}</ul>
                        )}
                        {preview.blockingIssues.length > 0 && (
                          <ul className="sis-flags sis-flags--block">{preview.blockingIssues.map((msg) => <li key={msg}>{msg}</li>)}</ul>
                        )}
                      </>
                    )}
                    {error && <p className="sis-flags sis-flags--block">{error}</p>}
                  </section>

                  <section className="sis-section">
                    <h3>F. Replacement scope</h3>
                    <div className="sis-field">
                      <label htmlFor="sis-scope">Scope</label>
                      <select id="sis-scope" value={scope} onChange={(e) => setScope(e.target.value as SilaSwapScope)}>
                        <option value="TEMPORARY">Temporary — do not change master recipe</option>
                        <option value="LOCATION">Location-specific</option>
                        <option value="PERMANENT">Permanent — new recipe version</option>
                      </select>
                    </div>
                    {scope !== "PERMANENT" && (
                      <div className="sis-qty">
                        <div className="sis-field">
                          <label htmlFor="sis-from">Effective from</label>
                          <input id="sis-from" type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} />
                        </div>
                        <div className="sis-field">
                          <label htmlFor="sis-to">Effective to</label>
                          <input id="sis-to" type="date" value={effectiveTo} onChange={(e) => setEffectiveTo(e.target.value)} />
                        </div>
                      </div>
                    )}
                    {scope === "PERMANENT" && (
                      <label className="sis-meta">
                        <input type="checkbox" checked={submitForApproval} onChange={(e) => setSubmitForApproval(e.target.checked)} /> Submit revised version for approval
                      </label>
                    )}
                    <div className="sis-field">
                      <label htmlFor="sis-reason">Reason</label>
                      <textarea id="sis-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Shortage, supplier change, chef preference..." />
                    </div>
                  </section>
                </>
              )}
            </>
          )}
        </div>

        <footer className="sis-drawer__foot">
          <button type="button" className="sila-btn sila-btn--secondary" onClick={onClose} disabled={busy}>Cancel</button>
          {step === "review" && (
            <button
              type="button"
              className="sila-btn sila-btn--primary"
              disabled={!canManage || busy || Boolean(preview?.blockingIssues?.length)}
              onClick={confirm}
              data-testid="smart-swap-confirm"
            >
              {busy ? "Applying..." : scope === "PERMANENT" && submitForApproval ? "Swap & submit for approval" : "Confirm swap"}
            </button>
          )}
        </footer>
      </aside>
    </>
  );
};

export default SilaSmartIngredientSwap;
