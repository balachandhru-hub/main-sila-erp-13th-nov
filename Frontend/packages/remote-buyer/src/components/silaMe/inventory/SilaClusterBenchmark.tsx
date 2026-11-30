import React from "react";
import { silaLabel } from "../../../api/silaMe/silaInventoryApi";
import type { SilaLocationValue } from "../../../api/silaMe/silaInventoryControlApi";
import { exactMoney } from "./silaMoneyFormat";

const VISIBLE_ROWS = 6;

interface SilaClusterBenchmarkProps {
  rows: SilaLocationValue[];
  currency?: string | null;
  /** The location the dashboard is scoped to, if any. */
  selectedLocationId?: string;
  /** A location row was clicked; undefined clears the scope ("All Cluster"). */
  onSelect: (locationId: string | undefined) => void;
}

type Tone = "high" | "open" | "ok";

const toneOf = (row: SilaLocationValue): { tone: Tone; label: string } => {
  const severe = row.severeAlerts ?? 0;
  const open = row.openAlerts ?? 0;
  if (severe > 0) return { tone: "high", label: `${severe} High priority` };
  if (open > 0) return { tone: "open", label: `${open} Open` };
  return { tone: "ok", label: "Optimal" };
};

/** Outlet risk and valuation matrix: the stock value, par coverage and open alerts of each location, ranked by value. */
const SilaClusterBenchmark: React.FC<SilaClusterBenchmarkProps> = ({ rows, currency, selectedLocationId, onSelect }) => {
  const locations = rows.filter((row) => !row.aggregated);
  const visible = locations.slice(0, VISIBLE_ROWS);
  const hidden = locations.slice(VISIBLE_ROWS);
  const aggregated = rows.find((row) => row.aggregated);
  const remainingCount = hidden.length + (aggregated?.locationCount ?? 0);
  const remainingValue = hidden.reduce((sum, row) => sum + row.value, 0) + (aggregated?.value ?? 0);
  const remainingShare = hidden.reduce((sum, row) => sum + row.sharePercent, 0) + (aggregated?.sharePercent ?? 0);

  return (
    <section className="lic-bench lic-card" aria-labelledby="lic-bench-title" data-testid="cluster-portfolio-benchmark">
      <div className="lic-bench__head">
        <div>
          <span className="lic-bench__eyebrow">Cluster Portfolio Benchmark</span>
          <h2 id="lic-bench-title">Outlet Risk &amp; Valuation Matrix</h2>
          <p>Click any outlet or store to scope the entire dashboard</p>
        </div>
        <button type="button" className="lic-bench__all" onClick={() => onSelect(undefined)} disabled={!selectedLocationId}>
          All Cluster
        </button>
      </div>

      {visible.length === 0 ? (
        <p className="lic-bench__empty">No inventory value for the selected context.</p>
      ) : (
        <ul className="lic-bench__list">
          {visible.map((row) => {
            const { tone, label } = toneOf(row);
            const selected = row.locationId === selectedLocationId;
            const par = row.parPercent;
            return (
              <li key={row.locationId}>
                <div
                  className={`lic-bench__row${selected ? " is-selected" : ""}`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected}
                  onClick={() => onSelect(row.locationId)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelect(row.locationId);
                    }
                  }}
                >
                  <div className="lic-bench__main">
                    <div className="lic-bench__id">
                      <span className="lic-bench__code">{row.locationCode}</span>
                      <strong title={row.locationName}>{row.locationName}</strong>
                      <small>• {silaLabel(row.locationType)}</small>
                    </div>
                    <div className="lic-bench__par">
                      {par == null ? (
                        <span className="lic-bench__nopar">No par levels set</span>
                      ) : (
                        <>
                          <span className="lic-bench__bar"><span style={{ width: `${Math.min(100, Math.max(0, par))}%` }} /></span>
                          <span className="lic-bench__pct">{par}% Par</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="lic-bench__side">
                    <div>
                      <strong className="lic-bench__value" title={`${row.sharePercent}% of the total`}>{exactMoney(row.value, currency)}</strong>
                      <span className={`lic-bench__badge lic-bench__badge--${tone}`}>{label}</span>
                    </div>
                    <button
                      type="button"
                      className="lic-bench__inspect"
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelect(row.locationId);
                      }}
                    >
                      Inspect
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {remainingCount > 0 && (
        <div className="lic-bench__foot">
          <span>
            Remaining {remainingCount} {remainingCount === 1 ? "Unit" : "Units"}: <strong>{exactMoney(remainingValue, currency)}</strong>
          </span>
          <span>{remainingShare.toFixed(1)}% Share</span>
        </div>
      )}
    </section>
  );
};

export default SilaClusterBenchmark;
