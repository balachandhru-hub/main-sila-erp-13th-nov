import React, { useMemo, useRef } from "react";
import { Printer } from "lucide-react";
import type { CulinaryStructuredRecipePayload } from "../../../../api/silaMe/silaCulinaryRecipesApi";
import { estimateNutritionFromPayload } from "./recipeNutritionEstimate";

interface RecipeCreationNutritionPanelProps {
  payload: CulinaryStructuredRecipePayload;
  onHeaderChange: (patch: Partial<CulinaryStructuredRecipePayload["header"]>) => void;
  onSaveDraft?: () => void;
}

const numOrEmpty = (v: number | null | undefined): string =>
  v == null || Number.isNaN(Number(v)) ? "" : String(v);

const RecipeCreationNutritionPanel: React.FC<RecipeCreationNutritionPanelProps> = ({
  payload,
  onHeaderChange,
  onSaveDraft,
}) => {
  const tagRef = useRef<HTMLDivElement>(null);
  const header = payload.header;
  const dishName = header.proposed_name || "Dish";
  const allergens = header.potential_allergens ?? [];
  const dietary = header.dietary_tags ?? [];

  const hasMacros =
    header.calories_kcal != null ||
    header.protein_g != null ||
    header.carbs_g != null ||
    header.fat_g != null;

  const preview = useMemo(() => {
    if (hasMacros) {
      return {
        calories_kcal: Number(header.calories_kcal ?? 0),
        protein_g: Number(header.protein_g ?? 0),
        carbs_g: Number(header.carbs_g ?? 0),
        fat_g: Number(header.fat_g ?? 0),
        fiber_g: Number(header.fiber_g ?? 0),
        nutrition_benefits: header.nutrition_benefits || "",
        nutrition_status: header.nutrition_status || "CHEF_ENTERED",
      };
    }
    return estimateNutritionFromPayload(payload);
  }, [hasMacros, header, payload]);

  const applyEstimate = () => {
    const est = estimateNutritionFromPayload(payload);
    onHeaderChange({
      calories_kcal: est.calories_kcal,
      protein_g: est.protein_g,
      carbs_g: est.carbs_g,
      fat_g: est.fat_g,
      fiber_g: est.fiber_g,
      nutrition_benefits: est.nutrition_benefits,
      nutrition_status: est.nutrition_status,
    });
  };

  const printTag = () => {
    const node = tagRef.current;
    if (!node) return;
    // Do not use noopener — Chrome returns null and we cannot write the tag HTML.
    const win = window.open("", "_blank", "width=480,height=720");
    if (!win) return;
    win.document.write(`<!doctype html><html><head><title>${dishName} — dish tag</title>
<style>
  @page { size: 90mm 120mm; margin: 6mm; }
  body { font-family: Georgia, "Times New Roman", serif; color: #1a2a3a; margin: 0; background: #fff; }
  .tag { border: 2px solid #0f2744; padding: 14px 16px; border-radius: 4px; }
  .tag h1 { font-size: 22px; margin: 0 0 6px; letter-spacing: 0.02em; }
  .tag .meta { font-size: 11px; color: #5b6b7c; margin-bottom: 10px; text-transform: uppercase; letter-spacing: 0.08em; }
  .cover { width: 100%; max-height: 160px; object-fit: cover; border-radius: 2px; margin-bottom: 10px; }
  .cals { font-size: 28px; font-weight: 700; margin: 8px 0 4px; }
  .macros { display: flex; gap: 12px; font-size: 12px; margin-bottom: 10px; }
  .macros span { border: 1px solid #d5e6f5; padding: 4px 8px; }
  .section { font-size: 12px; margin-top: 8px; line-height: 1.45; }
  .section strong { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; color: #5b6b7c; margin-bottom: 2px; }
  .allergen { color: #9f1239; font-weight: 700; }
  .foot { margin-top: 14px; font-size: 9px; color: #8a9aab; border-top: 1px solid #e5eef7; padding-top: 8px; }
</style></head><body>${node.innerHTML}</body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div className="rcs-nutrition" data-testid="recipe-creation-nutrition">
      <div className="rcs-toolbar">
        <div>
          <strong>Nutrition &amp; allergens</strong>
          <div className="rcs-header__meta">
            Calorie details and benefits for service. Print a dish tag for the pass or buffet line.
          </div>
        </div>
        <div className="rcs-toolbar__actions">
          <button type="button" className="rcs-secondary" onClick={applyEstimate}>
            Estimate calories
          </button>
          <button type="button" className="rcs-primary" onClick={printTag}>
            <Printer size={14} aria-hidden /> Print dish tag
          </button>
        </div>
      </div>

      <div className="rcs-form-grid">
        <label>
          Calories (kcal / portion)
          <input
            type="number"
            min={0}
            step={1}
            value={numOrEmpty(header.calories_kcal)}
            placeholder={String(preview.calories_kcal)}
            onChange={(e) =>
              onHeaderChange({
                calories_kcal: e.target.value === "" ? null : Number(e.target.value),
                nutrition_status: header.nutrition_status === "UNAVAILABLE_OR_UNVERIFIED" ? "CHEF_ENTERED" : header.nutrition_status,
              })
            }
          />
        </label>
        <label>
          Protein (g)
          <input
            type="number"
            min={0}
            step={0.1}
            value={numOrEmpty(header.protein_g)}
            placeholder={String(preview.protein_g)}
            onChange={(e) =>
              onHeaderChange({ protein_g: e.target.value === "" ? null : Number(e.target.value) })
            }
          />
        </label>
        <label>
          Carbs (g)
          <input
            type="number"
            min={0}
            step={0.1}
            value={numOrEmpty(header.carbs_g)}
            placeholder={String(preview.carbs_g)}
            onChange={(e) =>
              onHeaderChange({ carbs_g: e.target.value === "" ? null : Number(e.target.value) })
            }
          />
        </label>
        <label>
          Fat (g)
          <input
            type="number"
            min={0}
            step={0.1}
            value={numOrEmpty(header.fat_g)}
            placeholder={String(preview.fat_g)}
            onChange={(e) =>
              onHeaderChange({ fat_g: e.target.value === "" ? null : Number(e.target.value) })
            }
          />
        </label>
        <label>
          Fiber (g)
          <input
            type="number"
            min={0}
            step={0.1}
            value={numOrEmpty(header.fiber_g)}
            placeholder={String(preview.fiber_g)}
            onChange={(e) =>
              onHeaderChange({ fiber_g: e.target.value === "" ? null : Number(e.target.value) })
            }
          />
        </label>
        <label>
          Nutrition status
          <input
            readOnly
            value={
              ({
                AI_ESTIMATED: "AI estimated",
                CHEF_ENTERED: "Chef entered",
                UNAVAILABLE_OR_UNVERIFIED: "Unavailable / unverified",
              } as Record<string, string>)[header.nutrition_status || preview.nutrition_status] ||
              header.nutrition_status ||
              preview.nutrition_status
            }
          />
        </label>
        <label className="wide">
          Health benefits
          <textarea
            rows={3}
            value={header.nutrition_benefits ?? ""}
            placeholder={preview.nutrition_benefits}
            onChange={(e) => onHeaderChange({ nutrition_benefits: e.target.value || null })}
          />
        </label>
        <label className="wide">
          Dietary tags
          <input
            value={dietary.join(", ")}
            onChange={(e) =>
              onHeaderChange({
                dietary_tags: e.target.value
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
          />
        </label>
        <label className="wide">
          Potential allergens
          <input
            value={allergens.join(", ")}
            onChange={(e) =>
              onHeaderChange({
                potential_allergens: e.target.value
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
          />
        </label>
        <label className="wide">
          Cross-contact warnings
          <input
            value={(header.cross_contact_warnings ?? []).join(", ")}
            onChange={(e) =>
              onHeaderChange({
                cross_contact_warnings: e.target.value
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
          />
        </label>
      </div>

      <div className="rcs-dish-tag-wrap">
        <div className="rcs-toolbar" style={{ marginBottom: 8 }}>
          <div>
            <strong>Printable dish tag</strong>
            <div className="rcs-header__meta">Keep this card in front of the dish on the line or buffet.</div>
          </div>
          {onSaveDraft ? (
            <button type="button" className="rcs-secondary" onClick={onSaveDraft}>
              Save nutrition
            </button>
          ) : null}
        </div>
        <div className="rcs-dish-tag" ref={tagRef} data-testid="recipe-dish-tag-preview">
          <div className="tag">
            {header.cover_image_data_url ? (
              <img className="cover" src={header.cover_image_data_url} alt="" />
            ) : null}
            <h1>{dishName}</h1>
            <div className="meta">
              {[header.cuisine, header.category].filter(Boolean).join(" · ") || "Culinary"}
              {header.serving_size
                ? ` · ${header.serving_size}${header.serving_uom || "G"} / portion`
                : ""}
            </div>
            <div className="cals">
              {Math.round(Number(header.calories_kcal ?? preview.calories_kcal))} kcal
            </div>
            <div className="macros">
              <span>P {Number(header.protein_g ?? preview.protein_g)}g</span>
              <span>C {Number(header.carbs_g ?? preview.carbs_g)}g</span>
              <span>F {Number(header.fat_g ?? preview.fat_g)}g</span>
              <span>Fi {Number(header.fiber_g ?? preview.fiber_g)}g</span>
            </div>
            {allergens.length ? (
              <div className="section">
                <strong>Allergens</strong>
                <span className="allergen">{allergens.join(" · ")}</span>
              </div>
            ) : (
              <div className="section">
                <strong>Allergens</strong>
                None flagged — verify before service
              </div>
            )}
            {dietary.length ? (
              <div className="section">
                <strong>Dietary</strong>
                {dietary.join(" · ")}
              </div>
            ) : null}
            <div className="section">
              <strong>Benefits</strong>
              {header.nutrition_benefits || preview.nutrition_benefits}
            </div>
            <div className="foot">SILA Culinary · dish tag · not a lab certificate</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RecipeCreationNutritionPanel;
