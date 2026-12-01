import React, { useEffect, useState } from 'react';
import {
  applyIngredientSwap,
  previewIngredientSwap,
  recommendIngredientSwap,
  type SilaSwapPreview,
  type SilaSwapRecommendation,
} from '../../../../remote-buyer/src/api/silaMe/silaIngredientSwapApi';
import { ErrorNotice, Loading } from '../../components/StateViews';

interface Props {
  recipeId: string;
  materialId: string;
  materialName: string;
  locationId?: string | null;
  canManage: boolean;
  onClose: () => void;
  onDone: () => void;
}

/** SILA Store: Open Recipe → Select Ingredient → Swap → Select Alternative → Confirm. */
const MobileIngredientSwap: React.FC<Props> = ({
  recipeId,
  materialId,
  materialName,
  locationId,
  canManage,
  onClose,
  onDone,
}) => {
  const [recs, setRecs] = useState<SilaSwapRecommendation[]>([]);
  const [selected, setSelected] = useState<SilaSwapRecommendation | null>(null);
  const [preview, setPreview] = useState<SilaSwapPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    recommendIngredientSwap({
      recipeId,
      originalMaterialId: materialId,
      locationId,
      mode: 'BEST_OVERALL',
      limit: 5,
    })
      .then(setRecs)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not load alternatives.'))
      .finally(() => setLoading(false));
  }, [recipeId, materialId, locationId]);

  const choose = async (rec: SilaSwapRecommendation) => {
    setSelected(rec);
    setBusy(true);
    setError(null);
    try {
      setPreview(
        await previewIngredientSwap({
          recipeId,
          originalMaterialId: materialId,
          replacementMaterialId: rec.materialId,
          replacementQuantity: rec.suggestedQuantity,
          replacementUom: rec.suggestedUom,
          locationId,
          scope: 'PERMANENT',
          submitForApproval: true,
          fromAiRecommendation: true,
        }),
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Preview failed.');
      setPreview(null);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!canManage || !selected) return;
    setBusy(true);
    try {
      const result = await applyIngredientSwap({
        recipeId,
        originalMaterialId: materialId,
        replacementMaterialId: selected.materialId,
        replacementQuantity: selected.suggestedQuantity,
        replacementUom: selected.suggestedUom,
        locationId,
        scope: 'PERMANENT',
        submitForApproval: true,
        fromAiRecommendation: true,
        reason: 'SILA Store mobile swap',
      });
      onDone();
      onClose();
      window.alert(`${result.swapNumber}: submitted for approval (v${result.revisedRecipeVersion}).`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not apply swap.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sm-modal" role="dialog" aria-modal="true" aria-label="Swap ingredient" data-testid="mobile-ingredient-swap">
      <div className="sm-modal__card">
        <header className="sm-row">
          <h2>Swap {materialName}</h2>
          <button type="button" className="sm-btn" onClick={onClose}>
            Close
          </button>
        </header>
        {loading ? <Loading text="Finding alternatives…" /> : null}
        {error ? <ErrorNotice message={error} /> : null}
        {!selected && (
          <ul className="sm-list">
            {recs.map((rec) => (
              <li key={rec.materialId}>
                <button type="button" className="sm-list-btn" onClick={() => choose(rec)}>
                  <span className="sm-row">
                    <strong>{rec.description}</strong>
                    <span className="sm-meta">{rec.materialCode}</span>
                  </span>
                  <span className="sm-meta">
                    {rec.suggestedQuantity} {rec.suggestedUom} · stock {rec.availableStock}
                    {rec.isApprovedSubstitute ? ' · approved' : ''}
                  </span>
                </button>
              </li>
            ))}
            {!loading && recs.length === 0 && <li className="sm-meta">No AI alternatives. Use Cloud Material Master search for manual swap.</li>}
          </ul>
        )}
        {selected && preview && (
          <section className="sm-section">
            <p>
              <strong>{selected.description}</strong> · {preview.replacement.suggestedQuantity} {preview.replacement.suggestedUom}
            </p>
            <p className="sm-meta">
              Recipe cost {preview.recipeCostBefore} → {preview.recipeCostAfter} · Δ portion {preview.savingPerPortion ?? '—'}
            </p>
            <p className="sm-meta">Scope: permanent new version · POS mapping preserved</p>
            <div className="sm-row" style={{ gap: 8 }}>
              <button type="button" className="sm-btn" onClick={() => { setSelected(null); setPreview(null); }}>
                Back
              </button>
              <button type="button" className="sm-btn sm-btn--primary" disabled={!canManage || busy} onClick={confirm}>
                {busy ? 'Submitting…' : 'Confirm swap'}
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

export default MobileIngredientSwap;
