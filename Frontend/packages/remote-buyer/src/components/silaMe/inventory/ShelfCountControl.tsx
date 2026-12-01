import React from "react";
import { Minus, Plus } from "lucide-react";
import { formatQty, type SilaProductClass } from "../../../api/silaMe/silaInventoryApi";
import { composeQty, isBottleItem, openBottleStats, splitSealedFraction } from "./liveInventoryModel";
import "./ShelfCountControl.css";

interface ShelfCountControlProps {
  materialCode: string;
  description?: string | null;
  baseUom: string;
  productClass?: string | null;
  /** Quantity on the books. */
  book: number;
  /** Counted quantity (sealed units plus the open bottle as a fraction). */
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

/** Shelf Count Mode: sealed units with a stepper and the open bottle by its level. */
const ShelfCountControl: React.FC<ShelfCountControlProps> = ({ materialCode, description, baseUom, productClass, book, value, onChange, disabled }) => {
  const probe = { description: description ?? "", baseUom, productClass: (productClass ?? undefined) as SilaProductClass | undefined };
  const bottle = isBottleItem(probe);
  const split = bottle ? splitSealedFraction(value) : { sealed: value, fraction: 0 };
  const open = openBottleStats(probe, value);
  const variance = Math.round((value - book) * 1000) / 1000;
  const set = (next: number) => onChange(Math.max(0, Math.round(next * 1000) / 1000));

  return (
    <div className="scc" data-testid="shelf-count-control">
      <div className="scc__title">Shelf Count Mode</div>
      <div className="scc__row">
        <div className="scc__stepper" aria-label="Sealed count">
          <button
            type="button"
            aria-label="Decrease"
            disabled={disabled || value < 1}
            onClick={() => set(bottle ? composeQty(Math.max(0, split.sealed - 1), split.fraction) : value - 1)}
          >
            <Minus size={18} />
          </button>
          {bottle ? (
            <span className="scc__num">{split.sealed}</span>
          ) : (
            <input
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              value={Number.isFinite(value) ? value : 0}
              disabled={disabled}
              aria-label={`Counted quantity for ${materialCode}`}
              onChange={(event) => set(Number(event.target.value))}
            />
          )}
          <button type="button" aria-label="Increase" disabled={disabled} onClick={() => set(bottle ? composeQty(split.sealed + 1, split.fraction) : value + 1)}>
            <Plus size={18} />
          </button>
        </div>
        <div className="scc__sum">
          <strong>{formatQty(value)} {baseUom}</strong>
          <small className={variance === 0 ? "" : variance > 0 ? "is-pos" : "is-neg"}>
            {variance === 0 ? "On book" : `${variance > 0 ? "+" : ""}${formatQty(variance)} vs book ${formatQty(book)}`}
          </small>
        </div>
      </div>
      {bottle && (
        <div className="scc__open">
          <label>
            <span>Open bottle level</span>
            <input
              type="range"
              min={0}
              max={0.999}
              step={0.001}
              value={split.fraction}
              disabled={disabled}
              aria-label={`Open bottle level for ${materialCode}`}
              onChange={(event) => set(composeQty(split.sealed, Number(event.target.value)))}
            />
          </label>
          <small>{open.openRemainingMl != null ? `${open.openRemainingMl} ml left · ${open.openConsumedMl} ml used` : "No open bottle"}</small>
        </div>
      )}
    </div>
  );
};

export default ShelfCountControl;
