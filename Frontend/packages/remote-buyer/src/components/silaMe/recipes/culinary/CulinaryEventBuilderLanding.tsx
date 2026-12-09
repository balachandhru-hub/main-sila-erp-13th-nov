import React, { useMemo, useState } from "react";
import { ChevronDown, Sparkles } from "lucide-react";
import {
  inferCulinaryEventBriefFromPrompt,
  pickDefaultKitchen,
  resolveEventLocationFromHint,
  type CulinaryEventLocationCandidate,
  type InferredCulinaryEventBrief,
} from "./culinaryEventBriefInference";
import type { AutonomousPlanStage } from "./culinaryEventAutonomousPlanner";
import CulinaryEventJourneyBar from "./CulinaryEventJourneyBar";
import "./CulinaryAiRecipeBuilderLanding.css";
import "./CulinaryEventBuilderLanding.css";
import "./CulinaryEventStudioPanels.css";

const EXAMPLES = [
  "Staff party in JBR for 1000 guests, continental buffet",
  "International corporate gala buffet for 500 guests",
  "Daily staff lunch for 800 people",
  "Arabic dinner next Saturday for 250 guests",
];

const SERVICE_CARDS = [
  { id: "BUFFET", label: "Buffet" },
  { id: "PLATED", label: "Plated" },
  { id: "LIVE_COUNTER", label: "Live Counter" },
  { id: "SET_MENU", label: "Set Menu" },
  { id: "FAMILY_STYLE", label: "Family Style" },
];

const CUISINES = ["Continental", "Arabic", "Indian", "South Indian", "Asian", "Mediterranean", "Italian", "Chinese", "International"];

const STRATEGY_CARDS = [
  { id: "BALANCED", label: "Balanced", hint: "Variety and cost balance" },
  { id: "LOWEST_COST", label: "Economical", hint: "Reduce food cost" },
  { id: "PREMIUM", label: "Premium", hint: "Higher-quality options" },
  { id: "STOCK_AWARE", label: "Stock Optimized", hint: "Use available stock" },
  { id: "HISTORICAL", label: "Historical Menu", hint: "Comparable past events" },
];

const COURSE_OPTIONS = ["Welcome Drinks", "Starters", "Salads", "Soups", "Main Courses", "Side Dishes", "Live Counters", "Desserts", "Beverages"];
const DIETARY_OPTIONS = ["Halal", "Vegetarian", "Vegan", "Gluten-Free", "Dairy-Free", "Nut-Free"];

export type EventBuilderDraftForm = {
  name: string;
  eventType: string;
  cuisine: string;
  serviceStyle: string;
  venueName: string;
  expectedGuests: number;
  minGuests: number;
  maxGuests: number;
  guestVarianceTolerance: number;
  productionBuffer: number;
  startDate: string;
  startTime: string;
  endTime: string;
  commercialModel: string;
  kitchenLocationId: string;
  outletLocationId: string;
  propertyId: string;
  description: string;
  strategy: string;
  mealPeriod: string;
  requiredCourses: string[];
  dietaryRequirements: string[];
  targetBudget: number | null;
};

type CreationMode = "ai" | "manual" | "previous" | "template";

interface CulinaryEventBuilderLandingProps {
  prompt: string;
  onPromptChange: (value: string) => void;
  locations: CulinaryEventLocationCandidate[];
  eventTypes: string[];
  serviceStyles: string[];
  busy?: boolean;
  stages?: AutonomousPlanStage[];
  onBack: () => void;
  onPrepareEvent: (draft: EventBuilderDraftForm, brief: InferredCulinaryEventBrief) => void;
  onOpenManual: () => void;
  onOpenTemplates: () => void;
  onOpenPrevious: () => void;
}

