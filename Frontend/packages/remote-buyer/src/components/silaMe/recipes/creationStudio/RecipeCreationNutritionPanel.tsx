import React, { useMemo, useRef } from "react";
import { Printer } from "lucide-react";
import type { CulinaryStructuredRecipePayload } from "../../../../api/silaMe/silaCulinaryRecipesApi";
import {
  estimateNutritionFromPayload,
  scoreAllergyFactor,
  type AllergyFactor,
} from "./recipeNutritionEstimate";

interface RecipeCreationNutritionPanelProps {
  payload: CulinaryStructuredRecipePayload;
  onHeaderChange: (patch: Partial<CulinaryStructuredRecipePayload["header"]>) => void;
  onSaveDraft?: () => void;
}

const numOrEmpty = (v: number | null | undefined): string =>
  v == null || Number.isNaN(Number(v)) ? "" : String(v);

const ALLERGY_OPTIONS: Array<{ id: AllergyFactor; label: string }> = [
  { id: "NONE", label: "None flagged" },
  { id: "LOW", label: "Low" },
  { id: "MEDIUM", label: "Medium" },
  { id: "HIGH", label: "High" },
];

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
  const crossContact = header.cross_contact_warnings ?? [];
  const about =
    (header.description || "").trim() ||
    "Culinary recipe prepared to SILA hospitality standards for outlet service.";

  const hasMacros =
    header.calories_kcal != null ||
    header.protein_g != null ||
    header.carbs_g != null ||
    header.fat_g != null;

  const preview = useMemo(() => estimateNutritionFromPayload(payload), [payload]);

  const calories = Number(header.calories_kcal ?? preview.calories_kcal);
  const protein = Number(header.protein_g ?? preview.protein_g);
  const carbs = Number(header.carbs_g ?? preview.carbs_g);
  const fat = Number(header.fat_g ?? preview.fat_g);
  const fiber = Number(header.fiber_g ?? preview.fiber_g);
  const sugar = Number(header.sugar_g ?? preview.sugar_g);
  const sodium = Number(header.sodium_mg ?? preview.sodium_mg);
  const allergyFactor = (header.allergy_factor || preview.allergy_factor) as AllergyFactor;
  const allergyMeta = scoreAllergyFactor(allergens, payload.ingredients.map((i) => i.description).join(" "));
  const allergyLabel =
    ALLERGY_OPTIONS.find((o) => o.id === allergyFactor)?.label || preview.allergy_factor_label;
  const allergyNotes = header.allergy_notes || allergyMeta.allergy_notes || preview.allergy_notes;
  const benefits = header.nutrition_benefits || preview.nutrition_benefits;
  const nutritionStatus = header.nutrition_status || preview.nutrition_status;

  const applyEstimate = () => {
    const est = estimateNutritionFromPayload(payload);
    onHeaderChange({
      calories_kcal: est.calories_kcal,
      protein_g: est.protein_g,
      carbs_g: est.carbs_g,
      fat_g: est.fat_g,
      fiber_g: est.fiber_g,
      sugar_g: est.sugar_g,
      sodium_mg: est.sodium_mg,
      allergy_factor: est.allergy_factor,
      allergy_notes: est.allergy_notes,
      nutrition_benefits: est.nutrition_benefits,
      nutrition_status: est.nutrition_status,
      potential_allergens: allergens.length ? allergens : header.potential_allergens,
    });
  };

  const printTag = () => {
    const node = tagRef.current;
    if (!node) return;
    // Do not use noopener — Chrome returns null and we cannot write the tag HTML.
    const win = window.open("", "_blank", "width=520,height=860");
    if (!win) return;
    win.document.write(`<!doctype html><html><head><title>${dishName} — dish tag</title>
<style>
  @page { size: 100mm 150mm; margin: 5mm; }
  body { font-family: Georgia, "Times New Roman", serif; color: #0f2744; margin: 0; background: #fff; }
  .tag { border: 2px solid #0f2744; padding: 14px 16px; border-radius: 8px; }
  .brand { font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: #0b6bcb; font-weight: 700; margin-bottom: 8px; font-family: system-ui, sans-serif; }
  .tag h1 { font-size: 22px; margin: 0 0 6px; letter-spacing: 0.01em; }
  .tag .meta, .tag .serving { font-size: 11px; color: #5b6b7c; margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.06em; font-family: system-ui, sans-serif; }
  .cover { width: 100%; max-height: 150px; object-fit: cover; border-radius: 4px; margin-bottom: 10px; }
  .cals { font-size: 28px; font-weight: 700; margin: 8px 0 4px; }
  .macros { display: flex; flex-wrap: wrap; gap: 6px; font-size: 11px; margin-bottom: 10px; font-family: system-ui, sans-serif; }
  .macros span { border: 1px solid #d5e6f5; padding: 4px 8px; border-radius: 999px; background: #f7fbff; }
  .factor { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; font-family: system-ui, sans-serif; margin: 6px 0 8px; }
  .factor-NONE { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
  .factor-LOW { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
  .factor-MEDIUM { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
  .factor-HIGH { background: #fff1f2; color: #be123c; border: 1px solid #fecdd3; }
  .section { font-size: 12px; margin-top: 8px; line-height: 1.45; }
  .section strong { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; color: #5b6b7c; margin-bottom: 2px; font-family: system-ui, sans-serif; }
  .allergen { color: #9f1239; font-weight: 700; }
  .chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 2px; }
  .chips em { font-style: normal; border: 1px solid #d5e6f5; border-radius: 999px; padding: 2px 8px; font-size: 10px; font-family: system-ui, sans-serif; background: #fff; }
  .foot { margin-top: 12px; font-size: 9px; color: #8a9aab; border-top: 1px solid #e5eef7; padding-top: 8px; font-family: system-ui, sans-serif; }
</style></head><body>${node.innerHTML}</body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  const markChefEntered = () =>
    header.nutrition_status === "UNAVAILABLE_OR_UNVERIFIED" || header.nutrition_status === "AI_ESTIMATED"
      ? { nutrition_status: "CHEF_ENTERED" as const }
      : {};

  return (
    <div className="rcs-nutrition" data-testid="recipe-creation-nutrition">
      <div className="rcs-toolbar">
        <div>
          <strong>Nutrition &amp; allergens</strong>
          <div className="rcs-header__meta">
            Full service tag: calories, macros, allergy factor, allergens, dietary tags, and health benefits.
            Shared by Create Recipe and AI Recipe Builder.
          </div>
        </div>
        <div className="rcs-toolbar__actions">
          <button type="button" className="rcs-secondary" onClick={applyEstimate} data-testid="nutrition-estimate-btn">
            Estimate nutrition
          </button>
          <button type="button" className="rcs-primary" onClick={printTag} data-testid="nutrition-print-tag">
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
                ...markChefEntered(),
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
              onHeaderChange({ protein_g: e.target.value === "" ? null : Number(e.target.value), ...markChefEntered() })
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
              onHeaderChange({ carbs_g: e.target.value === "" ? null : Number(e.target.value), ...markChefEntered() })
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
              onHeaderChange({ fat_g: e.target.value === "" ? null : Number(e.target.value), ...markChefEntered() })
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
              onHeaderChange({ fiber_g: e.target.value === "" ? null : Number(e.target.value), ...markChefEntered() })
            }
          />
        </label>
        <label>
          Sugar (g)
          <input
            type="number"
            min={0}
            step={0.1}
            value={numOrEmpty(header.sugar_g)}
            placeholder={String(preview.sugar_g)}
            onChange={(e) =>
              onHeaderChange({ sugar_g: e.target.value === "" ? null : Number(e.target.value), ...markChefEntered() })
            }
          />
        </label>
        <label>
          Sodium (mg)
          <input
            type="number"
            min={0}
            step={1}
            value={numOrEmpty(header.sodium_mg)}
            placeholder={String(preview.sodium_mg)}
            onChange={(e) =>
              onHeaderChange({ sodium_mg: e.target.value === "" ? null : Number(e.target.value), ...markChefEntered() })
            }
          />
        </label>
        <label>
          Allergy factor
          <select
            value={allergyFactor}
            data-testid="nutrition-allergy-factor"
            onChange={(e) => {
              const next = e.target.value as AllergyFactor;
              const scored = scoreAllergyFactor(
                next === "NONE" ? [] : allergens,
                payload.ingredients.map((i) => i.description).join(" "),
              );
              onHeaderChange({
                allergy_factor: next,
                allergy_notes:
                  next === scored.allergy_factor ? scored.allergy_notes : ALLERGY_OPTIONS.find((o) => o.id === next)?.label,
                ...markChefEntered(),
              });
            }}
          >
            {ALLERGY_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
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
              } as Record<string, string>)[nutritionStatus] || nutritionStatus
            }
          />
        </label>
        <label className="wide">
          Health benefits
          <textarea
            rows={3}
            value={header.nutrition_benefits ?? ""}
            placeholder={preview.nutrition_benefits}
            onChange={(e) => onHeaderChange({ nutrition_benefits: e.target.value || null, ...markChefEntered() })}
          />
        </label>
        <label className="wide">
          Allergy / service notes
          <textarea
            rows={2}
            value={header.allergy_notes ?? ""}
            placeholder={preview.allergy_notes}
            data-testid="nutrition-allergy-notes"
            onChange={(e) => onHeaderChange({ allergy_notes: e.target.value || null, ...markChefEntered() })}
          />
        </label>
        <label className="wide">
          Dietary tags
          <input
            value={dietary.join(", ")}
            placeholder="e.g. High protein, Gluten-free, Halal"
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
            placeholder="e.g. Dairy, Gluten, Shellfish"
            onChange={(e) => {
              const next = e.target.value
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
              const scored = scoreAllergyFactor(next, payload.ingredients.map((i) => i.description).join(" "));
              onHeaderChange({
                potential_allergens: next,
                allergy_factor: scored.allergy_factor,
                allergy_notes: scored.allergy_notes,
              });
            }}
          />
        </label>
        <label className="wide">
          Cross-contact warnings
          <input
            value={crossContact.join(", ")}
            placeholder="e.g. Shared fryer with shellfish, Nut pastry station nearby"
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
            <div className="rcs-header__meta">
              Rich service card with nutrition, allergy factor, allergens, dietary tags, and health benefits.
            </div>
          </div>
          {onSaveDraft ? (
            <button type="button" className="rcs-secondary" onClick={onSaveDraft}>
              Save nutrition
            </button>
          ) : null}
        </div>
        <div className="rcs-dish-tag rcs-dish-tag--rich" ref={tagRef} data-testid="recipe-dish-tag-preview">
          <div className="tag">
            <div className="brand">SILA · Service Dish Tag</div>
            {header.cover_image_data_url ? (
              <img className="cover" src={header.cover_image_data_url} alt="" />
            ) : null}
            <h1>{dishName}</h1>
            <div className="meta">
              {[header.cuisine, header.category, header.cooking_method].filter(Boolean).join(" · ") || "Culinary"}
            </div>
            <div className="serving">
              {header.serving_size
                ? `${header.serving_size}${header.serving_uom || "G"} / portion`
                : "Portion size TBD"}
              {header.base_servings ? ` · batch ${header.base_servings}` : ""}
            </div>
            <div className="cals">{Math.round(calories)} kcal / portion</div>
            <div className="macros">
              <span>Protein {protein}g</span>
              <span>Carbs {carbs}g</span>
              <span>Fat {fat}g</span>
              <span>Fiber {fiber}g</span>
              <span>Sugar {sugar}g</span>
              <span>Sodium {sodium}mg</span>
            </div>
            <div className={`factor factor-${allergyFactor}`} data-testid="dish-tag-allergy-factor">
              Allergy factor · {allergyLabel}
            </div>
            <div className="section">
              <strong>About the dish</strong>
              {about}
            </div>
            <div className="section">
              <strong>Nutrition highlights</strong>
              {Math.round(calories)} kcal · P {protein}g · C {carbs}g · F {fat}g · Fi {fiber}g · Sugar {sugar}g · Sodium{" "}
              {sodium}mg
            </div>
            <div className="section">
              <strong>Allergens</strong>
              {allergens.length ? (
                <span className="allergen">{allergens.join(" · ")}</span>
              ) : (
                "None flagged — verify before service"
              )}
            </div>
            <div className="section">
              <strong>Allergy factor &amp; service note</strong>
              {allergyNotes}
            </div>
            {crossContact.length ? (
              <div className="section">
                <strong>Cross-contact</strong>
                <span className="allergen">{crossContact.join(" · ")}</span>
              </div>
            ) : null}
            {dietary.length ? (
              <div className="section">
                <strong>Dietary tags</strong>
                <div className="chips">
                  {dietary.map((tag) => (
                    <em key={tag}>{tag}</em>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="section">
              <strong>Health benefits</strong>
              {benefits}
            </div>
            <div className="foot">
              SILA Culinary · printable dish tag · {nutritionStatus.replaceAll("_", " ").toLowerCase()} · not a lab
              certificate
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RecipeCreationNutritionPanel;
