import React, { useCallback, useEffect, useState } from "react";
import { ArrowLeftRight, Sparkles } from "lucide-react";
import { EmptyState, Loader, toastService } from "@vosox/shared-ui";
import {
  confirmProactiveSwap,
  getIngredientIntelligence,
  getSwapHistory,
  type SilaIngredientIntelligence,
  type SilaSwapHistoryItem,
} from "../../../../api/silaMe/silaIngredientSwapApi";
import { formatCost } from "../recipeFormat";

interface Props {
  canManage: boolean;
  onBack: () => void;
  onOpenSubstitutions?: () => void;
}

/** Culinary Intelligence control tower for shortages, pending confirms, temporary swaps and history. */
const SilaIngredientIntelligencePanel: React.FC<Props> = ({ canManage, onBack, onOpenSubstitutions }) => {
  const [data, setData] = useState<SilaIngredientIntelligence | null>(null);
  const [history, setHistory] = useState<SilaSwapHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [intel, hist] = await Promise.all([getIngredientIntelligence(), getSwapHistory(undefined, 40)]);
      setData(intel);
      setHistory(hist);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load Ingredient Intelligence.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const confirm = async (proposalId: string) => {
    if (!canManage) return;
    setBusyId(proposalId);
    try {
      const result = await confirmProactiveSwap(proposalId, { scope: "PERMANENT", submitForApproval: true });
      toastService.getSuccessToast(`Yes — ${result.swapNumber} submitted for approval (v${result.revisedRecipeVersion}).`);
      await load();
    } catch (err: unknown) {
      toastService.getErrorToast(err instanceof Error ? err.message : "Could not confirm swap.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="sila-me srec-page rstudio-page" data-testid="ingredient-intelligence">
      <header className="rstudio-hero">
        <div className="rstudio-hero__copy">
          <h1 className="rstudio-hero__title"><Sparkles size={22} aria-hidden /> Ingredient Intelligence</h1>
          <p className="sila-help">Proactive shortage monitoring with human-approved one-click recipe amendments. Stock evaluation is deterministic; AI ranks only after eligibility checks.</p>
        </div>
        <div className="rstudio-hero__actions">
          {onOpenSubstitutions && <button type="button" className="sila-btn sila-btn--secondary" onClick={onOpenSubstitutions}>Open proposals</button>}
          <button type="button" className="sila-btn sila-btn--secondary" onClick={onBack}>Back</button>
        </div>
      </header>

      {loading ? <Loader size={22} message="Loading intelligence..." /> : error ? (
        <EmptyState variant="error" title="Unavailable" description={error} action={<button type="button" className="sila-btn sila-btn--secondary" onClick={load}>Retry</button>} />
      ) : data ? (
        <>
          <div className="rstudio-kpis" aria-label="Ingredient Intelligence KPIs">
            <div className="rstudio-kpi rstudio-kpi--rose"><span>Out of stock</span><strong>{data.outOfStockMaterials}</strong></div>
            <div className="rstudio-kpi rstudio-kpi--amber"><span>Below minimum</span><strong>{data.materialsBelowMinimum}</strong></div>
            <div className="rstudio-kpi rstudio-kpi--lavender"><span>Affected recipes</span><strong>{data.affectedUniqueRecipes}</strong></div>
            <div className="rstudio-kpi rstudio-kpi--sky"><span>Alternatives</span><strong>{data.availableAlternatives}</strong></div>
            <div className="rstudio-kpi rstudio-kpi--mint"><span>Awaiting confirm</span><strong>{data.pendingUserConfirmations}</strong></div>
            <div className="rstudio-kpi rstudio-kpi--blue"><span>Pending approvals</span><strong>{data.pendingRecipeApprovals}</strong></div>
            <div className="rstudio-kpi rstudio-kpi--blue"><span>Temp swaps active</span><strong>{data.activeTemporarySubstitutions}</strong></div>
            <div className="rstudio-kpi rstudio-kpi--mint"><span>Est. savings</span><strong>{formatCost(data.estimatedSavings)}</strong></div>
          </div>

          <section className="sila-card" style={{ padding: "1rem", marginBottom: "1rem" }}>
            <h2 style={{ marginTop: 0 }}>Actionable recommendations</h2>
            {data.openProposals.length === 0 ? (
              <EmptyState title="No open shortage proposals" description="The substitution monitor will raise proposals when stock breaches thresholds." />
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {data.openProposals.map((item) => (
                  <article key={item.id} className="sila-card" style={{ padding: "0.85rem", border: "1px solid #D6E5F0" }}>
                    <strong>{item.recipeName}</strong>
                    <p className="sila-help">{item.proposalNumber} · {item.ingredientCode} {item.ingredientName} → {item.suggestedCode} {item.suggestedName}</p>
                    <p className="sila-help">{item.reason}</p>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="sila-btn sila-btn--primary sila-btn--sm"
                        disabled={!canManage || busyId === item.id}
                        onClick={() => confirm(item.id)}
                        data-testid="yes-swap-submit"
                      >
                        <ArrowLeftRight size={14} aria-hidden /> {busyId === item.id ? "Submitting..." : "Yes, Swap & Submit for Approval"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="sila-card" style={{ padding: "1rem" }}>
            <h2 style={{ marginTop: 0 }}>Swap history</h2>
            {history.length === 0 ? <p className="sila-help">No swap records yet.</p> : (
              <div className="sila-table-wrap">
                <table className="sila-table">
                  <thead>
                    <tr>
                      <th>Swap</th>
                      <th>Recipe</th>
                      <th>Change</th>
                      <th>Scope</th>
                      <th>Impact</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((row) => (
                      <tr key={row.id}>
                        <td>{row.swapNumber}{row.fromAiRecommendation ? " · AI" : ""}</td>
                        <td>{row.recipeCode} · {row.recipeName}</td>
                        <td>{row.originalCode} → {row.replacementCode} ({row.originalQuantity} {row.originalUom} → {row.replacementQuantity} {row.replacementUom})</td>
                        <td>{row.scope}</td>
                        <td>{row.estimatedCostImpact == null ? "—" : formatCost(row.estimatedCostImpact)}</td>
                        <td>{row.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
};

export default SilaIngredientIntelligencePanel;
