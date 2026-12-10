import React, { useEffect, useMemo, useState } from "react";
import { Printer } from "lucide-react";
import { Modal, toastService } from "@vosox/shared-ui";
import type { SilaRecipeDetail } from "../../../api/silaMe/silaRecipeApi";
import {
  scoreAllergyFactor,
  type AllergyFactor,
  type NutritionEstimate,
} from "./creationStudio/recipeNutritionEstimate";
import {
  buildRecipeTagHtml,
  buildStudioTagDetail,
  estimateNutritionFromRecipeDetail,
  openRecipeTagPrintWindow,
  type StudioNutritionTagArgs,
} from "./printRecipeTag";
import "./RecipeNutritionTagEditor.css";

const ALLERGY_OPTIONS: Array<{ id: AllergyFactor; label: string }> = [
  { id: "NONE", label: "None flagged" },
  { id: "LOW", label: "Low" },
  { id: "MEDIUM", label: "Medium" },
  { id: "HIGH", label: "High" },
];

const splitList = (value: string): string[] =>
  value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

const numOrEmpty = (value: number | null | undefined): string =>
  value == null || Number.isNaN(Number(value)) ? "" : String(value);

export interface RecipeNutritionTagEditorProps {
  open: boolean;
  onClose: () => void;
  args: StudioNutritionTagArgs;
}

/**
 * Edit-mode nutrition/allergen tag with a live print preview pane.
 * Opened from the classic Create/Edit Recipe picture Tag icon.
 */
