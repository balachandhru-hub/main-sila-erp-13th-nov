import React, { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, ChevronUp, Expand, LayoutGrid, List, Minimize2, Rows3, Sparkles, X } from "lucide-react";
import type {
  SilaCulinaryAiMenuGenerateResult,
  SilaCulinaryEvent,
  SilaCulinaryMenuLine,
  SilaCulinaryMenuOptimizeResult,
  SilaCulinaryPublishedRecipeSearchItem,
} from "../../../../api/silaMe/silaCulinaryEventMenuApi";
import { getRecipe, type SilaRecipeIngredient } from "../../../../api/silaMe/silaRecipeApi";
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
  const [aiDensity, setAiDensity] = useState<EventMenuDensity>("list");
  const [courseFilter, setCourseFilter] = useState<string>("All");
  const [aiExpanded, setAiExpanded] = useState(false);
  const [expandedSuggestId, setExpandedSuggestId] = useState<string | null>(null);
  const [expandedPublishCourse, setExpandedPublishCourse] = useState<string | null>(null);
  const [expandedSelectedCourse, setExpandedSelectedCourse] = useState<string | null>(null);
  const [ingredientCache, setIngredientCache] = useState<Record<string, SilaRecipeIngredient[] | "loading" | "error">>({});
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
  const selectedByCourse = useMemo(() => {
    const map = new Map<string, SilaCulinaryMenuLine[]>();
    for (const course of EVENT_MENU_COURSES) map.set(course, []);
    for (const line of selectedLines) {
      const course = normalizeCourseName(line.courseName);
      const bucket = map.get(course) ?? map.get("Other")!;
      bucket.push(line);
      map.set(course, bucket);
    }
    return EVENT_MENU_COURSES
      .map((course) => ({ course, lines: map.get(course) ?? [] }))
      .filter((g) => g.lines.length > 0);
  }, [selectedLines]);

  const suggestionLines = useMemo(() => {
    if (aiGenResult?.proposedLines?.length) return aiGenResult.proposedLines;
    return selectedLines;
  }, [aiGenResult, selectedLines]);
  const suggestionSource = aiGenResult?.proposedLines?.length ? "gemini" : selectedLines.length ? "menu" : "empty";

  const visibleGroups = useMemo(
    () =>
      courseFilter === "All"
        ? groupedPublished
        : groupedPublished.filter((g) => g.course === courseFilter),
    [courseFilter, groupedPublished],
  );

  useEffect(() => {
    if (courseFilter !== "All") {
      setExpandedPublishCourse((prev) => (prev === courseFilter ? prev : courseFilter));
      return;
    }
    const firstWithItems = visibleGroups.find((g) => g.items.length > 0)?.course ?? null;
    setExpandedPublishCourse((prev) => (prev && visibleGroups.some((g) => g.course === prev) ? prev : firstWithItems));
  }, [courseFilter, visibleGroups]);

  useEffect(() => {
    const preferred = normalizeCourseName(recipeCourse);
    const match = selectedByCourse.find((g) => g.course === preferred)?.course
      ?? selectedByCourse[0]?.course
      ?? null;
    setExpandedSelectedCourse((prev) => (prev && selectedByCourse.some((g) => g.course === prev) ? prev : match));
  }, [selectedByCourse, recipeCourse]);

  const loadIngredients = async (line: SilaCulinaryMenuLine) => {
    const key = line.recipeId || line.id;
    if (!line.recipeId) {
      setIngredientCache((prev) => ({ ...prev, [key]: [] }));
      return;
    }
    if (ingredientCache[key] && ingredientCache[key] !== "error") return;
    setIngredientCache((prev) => ({ ...prev, [key]: "loading" }));
    try {
      const detail = await getRecipe(line.recipeId, line.recipeVersion ?? undefined);
      setIngredientCache((prev) => ({ ...prev, [key]: detail.ingredients || [] }));
    } catch {
      setIngredientCache((prev) => ({ ...prev, [key]: "error" }));
    }
  };

  const toggleSuggestExpand = (line: SilaCulinaryMenuLine) => {
    const next = expandedSuggestId === line.id ? null : line.id;
    setExpandedSuggestId(next);
    if (next) void loadIngredients(line);
  };

  const aiPanel = (
    <section className={`aep-ai-rec${aiExpanded ? " is-expanded" : ""}`} data-testid="event-menu-option-ai">
      <header className="aep-ai-rec__toolbar">
        <div className="aep-ai-rec__title">
          <p className="aep-panel__eyebrow">Option 2 · Gemini</p>
          <h3>AI Culinary Recommendation</h3>
        </div>
        <div className="aep-overview-chips aep-overview-chips--tight" aria-label="Overview inputs">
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
        <div className="aep-panel__actions">
          <button
            type="button"
            className="rcs-icon-btn"
            onClick={() => setAiExpanded((v) => !v)}
            data-testid="event-ai-rec-expand"
            title={aiExpanded ? "Exit full screen" : "Full screen"}
            aria-label={aiExpanded ? "Exit full screen" : "Full screen"}
          >
            {aiExpanded ? <Minimize2 size={14} /> : <Expand size={14} />}
          </button>
          <button type="button" className="rcs-icon-btn" onClick={onOpenAiRecipeBuilder} title="Create Recipe" aria-label="Create Recipe">
            <Sparkles size={14} />
          </button>
          {aiExpanded ? (
            <button type="button" className="rcs-icon-btn" onClick={() => setAiExpanded(false)} aria-label="Close" title="Close">
              <X size={14} />
            </button>
          ) : null}
        </div>
      </header>

      <div className="aep-ai-rec__controls">
        <textarea
          className="sila-input aep-ai-rec__brief"
          rows={2}
          value={aiBrief}
          onChange={(e) => onAiBriefChange(e.target.value)}
          placeholder={overviewBrief}
          aria-label="Recommendation brief from Overview"
        />
        <div className="aep-ai-rec__control-row">
          <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => onAiBriefChange(overviewBrief)}>
            Refresh
          </button>
          <span className="aep-provider-pill is-live">
            <Sparkles size={12} /> Gemini
          </span>
          <div className="aep-ai-strategies aep-ai-strategies--compact" role="group" aria-label="Menu strategy">
            {[
              { id: "BALANCED", label: "Balanced" },
              { id: "LOWEST_COST", label: "Cost" },
              { id: "STOCK_AWARE", label: "Stock" },
              { id: "PREMIUM", label: "Variety" },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                className={aiStrategy === s.id ? "is-active" : undefined}
                disabled={aiBusy}
                onClick={() => void onRunAiStrategy(s.id)}
                title={s.label}
              >
                {aiBusy && aiStrategy === s.id ? "…" : s.label}
              </button>
            ))}
          </div>
          <div className="aep-density aep-density--icons" role="group" aria-label="Suggestion view">
            {([
              { id: "list" as const, Icon: List, label: "List" },
              { id: "compact" as const, Icon: Rows3, label: "Compact" },
              { id: "grid" as const, Icon: LayoutGrid, label: "Cards" },
            ]).map((mode) => (
              <button
                key={mode.id}
                type="button"
                className={aiDensity === mode.id ? "is-active" : undefined}
                title={mode.label}
                aria-label={mode.label}
                aria-pressed={aiDensity === mode.id}
                onClick={() => setAiDensity(mode.id)}
              >
                <mode.Icon size={14} />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="aep-ai-result aep-ai-result--fill" data-testid="event-ai-suggestions">
        <div className="aep-ai-result__meta">
          <strong>
            {suggestionSource === "gemini"
              ? `Gemini suggestions (${suggestionLines.length})`
              : suggestionSource === "menu"
                ? `Event menu recipes (${suggestionLines.length}) — generate to refresh`
                : "No suggestions yet"}
          </strong>
          {aiGenResult ? (
            <span className={`aep-provider-pill${/gemini/i.test(aiGenResult.providerUsed) ? " is-live" : ""}`}>
              {aiGenResult.providerUsed || "LOCAL"}
              {aiGenResult.modelUsed ? ` · ${aiGenResult.modelUsed}` : ""}
            </span>
          ) : null}
          {aiGenResult?.estimatedTotalCost != null ? (
            <strong className="aep-cost-accent">{formatEventMoney(aiGenResult.estimatedTotalCost, aiGenResult.currency || currency)}</strong>
          ) : null}
        </div>
        {aiGenResult?.explanation ? <p className="aep-ai-result__explain">{aiGenResult.explanation}</p> : null}
        {optResult ? (
          <p className="aep-ai-result__explain">
            Cost {optResult.beforeCost ?? "—"} → {optResult.afterCost ?? "—"}
            {optResult.savings != null ? ` · Saved ${formatEventMoney(optResult.savings, currency)}` : ""}
          </p>
        ) : null}

        {suggestionLines.length === 0 ? (
          <p className="aep-empty">Choose a strategy above to generate Gemini recipe suggestions from Overview.</p>
        ) : (
          <div className={`aep-ai-suggest aep-ai-suggest--${aiDensity}`} data-testid="event-ai-suggest-list">
            {suggestionLines.map((s) => {
              const cacheKey = s.recipeId || s.id;
              const ingredients = ingredientCache[cacheKey];
              const open = expandedSuggestId === s.id;
              return (
                <article key={s.id} className={`aep-ai-suggest-row${open ? " is-open" : ""}`}>
                  <div className="aep-ai-suggest-row__main">
                    <div>
                      <strong>{s.dishName || "Suggestion"}</strong>
                      <div className="aep-ai-suggest-row__meta">
                        <span>{s.courseName || "Course"}</span>
                        {s.recipeCode ? <code>{s.recipeCode}{s.recipeVersion != null ? ` v${s.recipeVersion}` : ""}</code> : null}
                        <span>
                          {s.portionSize != null ? `${s.portionSize} ${s.portionUom || "PORTION"}` : "—"}
                          {s.estimatedLineCost != null ? ` · ${formatEventMoney(s.estimatedLineCost, currency)}` : ""}
                        </span>
                      </div>
                    </div>
                  </div>
                  {open ? (
                    <div className="aep-ai-suggest-row__ingredients" data-testid={`event-ai-suggest-ingredients-${s.id}`}>
                      {!s.recipeId ? (
                        <p className="aep-empty">No linked recipe — create a draft to capture ingredients.</p>
                      ) : ingredients === "loading" ? (
                        <p className="aep-empty">Loading ingredients…</p>
                      ) : ingredients === "error" ? (
                        <p className="aep-empty">Could not load ingredients for this recipe.</p>
                      ) : !ingredients?.length ? (
                        <p className="aep-empty">No ingredients on this recipe.</p>
                      ) : (
                        <ul>
                          {ingredients.map((ing) => (
                            <li key={ing.id || ing.ingredientCode}>
                              <strong>{ing.itemName}</strong>
                              <span>
                                {ing.quantity} {ing.uom}
                                {ing.cost != null ? ` · ${formatEventMoney(ing.cost, ing.currency || currency)}` : ""}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : null}
                  <button
                    type="button"
                    className="aep-ai-suggest-row__expand"
                    title={open ? "Hide ingredients" : "Show ingredients"}
                    aria-label={open ? "Hide ingredients" : "Show ingredients"}
                    aria-expanded={open}
                    data-testid={`event-ai-suggest-expand-${s.id}`}
                    onClick={() => toggleSuggestExpand(s)}
                  >
                    {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    <span>{open ? "Hide ingredients" : "Ingredients"}</span>
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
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
              visibleGroups.map((group) => {
                const open = expandedPublishCourse === group.course;
                return (
                  <div key={group.course} className={`aep-course-block${open ? " is-open" : " is-collapsed"}`}>
                    <button
                      type="button"
                      className="aep-course-block__toggle"
                      aria-expanded={open}
                      onClick={() => setExpandedPublishCourse(open ? null : group.course)}
                    >
                      {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      <strong>{group.course}</strong>
                      <span>{group.items.length}</span>
                    </button>
                    {open ? (
                      group.items.length === 0 ? (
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
                      )
                    ) : null}
                  </div>
                );
              })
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
          {selectedByCourse.length === 0 ? (
            <p className="aep-empty">No dishes yet — select published recipes or generate AI recommendations.</p>
          ) : (
            selectedByCourse.map((group) => {
              const open = expandedSelectedCourse === group.course;
              return (
                <section
                  key={group.course}
                  className={`aep-selected-course${open ? " is-open" : " is-collapsed"}`}
                  data-testid={`event-selected-course-${group.course}`}
                >
                  <button
                    type="button"
                    className="aep-selected-course__toggle"
                    aria-expanded={open}
                    onClick={() => setExpandedSelectedCourse(open ? null : group.course)}
                  >
                    {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    <strong>{group.course}</strong>
                    <span>{group.lines.length}</span>
                  </button>
                  {open ? (
                    <div className="aep-selected-course__body">
                      {group.lines.map((line) => (
                        <article key={line.id} className="aep-selected-row">
                          <div className="aep-selected-row__main">
                            <strong>{line.dishName}</strong>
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
                      ))}
                    </div>
                  ) : null}
                </section>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
};

export default CulinaryEventMenuStudioPanel;
