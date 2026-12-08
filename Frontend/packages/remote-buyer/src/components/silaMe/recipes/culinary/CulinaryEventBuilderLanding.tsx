import React, { useMemo, useState } from "react";
import { ArrowLeft, Sparkles } from "lucide-react";
import {
  inferCulinaryEventBriefFromPrompt,
  pickDefaultKitchen,
  resolveEventLocationFromHint,
  type CulinaryEventLocationCandidate,
  type InferredCulinaryEventBrief,
} from "./culinaryEventBriefInference";
import "./CulinaryEventBuilderLanding.css";

const EXAMPLES = [
  "Staff party",
  "Planning for a staff party in JBR for 1000 guests, continental food.",
  "Daily staff lunch for 800 people.",
  "Arabic buffet tomorrow for 250 guests.",
];

const CUISINES = [
  "Continental",
  "Arabic",
  "Indian",
  "South Indian",
  "Asian",
  "Mediterranean",
  "Italian",
  "Chinese",
  "International",
];

const COMMERCIAL_MODELS = [
  { value: "INTERNAL", label: "Internal Staff Event" },
  { value: "REVENUE", label: "Commercial Event" },
  { value: "COMPLIMENTARY", label: "Complimentary Event" },
  { value: "PACKAGE", label: "Package-Based Event" },
  { value: "HOTEL_GUEST", label: "Hotel Guest Meal" },
  { value: "RECURRING_STAFF", label: "Recurring Staff Meal" },
];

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
};

interface CulinaryEventBuilderLandingProps {
  prompt: string;
  onPromptChange: (value: string) => void;
  locations: CulinaryEventLocationCandidate[];
  eventTypes: string[];
  serviceStyles: string[];
  busy?: boolean;
  onBack: () => void;
  onConfirmDraft: (draft: EventBuilderDraftForm, brief: InferredCulinaryEventBrief) => void;
}

const sourceLabel = (brief: InferredCulinaryEventBrief | null, key: string) =>
  brief?.fieldSources[key] || "REQUIRES VERIFICATION";

