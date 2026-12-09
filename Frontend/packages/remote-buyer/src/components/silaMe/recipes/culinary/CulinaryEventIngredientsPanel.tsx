import React, { useMemo, useState } from "react";
import { LayoutGrid, List, Rows3, Search } from "lucide-react";
import type { SilaCulinaryMaterialPreviewLine } from "../../../../api/silaMe/silaCulinaryEventMenuApi";
import MaterialThumb from "../../shared/MaterialThumb";
import { consolidateEventMaterials, type EventMenuDensity } from "./culinaryEventMenuHelpers";
import "./CulinaryEventStudioPanels.css";

interface CulinaryEventIngredientsPanelProps {
  materials: SilaCulinaryMaterialPreviewLine[];
  kitchenLabel?: string | null;
  sisterLocationLabel?: string | null;
  onOpenProcurement?: () => void;
}

type AvailabilityFilter = "ALL" | "AVAILABLE" | "SHORT" | "UNKNOWN";

function availabilityOf(m: SilaCulinaryMaterialPreviewLine): {
  code: AvailabilityFilter;
  label: string;
  tone: "green" | "amber" | "red" | "blue";
} {
  const required = Number(m.requiredQty) || 0;
  const onHand = m.onHandStock != null ? Number(m.onHandStock) : null;
  const indicator = (m.stockIndicator || "").toUpperCase();
  if (onHand == null && !indicator) return { code: "UNKNOWN", label: "Unknown", tone: "blue" };
  if (indicator.includes("OUT") || (onHand != null && onHand <= 0 && required > 0)) {
    return { code: "SHORT", label: "Out of stock", tone: "red" };
  }
  if (
    indicator.includes("SHORT") ||
    indicator.includes("INSUFF") ||
    indicator.includes("LOW") ||
    (onHand != null && required > onHand)
  ) {
    return { code: "SHORT", label: "Shortage", tone: "amber" };
  }
  if (indicator.includes("SUFF") || indicator.includes("OK") || (onHand != null && onHand >= required)) {
    return { code: "AVAILABLE", label: "Available", tone: "green" };
  }
  return { code: "UNKNOWN", label: indicator || "Unknown", tone: "blue" };
}

