import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, ChevronUp, Expand, LayoutGrid, List, Minimize2, Rows3, Sparkles, X } from "lucide-react";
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
  /** Create Recipe from a SILA recommendation (or blank) and open Recipe Creation Studio. */
  onCreateRecipeFromSuggestion: (line?: SilaCulinaryMenuLine) => Promise<void> | void;
  aiBrief: string;
  onAiBriefChange: (value: string) => void;
  aiStrategy: string;
  internalAiBusy: boolean;
  externalAiBusy: boolean;
  /** Option 1 — local AI engine over internal / published Recipe Master only. */
  onRunInternalAi: (strategy: string) => Promise<void> | void;
  /** Option 2 — SILA Culinary Intelligence outside ideas; never recommend internal Recipe Master. */
  onRunExternalAi: (strategy: string) => Promise<void> | void;
  aiGenResult: SilaCulinaryAiMenuGenerateResult | null;
  optResult: SilaCulinaryMenuOptimizeResult | null;
}

function buildOverviewParts(event: SilaCulinaryEvent, overview: EventOverviewContext): string {
  const meal = overview.mealPeriod || null;
  const cuisine = overview.cuisine && overview.cuisine !== meal ? overview.cuisine : null;
  const guests = overview.guests || event.planningGuests || event.expectedGuests || 100;
  return [
    overview.eventType || event.eventType,
    meal ? `${meal} service` : null,
    cuisine,
    overview.venueName || event.venueName ? `at ${overview.venueName || event.venueName}` : null,
    `for ${guests} guests`,
    overview.serviceStyle || event.serviceStyle,
    overview.eventDate || event.startDateUtc?.slice(0, 10),
    overview.dietary?.length ? `dietary ${overview.dietary.join(", ")}` : null,
  ].filter(Boolean).join(" · ");
}