const RecipeNutritionTagEditor: React.FC<RecipeNutritionTagEditorProps> = ({ open, onClose, args }) => {
  const detail = useMemo(() => buildStudioTagDetail(args), [args]);
  const seed = useMemo(() => estimateNutritionFromRecipeDetail(detail), [detail]);

  const [calories, setCalories] = useState(seed.calories_kcal);
  const [protein, setProtein] = useState(seed.protein_g);
  const [carbs, setCarbs] = useState(seed.carbs_g);
  const [fat, setFat] = useState(seed.fat_g);
  const [fiber, setFiber] = useState(seed.fiber_g);
  const [sugar, setSugar] = useState(seed.sugar_g);
  const [sodium, setSodium] = useState(seed.sodium_mg);
  const [allergyFactor, setAllergyFactor] = useState<AllergyFactor>(seed.allergy_factor);
  const [allergyNotes, setAllergyNotes] = useState(seed.allergy_notes);
  const [benefits, setBenefits] = useState(seed.nutrition_benefits);
  const [about, setAbout] = useState(
    (args.description || detail.description || "").trim() ||
      "Culinary recipe prepared to SILA hospitality standards for outlet service.",
  );
  const [allergensText, setAllergensText] = useState("");
  const [dietaryText, setDietaryText] = useState("");
  const [crossContactText, setCrossContactText] = useState("");

  useEffect(() => {
    if (!open) return;
    const next = estimateNutritionFromRecipeDetail(detail);
    setCalories(next.calories_kcal);
    setProtein(next.protein_g);
    setCarbs(next.carbs_g);
    setFat(next.fat_g);
    setFiber(next.fiber_g);
    setSugar(next.sugar_g);
    setSodium(next.sodium_mg);
    setAllergyFactor(next.allergy_factor);
    setAllergyNotes(next.allergy_notes);
    setBenefits(next.nutrition_benefits);
    setAbout(
      (args.description || detail.description || "").trim() ||
        "Culinary recipe prepared to SILA hospitality standards for outlet service.",
    );
    setAllergensText("");
    setDietaryText("");
    setCrossContactText("");
  }, [open, detail, args.description]);

  const allergens = useMemo(() => splitList(allergensText), [allergensText]);
  const dietaryTags = useMemo(() => splitList(dietaryText), [dietaryText]);
  const crossContact = useMemo(() => splitList(crossContactText), [crossContactText]);

  const nutrition: NutritionEstimate = useMemo(
    () => ({
      calories_kcal: Number(calories) || 0,
      protein_g: Number(protein) || 0,
      carbs_g: Number(carbs) || 0,
      fat_g: Number(fat) || 0,
      fiber_g: Number(fiber) || 0,
      sugar_g: Number(sugar) || 0,
      sodium_mg: Number(sodium) || 0,
      allergy_factor: allergyFactor,
      allergy_factor_label: ALLERGY_OPTIONS.find((opt) => opt.id === allergyFactor)?.label || allergyFactor,
      allergy_notes: allergyNotes,
      nutrition_benefits: benefits,
      nutrition_status: "CHEF_ENTERED",
    }),
    [calories, protein, carbs, fat, fiber, sugar, sodium, allergyFactor, allergyNotes, benefits],
  );

  const previewDetail: SilaRecipeDetail = useMemo(
    () => ({
      ...detail,
      description: about,
    }),
    [detail, about],
  );

  const previewHtml = useMemo(
    () =>
      buildRecipeTagHtml(previewDetail, nutrition, args.pictureDataUrl, {
        allergens,
        dietaryTags,
        crossContact,
      }),
    [previewDetail, nutrition, args.pictureDataUrl, allergens, dietaryTags, crossContact],
  );

  const applyEstimate = () => {
    const next = estimateNutritionFromRecipeDetail(detail);
    const scored = scoreAllergyFactor(allergens, (detail.ingredients || []).map((i) => i.itemName || "").join(" "));
    setCalories(next.calories_kcal);
    setProtein(next.protein_g);
    setCarbs(next.carbs_g);
    setFat(next.fat_g);
    setFiber(next.fiber_g);
    setSugar(next.sugar_g);
    setSodium(next.sodium_mg);
    setAllergyFactor(scored.allergy_factor);
    setAllergyNotes(scored.allergy_notes);
    setBenefits(next.nutrition_benefits);
  };

  const handleAllergensChange = (value: string) => {
    setAllergensText(value);
    const next = splitList(value);
    const scored = scoreAllergyFactor(next, (detail.ingredients || []).map((i) => i.itemName || "").join(" "));
    setAllergyFactor(scored.allergy_factor);
    setAllergyNotes(scored.allergy_notes);
  };

  const handlePrint = () => {
    try {
      openRecipeTagPrintWindow(previewHtml, previewDetail.name || "Recipe");
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not open the print preview window.");
    }
  };

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      size="xl"
      style={{ maxWidth: 1100 }}
      headerProps={{
        heading: "Nutrition & allergens tag",
        subHeading: "Edit mode with live print preview",
      }}
      footerProps={{
        secondaryButton: {
          text: "Close",
          onClick: onClose,
        },
        primaryButton: {
          text: "Print / PDF",
          onClick: handlePrint,
        },
      }}
    >
      <div className="rnte" data-testid="recipe-nutrition-tag-editor">
        <p className="rnte__intro">
          Edit nutrition, allergy factor, allergens, and health benefits. The print preview updates live on the right.
        </p>
        <div className="rnte__layout">
          <section className="rnte__edit" aria-label="Edit nutrition tag">
            <div className="rnte__toolbar">
              <strong>Edit mode</strong>
              <button type="button" className="sila-btn sila-btn--secondary sila-btn--sm" onClick={applyEstimate}>
                Estimate from recipe
              </button>
            </div>
            <div className="rnte__grid">
              <label>
                Calories (kcal)
                <input type="number" min={0} value={numOrEmpty(calories)} onChange={(e) => setCalories(Number(e.target.value) || 0)} />
              </label>
              <label>
                Protein (g)
                <input type="number" min={0} step="0.1" value={numOrEmpty(protein)} onChange={(e) => setProtein(Number(e.target.value) || 0)} />
              </label>
              <label>
                Carbs (g)
                <input type="number" min={0} step="0.1" value={numOrEmpty(carbs)} onChange={(e) => setCarbs(Number(e.target.value) || 0)} />
              </label>
              <label>
                Fat (g)
                <input type="number" min={0} step="0.1" value={numOrEmpty(fat)} onChange={(e) => setFat(Number(e.target.value) || 0)} />
              </label>
              <label>
                Fiber (g)
                <input type="number" min={0} step="0.1" value={numOrEmpty(fiber)} onChange={(e) => setFiber(Number(e.target.value) || 0)} />
              </label>
              <label>
                Sugar (g)
                <input type="number" min={0} step="0.1" value={numOrEmpty(sugar)} onChange={(e) => setSugar(Number(e.target.value) || 0)} />
              </label>
              <label>
                Sodium (mg)
                <input type="number" min={0} value={numOrEmpty(sodium)} onChange={(e) => setSodium(Number(e.target.value) || 0)} />
              </label>
              <label>
                Allergy factor
                <select
                  value={allergyFactor}
                  data-testid="nutrition-tag-allergy-factor"
                  onChange={(e) => setAllergyFactor(e.target.value as AllergyFactor)}
                >
                  {ALLERGY_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="wide">
                About the dish
                <textarea rows={2} value={about} onChange={(e) => setAbout(e.target.value)} />
              </label>
              <label className="wide">
                Health benefits
                <textarea rows={3} value={benefits} onChange={(e) => setBenefits(e.target.value)} />
              </label>
              <label className="wide">
                Allergy / service notes
                <textarea rows={2} value={allergyNotes} onChange={(e) => setAllergyNotes(e.target.value)} />
              </label>
              <label className="wide">
                Potential allergens
                <input
                  value={allergensText}
                  placeholder="e.g. Dairy, Gluten, Shellfish"
                  data-testid="nutrition-tag-allergens"
                  onChange={(e) => handleAllergensChange(e.target.value)}
                />
              </label>
              <label className="wide">
                Dietary tags
                <input
                  value={dietaryText}
                  placeholder="e.g. High protein, Halal"
                  onChange={(e) => setDietaryText(e.target.value)}
                />
              </label>
              <label className="wide">
                Cross-contact warnings
                <input
                  value={crossContactText}
                  placeholder="e.g. Shared fryer with shellfish"
                  onChange={(e) => setCrossContactText(e.target.value)}
                />
              </label>
            </div>
          </section>

          <section className="rnte__preview" aria-label="Live print preview">
            <div className="rnte__toolbar">
              <strong>Live print preview</strong>
              <button
                type="button"
                className="sila-btn sila-btn--primary sila-btn--sm"
                onClick={handlePrint}
                data-testid="nutrition-tag-print"
              >
                <Printer size={14} aria-hidden="true" />
                <span>Print window</span>
              </button>
            </div>
            <div className="rnte__preview-frame" data-testid="nutrition-tag-live-preview">
              <iframe title="Recipe tag live print preview" srcDoc={previewHtml} />
            </div>
          </section>
        </div>
      </div>
    </Modal>
  );
};

export default RecipeNutritionTagEditor;
