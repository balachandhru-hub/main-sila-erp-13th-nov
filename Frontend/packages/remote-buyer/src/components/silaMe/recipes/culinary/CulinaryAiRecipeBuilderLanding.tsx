import React, { useEffect, useMemo, useRef, useState } from "react";
import { Camera, ChevronDown, FileUp, Mic, Sparkles, Warehouse } from "lucide-react";
import { getRecipes, type SilaRecipeListItem } from "../../../../api/silaMe/silaRecipeApi";
import type { CulinaryRecipeDraftSummary } from "../../../../api/silaMe/silaCulinaryRecipesApi";
import "./CulinaryAiRecipeBuilderLanding.css";

export type AiBuilderQuickAction = "generate" | "stock" | "document" | "photo";

interface CulinaryAiRecipeBuilderLandingProps {
  prompt: string;
  onPromptChange: (value: string) => void;
  portions: number;
  onPortionsChange: (value: number) => void;
  targetCost: string;
  onTargetCostChange: (value: string) => void;
  customizeOpen: boolean;
  onCustomizeOpenChange: (open: boolean) => void;
  dietaryText: string;
  onDietaryTextChange: (value: string) => void;
  allergensAvoidText: string;
  onAllergensAvoidTextChange: (value: string) => void;
  includeText: string;
  onIncludeTextChange: (value: string) => void;
  excludeText: string;
  onExcludeTextChange: (value: string) => void;
  additionalInstructions: string;
  onAdditionalInstructionsChange: (value: string) => void;
  locationIds: string[];
  locations: Array<{ locationId: string; locationName: string; locationCode: string; outletName?: string | null }>;
  onLocationIdsChange: (locationIds: string[]) => void;
  generating: boolean;
  generationStage: string | null;
  drafts: CulinaryRecipeDraftSummary[];
  onOpenDraft: (draftId: string) => void;
  onDeleteDraft?: (draftId: string) => void;
  deletingDraftId?: string | null;
  onGenerate: (action?: AiBuilderQuickAction) => void;
  onPickDocument: () => void;
  onPickPhoto: () => void;
  voiceEnabled?: boolean;
  /** When false, recent drafts are rendered by the parent aside. */
  showInlineRecentDrafts?: boolean;
}

const EXAMPLES = [
  "Butter Chicken",
  "Chicken Biryani for 100 guests",
  "Classic Mojito",
  "Create a premium Italian pasta",
  "Create a vegetarian dish using available kitchen ingredients",
  "Create a seafood dish under AED 25 per portion",
];

type LocationOption = {
  locationId: string;
  locationName: string;
  locationCode: string;
  outletName?: string | null;
};

const formatLocation = (loc: LocationOption) =>
  `${loc.locationName} (${loc.locationCode})${loc.outletName ? ` · ${loc.outletName}` : ""}`;

