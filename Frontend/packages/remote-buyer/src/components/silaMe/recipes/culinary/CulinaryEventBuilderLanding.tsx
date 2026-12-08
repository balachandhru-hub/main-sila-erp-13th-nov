import React, { useMemo, useState } from "react";
import { CalendarDays, Mic, Sparkles } from "lucide-react";
import {
  inferCulinaryEventBriefFromPrompt,
  pickDefaultKitchen,
  resolveEventLocationFromHint,
  type CulinaryEventLocationCandidate,
  type InferredCulinaryEventBrief,
} from "./culinaryEventBriefInference";
import "./CulinaryEventBuilderLanding.css";

const EXAMPLES = [
  "Planning for a staff party in JBR for 1000 guests, Continental food.",
  "Corporate dinner for 120 guests next Monday, plated service, Halal.",
  "Daily staff lunch for 800 people, buffet.",
];

export type EventBuilderDraftForm = {
  name: string;
  eventType: string;
  cuisine: string;
  serviceStyle: string;
  venueName: string;
  expectedGuests: number;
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
  voiceEnabled?: boolean;
  onOpenCalendar: () => void;
  onOpenManualCreate: () => void;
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
  voiceEnabled = false,
  onOpenCalendar,
  onOpenManualCreate,
  onConfirmDraft,
}) => {
  const [brief, setBrief] = useState<InferredCulinaryEventBrief | null>(null);
  const [draft, setDraft] = useState<EventBuilderDraftForm | null>(null);

  const defaultKitchen = useMemo(() => pickDefaultKitchen(locations), [locations]);

  const buildDraftFromBrief = (next: InferredCulinaryEventBrief): EventBuilderDraftForm => {
    const resolved = resolveEventLocationFromHint(next.propertyHint || next.venueHint, locations);
    const kitchen = resolved || defaultKitchen;
    return {
      name: next.eventName,
      eventType: next.eventType || eventTypes[0] || "Custom Event",
      cuisine: next.cuisine || "",
      serviceStyle: next.serviceStyle || "BUFFET",
      venueName: resolved?.locationName || next.venueHint || "",
      expectedGuests: next.expectedGuests ?? 0,
      startDate: next.startDateHint || "",
      startTime: next.startTimeHint || "12:00",
      endTime: next.endTimeHint || "15:00",
      commercialModel: next.commercialModel || "REVENUE",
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

  const handleInfer = () => {
    const next = inferCulinaryEventBriefFromPrompt(prompt);
    setBrief(next);
    setDraft(buildDraftFromBrief(next));
  };

  const missing = useMemo(() => {
    if (!draft) return [] as string[];
    const list: string[] = [];
    if (!draft.name.trim()) list.push("Event name");
    if (!draft.startDate) list.push("Event date");
    if (!draft.expectedGuests || draft.expectedGuests < 1) list.push("Expected guests");
    return list;
  }, [draft]);

  return (
    <div className="aeb-landing" data-testid="culinary-event-builder-landing">
      <div className="aeb-landing__composer">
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
              handleInfer();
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
                const next = inferCulinaryEventBriefFromPrompt(example);
                setBrief(next);
                setDraft(buildDraftFromBrief(next));
              }}
            >
              {example.length > 54 ? `${example.slice(0, 54)}…` : example}
            </button>
          ))}
        </div>
        <div className="aeb-landing__actions">
          <div className="aeb-landing__actions-left">
            <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={onOpenCalendar}>
              <CalendarDays size={14} strokeWidth={2} aria-hidden="true" />
              <span>Event Calendar</span>
            </button>
            <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={onOpenManualCreate}>
              <span>Create Event</span>
            </button>
            {voiceEnabled ? (
              <span className="aeb-landing__meta">
                <Mic size={12} aria-hidden="true" /> SILA Voice ready
              </span>
            ) : (
              <span className="aeb-landing__meta">Local Culinary Intelligence · no invented dates</span>
            )}
          </div>
          <div className="aeb-landing__actions-right">
            <button
              type="button"
              className="sila-studio-btn sila-studio-btn--primary"
              disabled={busy || prompt.trim().length < 4}
              onClick={handleInfer}
              data-testid="event-builder-infer-btn"
            >
              <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
              <span>AI Event Builder</span>
            </button>
          </div>
        </div>
        {defaultKitchen ? (
          <div className="aeb-landing__defaults">
            <span>
              Default kitchen: <strong>{defaultKitchen.locationName}</strong> ({defaultKitchen.locationCode})
            </span>
            <span>Source: VERIFIED DATA · Location Master</span>
          </div>
        ) : (
          <div className="aeb-landing__defaults">Kitchen default unavailable — select during confirmation.</div>
        )}
      </div>

      {brief && draft ? (
        <section className="aeb-landing__draft" data-testid="event-builder-draft">
          <div className="aeb-landing__draft-head">
            <div>
              <h3>Draft event · confirm before create</h3>
              <div className="aeb-landing__meta">
                Local extraction first. Property / kitchen resolved only from authorized locations.
              </div>
            </div>
          </div>

          {missing.length > 0 ? (
            <div className="aeb-landing__missing" role="status">
              Missing mandatory: {missing.join(", ")}. Fill before creating.
            </div>
          ) : null}

          <div className="aeb-landing__draft-grid">
            <div className="aeb-landing__field">
              <label>Event name</label>
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
              <span className="aeb-landing__source">{sourceLabel(brief, "eventName")}</span>
            </div>
            <div className="aeb-landing__field">
              <label>Event type</label>
              <select
                value={draft.eventType}
                onChange={(e) => setDraft({ ...draft, eventType: e.target.value })}
              >
                {eventTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <span className="aeb-landing__source">{sourceLabel(brief, "eventType")}</span>
            </div>
            <div className="aeb-landing__field">
              <label>Cuisine</label>
              <input
                value={draft.cuisine}
                onChange={(e) => setDraft({ ...draft, cuisine: e.target.value })}
                placeholder="Not invented if missing"
              />
              <span className="aeb-landing__source">{sourceLabel(brief, "cuisine")}</span>
            </div>
            <div className="aeb-landing__field">
              <label>Service style</label>
              <select
                value={draft.serviceStyle}
                onChange={(e) => setDraft({ ...draft, serviceStyle: e.target.value })}
              >
                {serviceStyles.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <span className="aeb-landing__source">{sourceLabel(brief, "serviceStyle")}</span>
            </div>
            <div className="aeb-landing__field">
              <label>Expected guests *</label>
              <input
                type="number"
                min={1}
                value={draft.expectedGuests || ""}
                onChange={(e) => setDraft({ ...draft, expectedGuests: Number(e.target.value) || 0 })}
              />
              <span className="aeb-landing__source">{sourceLabel(brief, "expectedGuests")}</span>
            </div>
            <div className="aeb-landing__field">
              <label>Event date *</label>
              <input
                type="date"
                value={draft.startDate}
                onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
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
                onChange={(e) => setDraft({ ...draft, startTime: e.target.value })}
              />
            </div>
            <div className="aeb-landing__field">
              <label>End time</label>
              <input
                type="time"
                value={draft.endTime}
                onChange={(e) => setDraft({ ...draft, endTime: e.target.value })}
              />
            </div>
            <div className="aeb-landing__field">
              <label>Venue / property hint</label>
              <input
                value={draft.venueName}
                onChange={(e) => setDraft({ ...draft, venueName: e.target.value })}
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
                  setDraft({
                    ...draft,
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
                onChange={(e) => setDraft({ ...draft, commercialModel: e.target.value })}
              >
                <option value="REVENUE">Revenue-generating</option>
                <option value="INTERNAL">Internal / staff</option>
                <option value="COMPLIMENTARY">Complimentary</option>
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
              }}
            >
              Discard draft
            </button>
            <button
              type="button"
              className="sila-studio-btn sila-studio-btn--primary"
              disabled={busy || missing.length > 0}
              data-testid="event-builder-confirm-btn"
              onClick={() => onConfirmDraft(draft, brief)}
            >
              Confirm & create draft event
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
};

export default CulinaryEventBuilderLanding;
