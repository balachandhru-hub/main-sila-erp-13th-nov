import React, { useEffect, useMemo, useRef, useState } from "react";
import type { SilaCulinaryEvent, SilaCulinaryMenuLine } from "../../../../api/silaMe/silaCulinaryEventMenuApi";
import {
  calcFoodCostPerGuest,
  calcGuestBand,
  calcPortionLine,
} from "./culinaryEventPortionMath";
import "./CulinaryEventStudioPortionPanel.css";

export type PortionLinePatch = {
  uptakePercent?: number;
  servingsPerGuest?: number;
  portionSize?: number;
  portionUom?: string;
};

interface CulinaryEventStudioPortionPanelProps {
  event: SilaCulinaryEvent;
  expectedGuests: number;
  productionBufferPercent: number;
  guestVarianceTolerancePercent: number;
  onExpectedGuestsChange: (value: number) => void;
  onProductionBufferChange: (value: number) => void;
  onGuestVarianceToleranceChange: (value: number) => void;
  onSaveGuestPlan: () => void;
  onPatchLine: (line: SilaCulinaryMenuLine, patch: PortionLinePatch) => Promise<void>;
  busy?: boolean;
}

const CulinaryEventStudioPortionPanel: React.FC<CulinaryEventStudioPortionPanelProps> = ({
  event,
  expectedGuests,
  productionBufferPercent,
  guestVarianceTolerancePercent,
  onExpectedGuestsChange,
  onProductionBufferChange,
  onGuestVarianceToleranceChange,
  onSaveGuestPlan,
  onPatchLine,
  busy = false,
}) => {
  const lines = event.primaryMenu?.lines ?? [];
  const [localUptake, setLocalUptake] = useState<Record<string, number>>({});
  const [savingLineId, setSavingLineId] = useState<string | null>(null);
  const patchTimers = useRef<Record<string, number>>({});

  useEffect(() => {
    const next: Record<string, number> = {};
    for (const line of lines) next[line.id] = line.uptakePercent;
    setLocalUptake(next);
  }, [lines]);

  useEffect(() => () => {
    Object.values(patchTimers.current).forEach((id) => window.clearTimeout(id));
  }, []);

  const queueLinePatch = (line: SilaCulinaryMenuLine, patch: PortionLinePatch) => {
    const key = `${line.id}:${Object.keys(patch).join(",")}`;
    if (patchTimers.current[key]) window.clearTimeout(patchTimers.current[key]);
    patchTimers.current[key] = window.setTimeout(() => {
      void (async () => {
        setSavingLineId(line.id);
        try {
          await onPatchLine(line, patch);
        } finally {
          setSavingLineId((prev) => (prev === line.id ? null : prev));
        }
      })();
    }, 280);
  };

  const band = useMemo(
    () => calcGuestBand(expectedGuests, guestVarianceTolerancePercent),
    [expectedGuests, guestVarianceTolerancePercent],
  );

  const lineCalcs = useMemo(
    () =>
      lines.map((line) => ({
        line,
        calc: calcPortionLine({
          guestCount: expectedGuests,
          participationPercent: localUptake[line.id] ?? line.uptakePercent,
          servingsPerParticipant: line.servingsPerGuest || 1,
          productionBufferPercent,
          portionSize: line.portionSize,
          portionUom: line.portionUom,
          rounding: "CEIL",
        }),
      })),
    [lines, expectedGuests, productionBufferPercent, localUptake],
  );

  const totalPlannedServings = lineCalcs.reduce((sum, row) => sum + row.calc.plannedServings, 0);
  const totalFoodCost = event.costVisible ? event.totalEstimatedMenuCost ?? null : null;
  const costPerGuest = calcFoodCostPerGuest(totalFoodCost, expectedGuests || event.planningGuests);

  return (
    <section className="aes-portion" data-testid="event-portion-panel">
      <div className="aes-portion__head">
        <div>
          <h3 className="aes-portion__title">Interactive Portion Planning</h3>
          <p className="aes-portion__subtitle">
            Local Culinary Intelligence · buffet participation is not assumed at 100%. Guest variance and
            production buffer are separate parameters.
          </p>
        </div>
        <button
          type="button"
          className="sila-studio-btn sila-studio-btn--primary"
          disabled={busy}
          onClick={onSaveGuestPlan}
        >
          Save guest plan
        </button>
      </div>

      <div className="aes-portion__kpi">
        <div className="aes-portion__kpi-card">
          <span>Expected guests</span>
          <strong>{expectedGuests.toLocaleString()}</strong>
          <label className="aes-portion__slider">
            <input
              type="range"
              min={0}
              max={Math.max(2000, expectedGuests * 2 || 2000)}
              step={10}
              value={expectedGuests}
              disabled={busy}
              onChange={(e) => onExpectedGuestsChange(Number(e.target.value) || 0)}
            />
            <input
              type="number"
              min={0}
              value={expectedGuests || ""}
              disabled={busy}
              onChange={(e) => onExpectedGuestsChange(Number(e.target.value) || 0)}
            />
          </label>
        </div>
        <div className="aes-portion__kpi-card">
          <span>Production buffer %</span>
          <strong>{productionBufferPercent}%</strong>
          <label className="aes-portion__slider">
            <input
              type="range"
              min={0}
              max={50}
              step={1}
              value={productionBufferPercent}
              disabled={busy}
              onChange={(e) => onProductionBufferChange(Number(e.target.value) || 0)}
            />
            <input
              type="number"
              min={0}
              value={productionBufferPercent}
              disabled={busy}
              onChange={(e) => onProductionBufferChange(Number(e.target.value) || 0)}
            />
          </label>
        </div>
        <div className="aes-portion__kpi-card">
          <span>Guest variance tolerance %</span>
          <strong>{guestVarianceTolerancePercent}%</strong>
          <label className="aes-portion__slider">
            <input
              type="range"
              min={0}
              max={50}
              step={1}
              value={guestVarianceTolerancePercent}
              disabled={busy}
              onChange={(e) => onGuestVarianceToleranceChange(Number(e.target.value) || 0)}
            />
            <input
              type="number"
              min={0}
              value={guestVarianceTolerancePercent}
              disabled={busy}
              onChange={(e) => onGuestVarianceToleranceChange(Number(e.target.value) || 0)}
            />
          </label>
          <em>
            Band {band.minGuests.toLocaleString()}–{band.maxGuests.toLocaleString()} · CALCULATED
          </em>
        </div>
        <div className="aes-portion__kpi-card">
          <span>Total planned servings</span>
          <strong>{totalPlannedServings.toLocaleString()}</strong>
          <em>CALCULATED DATA</em>
        </div>
        <div className="aes-portion__kpi-card">
          <span>Total food cost</span>
          <strong>
            {totalFoodCost == null
              ? "Cost unavailable"
              : `${event.currency} ${totalFoodCost.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
          </strong>
          <em>{totalFoodCost == null ? "REQUIRES VERIFICATION" : "VERIFIED / CALCULATED"}</em>
        </div>
        <div className="aes-portion__kpi-card">
          <span>Food cost / guest</span>
          <strong>
            {costPerGuest == null
              ? "—"
              : `${event.currency} ${costPerGuest.toFixed(2)}`}
          </strong>
          <em>{costPerGuest == null ? "REQUIRES VERIFICATION" : "CALCULATED DATA"}</em>
        </div>
      </div>

      {lines.length === 0 ? (
        <div className="aes-portion__empty">Add recipes in Menu Studio before planning portions.</div>
      ) : (
        <div className="aes-portion__table-wrap">
          <table className="aes-portion__table">
            <colgroup>
              <col className="aes-portion__col--recipe" />
              <col className="aes-portion__col--uptake" />
              <col className="aes-portion__col--servings" />
              <col className="aes-portion__col--portion" />
              <col className="aes-portion__col--expected" />
              <col className="aes-portion__col--planned" />
              <col className="aes-portion__col--output" />
              <col className="aes-portion__col--cost" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Recipe</th>
                <th scope="col">Participation %</th>
                <th scope="col" className="aes-portion__cell--num">Servings / guest</th>
                <th scope="col">Portion size</th>
                <th scope="col" className="aes-portion__cell--num">Expected</th>
                <th scope="col" className="aes-portion__cell--num">Planned</th>
                <th scope="col" className="aes-portion__cell--num">Required output</th>
                <th scope="col" className="aes-portion__cell--num">Line cost</th>
              </tr>
            </thead>
            <tbody>
              {lineCalcs.map(({ line, calc }) => {
                const uptake = localUptake[line.id] ?? line.uptakePercent;
                return (
                  <tr key={line.id}>
                    <td className="aes-portion__cell--recipe">
                      <strong>{line.dishName}</strong>
                      <div className="aes-portion__meta">
                        {line.courseName}
                        {line.recipeCode ? ` · ${line.recipeCode} v${line.recipeVersion}` : " · Draft / unmapped"}
                      </div>
                    </td>
                    <td>
                      <div className="aes-portion__control">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={uptake}
                          disabled={busy || line.isLocked || savingLineId === line.id}
                          aria-label={`${line.dishName} participation percent`}
                          onChange={(e) => {
                            const value = Number(e.target.value) || 0;
                            setLocalUptake((prev) => ({ ...prev, [line.id]: value }));
                            queueLinePatch(line, { uptakePercent: value });
                          }}
                        />
                        <span className="aes-portion__pct">{uptake}%</span>
                      </div>
                    </td>
                    <td className="aes-portion__cell--num">
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        className="aes-portion__num"
                        defaultValue={line.servingsPerGuest}
                        disabled={busy || line.isLocked}
                        aria-label={`${line.dishName} servings per guest`}
                        onBlur={(e) => {
                          const value = Number(e.target.value) || 0;
                          if (value === line.servingsPerGuest) return;
                          void onPatchLine(line, { servingsPerGuest: value });
                        }}
                      />
                    </td>
                    <td>
                      <div className="aes-portion__portion">
                        <input
                          type="number"
                          min={1}
                          className="aes-portion__num"
                          defaultValue={line.portionSize}
                          disabled={busy || line.isLocked}
                          aria-label={`${line.dishName} portion size`}
                          onBlur={(e) => {
                            const value = Number(e.target.value) || 1;
                            if (value === line.portionSize) return;
                            void onPatchLine(line, { portionSize: value });
                          }}
                        />
                        <span className="aes-portion__uom">{line.portionUom}</span>
                      </div>
                    </td>
                    <td className="aes-portion__cell--num">
                      {calc.expectedServings.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                    </td>
                    <td className="aes-portion__cell--num">
                      <strong>{calc.plannedServings.toLocaleString()}</strong>
                      <div className="aes-portion__meta">server: {line.plannedPortions}</div>
                    </td>
                    <td className="aes-portion__cell--num">
                      {calc.requiredUsableOutputDisplay.toLocaleString(undefined, { maximumFractionDigits: 3 })}{" "}
                      {calc.requiredUsableOutputUom}
                      <div className="aes-portion__meta">CALCULATED</div>
                    </td>
                    <td className="aes-portion__cell--num">
                      {line.costVisible && line.estimatedLineCost != null
                        ? `${event.currency} ${line.estimatedLineCost.toFixed(2)}`
                        : "Unavailable"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export default CulinaryEventStudioPortionPanel;
