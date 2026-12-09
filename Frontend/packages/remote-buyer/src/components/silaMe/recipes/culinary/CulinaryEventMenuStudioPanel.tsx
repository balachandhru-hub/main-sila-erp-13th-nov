import React, { useEffect, useMemo, useState } from "react";
import { Expand, Minimize2, Sparkles, X } from "lucide-react";
import type {
  SilaCulinaryAiMenuGenerateResult,
  SilaCulinaryEvent,
  SilaCulinaryMenuLine,
  SilaCulinaryMenuOptimizeResult,
  SilaCulinaryPublishedRecipeSearchItem,
} from "../../../../api/silaMe/silaCulinaryEventMenuApi";
import {
  EVENT_MENU_COURSES,
  defaultPortionSize,
  defaultPortionUom,
  eventDisplayCurrency,
  formatEventMoney,
  normalizeCourseName,
  type EventMenuDensity,
} from "./culinaryEventMenuHelpers";
import "./CulinaryEventStudioPanels.css";

const PORTION_UOMS = ["PORTION", "PC", "ML", "L", "G", "KG", "EA"];

export type EventOverviewContext = {
  mealPeriod?: string;
  cuisine?: string;
  guests?: number;
  venueName?: string;
  propertyId?: string;
  serviceStyle?: string;
  eventType?: string;
  eventDate?: string;
  dietary?: string[];
};

interface CulinaryEventMenuStudioPanelProps {
  event: SilaCulinaryEvent;
  overview: EventOverviewContext;
  recipeQ: string;
  onRecipeQChange: (value: string) => void;
  recipeCourse: string;
  onRecipeCourseChange: (value: string) => void;
  publishedRecipes: SilaCulinaryPublishedRecipeSearchItem[];
  onSearchPublished: () => Promise<void> | void;
  onAddPublished: (recipe: SilaCulinaryPublishedRecipeSearchItem, courseName: string) => Promise<void> | void;
  onPatchLine: (
    line: SilaCulinaryMenuLine,
    patch: Partial<{
      uptakePercent: number;
      portionSize: number;
      portionUom: string;
      courseName: string;
      dishName: string;
    }>,
  ) => Promise<void> | void;
  onRemoveLine: (line: SilaCulinaryMenuLine) => Promise<void> | void;
  onCreateDraft: (line: SilaCulinaryMenuLine) => Promise<void> | void;
  onOpenAiRecipeBuilder: () => void;
  aiBrief: string;
  onAiBriefChange: (value: string) => void;
  aiStrategy: string;
  aiBusy: boolean;
  onRunAiStrategy: (strategy: string) => Promise<void> | void;
  aiGenResult: SilaCulinaryAiMenuGenerateResult | null;
  optResult: SilaCulinaryMenuOptimizeResult | null;
}

function buildOverviewBrief(event: SilaCulinaryEvent, overview: EventOverviewContext): string {
  const meal = overview.mealPeriod || null;
  const cuisine = overview.cuisine && overview.cuisine !== meal ? overview.cuisine : null;
  const guests = overview.guests || event.planningGuests || event.expectedGuests || 100;
  const parts = [
    overview.eventType || event.eventType,
    meal ? `${meal} service` : null,
    cuisine,
    overview.venueName || event.venueName ? `at ${overview.venueName || event.venueName}` : null,
    `for ${guests} guests`,
    overview.serviceStyle || event.serviceStyle,
    overview.eventDate || event.startDateUtc?.slice(0, 10),
    overview.dietary?.length ? `dietary ${overview.dietary.join(", ")}` : null,
  ].filter(Boolean);
  return `Recommend a complete culinary menu for ${parts.join(" · ")}. Prefer Arabic hospitality balance with premium presentation. Return course-aligned published recipes.`;
}