const CulinaryEventIngredientsPanel: React.FC<CulinaryEventIngredientsPanelProps> = ({
  materials,
  kitchenLabel,
  sisterLocationLabel,
  onOpenProcurement,
}) => {
  const [density, setDensity] = useState<EventMenuDensity>("grid");
  const [query, setQuery] = useState("");
  const [availability, setAvailability] = useState<AvailabilityFilter>("ALL");

  const consolidated = useMemo(
    () =>
      consolidateEventMaterials(materials, {
        kitchenLabel,
        sisterLocationLabel: sisterLocationLabel || "Central Store",
      }),
    [materials, kitchenLabel, sisterLocationLabel],
  );
  const prLines = consolidated.filter((row) => row.shortageQty > 0);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return materials.filter((m) => {
      const avail = availabilityOf(m);
      if (availability !== "ALL" && avail.code !== availability) return false;
      if (!q) return true;
      const hay = [
        m.ingredientName,
        m.materialCode,
        m.materialDescription,
        m.dishName,
        m.recipeCode,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [materials, query, availability]);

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
          <ul className="aep-ing-pr-list">
            {prLines.map((row) => (
              <li key={row.key} className="aep-ing-pr-row">
                <MaterialThumb
                  description={row.materialDescription || row.ingredientName}
                  size={44}
                  productClass="FOOD"
                />
                <div className="aep-ing-pr-row__body">
                  <div className="aep-ing-pr-row__top">
                    <strong>
                      {row.materialCode
                        ? `${row.materialCode} — ${row.materialDescription || row.ingredientName}`
                        : row.ingredientName}
                    </strong>
                    <span className="aep-status-pill aep-status-pill--warning">SHORT</span>
                  </div>
                  <div className="aep-ing-pr-row__qty">
                    <span>
                      Required {row.requiredQty} {row.uom}
                    </span>
                    <span>
                      On hand {row.onHandQty != null ? `${row.onHandQty} ${row.uom}` : "—"}
                    </span>
                    <span className="aep-shortage">
                      Shortage {row.shortageQty} {row.uom}
                    </span>
                  </div>
                  <div className="aep-ing-pr-row__meta">
                    {row.recommendedTransferFrom
                      ? `Transfer ${row.transferQty} ${row.uom} from ${row.recommendedTransferFrom}`
                      : "No transfer location"}
                    {" · "}
                    {row.dishes.join(", ")}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="aep-panel">
        <header className="aep-panel__head">
          <div>
            <h3>Ingredients</h3>
            <p className="aep-panel__hint">
              {kitchenLabel ? `Kitchen stock at ${kitchenLabel}. ` : ""}
              Live Inventory–style availability with material pictures.
            </p>
          </div>
          <div className="aep-density aep-density--icons" role="group" aria-label="Ingredient view">
            {(
              [
                { id: "grid" as const, Icon: LayoutGrid, label: "Cards" },
                { id: "compact" as const, Icon: Rows3, label: "Compact" },
                { id: "list" as const, Icon: List, label: "List" },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                className={density === mode.id ? "is-active" : undefined}
                title={mode.label}
                aria-label={mode.label}
                aria-pressed={density === mode.id}
                onClick={() => setDensity(mode.id)}
              >
                <mode.Icon size={14} />
              </button>
            ))}
          </div>
        </header>

        <div className="aep-ing-toolbar">
          <label className="aep-ing-search">
            <Search size={14} aria-hidden="true" />
            <input
              className="sila-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ingredients, materials, dishes…"
              aria-label="Search ingredients"
            />
          </label>
          <div className="aep-ing-avail-filters" role="group" aria-label="Availability filter">
            {(
              [
                { id: "ALL", label: "All" },
                { id: "AVAILABLE", label: "Available" },
                { id: "SHORT", label: "Shortage" },
                { id: "UNKNOWN", label: "Unknown" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                className={availability === f.id ? "is-active" : undefined}
                onClick={() => setAvailability(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {materials.length === 0 ? (
          <p className="aep-empty">No ingredient explosion yet. Prepare the event or open Readiness.</p>
        ) : visible.length === 0 ? (
          <p className="aep-empty">No ingredients match the current search / availability filter.</p>
        ) : (
          <div className={`aep-ing-board aep-ing-board--${density} aep-ing-board--vault`}>
            {visible.map((m, idx) => {
              const required = Number(m.requiredQty) || 0;
              const onHand = m.onHandStock != null ? Number(m.onHandStock) : null;
              const shortage = onHand == null ? null : Math.max(0, required - onHand);
              const needsTransfer = shortage != null && shortage > 0;
              const avail = availabilityOf(m);
              const coverPct =
                onHand == null || required <= 0
                  ? null
                  : Math.max(0, Math.min(100, Math.round((onHand / required) * 100)));
              return (
                <article
                  key={`${m.dishName}-${m.ingredientName}-${idx}`}
                  className={`aep-ing-vault aep-ing-vault--${avail.tone}`}
                  data-testid="event-ingredient-card"
                >
                  <div className="aep-ing-vault__head">
                    <MaterialThumb
                      description={m.materialDescription || m.ingredientName}
                      size={density === "list" ? 40 : 58}
                      productClass="FOOD"
                    />
                    <div className="aep-ing-vault__headtxt">
                      <div className="aep-ing-vault__top">
                        <code>{m.materialCode || "UNMAPPED"}</code>
                        <span className={`aep-status-pill aep-status-pill--${avail.tone === "green" ? "passed" : avail.tone === "amber" ? "warning" : avail.tone === "red" ? "blocked" : "neutral"}`}>
                          {avail.label}
                        </span>
                      </div>
                      <strong className="aep-ing-vault__name">{m.materialDescription || m.ingredientName}</strong>
                      <span className="aep-ing-vault__dish">{m.dishName}</span>
                    </div>
                  </div>
                  <div className="aep-ing-vault__qty">
                    <div>
                      <em>Required</em>
                      <strong>
                        {required} <span>{m.recipeUom}</span>
                      </strong>
                    </div>
                    <div>
                      <em>Available</em>
                      <strong>
                        {onHand != null ? onHand : "—"}{" "}
                        <span>{m.baseUom || m.recipeUom}</span>
                      </strong>
                    </div>
                  </div>
                  {coverPct != null ? (
                    <div className="aep-ing-vault__bar" aria-hidden="true">
                      <i style={{ width: `${coverPct}%` }} className={coverPct < 100 ? "is-low" : undefined} />
                    </div>
                  ) : null}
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
