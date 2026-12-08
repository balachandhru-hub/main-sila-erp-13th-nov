import React, { useMemo, useState } from "react";
import { toastService } from "@vosox/shared-ui";
import type { SilaCulinaryEvent } from "../../../../api/silaMe/silaCulinaryEventMenuApi";
import {
  captureCulinaryLearningSnapshot,
  recordCulinaryLeftover,
  recordCulinaryReconWaste,
  upsertCulinaryEventClosure,
  type SilaCulinaryEventClosureSummary,
} from "../../../../api/silaMe/silaCulinaryReconciliationApi";
import "./CulinaryEventReconcilePanel.css";

const WASTE_REASONS = [
  "Buffet Waste",
  "Overproduction",
  "Preparation Loss",
  "Spoilage",
  "Plate Waste",
  "Quality Rejection",
  "Other",
];

const DISPOSITIONS = [
  "QUALITY_INSPECTION",
  "APPROVED_STORAGE",
  "APPROVED_TRANSFER",
  "PERMITTED_REDISTRIBUTION",
  "DISPOSAL",
];

type DishWasteRow = {
  lineId: string;
  recipeId: string | null;
  dishName: string;
  plannedPortions: number;
  actualProduction: number;
  remainingQty: number;
  wasteQty: number;
  uom: string;
  wasteReason: string;
  disposition: string;
  zeroWasteConfirmed: boolean;
};

interface CulinaryEventReconcilePanelProps {
  event: SilaCulinaryEvent;
  onEventUpdated?: (event: SilaCulinaryEvent) => void;
}