function buildExternalBrief(event: SilaCulinaryEvent, overview: EventOverviewContext): string {
  return `Using SILA Culinary Intelligence, invent a professional outside-world banquet menu for ${buildOverviewParts(event, overview)}. Return authentic dish names by course (Welcome Drinks, Starters, Main Courses, Desserts, Beverages) that appear on hotel & catering menus — e.g. Mint Limonana, Hummus Bil Lahmeh, Lamb Ouzi, Umm Ali. Do NOT recommend SILA Recipe Master / internal catalogue dishes.`;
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
  onCreateRecipeFromSuggestion,
  aiBrief,
  onAiBriefChange,
  aiStrategy,
  internalAiBusy,
  externalAiBusy,
  onRunInternalAi,
  onRunExternalAi,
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
  const [creatingRecipeId, setCreatingRecipeId] = useState<string | null>(null);
  const autoRecommendEventRef = useRef<string | null>(null);
  const currency = eventDisplayCurrency(event.currency);

  const externalBrief = useMemo(() => buildExternalBrief(event, overview), [event, overview]);

  useEffect(() => {
    // Seed Option 2 brief from Overview when entering a different event; user edits stick until Refresh.
    onAiBriefChange(externalBrief);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id]);

  useEffect(() => {
    // Auto-load SILA outside-world recommendations once per event so Option 2 is never empty on open.
    if (autoRecommendEventRef.current === event.id) return;
    if (aiGenResult?.proposedLines?.length) {
      autoRecommendEventRef.current = event.id;
      return;
    }
    if (externalAiBusy) return;
    autoRecommendEventRef.current = event.id;
    void onRunExternalAi("BALANCED");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id, aiGenResult?.proposedLines?.length, externalAiBusy]);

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

  // Option 2 only — never fall back to internal selected menu recipes.
  const suggestionLines = useMemo(
    () => aiGenResult?.proposedLines ?? [],
    [aiGenResult],
  );
  const visibleGroups = useMemo(
    () =>
      courseFilter === "All"
        ? groupedPublished
        : groupedPublished.filter((g) => g.course === courseFilter),
    [courseFilter, groupedPublished],
  );

  // Menu types stay minimized by default; only auto-open when a single course filter is chosen.
  useEffect(() => {
    if (courseFilter !== "All") {
      setExpandedPublishCourse(courseFilter);
      return;
    }
    setExpandedPublishCourse((prev) =>
      prev && visibleGroups.some((g) => g.course === prev) ? prev : null,
    );
  }, [courseFilter, visibleGroups]);

  // Selected menu courses default collapsed; keep open only if that course still exists.
  useEffect(() => {
    setExpandedSelectedCourse((prev) =>
      prev && selectedByCourse.some((g) => g.course === prev) ? prev : null,
    );
  }, [selectedByCourse]);

  const aiPanel = (
    <section className={`aep-ai-rec${aiExpanded ? " is-expanded" : ""}`} data-testid="event-menu-option-ai">
      <header className="aep-ai-rec__toolbar">
        <div className="aep-ai-rec__title">
          <p className="aep-panel__eyebrow">Option 2 · Outside world</p>
          <h3>SILA&apos;s Recommendations</h3>
          <p className="aep-panel__hint">
            SILA Culinary Intelligence researches banquet dishes from the outside world — never Recipe Master.
          </p>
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
          <button
            type="button"
            className="rcs-icon-btn"
            disabled={creatingRecipeId === "__blank__"}
            onClick={() => {
              setCreatingRecipeId("__blank__");
              void Promise.resolve(onCreateRecipeFromSuggestion()).finally(() => setCreatingRecipeId(null));
            }}
            title="Create Recipe"
            aria-label="Create Recipe"
          >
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
          placeholder={externalBrief}
          aria-label="SILA outside-world brief from Overview"
        />
        <div className="aep-ai-rec__control-row">
          <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => onAiBriefChange(externalBrief)}>
            Refresh
          </button>
          <span className="aep-provider-pill is-live">
            <Sparkles size={12} /> SILA Culinary Intelligence
          </span>
          <div className="aep-ai-strategies aep-ai-strategies--compact" role="group" aria-label="Outside-world strategy">
            {[
              { id: "BALANCED", label: "Balanced" },
              { id: "PREMIUM", label: "Premium" },
              { id: "STOCK_AWARE", label: "Seasonal" },
              { id: "LOWEST_COST", label: "Value" },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                className={aiStrategy === s.id ? "is-active" : undefined}
                disabled={externalAiBusy}
                onClick={() => void onRunExternalAi(s.id)}
                title={s.label}
              >
                {externalAiBusy && aiStrategy === s.id ? "…" : s.label}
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
            {suggestionLines.length
              ? `SILA recommendations (${suggestionLines.length})`
              : "No SILA recommendations yet"}
          </strong>
          {aiGenResult ? (
            <span className={`aep-provider-pill${/sila|gemini|external|claude/i.test(aiGenResult.providerUsed) ? " is-live" : ""}`}>
              SILA
              {aiGenResult.modelUsed ? ` · ${aiGenResult.modelUsed}` : ""}
            </span>
          ) : null}
        </div>
        {aiGenResult?.explanation ? <p className="aep-ai-result__explain">{aiGenResult.explanation}</p> : null}

        {suggestionLines.length === 0 ? (
          <p className="aep-empty">Choose a strategy to ask SILA Culinary Intelligence for outside-world banquet dishes (never internal Recipe Master).</p>
        ) : (
          <div className={`aep-ai-suggest aep-ai-suggest--${aiDensity} aep-ai-suggest--external`} data-testid="event-ai-suggest-list">
            {suggestionLines.map((s, idx) => {
              const suggestKey = s.id || `sila-${s.courseName}-${s.dishName}-${idx}`;
              const open = expandedSuggestId === suggestKey;
              const initial = (s.dishName || "?").trim().slice(0, 1).toUpperCase();
              const creating = creatingRecipeId === suggestKey;
              return (
                <article key={suggestKey} className={`aep-ai-suggest-row aep-ai-suggest-row--external${open ? " is-open" : ""}`}>
                  <div className="aep-ai-suggest-row__main">
                    <div className="aep-ai-suggest-row__media" aria-hidden="true">{initial}</div>
                    <div className="aep-ai-suggest-row__body">
                      <div className="aep-ai-suggest-row__top">
                        <strong>{s.dishName || "Suggestion"}</strong>
                        <span className="aep-chip">SILA idea</span>
                      </div>
                      <div className="aep-ai-suggest-row__meta">
                        <span>{s.courseName || "Course"}</span>
                        {s.notes ? <span>{s.notes}</span> : <span>Outside Recipe Master</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="sila-btn sila-btn--sm sila-btn--primary"
                      disabled={creating || !!creatingRecipeId}
                      data-testid={`event-ai-create-recipe-${suggestKey}`}
                      onClick={() => {
                        setCreatingRecipeId(suggestKey);
                        void Promise.resolve(onCreateRecipeFromSuggestion(s)).finally(() => setCreatingRecipeId(null));
                      }}
                      title="Create Recipe from this SILA idea"
                    >
                      {creating ? "Creating…" : "Create Recipe"}
                    </button>
                  </div>
                  {open && s.notes ? (
                    <div className="aep-ai-suggest-row__ingredients">
                      <p>{s.notes}</p>
                    </div>
                  ) : null}
                  <button
                    type="button"
                    className="aep-ai-suggest-row__expand"
                    title={open ? "Hide detail" : "Show detail"}
                    aria-label={open ? "Hide detail" : "Show detail"}
                    aria-expanded={open}
                    data-testid={`event-ai-suggest-expand-${suggestKey}`}
                    onClick={() => setExpandedSuggestId(open ? null : suggestKey)}
                  >
                    {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    <span>{open ? "Hide" : "Detail"}</span>
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );

  const selectedMenuPanel = (
    <section className="aep-panel aep-selected-menu" data-testid="event-selected-menu">
      <header className="aep-panel__head">
        <div>
          <h3>Selected Event Menu</h3>
          <p className="aep-panel__hint">
            Shown immediately under Option 1. Food cost, ingredients, margin, and P&amp;L refresh from these dishes ({currency}).
          </p>
        </div>
        <span className="cs2-badge cs2-badge--indigo">{selectedLines.length} dishes</span>
      </header>
      {optResult ? (
        <p className="aep-ai-result__explain" style={{ margin: "0 0 8px" }}>
          Cost {optResult.beforeCost ?? "—"} → {optResult.afterCost ?? "—"}
          {optResult.savings != null ? ` · Saved ${formatEventMoney(optResult.savings, currency)}` : ""}
        </p>
      ) : null}
      <div className="aep-selected-menu__list">
        {selectedByCourse.length === 0 ? (
          <p className="aep-empty">No dishes yet — run Internal AI recommend or Select a published recipe above.</p>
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
  );

  return (
    <div className="aep-menu-studio" data-testid="event-menu-studio-panel">
      {aiExpanded ? <div className="aep-ai-rec-backdrop" data-testid="event-ai-rec-fullscreen">{aiPanel}</div> : null}

      <div className="aep-menu-studio__options">
        <div className="aep-menu-studio__internal" data-testid="event-menu-option1-column">
        <section className="aep-panel" data-testid="event-menu-option-published">
          <header className="aep-panel__head">
            <div>
              <p className="aep-panel__eyebrow">Option 1 · Internal AI</p>
              <h3>Recommend from Available Recipes</h3>
              <p className="aep-panel__hint">
                Local AI engine picks from published Recipe Master only. Selected dishes appear below and drive food cost, ingredients, margin, and P&amp;L.
              </p>
            </div>
            <div className="aep-density aep-density--icons" role="group" aria-label="Recipe list density">
              {([
                { id: "grid" as const, Icon: LayoutGrid, label: "Grid" },
                { id: "compact" as const, Icon: Rows3, label: "Compact" },
                { id: "list" as const, Icon: List, label: "List" },
              ]).map((mode) => (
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

          <div className="aep-menu-studio__toolbar" data-testid="event-internal-ai-strategies">
            <div className="aep-ai-strategies aep-ai-strategies--compact" role="group" aria-label="Internal menu strategy">
              {[
                { id: "BALANCED", label: "Balanced" },
                { id: "LOWEST_COST", label: "Cost" },
                { id: "STOCK_AWARE", label: "Stock" },
                { id: "PREMIUM", label: "Variety" },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={aiStrategy === s.id && !externalAiBusy ? "is-active" : undefined}
                  disabled={internalAiBusy}
                  onClick={() => void onRunInternalAi(s.id)}
                  title={`Recommend internal recipes · ${s.label}`}
                >
                  {internalAiBusy && aiStrategy === s.id ? "…" : s.label}
                </button>
              ))}
            </div>
            <div className="aep-menu-studio__filters">
              <input
                className="sila-input"
                value={recipeQ}
                onChange={(e) => onRecipeQChange(e.target.value)}
                placeholder="Search published recipes…"
                aria-label="Search published recipes"
              />
              <select
                className="sila-input aep-menu-studio__course-select"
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

        {selectedMenuPanel}
        </div>

        {!aiExpanded ? aiPanel : (
          <section className="aep-panel aep-ai-rec-placeholder">
            <p className="aep-empty">SILA&apos;s Recommendations are open in full screen.</p>
            <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={() => setAiExpanded(true)}>
              Re-open full screen
            </button>
          </section>
        )}
      </div>
    </div>
  );
};

export default CulinaryEventMenuStudioPanel;
