import React, { useMemo, useState } from "react";
import type { SilaCulinaryMaterialPreviewLine } from "../../../../api/silaMe/silaCulinaryEventMenuApi";
import { consolidateEventMaterials, type EventMenuDensity } from "./culinaryEventMenuHelpers";
import "./CulinaryEventStudioPanels.css";

interface CulinaryEventIngredientsPanelProps {
  materials: SilaCulinaryMaterialPreviewLine[];
  kitchenLabel?: string | null;
  sisterLocationLabel?: string | null;
  onOpenProcurement?: () => void;
}

const CulinaryEventIngredientsPanel: React.FC<CulinaryEventIngredientsPanelProps> = ({
  materials,
  kitchenLabel,
  sisterLocationLabel,
  onOpenProcurement,
}) => {
  const [density, setDensity] = useState<EventMenuDensity>("compact");
  const consolidated = useMemo(
    () =>
      consolidateEventMaterials(materials, {
        kitchenLabel,
        sisterLocationLabel: sisterLocationLabel || "Central Store",
      }),
    [materials, kitchenLabel, sisterLocationLabel],
  );
  const prLines = consolidated.filter((row) => row.shortageQty > 0);

  return (
    <div className="aep-ingredients" data-testid="event-ingredients-panel">
      <section className="aep-panel aep-consolidate" data-testid="event-ingredients-consolidate">
        <header className="aep-panel__head">
          <div>
            <h3>Consolidate ingredients for PR</h3>
            <p className="aep-panel__hint">
              Shortages rolled up across dishes. Use this list for purchase requisitions and transfers.
            </p>
          </div>
          <div className="aep-panel__actions">
            <span className="cs2-badge cs2-badge--warn">{prLines.length} need supply</span>
            {onOpenProcurement ? (
              <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={onOpenProcurement}>
                Open Procurement
              </button>
            ) : null}
          </div>
        </header>
        {prLines.length === 0 ? (
          <p className="aep-empty">No external purchase shortfall detected for the current kitchen stock snapshot.</p>
        ) : (
          <table className="sila-table aep-table">
            <thead>
              <tr>
                <th>Material / Ingredient</th>
                <th>Required</th>
                <th>On hand</th>
                <th>Shortage</th>
                <th>Transfer from</th>
                <th>Dishes</th>
              </tr>
            </thead>
            <tbody>
              {prLines.map((row) => (
                <tr key={row.key}>
                  <td>
                    <strong>{row.materialCode ? `${row.materialCode} — ${row.materialDescription || row.ingredientName}` : row.ingredientName}</strong>
                  </td>
                  <td>{row.requiredQty} {row.uom}</td>
                  <td>{row.onHandQty != null ? `${row.onHandQty} ${row.uom}` : "—"}</td>
                  <td className="aep-shortage">{row.shortageQty} {row.uom}</td>
                  <td>
                    {row.recommendedTransferFrom
                      ? `${row.recommendedTransferFrom} · ${row.transferQty} ${row.uom}`
                      : "—"}
                  </td>
                  <td>{row.dishes.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="aep-panel">
        <header className="aep-panel__head">
          <div>
            <h3>Ingredients</h3>
            <p className="aep-panel__hint">
              {kitchenLabel ? `Kitchen stock at ${kitchenLabel}. ` : ""}
              When on-hand is short, a recommended transfer location is shown.
            </p>
          </div>
          <div className="aep-density" role="group" aria-label="Ingredient view">
            {(["grid", "compact", "list"] as EventMenuDensity[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={density === mode ? "is-active" : undefined}
                onClick={() => setDensity(mode)}
              >
                {mode}
              </button>
            ))}
          </div>
        </header>

        {materials.length === 0 ? (
          <p className="aep-empty">No ingredient explosion yet. Prepare the event or open Readiness.</p>
        ) : (
          <div className={`aep-ing-board aep-ing-board--${density}`}>
            {materials.map((m, idx) => {
              const required = Number(m.requiredQty) || 0;
              const onHand = m.onHandStock != null ? Number(m.onHandStock) : null;
              const shortage = onHand == null ? null : Math.max(0, required - onHand);
              const needsTransfer = shortage != null && shortage > 0;
              return (
                <article key={`${m.dishName}-${m.ingredientName}-${idx}`} className="aep-ing-tile">
                  <div className="aep-ing-tile__top">
                    <strong>{m.ingredientName}</strong>
                    <span className={`cs2-badge ${m.stockIndicator === "SUFFICIENT" ? "cs2-badge--live" : "cs2-badge--warn"}`}>
                      {m.stockIndicator}
                    </span>
                  </div>
                  <div className="aep-ing-tile__meta">
                    <span>{m.dishName}</span>
                    <span>{m.materialCode ? `${m.materialCode} — ${m.materialDescription}` : "Unmapped"}</span>
                  </div>
                  <div className="aep-ing-tile__qty">
                    <span>Required {required} {m.recipeUom}</span>
                    <span>On hand {onHand != null ? `${onHand} ${m.baseUom || m.recipeUom}` : "—"}</span>
                  </div>
                  {needsTransfer ? (
                    <div className="aep-ing-tile__transfer">
                      Transfer {shortage} {m.recipeUom} from {sisterLocationLabel || "Central Store"}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default CulinaryEventIngredientsPanel;
