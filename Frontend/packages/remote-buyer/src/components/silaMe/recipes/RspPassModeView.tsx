import React, { useEffect, useMemo, useState } from "react";
import { Check, Flame, Timer } from "lucide-react";
import { getRecipe, type SilaRecipeDetail, type SilaRecipeListItem } from "../../../api/silaMe/silaRecipeApi";
import { formatCost, formatQty, recipeLabel } from "./recipeFormat";
import SilaRecipePicture from "./SilaRecipePicture";
import "./RspLuxuryViews.css";

interface RspPassModeViewProps {
  rows: SilaRecipeListItem[];
  onOpen: (row: SilaRecipeListItem) => void;
}

const SCALE_PRESETS = [0.5, 1, 2, 5] as const;

/** OLED Kitchen Pass Mode — distraction-free station prep from the Recipe Studio catalogue. */
const RspPassModeView: React.FC<RspPassModeViewProps> = ({ rows, onOpen }) => {
  const [selectedId, setSelectedId] = useState<string | null>(rows[0]?.id ?? null);
  const [detail, setDetail] = useState<SilaRecipeDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const selectedRow = useMemo(
    () => rows.find((row) => row.id === selectedId) ?? rows[0] ?? null,
    [rows, selectedId],
  );

  useEffect(() => {
    if (!rows.some((row) => row.id === selectedId)) {
      setSelectedId(rows[0]?.id ?? null);
    }
  }, [rows, selectedId]);

  useEffect(() => {
    if (!selectedRow) {
      setDetail(null);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setScale(1);
    setChecked({});
    getRecipe(selectedRow.id)
      .then((result) => {
        if (!cancelled) setDetail(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setDetail(null);
          setError(err instanceof Error ? err.message : "Could not load recipe for Pass Mode.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedRow?.id]);

  if (rows.length === 0) {
    return (
      <div className="rsp-pass" data-testid="recipe-pass-mode">
        <div className="rsp-pass__empty">No formulations available for Pass Mode.</div>
      </div>
    );
  }

  const ingredients = detail?.ingredients ?? [];
  const baseServings = detail?.servingQty || selectedRow?.servingQty || 1;
  const scaledServings = baseServings * scale;
  const batchCost =
    detail?.totalCost != null ? detail.totalCost * scale : selectedRow?.totalCost != null ? selectedRow.totalCost * scale : null;

  return (
    <div className="rsp-pass" data-testid="recipe-pass-mode">
      <aside className="rsp-pass__rail" aria-label="Active station recipes">
        <div className="rsp-pass__rail-head">
          <div>
            <span className="rsp-pass__eyebrow">
              <Flame size={12} aria-hidden /> Live Kitchen Pass
            </span>
            <h2>Active Station Cards</h2>
          </div>
          <span className="rsp-pass__count">{rows.length} Formulations</span>
        </div>
        <div className="rsp-pass__list" role="list">
          {rows.map((row) => {
            const active = row.id === selectedRow?.id;
            return (
              <button
                key={row.id}
                type="button"
                role="listitem"
                className={`rsp-pass__item${active ? " is-active" : ""}`}
                onClick={() => setSelectedId(row.id)}
              >
                <div className="rsp-pass__item-main">
                  <span className="rsp-pass__item-meta">
                    {row.familyName || row.category || recipeLabel(row.itemMode)} · v{row.version}
                    {row.posCode ? ` · ${row.posCode}` : ""}
                  </span>
                  <strong>{row.name}</strong>
                </div>
                <span className="rsp-pass__item-cost">
                  {row.costPerServing == null ? "—" : formatCost(row.costPerServing, row.currency)}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      <section className="rsp-pass__canvas" aria-label="Pass tablet canvas">
        {!selectedRow ? null : (
          <>
            <header className="rsp-pass__canvas-head">
              <div>
                <div className="rsp-pass__canvas-meta">
                  <span>{recipeLabel(selectedRow.itemMode)}</span>
                  <span>·</span>
                  <span>
                    {formatQty(selectedRow.servingQty)} {selectedRow.servingUom}
                  </span>
                  {selectedRow.posCode ? (
                    <>
                      <span>·</span>
                      <span>POS {selectedRow.posCode}</span>
                    </>
                  ) : null}
                </div>
                <h2>{selectedRow.name}</h2>
              </div>
              <div className="rsp-pass__metrics">
                <div>
                  <em>Batch cost</em>
                  <strong>{batchCost == null ? "—" : formatCost(batchCost, selectedRow.currency)}</strong>
                </div>
                <div>
                  <em>Target yield</em>
                  <strong>
                    {formatQty(scaledServings)} {selectedRow.servingUom}
                  </strong>
                </div>
              </div>
            </header>

            <div className="rsp-pass__scaler">
              <div className="rsp-pass__scaler-top">
                <span>
                  <Timer size={14} aria-hidden /> Batch &amp; Yield Scaler ({scale}x)
                </span>
                <div className="rsp-pass__scaler-presets">
                  {SCALE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={scale === preset ? "is-active" : undefined}
                      onClick={() => setScale(preset)}
                    >
                      {preset}x
                    </button>
                  ))}
                </div>
              </div>
              <label className="rsp-pass__scaler-range">
                <span>Custom</span>
                <input
                  type="range"
                  min={0.5}
                  max={10}
                  step={0.5}
                  value={scale}
                  onChange={(event) => setScale(Number(event.target.value))}
                />
                <strong>{scale}x</strong>
              </label>
            </div>

            <div className="rsp-pass__plating">
              <SilaRecipePicture
                recipeId={selectedRow.id}
                hasPicture={Boolean(selectedRow.hasPicture)}
                placeholderTitle={selectedRow.name}
                placeholderCategory={selectedRow.category}
                placeholderFamily={selectedRow.familyName}
                variant="catalog"
                locked
              />
              <div className="rsp-pass__plating-caption">Plating Blueprint · Kitchen Pass</div>
            </div>

            <div className="rsp-pass__mise">
              <div className="rsp-pass__mise-head">
                <h3>Mise-en-Place Checklist</h3>
                <button type="button" onClick={() => setChecked({})}>
                  Clear checks
                </button>
              </div>
              {loading ? <p className="rsp-pass__hint">Loading ingredients…</p> : null}
              {error ? <p className="rsp-pass__hint rsp-pass__hint--error">{error}</p> : null}
              {!loading && !error && ingredients.length === 0 ? (
                <p className="rsp-pass__hint">No ingredient lines on this version.</p>
              ) : null}
              <div className="rsp-pass__mise-grid">
                {ingredients.map((ingredient) => {
                  const key = ingredient.id;
                  const isOn = Boolean(checked[key]);
                  const qty = ingredient.quantity * scale;
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`rsp-pass__mise-item${isOn ? " is-checked" : ""}`}
                      onClick={() => setChecked((prev) => ({ ...prev, [key]: !prev[key] }))}
                    >
                      <span className="rsp-pass__check">{isOn ? <Check size={14} aria-hidden /> : null}</span>
                      <span className="rsp-pass__mise-text">
                        <strong>{ingredient.itemName}</strong>
                        {ingredient.subRecipeId ? <em>Sub-recipe</em> : null}
                      </span>
                      <span className="rsp-pass__mise-qty">
                        {formatQty(qty)} {ingredient.uom}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {detail?.preparationSteps ? (
              <div className="rsp-pass__steps">
                <h3>Pass Execution Notes</h3>
                <pre>{detail.preparationSteps}</pre>
              </div>
            ) : null}

            <div className="rsp-pass__footer">
              <button type="button" className="rsp-pass__open" onClick={() => onOpen(selectedRow)}>
                Open full recipe
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
};

export default RspPassModeView;