const CulinaryEventBuilderLanding: React.FC<CulinaryEventBuilderLandingProps> = ({
  prompt,
  onPromptChange,
  locations,
  eventTypes,
  busy = false,
  stages = [],
  onBack,
  onPrepareEvent,
  onOpenManual,
  onOpenTemplates,
  onOpenPrevious,
}) => {
  const [mode, setMode] = useState<CreationMode>("ai");
  const [brief, setBrief] = useState<InferredCulinaryEventBrief | null>(null);
  const [draft, setDraft] = useState<EventBuilderDraftForm | null>(null);
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [asked, setAsked] = useState<Set<string>>(new Set());

  const defaultKitchen = useMemo(() => pickDefaultKitchen(locations), [locations]);

  const propertyOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const loc of locations) {
      const id = (loc.propertyId || "").trim();
      if (!id) continue;
      if (!map.has(id)) map.set(id, loc.outletName || loc.locationName || id);
    }
    return [...map.entries()].map(([id, label]) => ({ id, label }));
  }, [locations]);

  const venueOptions = useMemo(
    () =>
      locations.map((loc) => ({
        id: loc.locationId,
        label: loc.locationName,
        propertyId: loc.propertyId || "",
      })),
    [locations],
  );

  const buildDraft = (next: InferredCulinaryEventBrief): EventBuilderDraftForm => {
    const resolved = resolveEventLocationFromHint(next.propertyHint || next.venueHint, locations);
    const kitchen = resolved || defaultKitchen;
    const guests = next.expectedGuests && next.expectedGuests > 0 ? next.expectedGuests : 100;
    const mealPeriod =
      next.mealPeriod ||
      (/breakfast/i.test(next.eventType || "") ? "Breakfast"
        : /lunch/i.test(next.eventType || "") ? "Lunch"
          : /brunch/i.test(next.eventType || "") ? "Brunch"
            : /dinner|gala/i.test(next.eventType || "") ? "Dinner" : "");
    return {
      name: next.eventName || next.rawBrief.slice(0, 80) || "Untitled event",
      eventType: next.eventType || eventTypes[0] || "Custom Event",
      cuisine: next.cuisine || "",
      serviceStyle: next.serviceStyle || "BUFFET",
      venueName: resolved?.locationName || kitchen?.locationName || next.venueHint || "",
      expectedGuests: guests,
      minGuests: Math.round(guests * 0.9),
      maxGuests: Math.round(guests * 1.1),
      guestVarianceTolerance: 10,
      productionBuffer: 5,
      startDate: next.startDateHint || "",
      startTime: next.startTimeHint || (mealPeriod === "Breakfast" ? "07:00" : mealPeriod === "Dinner" ? "19:00" : "12:00"),
      endTime: next.endTimeHint || (mealPeriod === "Breakfast" ? "10:00" : mealPeriod === "Dinner" ? "23:00" : "15:00"),
      commercialModel: next.commercialModel || "INTERNAL",
      kitchenLocationId: kitchen?.locationId || "",
      outletLocationId: kitchen?.locationId || "",
      propertyId: kitchen?.propertyId || resolved?.propertyId || propertyOptions[0]?.id || "",
      description: next.rawBrief,
      strategy: "BALANCED",
      mealPeriod,
      requiredCourses: ["Welcome Drinks", "Starters", "Main Courses", "Desserts", "Beverages"],
      dietaryRequirements: next.dietaryTags || [],
      targetBudget: null,
    };
  };

  const applyPrompt = (text: string) => {
    const next = inferCulinaryEventBriefFromPrompt(text);
    setBrief(next);
    const built = buildDraft(next);
    setDraft(built);
    setCuisines(built.cuisine ? [built.cuisine] : []);
    setAsked(new Set());
    setCustomizeOpen(true);
  };

  const patch = (p: Partial<EventBuilderDraftForm>) => {
    if (!draft) return;
    setDraft({ ...draft, ...p });
  };

  const missingQuestion = useMemo(() => {
    if (!draft) return null as null | { key: string; text: string };
    if ((!draft.expectedGuests || draft.expectedGuests < 1) && !asked.has("guests")) {
      return { key: "guests", text: "How many guests should we plan for?" };
    }
    if (!draft.startDate && !asked.has("date")) {
      return { key: "date", text: "Which date is this event?" };
    }
    if (!draft.kitchenLocationId && !asked.has("kitchen")) {
      return { key: "kitchen", text: "Which kitchen will produce this event?" };
    }
    return null;
  }, [draft, asked]);

  const ready = Boolean(draft?.name.trim() && draft?.startDate);

  const handleMode = (next: CreationMode) => {
    setMode(next);
    if (next === "manual") onOpenManual();
    if (next === "template") onOpenTemplates();
    if (next === "previous") onOpenPrevious();
  };

  return (
    <div className="arb-landing aeb-arb" data-testid="culinary-event-builder-landing">
      <div className="arb-landing__hero">
        <div className="arb-landing__brand" aria-hidden>
          <span className="arb-landing__mark">SILA</span>
        </div>
        <p className="arb-landing__question">What are we planning today?</p>
        <p className="arb-landing__subtitle">Create complete culinary events with SILA Culinary Intelligence.</p>
      </div>

      <div className="aeb-modes" role="tablist" aria-label="Event creation modes">
        {[
          { id: "ai" as const, label: "AI Builder" },
          { id: "manual" as const, label: "Manual Creation" },
          { id: "previous" as const, label: "Repeat Previous Event" },
          { id: "template" as const, label: "Use Template" },
        ].map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={mode === m.id}
            className={mode === m.id ? "is-active" : undefined}
            onClick={() => handleMode(m.id)}
            disabled={busy}
          >
            {m.label}
          </button>
        ))}
      </div>

      <CulinaryEventJourneyBar
        stages={stages}
        visible={busy || stages.some((s) => s.status !== "pending")}
        title="Generate Event progress journey"
      />

      <form
        className="arb-landing__composer"
        onSubmit={(e) => {
          e.preventDefault();
          let nextBrief = brief;
          let nextDraft = draft;
          let nextCuisines = cuisines;
          if ((!nextDraft || !nextBrief) && prompt.trim().length >= 2) {
            nextBrief = inferCulinaryEventBriefFromPrompt(prompt);
            nextDraft = buildDraft(nextBrief);
            nextCuisines = nextDraft.cuisine ? [nextDraft.cuisine] : [];
            setBrief(nextBrief);
            setDraft(nextDraft);
            setCuisines(nextCuisines);
            setCustomizeOpen(true);
          }
          if (!nextDraft || !nextBrief) return;
          const canGenerate = Boolean(nextDraft.name.trim() && nextDraft.startDate);
          if (!canGenerate) {
            setAsked(new Set());
            return;
          }
          onPrepareEvent(
            { ...nextDraft, cuisine: nextCuisines.join(", ") || nextDraft.cuisine },
            nextBrief
          );
        }}
      >
        <label className="arb-landing__input-wrap">
          <span className="sr-only">Event brief</span>
          <textarea
            className="arb-landing__input"
            rows={3}
            value={prompt}
            placeholder="Describe the event — guests, cuisine, venue, and service style…"
            disabled={busy}
            onChange={(e) => onPromptChange(e.target.value)}
            onBlur={() => {
              if (prompt.trim().length >= 2 && !draft) applyPrompt(prompt);
            }}
          />
        </label>

        <div className="arb-landing__examples" aria-label="Example prompts">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              disabled={busy}
              onClick={() => {
                onPromptChange(example);
                applyPrompt(example);
              }}
            >
              {example}
            </button>
          ))}
        </div>

        {draft ? (
          <div className="aeb-prefs" data-testid="event-builder-draft">
            <div className="aeb-prefs__grid">
              <label>
                <span>Event name</span>
                <input value={draft.name} onChange={(e) => patch({ name: e.target.value })} />
              </label>
              <label>
                <span>Event type</span>
                <select value={draft.eventType} onChange={(e) => patch({ eventType: e.target.value })}>
                  {eventTypes.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Event date</span>
                <input type="date" value={draft.startDate} onChange={(e) => patch({ startDate: e.target.value })} />
              </label>
              <label>
                <span>Expected guests</span>
                <input
                  type="number"
                  min={0}
                  value={draft.expectedGuests || ""}
                  onChange={(e) => {
                    const guests = Number(e.target.value) || 0;
                    patch({
                      expectedGuests: guests,
                      minGuests: guests > 0 ? Math.round(guests * 0.9) : 0,
                      maxGuests: guests > 0 ? Math.round(guests * 1.1) : 0,
                    });
                  }}
                />
              </label>
              <label>
                <span>Kitchen</span>
                <select
                  value={draft.kitchenLocationId}
                  onChange={(e) => {
                    const loc = locations.find((l) => l.locationId === e.target.value);
                    patch({
                      kitchenLocationId: e.target.value,
                      outletLocationId: e.target.value,
                      propertyId: loc?.propertyId || draft.propertyId,
                      venueName: loc?.locationName || draft.venueName,
                    });
                  }}
                >
                  <option value="">Select kitchen</option>
                  {locations.map((loc) => (
                    <option key={loc.locationId} value={loc.locationId}>
                      {loc.locationName} ({loc.locationCode})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Venue (Location Master)</span>
                <select
                  value={draft.kitchenLocationId || ""}
                  onChange={(e) => {
                    const loc = locations.find((l) => l.locationId === e.target.value);
                    patch({
                      kitchenLocationId: e.target.value,
                      outletLocationId: e.target.value,
                      venueName: loc?.locationName || draft.venueName,
                      propertyId: loc?.propertyId || draft.propertyId,
                    });
                  }}
                >
                  <option value="">Select venue / kitchen</option>
                  {venueOptions.map((v) => (
                    <option key={v.id} value={v.id}>{v.label}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Property (Master Data)</span>
                <select
                  value={draft.propertyId}
                  onChange={(e) => {
                    const propertyId = e.target.value;
                    const firstVenue = locations.find((l) => (l.propertyId || "") === propertyId);
                    patch({
                      propertyId,
                      kitchenLocationId: firstVenue?.locationId || draft.kitchenLocationId,
                      outletLocationId: firstVenue?.locationId || draft.outletLocationId,
                      venueName: firstVenue?.locationName || draft.venueName,
                    });
                  }}
                >
                  <option value="">Select property</option>
                  {propertyOptions.map((p) => (
                    <option key={p.id} value={p.id}>{p.label} ({p.id})</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Meal period</span>
                <select value={draft.mealPeriod} onChange={(e) => patch({ mealPeriod: e.target.value })}>
                  <option value="">Not set</option>
                  <option value="Breakfast">Breakfast</option>
                  <option value="Lunch">Lunch</option>
                  <option value="Dinner">Dinner</option>
                  <option value="Brunch">Brunch</option>
                </select>
              </label>
            </div>

            <div className="aeb-card-row" aria-label="Service style">
              {SERVICE_CARDS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={draft.serviceStyle === s.id ? "is-active" : undefined}
                  onClick={() => patch({ serviceStyle: s.id })}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="aeb-card-row" aria-label="Cuisine">
              {CUISINES.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={cuisines.includes(c) ? "is-active" : undefined}
                  onClick={() => {
                    const next = cuisines.includes(c) ? cuisines.filter((x) => x !== c) : [...cuisines, c];
                    setCuisines(next);
                    patch({ cuisine: next.join(", ") });
                  }}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="aeb-strategy" aria-label="Planning strategy">
              {STRATEGY_CARDS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={draft.strategy === s.id ? "is-active" : undefined}
                  onClick={() => patch({ strategy: s.id })}
                >
                  <strong>{s.label}</strong>
                  <span>{s.hint}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {missingQuestion ? (
          <div className="aeb-ask" data-testid="event-builder-followups">
            <strong>{missingQuestion.text}</strong>
            {missingQuestion.key === "guests" ? (
              <div className="aeb-ask__row">
                <input
                  type="range"
                  min={50}
                  max={2000}
                  step={10}
                  value={draft?.expectedGuests || 200}
                  onChange={(e) => patch({ expectedGuests: Number(e.target.value) || 0 })}
                />
                <input
                  type="number"
                  min={1}
                  value={draft?.expectedGuests || ""}
                  onChange={(e) => patch({ expectedGuests: Number(e.target.value) || 0 })}
                />
                <button type="button" onClick={() => setAsked((s) => new Set(s).add("guests"))}>Confirm</button>
              </div>
            ) : null}
            {missingQuestion.key === "date" ? (
              <div className="aeb-ask__row">
                <input type="date" value={draft?.startDate || ""} onChange={(e) => patch({ startDate: e.target.value })} />
                <button type="button" onClick={() => setAsked((s) => new Set(s).add("date"))}>Confirm</button>
              </div>
            ) : null}
            {missingQuestion.key === "kitchen" ? (
              <div className="aeb-card-row">
                {locations.slice(0, 10).map((loc) => (
                  <button
                    key={loc.locationId}
                    type="button"
                    onClick={() => {
                      patch({
                        kitchenLocationId: loc.locationId,
                        outletLocationId: loc.locationId,
                        propertyId: loc.propertyId || draft?.propertyId || "",
                        venueName: loc.locationName,
                      });
                      setAsked((s) => new Set(s).add("kitchen"));
                    }}
                  >
                    {loc.locationName}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="arb-landing__actions">
          <button
            type="submit"
            className="arb-landing__generate"
            disabled={busy || (!ready && prompt.trim().length < 2)}
            data-testid="event-builder-confirm-btn"
          >
            <Sparkles size={16} aria-hidden />
            {busy ? "Generating event plan…" : "Generate Event Plan"}
          </button>
          <button type="button" className="arb-landing__stock" onClick={onBack} disabled={busy}>
            Event Studio home
          </button>
        </div>
      </form>

      <button
        type="button"
        className="arb-landing__customize-toggle"
        aria-expanded={customizeOpen}
        onClick={() => setCustomizeOpen((v) => !v)}
      >
        Additional preferences
        <ChevronDown size={14} aria-hidden className={customizeOpen ? "is-open" : undefined} />
      </button>

      {customizeOpen && draft ? (
        <div className="arb-landing__customize aeb-customize">
          <label>
            <span>Production buffer %</span>
            <input
              type="number"
              min={0}
              max={25}
              value={draft.productionBuffer}
              onChange={(e) => patch({ productionBuffer: Number(e.target.value) || 0 })}
            />
          </label>
          <label>
            <span>Guest variance %</span>
            <input
              type="number"
              min={0}
              max={30}
              value={draft.guestVarianceTolerance}
              onChange={(e) => patch({ guestVarianceTolerance: Number(e.target.value) || 0 })}
            />
          </label>
          <label>
            <span>Target budget</span>
            <input
              type="number"
              min={0}
              value={draft.targetBudget ?? ""}
              placeholder="Optional"
              onChange={(e) => patch({ targetBudget: e.target.value ? Number(e.target.value) : null })}
            />
          </label>
          <label>
            <span>Meal period</span>
            <select value={draft.mealPeriod} onChange={(e) => patch({ mealPeriod: e.target.value })}>
              <option value="">Not set</option>
              <option value="Breakfast">Breakfast</option>
              <option value="Lunch">Lunch</option>
              <option value="Dinner">Dinner</option>
              <option value="Brunch">Brunch</option>
            </select>
          </label>
          <div className="aeb-customize__block">
            <span>Required courses</span>
            <div className="aeb-card-row">
              {COURSE_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={draft.requiredCourses.includes(c) ? "is-active" : undefined}
                  onClick={() => {
                    const next = draft.requiredCourses.includes(c)
                      ? draft.requiredCourses.filter((x) => x !== c)
                      : [...draft.requiredCourses, c];
                    patch({ requiredCourses: next });
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div className="aeb-customize__block">
            <span>Dietary requirements</span>
            <div className="aeb-card-row">
              {DIETARY_OPTIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={draft.dietaryRequirements.includes(d) ? "is-active" : undefined}
                  onClick={() => {
                    const next = draft.dietaryRequirements.includes(d)
                      ? draft.dietaryRequirements.filter((x) => x !== d)
                      : [...draft.dietaryRequirements, d];
                    patch({ dietaryRequirements: next });
                  }}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

    </div>
  );
};

export default CulinaryEventBuilderLanding;
