import React, { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { EmptyState, Loader, toastService } from "@vosox/shared-ui";
import { searchIngredients } from "../../../../api/silaMe/silaRecipeToolsApi";
import {
  applyBulkIngredientSwap,
  previewBulkIngredientSwap,
  type SilaBulkSwapPreview,
  type SilaSwapScope,
} from "../../../../api/silaMe/silaIngredientSwapApi";
import { formatCost } from "../recipeFormat";

interface Props {
  canManage: boolean;
  onBack: () => void;
}

/** Actions → Bulk Ingredient Swap: preview affected recipes, exclude shared sub-recipe dupes, simulate or apply. */
const SilaBulkIngredientSwap: React.FC<Props> = ({ canManage, onBack }) => {
  const [originalQuery, setOriginalQuery] = useState("");
  const [replacementQuery, setReplacementQuery] = useState("");
  const [originalId, setOriginalId] = useState("");
  const [replacementId, setReplacementId] = useState("");
  const [originalLabel, setOriginalLabel] = useState("");
  const [replacementLabel, setReplacementLabel] = useState("");
  const [ratio, setRatio] = useState("1");
  const [scope, setScope] = useState<SilaSwapScope>("PERMANENT");
  const [preview, setPreview] = useState<SilaBulkSwapPreview | null>(null);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  const pickMaterial = async (which: "original" | "replacement", query: string) => {
    if (query.trim().length < 2) return;
    try {
      const page = await searchIngredients({ search: query.trim(), limit: 8 });
      const hit = page.items[0];
      if (!hit) {
        toastService.getErrorToast("No material found.");
        return;
      }
      if (which === "original") {
        setOriginalId(hit.id);
        setOriginalLabel(`${hit.materialCode} · ${hit.description}`);
      } else {
        setReplacementId(hit.id);
        setReplacementLabel(`${hit.materialCode} · ${hit.description}`);
      }
    } catch (err: unknown) {
      toastService.getErrorToast(err instanceof Error ? err.message : "Search failed.");
    }
  };

  const runPreview = async () => {
    if (!originalId || !replacementId) {
      toastService.getErrorToast("Select original and replacement materials.");
      return;
    }
    setBusy(true);
    try {
      const next = await previewBulkIngredientSwap({
        originalMaterialId: originalId,
        replacementMaterialId: replacementId,
        replacementRatio: Number(ratio) || 1,
        scope,
      });
      setPreview(next);
      const map: Record<string, boolean> = {};
      next.recipes.forEach((row) => { map[row.recipeId] = row.eligible; });
      setSelected(map);
    } catch (err: unknown) {
      toastService.getErrorToast(err instanceof Error ? err.message : "Preview failed.");
    } finally {
      setBusy(false);
    }
  };

  const runApply = async (simulate: boolean) => {
    if (!canManage && !simulate) return;
    if (!preview) return;
    setBusy(true);
    try {
      const recipeIds = preview.recipes.filter((row) => selected[row.recipeId] && row.eligible).map((row) => row.recipeId);
      const result = await applyBulkIngredientSwap({
        originalMaterialId: originalId,
        replacementMaterialId: replacementId,
        replacementRatio: Number(ratio) || 1,
        scope,
        recipeIds,
        submitForApproval: true,
        simulateOnly: simulate,
        reason: "Bulk ingredient swap",
      });
      toastService.getSuccessToast(
        simulate
          ? `Simulation: ${result.skipped} recipes would be reviewed.`
          : `Applied ${result.applied}, skipped ${result.skipped}, submitted ${result.submittedForApproval}.`,
      );
      if (!simulate) await runPreview();
    } catch (err: unknown) {
      toastService.getErrorToast(err instanceof Error ? err.message : "Bulk apply failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sila-me srec-page rstudio-page" data-testid="bulk-ingredient-swap">
      <header className="rstudio-hero">
        <div className="rstudio-hero__copy">
          <h1 className="rstudio-hero__title"><ArrowLeftRight size={22} aria-hidden /> Bulk Ingredient Swap</h1>
          <p className="sila-help">Find affected recipes, review cost impact, exclude shared sub-recipes, then simulate or submit controlled version changes.</p>
        </div>
        <div className="rstudio-hero__actions">
          <button type="button" className="sila-btn sila-btn--secondary" onClick={onBack}>Back to catalog</button>
        </div>
      </header>

      <section className="sila-card" style={{ padding: "1rem", marginBottom: "1rem" }}>
        <div className="srec-filters">
          <div className="sila-field srec-grow">
            <label className="sila-label">Existing material</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="sila-input" value={originalQuery} onChange={(e) => setOriginalQuery(e.target.value)} placeholder="Code or description" />
              <button type="button" className="sila-btn sila-btn--secondary" onClick={() => pickMaterial("original", originalQuery)}>Find</button>
            </div>
            <p className="sila-help">{originalLabel || "Not selected"}</p>
          </div>
          <div className="sila-field srec-grow">
            <label className="sila-label">Replacement material</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="sila-input" value={replacementQuery} onChange={(e) => setReplacementQuery(e.target.value)} placeholder="Code or description" />
              <button type="button" className="sila-btn sila-btn--secondary" onClick={() => pickMaterial("replacement", replacementQuery)}>Find</button>
            </div>
            <p className="sila-help">{replacementLabel || "Not selected"}</p>
          </div>
          <div className="sila-field">
            <label className="sila-label">Ratio</label>
            <input className="sila-input" type="number" min="0" step="any" value={ratio} onChange={(e) => setRatio(e.target.value)} />
          </div>
          <div className="sila-field">
            <label className="sila-label">Scope</label>
            <select className="sila-select" value={scope} onChange={(e) => setScope(e.target.value as SilaSwapScope)}>
              <option value="PERMANENT">Permanent</option>
              <option value="TEMPORARY">Temporary</option>
              <option value="LOCATION">Location</option>
            </select>
          </div>
          <button type="button" className="sila-btn sila-btn--primary" disabled={busy} onClick={runPreview}>Preview impact</button>
        </div>
      </section>

      {busy && !preview ? <Loader size={22} message="Analyzing recipes..." /> : null}
      {preview && (
        <section className="sila-card" style={{ padding: "1rem" }}>
          <p className="sila-help">
            {preview.affectedRecipeCount} recipes · {preview.eligibleCount} eligible · {preview.sharedSubRecipeCount} shared sub-recipes · total variance {formatCost(preview.totalCostVariance)}
          </p>
          {preview.recipes.length === 0 ? (
            <EmptyState title="No affected recipes" description="No active recipes contain this ingredient." />
          ) : (
            <div className="sila-table-wrap">
              <table className="sila-table">
                <thead>
                  <tr>
                    <th></th>
                    <th>Recipe</th>
                    <th>Qty</th>
                    <th>Portion cost</th>
                    <th>Variance</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.recipes.map((row) => (
                    <tr key={`${row.recipeId}-${row.sharedSubRecipeId || "direct"}`}>
                      <td>
                        <input
                          type="checkbox"
                          checked={Boolean(selected[row.recipeId])}
                          disabled={!row.eligible}
                          onChange={(e) => setSelected((prev) => ({ ...prev, [row.recipeId]: e.target.checked }))}
                        />
                      </td>
                      <td>
                        <strong>{row.recipeName}</strong>
                        <div className="sila-help">{row.recipeCode}{row.viaSubRecipe ? ` · via ${row.sharedSubRecipeCode}` : ""}</div>
                      </td>
                      <td>{row.currentQuantity} {row.currentUom} → {row.proposedQuantity} {row.proposedUom}</td>
                      <td>{formatCost(row.currentPortionCost)} → {formatCost(row.revisedPortionCost)}</td>
                      <td>{formatCost(row.costVariance)}</td>
                      <td>{row.validationStatus}{row.issues[0] ? ` · ${row.issues[0]}` : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button type="button" className="sila-btn sila-btn--secondary" disabled={busy} onClick={() => runApply(true)}>Simulate</button>
            <button type="button" className="sila-btn sila-btn--primary" disabled={!canManage || busy} onClick={() => runApply(false)}>
              Submit selected changes
            </button>
          </div>
        </section>
      )}
    </div>
  );
};

export default SilaBulkIngredientSwap;