const CulinaryEventMenuStudioPanel: React.FC<CulinaryEventMenuStudioPanelProps> = ({
  event,
  overview,
  recipeQ,
  onRecipeQChange,
  recipeCourse,
  onRecipeCourseChange,
  publishedRecipes,
  onSearchPublished,
  onAddPublished,
  onPatchLine,
  onRemoveLine,
  onCreateDraft,
  onOpenAiRecipeBuilder,
  aiBrief,
  onAiBriefChange,
  aiStrategy,
  aiBusy,
  onRunAiStrategy,
  aiGenResult,
  optResult,
}) => {
  const [density, setDensity] = useState<EventMenuDensity>("compact");
  const [courseFilter, setCourseFilter] = useState<string>("All");
  const [aiExpanded, setAiExpanded] = useState(false);
  const currency = eventDisplayCurrency(event.currency);

  const overviewBrief = useMemo(() => buildOverviewBrief(event, overview), [event, overview]);

  useEffect(() => {
    // Seed from Overview when entering a different event; user edits stick until Refresh.
    onAiBriefChange(overviewBrief);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id]);

  const groupedPublished = useMemo(() => {
    const groups = new Map<string, SilaCulinaryPublishedRecipeSearchItem[]>();
    for (const course of EVENT_MENU_COURSES) groups.set(course, []);
    for (const recipe of publishedRecipes) {
      const course = normalizeCourseName(recipe.category || recipeCourse);
      const bucket = groups.get(course) ?? groups.get("Other")!;
      bucket.push(recipe);
      groups.set(course, bucket);
    }
    return EVENT_MENU_COURSES.map((course) => ({
      course,
      items: groups.get(course) ?? [],
    })).filter((g) => g.items.length > 0 || courseFilter === g.course);
  }, [publishedRecipes, recipeCourse, courseFilter]);

  const selectedLines = event.primaryMenu?.lines ?? [];
  const visibleGroups =
    courseFilter === "All"
      ? groupedPublished
      : groupedPublished.filter((g) => g.course === courseFilter);

  const aiPanel = (
    <section className={`aep-ai-rec${aiExpanded ? " is-expanded" : ""}`} data-testid="event-menu-option-ai">
      <header className="aep-panel__head">
        <div>
          <p className="aep-panel__eyebrow">Option 2 · Gemini</p>
          <h3>AI Culinary Recommendation</h3>
          <p className="aep-panel__hint">
            Driven by Overview — {overview.mealPeriod || "meal"} · {overview.venueName || event.venueName || "venue"} ·{" "}
            {overview.guests || event.planningGuests} guests · {overview.serviceStyle || event.serviceStyle}.
          </p>
        </div>
        <div className="aep-panel__actions">
          <button
            type="button"
            className="sila-btn sila-btn--sm sila-btn--secondary"
            onClick={() => setAiExpanded((v) => !v)}
            data-testid="event-ai-rec-expand"
          >
            {aiExpanded ? <Minimize2 size={14} /> : <Expand size={14} />}
            <span>{aiExpanded ? "Exit full screen" : "Full screen"}</span>
          </button>
          <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={onOpenAiRecipeBuilder}>
            Create Recipe
          </button>
          {aiExpanded ? (
            <button type="button" className="sila-btn sila-btn--sm sila-btn--ghost" onClick={() => setAiExpanded(false)} aria-label="Close">
              <X size={16} />
            </button>
          ) : null}
        </div>
      </header>

      <div className="aep-overview-chips" aria-label="Overview inputs">
        {[...new Set([
          overview.eventType || event.eventType,
          overview.mealPeriod || null,
          overview.venueName || event.venueName || null,
          `${overview.guests || event.planningGuests} guests`,
          overview.serviceStyle || event.serviceStyle || null,
          overview.cuisine && overview.cuisine !== overview.mealPeriod ? overview.cuisine : null,
        ].filter(Boolean))].map((chip) => (
          <span key={String(chip)} className="aep-chip">{chip}</span>
        ))}
      </div>

      <label className="aep-field">
        <span>Recommendation brief (from Overview — editable)</span>
        <textarea
          className="sila-input"
          rows={aiExpanded ? 5 : 3}
          value={aiBrief}
          onChange={(e) => onAiBriefChange(e.target.value)}
          placeholder={overviewBrief}
        />
      </label>
      <div className="aep-field-actions">
        <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => onAiBriefChange(overviewBrief)}>
          Refresh from Overview
        </button>
        <span className="aep-provider-pill">
          <Sparkles size={12} /> Gemini preferred
        </span>
      </div>

      <div className="aeb-strategy aep-ai-strategies">
        {[
          { id: "BALANCED", label: "Balanced Menu", hint: "Variety and cost" },
          { id: "LOWEST_COST", label: "Reduce Food Cost", hint: "Meet target budget" },
          { id: "STOCK_AWARE", label: "Use Available Stock", hint: "Stock-first selection" },
          { id: "PREMIUM", label: "Improve Variety", hint: "Premium options" },
        ].map((s) => (
          <button
            key={s.id}
            type="button"
            className={aiStrategy === s.id ? "is-active" : undefined}
            disabled={aiBusy}
            onClick={() => void onRunAiStrategy(s.id)}
          >
            <strong>{s.label}</strong>
            <span>{s.hint}</span>
          </button>
        ))}
      </div>

      {(aiGenResult || optResult) ? (
        <div className="aep-ai-result">
          {aiGenResult ? (
            <div className="aep-ai-result__meta">
              <span className={`aep-provider-pill${/gemini/i.test(aiGenResult.providerUsed) ? " is-live" : ""}`}>
                {aiGenResult.providerUsed || "LOCAL"}{aiGenResult.modelUsed ? ` · ${aiGenResult.modelUsed}` : ""}
              </span>
              {aiGenResult.estimatedTotalCost != null ? (
                <strong className="aep-cost-accent">{formatEventMoney(aiGenResult.estimatedTotalCost, aiGenResult.currency || currency)}</strong>
              ) : null}
            </div>
          ) : null}
          {aiGenResult ? <p>{aiGenResult.explanation}</p> : null}
          {aiGenResult?.proposedLines?.length ? (
            <div className={`aep-ai-suggest-grid${aiExpanded ? " is-wide" : ""}`}>
              {aiGenResult.proposedLines.map((s) => (
                <article key={s.id} className="aep-ai-suggest-card">
                  <strong>{s.dishName || "Suggestion"}</strong>
                  <span>{s.courseName || "Course"}</span>
                  <span>
                    {s.portionSize != null ? `${s.portionSize} ${s.portionUom || "PORTION"}` : "—"}
                    {s.estimatedLineCost != null ? ` · ${formatEventMoney(s.estimatedLineCost, currency)}` : ""}
                  </span>
                </article>
              ))}
            </div>
          ) : null}
          {optResult ? (
            <p>
              Cost {optResult.beforeCost ?? "—"} → {optResult.afterCost ?? "—"}
              {optResult.savings != null ? ` · Saved ${formatEventMoney(optResult.savings, currency)}` : ""}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="aep-empty">Generate with Gemini using Overview context to populate suggested recipes.</p>
      )}
    </section>
  );

  return (
    <div className="aep-menu-studio" data-testid="event-menu-studio-panel">
      {aiExpanded ? <div className="aep-ai-rec-backdrop" data-testid="event-ai-rec-fullscreen">{aiPanel}</div> : null}

      <div className="aep-menu-studio__options">
        <section className="aep-panel" data-testid="event-menu-option-published">
          <header className="aep-panel__head">
            <div>
              <p className="aep-panel__eyebrow">Option 1</p>
              <h3>Add Published Recipes to Event Menu</h3>
              <p className="aep-panel__hint">Browse by welcome drink, starters, mains, and other courses.</p>
            </div>
            <div className="aep-density" role="group" aria-label="Recipe list density">
              {(["grid", "compact", "list"] as EventMenuDensity[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={density === mode ? "is-active" : undefined}
                  onClick={() => setDensity(mode)}
                >
                  {mode}
                </button>
              ))}
            </div>
          </header>

          <div className="aep-menu-studio__filters">
            <input
              className="sila-input"
              value={recipeQ}
              onChange={(e) => onRecipeQChange(e.target.value)}
              placeholder="Search published recipes…"
            />
            <select
              className="sila-input"
              value={recipeCourse}
              onChange={(e) => onRecipeCourseChange(e.target.value)}
              aria-label="Default course when adding"
            >
              {EVENT_MENU_COURSES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={() => void onSearchPublished()}>
              Search
            </button>
          </div>

          <div className="aep-course-chips" role="tablist" aria-label="Course filter">
            <button
              type="button"
              className={courseFilter === "All" ? "is-active" : undefined}
              onClick={() => setCourseFilter("All")}
            >
              All
            </button>
            {EVENT_MENU_COURSES.map((course) => (
              <button
                key={course}
                type="button"
                className={courseFilter === course ? "is-active" : undefined}
                onClick={() => setCourseFilter(course)}
              >
                {course}
              </button>
            ))}
          </div>

          <div className={`aep-recipe-board aep-recipe-board--${density}`}>
            {visibleGroups.length === 0 ? (
              <p className="aep-empty">Search published recipes to populate the course boards.</p>
            ) : (
              visibleGroups.map((group) => (
                <div key={group.course} className="aep-course-block">
                  <h4>{group.course}</h4>
                  {group.items.length === 0 ? (
                    <p className="aep-empty">No published recipes in this course yet.</p>
                  ) : (
                    <div className={`aep-recipe-items aep-recipe-items--${density}`}>
                      {group.items.map((r) => {
                        const course = normalizeCourseName(group.course);
                        const isBev = /beverage|drink/i.test(r.category) || course === "Welcome Drinks" || course === "Beverages";
                        return (
                          <article key={`${r.recipeId}-${r.recipeVersion}`} className="aep-recipe-tile">
                            <div>
                              <strong>{r.name}</strong>
                              <code>{r.recipeCode} v{r.recipeVersion}</code>
                              <div className="aep-recipe-tile__meta">
                                {r.category}
                                {r.costPerPortion != null
                                  ? ` · ${formatEventMoney(r.costPerPortion, r.currency || currency)}`
                                  : " · Cost unavailable"}
                                {` · ${defaultPortionSize(course, isBev)} ${defaultPortionUom(course, isBev, r.category)}`}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="sila-btn sila-btn--sm sila-btn--primary"
                              disabled={!event.primaryMenuId}
                              onClick={() => void onAddPublished(r, course)}
                            >
                              Select
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {!aiExpanded ? aiPanel : (
          <section className="aep-panel aep-ai-rec-placeholder">
            <p className="aep-empty">AI Culinary Recommendation is open in full screen.</p>
            <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={() => setAiExpanded(true)}>
              Re-open full screen
            </button>
          </section>
        )}
      </div>

      <section className="aep-panel aep-selected-menu" data-testid="event-selected-menu">
        <header className="aep-panel__head">
          <div>
            <h3>Selected Event Menu</h3>
            <p className="aep-panel__hint">Portion and UOM are editable. Planned portions and cost use {currency}.</p>
          </div>
          <span className="cs2-badge cs2-badge--indigo">{selectedLines.length} dishes</span>
        </header>
        <div className="aep-selected-menu__list">
          {selectedLines.length === 0 ? (
            <p className="aep-empty">No dishes yet — select published recipes or generate AI recommendations.</p>
          ) : (
            selectedLines.map((line) => (
              <article key={line.id} className="aep-selected-row">
                <div className="aep-selected-row__main">
                  <strong>
                    [{line.courseName}] {line.dishName}
                  </strong>
                  <div className="aep-selected-row__fields">
                    <label>
                      Course
                      <select
                        className="sila-input"
                        value={normalizeCourseName(line.courseName)}
                        onChange={(e) => void onPatchLine(line, { courseName: e.target.value })}
                      >
                        {EVENT_MENU_COURSES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Participation %
                      <input
                        type="number"
                        className="sila-input"
                        defaultValue={line.uptakePercent}
                        onBlur={(e) => void onPatchLine(line, { uptakePercent: Number(e.target.value) || 0 })}
                      />
                    </label>
                    <label>
                      Portion
                      <input
                        type="number"
                        className="sila-input"
                        defaultValue={line.portionSize}
                        onBlur={(e) => void onPatchLine(line, { portionSize: Number(e.target.value) || 1 })}
                      />
                    </label>
                    <label>
                      UOM
                      <select
                        className="sila-input"
                        value={line.portionUom || defaultPortionUom(line.courseName, line.isBeverage)}
                        onChange={(e) => void onPatchLine(line, { portionUom: e.target.value })}
                      >
                        {[line.portionUom, ...PORTION_UOMS]
                          .filter((u, i, arr) => u && arr.indexOf(u) === i)
                          .map((u) => (
                            <option key={u} value={u}>{u}</option>
                          ))}
                      </select>
                    </label>
                    <span className="aep-planned">Planned {line.plannedPortions}</span>
                    {line.costVisible && line.estimatedLineCost != null ? (
                      <span className="aep-cost-accent">{formatEventMoney(line.estimatedLineCost, currency)}</span>
                    ) : null}
                  </div>
                </div>
                <div className="aep-selected-row__actions">
                  {!line.recipeId && !line.recipeDraftId && event.primaryMenuId ? (
                    <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => void onCreateDraft(line)}>
                      Create Draft
                    </button>
                  ) : null}
                  {event.primaryMenuId ? (
                    <button type="button" className="sila-btn sila-btn--sm sila-btn--danger" onClick={() => void onRemoveLine(line)}>
                      Remove
                    </button>
                  ) : null}
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
};

export default CulinaryEventMenuStudioPanel;