const CulinaryEventBuilderLanding: React.FC<CulinaryEventBuilderLandingProps> = ({
  prompt,
  onPromptChange,
  locations,
  eventTypes,
  serviceStyles,
  busy = false,
  onBack,
  onConfirmDraft,
}) => {
  const [brief, setBrief] = useState<InferredCulinaryEventBrief | null>(null);
  const [draft, setDraft] = useState<EventBuilderDraftForm | null>(null);
  const [cuisines, setCuisines] = useState<string[]>([]);

  const defaultKitchen = useMemo(() => pickDefaultKitchen(locations), [locations]);

  const buildDraftFromBrief = (next: InferredCulinaryEventBrief): EventBuilderDraftForm => {
    const resolved = resolveEventLocationFromHint(next.propertyHint || next.venueHint, locations);
    const kitchen = resolved || defaultKitchen;
    const guests = next.expectedGuests ?? 0;
    return {
      name: next.eventName || next.rawBrief.slice(0, 80) || "Untitled event draft",
      eventType: next.eventType || eventTypes[0] || "Custom Event",
      cuisine: next.cuisine || "",
      serviceStyle: next.serviceStyle || "BUFFET",
      venueName: resolved?.locationName || next.venueHint || "",
      expectedGuests: guests,
      minGuests: guests > 0 ? Math.round(guests * 0.9) : 0,
      maxGuests: guests > 0 ? Math.round(guests * 1.1) : 0,
      guestVarianceTolerance: 10,
      productionBuffer: 5,
      startDate: next.startDateHint || "",
      startTime: next.startTimeHint || "12:00",
      endTime: next.endTimeHint || "15:00",
      commercialModel: next.commercialModel || "INTERNAL",
      kitchenLocationId: kitchen?.locationId || "",
      outletLocationId: kitchen?.locationId || "",
      propertyId: kitchen?.propertyId || resolved?.propertyId || "",
      description: [
        next.rawBrief,
        next.cuisine ? `Cuisine: ${next.cuisine}` : null,
        next.mealPeriod ? `Meal period: ${next.mealPeriod}` : null,
        next.dietaryTags.length ? `Dietary: ${next.dietaryTags.join(", ")}` : null,
      ]
        .filter(Boolean)
        .join(" · "),
    };
  };

  const applyInfer = (text: string) => {
    const next = inferCulinaryEventBriefFromPrompt(text);
    setBrief(next);
    const built = buildDraftFromBrief(next);
    setDraft(built);
    setCuisines(built.cuisine ? [built.cuisine] : []);
  };

  const followUps = useMemo(() => {
    if (!draft) return [] as string[];
    const list: string[] = [];
    if (!draft.eventType) list.push("Which event type is this?");
    if (!draft.expectedGuests || draft.expectedGuests < 1) list.push("How many guests are expected?");
    if (!draft.startDate) list.push("Which date should we plan for?");
    if (!draft.cuisine && cuisines.length === 0) list.push("Which cuisine(s) should the menu cover?");
    if (!draft.kitchenLocationId) list.push("Which kitchen will produce this event?");
    if (!draft.serviceStyle) list.push("What service style should we use?");
    return list;
  }, [draft, cuisines.length]);

  const patchDraft = (patch: Partial<EventBuilderDraftForm>) => {
    if (!draft) return;
    setDraft({ ...draft, ...patch });
  };

  const toggleCuisine = (c: string) => {
    setCuisines((prev) => {
      const next = prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c];
      patchDraft({ cuisine: next.join(", ") });
      return next;
    });
  };

  return (
    <div className="aeb-landing" data-testid="culinary-event-builder-landing">
      <div className="aeb-landing__toolbar">
        <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={onBack}>
          <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
          <span>Event Studio</span>
        </button>
        <span className="aeb-landing__meta">CULINARY INTELLIGENCE · local engines validate intent</span>
      </div>

      <div className="aeb-landing__composer">
        <h3 className="aeb-landing__heading">AI Event Builder</h3>
        <p className="aeb-landing__lead">
          Type a short brief like “Staff party” or a full plan. Culinary Intelligence will ask only for what is missing.
        </p>
        <textarea
          className="aeb-landing__input"
          value={prompt}
          disabled={busy}
          placeholder="What are we planning today?"
          aria-label="What are we planning today?"
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              applyInfer(prompt);
            }
          }}
        />
        <div className="aeb-landing__examples" aria-label="Example prompts">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              disabled={busy}
              onClick={() => {
                onPromptChange(example);
                applyInfer(example);
              }}
            >
              {example.length > 54 ? `${example.slice(0, 54)}…` : example}
            </button>
          ))}
        </div>
        <div className="aeb-landing__actions">
          <div className="aeb-landing__actions-left">
            {defaultKitchen ? (
              <span className="aeb-landing__meta">
                Default kitchen: <strong>{defaultKitchen.locationName}</strong>
              </span>
            ) : (
              <span className="aeb-landing__meta">Select a kitchen during confirmation</span>
            )}
          </div>
          <div className="aeb-landing__actions-right">
            <button
              type="button"
              className="sila-studio-btn sila-studio-btn--primary"
              disabled={busy || prompt.trim().length < 3}
              onClick={() => applyInfer(prompt)}
              data-testid="event-builder-infer-btn"
            >
              <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
              <span>Interpret brief</span>
            </button>
          </div>
        </div>
      </div>

      {brief && draft ? (
        <section className="aeb-landing__draft" data-testid="event-builder-draft">
          <div className="aeb-landing__draft-head">
            <div>
              <h3>Confirm event draft</h3>
              <div className="aeb-landing__meta">
                Incomplete drafts are allowed. Dates and guest counts are never invented.
              </div>
            </div>
          </div>

          {followUps.length > 0 ? (
            <div className="aeb-landing__followups" role="status" data-testid="event-builder-followups">
              <strong>Helpful next steps</strong>
              <ul>
                {followUps.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="aeb-landing__chip-block">
            <span className="aeb-landing__chip-label">Event type</span>
            <div className="aeb-landing__chips">
              {eventTypes.slice(0, 14).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={draft.eventType === t ? "is-active" : undefined}
                  onClick={() => patchDraft({ eventType: t })}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="aeb-landing__chip-block">
            <span className="aeb-landing__chip-label">Service style</span>
            <div className="aeb-landing__chips">
              {serviceStyles.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={draft.serviceStyle === s ? "is-active" : undefined}
                  onClick={() => patchDraft({ serviceStyle: s })}
                >
                  {s.replace(/_/g, " ")}
                </button>
              ))}
            </div>
          </div>

          <div className="aeb-landing__chip-block">
            <span className="aeb-landing__chip-label">Cuisine (multi-select)</span>
            <div className="aeb-landing__chips">
              {CUISINES.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={cuisines.includes(c) ? "is-active" : undefined}
                  onClick={() => toggleCuisine(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="aeb-landing__draft-grid">
            <div className="aeb-landing__field">
              <label>Event name</label>
              <input value={draft.name} onChange={(e) => patchDraft({ name: e.target.value })} />
              <span className="aeb-landing__source">{sourceLabel(brief, "eventName")}</span>
            </div>
            <div className="aeb-landing__field">
              <label>Expected guests</label>
              <input
                type="number"
                min={0}
                value={draft.expectedGuests || ""}
                onChange={(e) => {
                  const guests = Number(e.target.value) || 0;
                  patchDraft({
                    expectedGuests: guests,
                    minGuests: guests > 0 ? Math.round(guests * (1 - draft.guestVarianceTolerance / 100)) : 0,
                    maxGuests: guests > 0 ? Math.round(guests * (1 + draft.guestVarianceTolerance / 100)) : 0,
                  });
                }}
              />
              <span className="aeb-landing__source">{sourceLabel(brief, "expectedGuests")}</span>
            </div>
            <div className="aeb-landing__field">
              <label>Guest variance tolerance (%)</label>
              <input
                type="range"
                min={0}
                max={30}
                value={draft.guestVarianceTolerance}
                onChange={(e) => {
                  const tol = Number(e.target.value) || 0;
                  const guests = draft.expectedGuests;
                  patchDraft({
                    guestVarianceTolerance: tol,
                    minGuests: guests > 0 ? Math.round(guests * (1 - tol / 100)) : 0,
                    maxGuests: guests > 0 ? Math.round(guests * (1 + tol / 100)) : 0,
                  });
                }}
              />
              <span className="aeb-landing__source">
                {draft.minGuests || "—"} – {draft.maxGuests || "—"} guests
              </span>
            </div>
            <div className="aeb-landing__field">
              <label>Production buffer (%)</label>
              <input
                type="range"
                min={0}
                max={25}
                value={draft.productionBuffer}
                onChange={(e) => patchDraft({ productionBuffer: Number(e.target.value) || 0 })}
              />
              <span className="aeb-landing__source">{draft.productionBuffer}%</span>
            </div>
            <div className="aeb-landing__field">
              <label>Event date</label>
              <input
                type="date"
                value={draft.startDate}
                onChange={(e) => patchDraft({ startDate: e.target.value })}
              />
              <span className="aeb-landing__source">
                {brief.startDateHint ? sourceLabel(brief, "startDateHint") : "REQUIRES VERIFICATION"}
              </span>
            </div>
            <div className="aeb-landing__field">
              <label>Start time</label>
              <input
                type="time"
                value={draft.startTime}
                onChange={(e) => patchDraft({ startTime: e.target.value })}
              />
            </div>
            <div className="aeb-landing__field">
              <label>End time</label>
              <input
                type="time"
                value={draft.endTime}
                onChange={(e) => patchDraft({ endTime: e.target.value })}
              />
            </div>
            <div className="aeb-landing__field">
              <label>Venue / property</label>
              <input
                value={draft.venueName}
                onChange={(e) => patchDraft({ venueName: e.target.value })}
                placeholder="Resolved from Location Master when matched"
              />
              <span className="aeb-landing__source">{sourceLabel(brief, "venueHint")}</span>
            </div>
            <div className="aeb-landing__field">
              <label>Kitchen</label>
              <select
                value={draft.kitchenLocationId}
                onChange={(e) => {
                  const loc = locations.find((l) => l.locationId === e.target.value);
                  patchDraft({
                    kitchenLocationId: e.target.value,
                    outletLocationId: e.target.value,
                    propertyId: loc?.propertyId || draft.propertyId,
                  });
                }}
              >
                <option value="">Select authorized kitchen</option>
                {locations.map((loc) => (
                  <option key={loc.locationId} value={loc.locationId}>
                    {loc.locationName} ({loc.locationCode})
                  </option>
                ))}
              </select>
              <span className="aeb-landing__source">VERIFIED DATA</span>
            </div>
            <div className="aeb-landing__field">
              <label>Commercial model</label>
              <select
                value={draft.commercialModel}
                onChange={(e) => patchDraft({ commercialModel: e.target.value })}
              >
                {COMMERCIAL_MODELS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <span className="aeb-landing__source">{sourceLabel(brief, "commercialModel")}</span>
            </div>
          </div>

          <div className="aeb-landing__actions">
            <button
              type="button"
              className="sila-studio-btn sila-studio-btn--secondary"
              onClick={() => {
                setBrief(null);
                setDraft(null);
                setCuisines([]);
              }}
            >
              Discard draft
            </button>
            <button
              type="button"
              className="sila-studio-btn sila-studio-btn--primary"
              disabled={busy || !draft.name.trim()}
              data-testid="event-builder-confirm-btn"
              onClick={() =>
                onConfirmDraft(
                  { ...draft, cuisine: cuisines.join(", ") || draft.cuisine },
                  brief,
                )
              }
            >
              Open Event Studio workspace
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
};

export default CulinaryEventBuilderLanding;