export const KitchenOutletMultiSelect: React.FC<{
  locations: LocationOption[];
  locationIds: string[];
  onLocationIdsChange: (locationIds: string[]) => void;
  disabled?: boolean;
}> = ({ locations, locationIds, onLocationIdsChange, disabled }) => {
  const [query, setQuery] = useState("");
  const selected = useMemo(
    () => locations.filter((loc) => locationIds.includes(loc.locationId)),
    [locations, locationIds],
  );
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return locations
      .filter((loc) => !locationIds.includes(loc.locationId))
      .filter((loc) => {
        if (!q) return true;
        return formatLocation(loc).toLowerCase().includes(q);
      })
      .slice(0, 8);
  }, [locations, locationIds, query]);

  return (
    <div className="arb-landing__location arb-landing__location--multi">
      <span>Kitchen / Outlet (multi-select)</span>
      <div className="arb-landing__selected" aria-label="Selected kitchens">
        {selected.length === 0 ? <em>No kitchen selected</em> : null}
        {selected.map((loc) => (
          <button
            key={loc.locationId}
            type="button"
            className="is-selected"
            disabled={disabled || selected.length <= 1}
            onClick={() => onLocationIdsChange(locationIds.filter((id) => id !== loc.locationId))}
            title="Remove kitchen"
          >
            {formatLocation(loc)} ×
          </button>
        ))}
      </div>
      <input
        className="arb-landing__location-search"
        value={query}
        disabled={disabled}
        placeholder="Search and add another kitchen / outlet…"
        onChange={(event) => setQuery(event.target.value)}
      />
      {suggestions.length > 0 ? (
        <div className="arb-landing__location-chips" role="listbox" aria-label="Add kitchen or outlet">
          {suggestions.map((loc) => (
            <button
              key={loc.locationId}
              type="button"
              disabled={disabled}
              onClick={() => {
                onLocationIdsChange([...locationIds, loc.locationId]);
                setQuery("");
              }}
            >
              + {formatLocation(loc)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
};

/** ChatGPT-style chef landing for AI Recipe Builder — minimum input, maximum intelligence. */
const CulinaryAiRecipeBuilderLanding: React.FC<CulinaryAiRecipeBuilderLandingProps> = ({
  prompt,
  onPromptChange,
  portions,
  onPortionsChange,
  targetCost,
  onTargetCostChange,
  customizeOpen,
  onCustomizeOpenChange,
  dietaryText,
  onDietaryTextChange,
  allergensAvoidText,
  onAllergensAvoidTextChange,
  includeText,
  onIncludeTextChange,
  excludeText,
  onExcludeTextChange,
  additionalInstructions,
  onAdditionalInstructionsChange,
  locationIds,
  locations,
  onLocationIdsChange,
  generating,
  generationStage,
  drafts,
  onOpenDraft,
  onDeleteDraft,
  deletingDraftId = null,
  onGenerate,
  onPickDocument,
  onPickPhoto,
  voiceEnabled = false,
  showInlineRecentDrafts = false,
}) => {
  const [suggestions, setSuggestions] = useState<SilaRecipeListItem[]>([]);
  const [suggesting, setSuggesting] = useState(false);
  const debounceRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const q = prompt.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return undefined;
    }
    debounceRef.current = window.setTimeout(() => {
      setSuggesting(true);
      getRecipes({ search: q, active: true, limit: 6 })
        .then((page) => setSuggestions(page.items))
        .catch(() => setSuggestions([]))
        .finally(() => setSuggesting(false));
    }, 280);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [prompt]);

  const recentDrafts = useMemo(
    () => drafts.filter((d) => !/CANCELLED|DELETED/i.test(d.status)).slice(0, 5),
    [drafts],
  );

  return (
    <div className="arb-landing" data-testid="ai-recipe-builder-landing">
      <div className="arb-landing__hero">
        <div className="arb-landing__brand" aria-hidden>
          <span className="arb-landing__mark">SILA</span>
        </div>
        <p className="arb-landing__question">What are we cooking today?</p>
        <p className="arb-landing__subtitle">Create exceptional recipes with SILA Culinary Intelligence.</p>
      </div>

      <form
        className="arb-landing__composer"
        onSubmit={(event) => {
          event.preventDefault();
          onGenerate("generate");
        }}
      >
        <label className="arb-landing__input-wrap">
          <span className="sr-only">Dish name or culinary brief</span>
          <textarea
            ref={inputRef}
            className="arb-landing__input"
            rows={3}
            value={prompt}
            placeholder="Enter a dish name or describe what you want to cook..."
            onChange={(event) => onPromptChange(event.target.value)}
            disabled={generating}
          />
        </label>

        {(suggesting || suggestions.length > 0) && prompt.trim().length >= 2 ? (
          <div className="arb-landing__suggest" role="listbox" aria-label="Dish suggestions">
            {suggesting ? <div className="arb-landing__suggest-item is-muted">Searching Recipe Master…</div> : null}
            {suggestions.map((row) => (
              <button
                key={row.id}
                type="button"
                role="option"
                className="arb-landing__suggest-item"
                onClick={() => onPromptChange(row.name)}
              >
                <strong>{row.name}</strong>
                <span>Existing SILA Recipe · {row.recipeCode}</span>
              </button>
            ))}
            {!suggesting && suggestions.length === 0 ? (
              <div className="arb-landing__suggest-item is-muted">No existing Recipe Master match — AI can generate a new draft.</div>
            ) : null}
          </div>
        ) : null}

        <div className="arb-landing__examples" aria-label="Example prompts">
          {EXAMPLES.map((example) => (
            <button key={example} type="button" onClick={() => onPromptChange(example)} disabled={generating}>
              {example}
            </button>
          ))}
        </div>

        {locations.length > 0 ? (
          <KitchenOutletMultiSelect
            locations={locations}
            locationIds={locationIds}
            onLocationIdsChange={onLocationIdsChange}
            disabled={generating}
          />
        ) : null}

        <div className="arb-landing__actions">
          <button type="submit" className="arb-landing__generate" disabled={generating || !prompt.trim()}>
            <Sparkles size={16} aria-hidden />
            {generating ? generationStage || "Generating…" : "Generate Recipe"}
          </button>
          {voiceEnabled ? (
            <button type="button" className="arb-landing__icon-btn" title="Voice input" disabled>
              <Mic size={16} aria-hidden />
            </button>
          ) : null}
          <button type="button" className="arb-landing__icon-btn" title="Upload document" onClick={onPickDocument} disabled={generating}>
            <FileUp size={16} aria-hidden />
          </button>
          <button type="button" className="arb-landing__icon-btn" title="Upload dish photo" onClick={onPickPhoto} disabled={generating}>
            <Camera size={16} aria-hidden />
          </button>
          <button
            type="button"
            className="arb-landing__stock"
            onClick={() => onGenerate("stock")}
            disabled={generating}
          >
            <Warehouse size={15} aria-hidden />
            What can I cook with my stock?
          </button>
        </div>
      </form>

      <button
        type="button"
        className="arb-landing__customize-toggle"
        aria-expanded={customizeOpen}
        onClick={() => onCustomizeOpenChange(!customizeOpen)}
      >
        Customize My Recipe
        <ChevronDown size={14} aria-hidden className={customizeOpen ? "is-open" : undefined} />
      </button>

      {customizeOpen ? (
        <div className="arb-landing__customize">
          <label>
            <span>Portions</span>
            <input
              type="number"
              min={1}
              max={5000}
              value={portions}
              onChange={(event) => onPortionsChange(Math.max(1, Number(event.target.value) || 1))}
            />
          </label>
          <label>
            <span>Target cost / portion</span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={targetCost}
              placeholder="Optional"
              onChange={(event) => onTargetCostChange(event.target.value)}
            />
          </label>
          <label>
            <span>Dietary requirements</span>
            <input value={dietaryText} onChange={(event) => onDietaryTextChange(event.target.value)} placeholder="Vegetarian, Halal…" />
          </label>
          <label>
            <span>Allergens to avoid</span>
            <input value={allergensAvoidText} onChange={(event) => onAllergensAvoidTextChange(event.target.value)} placeholder="Peanuts, Shellfish…" />
          </label>
          <label>
            <span>Ingredients to include</span>
            <input value={includeText} onChange={(event) => onIncludeTextChange(event.target.value)} />
          </label>
          <label>
            <span>Ingredients to exclude</span>
            <input value={excludeText} onChange={(event) => onExcludeTextChange(event.target.value)} />
          </label>
          <label className="arb-landing__customize-wide">
            <span>Additional instructions</span>
            <textarea
              rows={2}
              value={additionalInstructions}
              onChange={(event) => onAdditionalInstructionsChange(event.target.value)}
              placeholder="Mildly spicy, banquet plating…"
            />
          </label>
        </div>
      ) : null}

      {showInlineRecentDrafts && recentDrafts.length > 0 ? (
        <section className="arb-landing__recent" aria-label="Recent recipe drafts">
          <h2>Recent recipe drafts</h2>
          <div className="arb-landing__recent-list">
            {recentDrafts.map((draft) => (
              <div key={draft.id} className="arb-landing__recent-row">
                <button type="button" onClick={() => onOpenDraft(draft.id)}>
                  <strong>{draft.recipeName}</strong>
                  <span>
                    {draft.status} · Rev {draft.revisionNumber}
                  </span>
                </button>
                {onDeleteDraft ? (
                  <button
                    type="button"
                    className="arb-landing__recent-delete"
                    title="Delete draft"
                    aria-label={`Delete ${draft.recipeName}`}
                    disabled={deletingDraftId === draft.id}
                    onClick={() => onDeleteDraft(draft.id)}
                  >
                    {deletingDraftId === draft.id ? "…" : "Delete"}
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
};

export default CulinaryAiRecipeBuilderLanding;
