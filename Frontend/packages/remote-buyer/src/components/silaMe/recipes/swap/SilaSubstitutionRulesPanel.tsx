import React, { useCallback, useEffect, useState } from "react";
import { EmptyState, Loader, toastService } from "@vosox/shared-ui";
import { searchIngredients } from "../../../../api/silaMe/silaRecipeToolsApi";
import {
  deleteApprovedSubstitution,
  listApprovedSubstitutions,
  upsertApprovedSubstitution,
  type SilaApprovedSubstitution,
} from "../../../../api/silaMe/silaIngredientSwapApi";

interface Props {
  canManage: boolean;
  onBack: () => void;
}

/** Maintain approved substitution rules reused by Quick Swap and proactive recommendations. */
const SilaSubstitutionRulesPanel: React.FC<Props> = ({ canManage, onBack }) => {
  const [rows, setRows] = useState<SilaApprovedSubstitution[]>([]);
  const [loading, setLoading] = useState(true);
  const [originalQuery, setOriginalQuery] = useState("");
  const [replacementQuery, setReplacementQuery] = useState("");
  const [originalId, setOriginalId] = useState("");
  const [replacementId, setReplacementId] = useState("");
  const [ratio, setRatio] = useState("1");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await listApprovedSubstitutions());
    } catch (err: unknown) {
      toastService.getErrorToast(err instanceof Error ? err.message : "Could not load rules.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const resolve = async (query: string) => {
    const page = await searchIngredients({ search: query.trim(), limit: 5 });
    return page.items[0] || null;
  };

  const save = async () => {
    if (!canManage) return;
    setBusy(true);
    try {
      let from = originalId;
      let to = replacementId;
      if (!from) {
        const hit = await resolve(originalQuery);
        if (!hit) throw new Error("Original material not found.");
        from = hit.id;
      }
      if (!to) {
        const hit = await resolve(replacementQuery);
        if (!hit) throw new Error("Replacement material not found.");
        to = hit.id;
      }
      await upsertApprovedSubstitution({
        originalMaterialId: from,
        replacementMaterialId: to,
        ratio: Number(ratio) || 1,
        allergenValidation: "UNKNOWN",
        dietaryValidation: "UNKNOWN",
        approvalStatus: "APPROVED",
        notes: notes || undefined,
      });
      toastService.getSuccessToast("Substitution rule saved.");
      setOriginalQuery("");
      setReplacementQuery("");
      setOriginalId("");
      setReplacementId("");
      setRatio("1");
      setNotes("");
      await load();
    } catch (err: unknown) {
      toastService.getErrorToast(err instanceof Error ? err.message : "Could not save rule.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!canManage) return;
    try {
      await deleteApprovedSubstitution(id);
      toastService.getSuccessToast("Rule deactivated.");
      await load();
    } catch (err: unknown) {
      toastService.getErrorToast(err instanceof Error ? err.message : "Could not delete rule.");
    }
  };

  return (
    <div className="sila-me srec-page rstudio-page" data-testid="substitution-rules">
      <header className="rstudio-hero">
        <div className="rstudio-hero__copy">
          <h1 className="rstudio-hero__title">Substitution Rules</h1>
          <p className="sila-help">Approved original → replacement ratios. Rules are not automatically reversible.</p>
        </div>
        <button type="button" className="sila-btn sila-btn--secondary" onClick={onBack}>Back</button>
      </header>

      {canManage && (
        <section className="sila-card" style={{ padding: "1rem", marginBottom: "1rem" }}>
          <div className="srec-filters">
            <div className="sila-field srec-grow">
              <label className="sila-label">Original material</label>
              <input className="sila-input" value={originalQuery} onChange={(e) => { setOriginalQuery(e.target.value); setOriginalId(""); }} placeholder="Search code or name" />
            </div>
            <div className="sila-field srec-grow">
              <label className="sila-label">Replacement material</label>
              <input className="sila-input" value={replacementQuery} onChange={(e) => { setReplacementQuery(e.target.value); setReplacementId(""); }} placeholder="Search code or name" />
            </div>
            <div className="sila-field">
              <label className="sila-label">Ratio</label>
              <input className="sila-input" type="number" min="0" step="any" value={ratio} onChange={(e) => setRatio(e.target.value)} />
            </div>
            <div className="sila-field srec-grow">
              <label className="sila-label">Notes</label>
              <input className="sila-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <button type="button" className="sila-btn sila-btn--primary" disabled={busy} onClick={save}>Save rule</button>
          </div>
        </section>
      )}

      {loading ? <Loader size={22} message="Loading rules..." /> : rows.length === 0 ? (
        <EmptyState title="No approved rules" description="Create a rule to power Quick Swap recommendations." />
      ) : (
        <section className="sila-card" style={{ padding: "1rem" }}>
          <table className="sila-table">
            <thead>
              <tr>
                <th>Original</th>
                <th>Replacement</th>
                <th>Ratio</th>
                <th>Validation</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.originalCode} · {row.originalName}</td>
                  <td>{row.replacementCode} · {row.replacementName}</td>
                  <td>{row.ratio}</td>
                  <td>Allergen {row.allergenValidation} · Dietary {row.dietaryValidation}</td>
                  <td>{row.approvalStatus}</td>
                  <td>
                    {canManage && (
                      <button type="button" className="sila-btn sila-btn--danger sila-btn--sm" onClick={() => remove(row.id)}>Deactivate</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
};

export default SilaSubstitutionRulesPanel;