const CulinaryEventReconcilePanel: React.FC<CulinaryEventReconcilePanelProps> = ({ event }) => {
  const [actualGuests, setActualGuests] = useState(event.expectedGuests || event.guaranteedGuests || 0);
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [closure, setClosure] = useState<SilaCulinaryEventClosureSummary | null>(null);
  const [rows, setRows] = useState<DishWasteRow[]>(() =>
    (event.primaryMenu?.lines ?? []).map((line) => ({
      lineId: line.id,
      recipeId: line.recipeId ?? null,
      dishName: line.dishName,
      plannedPortions: line.plannedPortions,
      actualProduction: line.plannedPortions,
      remainingQty: 0,
      wasteQty: 0,
      uom: line.portionUom === "G" ? "KG" : line.portionUom || "PORTION",
      wasteReason: "Buffet Waste",
      disposition: "QUALITY_INSPECTION",
      zeroWasteConfirmed: false,
    })),
  );

  const incompleteWaste = useMemo(
    () => rows.filter((r) => r.wasteQty === 0 && !r.zeroWasteConfirmed),
    [rows],
  );

  const patchRow = (lineId: string, patch: Partial<DishWasteRow>) => {
    setRows((prev) => prev.map((row) => (row.lineId === lineId ? { ...row, ...patch } : row)));
  };

  const confirmAllZeroWaste = () => {
    setRows((prev) =>
      prev.map((row) =>
        row.wasteQty === 0 ? { ...row, zeroWasteConfirmed: true } : row,
      ),
    );
  };

  const saveWasteAndLeftovers = async () => {
    if (incompleteWaste.length > 0) {
      toastService.warning("Confirm zero waste explicitly for reviewed dishes, or enter waste quantities.");
      return;
    }
    setBusy(true);
    try {
      for (const row of rows) {
        if (row.wasteQty > 0) {
          await recordCulinaryReconWaste({
            eventId: event.id,
            recipeId: row.recipeId,
            itemDomain: "FINISHED_PRODUCT",
            alreadyDeductedFromInventory: true,
            itemCode: row.recipeId || row.lineId,
            itemName: row.dishName,
            wasteQty: row.wasteQty,
            uom: row.uom,
            wasteReason: row.wasteReason,
            wasteCategory: "PRODUCTION_WASTE",
            isNormalRecipeYieldLoss: false,
            sourceChannel: "CLOUD",
            idempotencyKey: `EVT-WASTE-${event.id}-${row.lineId}-${row.wasteQty}-${row.uom}`,
          });
        }
        if (row.remainingQty > 0) {
          await recordCulinaryLeftover({
            eventId: event.id,
            recipeId: row.recipeId,
            sourceType: "BUFFET",
            finishedProductName: row.dishName,
            originalProductionQty: row.actualProduction,
            servedQty: Math.max(0, row.actualProduction - row.remainingQty - row.wasteQty),
            remainingQty: row.remainingQty,
            uom: row.uom,
            foodSafetyApproved: false,
            disposition: row.disposition,
            qualityStatus: "INSPECTION_REQUIRED",
          });
        }
      }
      toastService.success("Waste and leftovers recorded (prepared-food domain; no second stock deduction).");
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Failed to record waste/leftovers.");
    } finally {
      setBusy(false);
    }
  };

  const submitOperationalClosure = async () => {
    if (incompleteWaste.length > 0) {
      toastService.warning("Confirm waste review before operational closure.");
      return;
    }
    setBusy(true);
    try {
      const summary = await upsertCulinaryEventClosure(
        {
          eventId: event.id,
          eventName: event.name,
          expectedGuestCount: event.expectedGuests,
          confirmedGuestCount: event.guaranteedGuests,
          actualGuestCount: actualGuests,
          currency: event.currency,
          originalBudgetCost: event.approvedBudget ?? 0,
          revisedBudgetCost: event.approvedBudget ?? 0,
          forecastCost: event.totalEstimatedMenuCost ?? 0,
          netRevenueActual: (event.netPricePerGuest ?? 0) * actualGuests,
          directMaterialCostActual: event.totalEstimatedMenuCost ?? 0,
          pendingAccruedCost: 0,
          allServiceCompleted: true,
          allMaterialsReconciled: false,
          allInvoicesConfirmed: false,
          pendingCostDescription: remarks || "Operational closure — financial values provisional",
          authoritativeRevenueSource: (event.netPricePerGuest ?? 0) > 0 ? "CONFIGURED_EVENT_PRICE" : "INTERNAL_NO_REVENUE",
        },
        { closeOperational: true, closeFinancial: false },
      );
      setClosure(summary);
      toastService.success(`Operational closure ${summary.closureNumber} saved (provisional P&L).`);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Closure failed.");
    } finally {
      setBusy(false);
    }
  };

  const captureLearning = async () => {
    if (!closure?.id) {
      toastService.warning("Complete operational closure before capturing learning snapshot.");
      return;
    }
    setBusy(true);
    try {
      await captureCulinaryLearningSnapshot(closure.id);
      toastService.success("Historical learning snapshot captured from verified closure.");
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Learning snapshot failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="aer-recon" data-testid="event-reconcile-panel">
      <div className="aer-recon__head">
        <div>
          <h3 className="aer-recon__title">Quick Closure · Waste &amp; Reconciliation</h3>
          <p className="aer-recon__subtitle">
            Dish-level prepared food waste. Blank waste is not zero — confirm explicitly. Estimated ingredient
            equivalents stay separate from measured prepared waste.
          </p>
        </div>
      </div>

      <div className="aer-recon__guest">
        <label>
          Actual guest count
          <input
            type="number"
            min={0}
            value={actualGuests || ""}
            disabled={busy}
            onChange={(e) => setActualGuests(Number(e.target.value) || 0)}
          />
        </label>
        <label>
          Closing remarks
          <input value={remarks} disabled={busy} onChange={(e) => setRemarks(e.target.value)} placeholder="Operational exceptions…" />
        </label>
      </div>

      {rows.length === 0 ? (
        <div className="aer-recon__empty">No menu lines — add recipes before recording waste.</div>
      ) : (
        <div className="aer-recon__table-wrap">
          <table className="aer-recon__table">
            <thead>
              <tr>
                <th>Recipe</th>
                <th>Planned</th>
                <th>Actual prod.</th>
                <th>Remaining</th>
                <th>Waste</th>
                <th>UOM</th>
                <th>Reason</th>
                <th>Leftover disposition</th>
                <th>Zero waste</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.lineId}>
                  <td><strong>{row.dishName}</strong></td>
                  <td>{row.plannedPortions}</td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      value={row.actualProduction}
                      disabled={busy}
                      onChange={(e) => patchRow(row.lineId, { actualProduction: Number(e.target.value) || 0 })}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      value={row.remainingQty}
                      disabled={busy}
                      onChange={(e) => patchRow(row.lineId, { remainingQty: Number(e.target.value) || 0 })}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      value={row.wasteQty}
                      disabled={busy}
                      onChange={(e) =>
                        patchRow(row.lineId, {
                          wasteQty: Number(e.target.value) || 0,
                          zeroWasteConfirmed: Number(e.target.value) === 0 ? row.zeroWasteConfirmed : false,
                        })
                      }
                    />
                  </td>
                  <td>{row.uom}</td>
                  <td>
                    <select
                      value={row.wasteReason}
                      disabled={busy}
                      onChange={(e) => patchRow(row.lineId, { wasteReason: e.target.value })}
                    >
                      {WASTE_REASONS.map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <select
                      value={row.disposition}
                      disabled={busy}
                      onChange={(e) => patchRow(row.lineId, { disposition: e.target.value })}
                    >
                      {DISPOSITIONS.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      checked={row.zeroWasteConfirmed}
                      disabled={busy || row.wasteQty > 0}
                      onChange={(e) => patchRow(row.lineId, { zeroWasteConfirmed: e.target.checked })}
                      title="Explicit zero-waste confirmation"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {incompleteWaste.length > 0 ? (
        <div className="aer-recon__warn" role="status">
          {incompleteWaste.length} dish(es) still need waste quantity or explicit zero-waste confirmation.
        </div>
      ) : null}

      <div className="aer-recon__actions">
        <button type="button" className="sila-studio-btn sila-studio-btn--secondary" disabled={busy} onClick={confirmAllZeroWaste}>
          Confirm selected zero waste
        </button>
        <button type="button" className="sila-studio-btn sila-studio-btn--secondary" disabled={busy} onClick={() => void saveWasteAndLeftovers()}>
          Save waste &amp; leftovers
        </button>
        <button type="button" className="sila-studio-btn sila-studio-btn--primary" disabled={busy} onClick={() => void submitOperationalClosure()}>
          Submit operational closure
        </button>
        <button type="button" className="sila-studio-btn sila-studio-btn--secondary" disabled={busy || !closure} onClick={() => void captureLearning()}>
          Capture learning snapshot
        </button>
      </div>

      {closure ? (
        <div className="aer-recon__closure">
          <strong>{closure.closureNumber}</strong> · Ops {closure.operationalStatus} · Finance {closure.financialStatus}
          <div className="aer-recon__meta">
            Provisional P&amp;L — not final until financial closure. Actual guests {closure.actualGuestCount}.
          </div>
        </div>
      ) : null}
    </section>
  );
};

export default CulinaryEventReconcilePanel;
