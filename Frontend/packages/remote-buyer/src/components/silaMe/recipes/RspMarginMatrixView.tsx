import React, { useMemo, useState } from "react";
import { Compass } from "lucide-react";
import type { SilaRecipeListItem } from "../../../api/silaMe/silaRecipeApi";
import { formatCost, formatPercent, recipeLabel } from "./recipeFormat";
import "./RspLuxuryViews.css";

interface RspMarginMatrixViewProps {
  rows: SilaRecipeListItem[];
  onOpen: (row: SilaRecipeListItem) => void;
}

type Quadrant = "STAR" | "PUZZLE" | "PLOWHORSE" | "DOG" | "UNKNOWN";

interface MatrixPoint {
  row: SilaRecipeListItem;
  marginPct: number | null;
  velocity: number;
  x: number;
  y: number;
  quadrant: Quadrant;
}

const daysSince = (iso?: string | null): number | null => {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  return Math.max(0, (Date.now() - ms) / (1000 * 60 * 60 * 24));
};

const marginOf = (row: SilaRecipeListItem): number | null => {
  if (row.menuPrice != null && row.menuPrice > 0 && row.costPerServing != null) {
    return ((row.menuPrice - row.costPerServing) / row.menuPrice) * 100;
  }
  if (row.costPercent != null) return 100 - row.costPercent;
  return null;
};

const velocityOf = (row: SilaRecipeListItem): number => {
  const age = daysSince(row.lastSaleDate);
  if (age == null) return 0.12;
  if (age <= 7) return 0.92;
  if (age <= 30) return 0.72;
  if (age <= 90) return 0.45;
  return 0.22;
};

const quadrantOf = (marginPct: number | null, velocity: number): Quadrant => {
  if (marginPct == null) return "UNKNOWN";
  const highMargin = marginPct >= 50;
  const highVolume = velocity >= 0.5;
  if (highMargin && highVolume) return "STAR";
  if (highMargin && !highVolume) return "PUZZLE";
  if (!highMargin && highVolume) return "PLOWHORSE";
  return "DOG";
};

const quadrantClass: Record<Quadrant, string> = {
  STAR: "is-star",
  PUZZLE: "is-puzzle",
  PLOWHORSE: "is-plow",
  DOG: "is-dog",
  UNKNOWN: "is-unknown",
};

const quadrantLabel: Record<Quadrant, string> = {
  STAR: "Star",
  PUZZLE: "Puzzle",
  PLOWHORSE: "Plowhorse",
  DOG: "Dog",
  UNKNOWN: "Unpriced",
};

/** Live Margin & Menu Engineering Matrix — BCG-style profit quadrant from catalogue costing + last sale. */
const RspMarginMatrixView: React.FC<RspMarginMatrixViewProps> = ({ rows, onOpen }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const points = useMemo<MatrixPoint[]>(() => {
    return rows.map((row) => {
      const marginPct = marginOf(row);
      const velocity = velocityOf(row);
      const x = Math.min(96, Math.max(4, velocity * 100));
      const y = marginPct == null ? 50 : Math.min(96, Math.max(4, marginPct));
      return {
        row,
        marginPct,
        velocity,
        x,
        y,
        quadrant: quadrantOf(marginPct, velocity),
      };
    });
  }, [rows]);

  const selected = points.find((point) => point.row.id === selectedId) ?? points[0] ?? null;

  if (rows.length === 0) {
    return (
      <div className="rsp-matrix" data-testid="recipe-margin-matrix">
        <div className="rsp-matrix__empty">No formulations available for Margin Matrix.</div>
      </div>
    );
  }

  return (
    <div className="rsp-matrix" data-testid="recipe-margin-matrix">
      <section className="rsp-matrix__plot-card" aria-label="Menu engineering profit quadrant">
        <header className="rsp-matrix__plot-head">
          <div>
            <h2>
              <Compass size={18} aria-hidden /> Menu Engineering Profit Quadrant
            </h2>
            <p>Gross Profit Margin (%) vs. POS sales recency · Click a node to inspect pricing</p>
          </div>
          <div className="rsp-matrix__legend">
            <span className="is-star">Stars</span>
            <span className="is-puzzle">Puzzles</span>
            <span className="is-plow">Plowhorses</span>
            <span className="is-dog">Dogs</span>
          </div>
        </header>

        <div className="rsp-matrix__plot">
          <div className="rsp-matrix__vline" aria-hidden />
          <div className="rsp-matrix__hline" aria-hidden />
          <div className="rsp-matrix__corner rsp-matrix__corner--tl">
            PUZZLES <em>High Margin · Low Volume</em>
          </div>
          <div className="rsp-matrix__corner rsp-matrix__corner--tr">
            STARS <em>High Margin · High Volume</em>
          </div>
          <div className="rsp-matrix__corner rsp-matrix__corner--bl">
            DOGS <em>Low Margin · Low Volume</em>
          </div>
          <div className="rsp-matrix__corner rsp-matrix__corner--br">
            PLOWHORSES <em>Low Margin · High Volume</em>
          </div>
          <span className="rsp-matrix__axis-y">Gross Margin % ↑</span>
          <span className="rsp-matrix__axis-x">POS Sales Velocity →</span>

          <div className="rsp-matrix__nodes">
            {points.map((point) => {
              const active = selected?.row.id === point.row.id;
              return (
                <button
                  key={point.row.id}
                  type="button"
                  className={`rsp-matrix__node ${quadrantClass[point.quadrant]}${active ? " is-active" : ""}`}
                  style={{ left: `${point.x}%`, bottom: `${point.y}%` }}
                  title={`${point.row.name} · ${point.marginPct == null ? "Margin n/a" : `${point.marginPct.toFixed(1)}% GP`}`}
                  aria-label={`${point.row.name}, ${quadrantLabel[point.quadrant]}`}
                  onClick={() => setSelectedId(point.row.id)}
                  onDoubleClick={() => onOpen(point.row)}
                >
                  <span>{point.row.name.slice(0, 18)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <aside className="rsp-matrix__side" aria-label="Price simulator">
        {selected ? (
          <div className="rsp-matrix__sim">
            <span className={`rsp-matrix__badge ${quadrantClass[selected.quadrant]}`}>
              {quadrantLabel[selected.quadrant]}
            </span>
            <h3>{selected.row.name}</h3>
            <p className="rsp-matrix__sim-meta">
              {selected.row.recipeCode} · {recipeLabel(selected.row.status)} · v{selected.row.version}
            </p>
            <dl className="rsp-matrix__stats">
              <div>
                <dt>Portion cost</dt>
                <dd>
                  {selected.row.costPerServing == null
                    ? "Pending"
                    : formatCost(selected.row.costPerServing, selected.row.currency)}
                </dd>
              </div>
              <div>
                <dt>Menu price</dt>
                <dd>
                  {selected.row.menuPrice == null ? "—" : formatCost(selected.row.menuPrice, selected.row.currency)}
                </dd>
              </div>
              <div>
                <dt>Food cost %</dt>
                <dd>{formatPercent(selected.row.costPercent)}</dd>
              </div>
              <div>
                <dt>Gross margin %</dt>
                <dd>{selected.marginPct == null ? "—" : `${selected.marginPct.toFixed(1)}%`}</dd>
              </div>
              <div>
                <dt>Margin / portion</dt>
                <dd>
                  {selected.row.marginAmount == null
                    ? "—"
                    : formatCost(selected.row.marginAmount, selected.row.currency)}
                </dd>
              </div>
              <div>
                <dt>Last POS sale</dt>
                <dd>{selected.row.lastSaleDate ? selected.row.lastSaleDate.slice(0, 10) : "No sale recorded"}</dd>
              </div>
            </dl>
            <p className="rsp-matrix__note">
              Velocity uses last POS sale recency from Recipe Master — not estimated covers. Incomplete costing stays
              unpriced.
            </p>
            <button type="button" className="rsp-matrix__open" onClick={() => onOpen(selected.row)}>
              Open recipe
            </button>
          </div>
        ) : null}

        <div className="rsp-matrix__alerts">
          <h4>Catalogue signals</h4>
          <ul>
            {points.filter((p) => p.quadrant === "DOG").slice(0, 3).map((p) => (
              <li key={`dog-${p.row.id}`}>
                <strong>{p.row.name}</strong>
                <span>Low margin · low recent velocity</span>
              </li>
            ))}
            {points.filter((p) => p.quadrant === "UNKNOWN").slice(0, 3).map((p) => (
              <li key={`unk-${p.row.id}`}>
                <strong>{p.row.name}</strong>
                <span>Menu price or cost incomplete</span>
              </li>
            ))}
            {points.every((p) => p.quadrant !== "DOG" && p.quadrant !== "UNKNOWN") ? (
              <li>
                <strong>No critical margin alerts</strong>
                <span>on this catalogue page</span>
              </li>
            ) : null}
          </ul>
        </div>
      </aside>
    </div>
  );
};

export default RspMarginMatrixView;
