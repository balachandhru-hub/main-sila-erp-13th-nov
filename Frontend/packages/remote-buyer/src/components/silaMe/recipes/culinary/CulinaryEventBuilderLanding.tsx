import React, { useMemo, useState } from "react";
import { ArrowLeft, Wand2 } from "lucide-react";
import {
  inferCulinaryEventBriefFromPrompt,
  pickDefaultKitchen,
  resolveEventLocationFromHint,
  type CulinaryEventLocationCandidate,
  type InferredCulinaryEventBrief,
} from "./culinaryEventBriefInference";
import type { AutonomousPlanStage } from "./culinaryEventAutonomousPlanner";
import "./CulinaryEventBuilderLanding.css";

const QUICK_PROMPTS = [
  "JBR Event",
  "Staff party",
  "Continental buffet for 1000 guests",
  "Daily staff lunch for 800 people",
  "Arabic dinner next Saturday",
];

const CUISINES = ["Continental", "Arabic", "Indian", "South Indian", "Asian", "Mediterranean", "Italian", "Chinese", "International"];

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
  stages?: AutonomousPlanStage[];
  onBack: () => void;
  onPrepareEvent: (draft: EventBuilderDraftForm, brief: InferredCulinaryEventBrief) => void;
}

const CulinaryEventBuilderLanding: React.FC<CulinaryEventBuilderLandingProps> = ({
  prompt,
  onPromptChange,
  locations,
  eventTypes,
  serviceStyles,
  busy = false,
  stages = [],
  onBack,
  onPrepareEvent,
}) => {
  const [brief, setBrief] = useState<InferredCulinaryEventBrief | null>(null);
  const [draft, setDraft] = useState<EventBuilderDraftForm | null>(null);
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [stepAsked, setStepAsked] = useState<Set<string>>(new Set());

  const defaultKitchen = useMemo(() => pickDefaultKitchen(locations), [locations]);
  const matchingLocations = useMemo(() => {
    if (!brief?.venueHint && !brief?.propertyHint) return [] as CulinaryEventLocationCandidate[];
    const hint = (brief.propertyHint || brief.venueHint || "").toLowerCase();
    return locations.filter(
      (l) =>
        l.locationName.toLowerCase().includes(hint)
        || (l.locationCode || "").toLowerCase().includes(hint)
        || (l.propertyName || "").toLowerCase().includes(hint),
    );
  }, [brief, locations]);

  const buildDraftFromBrief = (next: InferredCulinaryEventBrief): EventBuilderDraftForm => {
    const resolved = resolveEventLocationFromHint(next.propertyHint || next.venueHint, locations);
    const kitchen = resolved || defaultKitchen;
    const guests = next.expectedGuests ?? 0;
    return {
      name: next.eventName || next.rawBrief.slice(0, 80) || "Untitled event",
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
      description: next.rawBrief,
    };
  };

  const applyPrompt = (text: string) => {
    const next = inferCulinaryEventBriefFromPrompt(text);
    setBrief(next);
    const built = buildDraftFromBrief(next);
    setDraft(built);
    setCuisines(built.cuisine ? [built.cuisine] : []);
    setStepAsked(new Set());
  };

  const nextQuestion = useMemo(() => {
    if (!draft) return null as null | { key: string; question: string; kind: "guests" | "date" | "type" | "cuisine" | "kitchen" | "service" | "location" };
    if ((!draft.expectedGuests || draft.expectedGuests < 1) && !stepAsked.has("guests")) {
      return { key: "guests", question: "How many guests should we plan for?", kind: "guests" as const };
    }
    if (!draft.startDate && !stepAsked.has("date")) {
      return { key: "date", question: "Which date is this event?", kind: "date" as const };
    }
    if (!draft.eventType && !stepAsked.has("type")) {
      return { key: "type", question: "What type of event is this?", kind: "type" as const };
    }
    if (!draft.cuisine && cuisines.length === 0 && !stepAsked.has("cuisine")) {
      return { key: "cuisine", question: "Which cuisine should the menu cover?", kind: "cuisine" as const };
    }
    if (matchingLocations.length > 1 && !draft.kitchenLocationId && !stepAsked.has("location")) {
      return { key: "location", question: "Which property or kitchen should we use?", kind: "location" as const };
    }
    if (!draft.kitchenLocationId && !stepAsked.has("kitchen")) {
      return { key: "kitchen", question: "Which kitchen will produce this event?", kind: "kitchen" as const };
    }
    if (!draft.serviceStyle && !stepAsked.has("service")) {
      return { key: "service", question: "What service style should we use?", kind: "service" as const };
    }
    return null;
  }, [draft, cuisines.length, matchingLocations.length, stepAsked]);

  const patchDraft = (patch: Partial<EventBuilderDraftForm>) => {
    if (!draft) return;
    setDraft({ ...draft, ...patch });
  };

  const ready = Boolean(draft?.name.trim() && draft?.startDate);

  return (
    <div className="aeb-landing" data-testid="culinary-event-builder-landing">
      <div className="aeb-landing__toolbar">
        <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={onBack}>
          <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
          <span>Back</span>
        </button>
        <h3 className="aeb-landing__heading">Plan with Culinary Intelligence</h3>
      </div>

      <div className="aeb-landing__composer">
        <textarea
          className="aeb-landing__input"
          value={prompt}
          disabled={busy}
          placeholder="What are we planning today?"
          aria-label="What are we planning today?"
          rows={3}
          onChange={(e) => onPromptChange(e.target.value)}
          onBlur={() => {
            if (prompt.trim().length >= 2) applyPrompt(prompt);
          }}
        />
        <div className="aeb-landing__examples">
          {QUICK_PROMPTS.map((example) => (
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
        <div className="aeb-landing__actions">
          <button
            type="button"
            className="sila-studio-btn sila-studio-btn--secondary"
            disabled={busy || prompt.trim().length < 2}
            onClick={() => applyPrompt(prompt)}
          >
            Continue
          </button>
          <button
            type="button"
            className="sila-studio-btn sila-studio-btn--primary"
            disabled={busy || !ready}
            data-testid="event-builder-confirm-btn"
            onClick={() => {
              if (!draft || !brief) return;
              onPrepareEvent(
                { ...draft, cuisine: cuisines.join(", ") || draft.cuisine },
                brief,
              );
            }}
          >
            <Wand2 size={14} strokeWidth={2} aria-hidden="true" />
            <span>Prepare My Event</span>
          </button>
        </div>
      </div>

      {brief && draft ? (
        <section className="aeb-landing__draft" data-testid="event-builder-draft">
          <div className="aeb-landing__summary">
            <div><strong>{draft.name}</strong></div>
            <div className="aeb-landing__meta">
              {[draft.eventType, draft.venueName || null, draft.expectedGuests ? `${draft.expectedGuests} guests` : null, draft.startDate || null, draft.cuisine || null]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </div>

          {nextQuestion ? (
            <div className="aeb-landing__followups" data-testid="event-builder-followups">
              <strong>{nextQuestion.question}</strong>
              {nextQuestion.kind === "guests" ? (
                <div className="aeb-landing__inline">
                  <input
                    type="range"
                    min={50}
                    max={2000}
                    step={10}
                    value={draft.expectedGuests || 200}
                    onChange={(e) => {
                      const guests = Number(e.target.value) || 0;
                      patchDraft({
                        expectedGuests: guests,
                        minGuests: Math.round(guests * 0.9),
                        maxGuests: Math.round(guests * 1.1),
                      });
                    }}
                  />
                  <input
                    type="number"
                    min={1}
                    value={draft.expectedGuests || ""}
                    onChange={(e) => patchDraft({ expectedGuests: Number(e.target.value) || 0 })}
                  />
                  <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={() => setStepAsked((s) => new Set(s).add("guests"))}>
                    Confirm guests
                  </button>
                </div>
              ) : null}
              {nextQuestion.kind === "date" ? (
                <div className="aeb-landing__inline">
                  <input type="date" value={draft.startDate} onChange={(e) => patchDraft({ startDate: e.target.value })} />
                  <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={() => setStepAsked((s) => new Set(s).add("date"))}>
                    Confirm date
                  </button>
                </div>
              ) : null}
              {nextQuestion.kind === "type" ? (
                <div className="aeb-landing__chips">
                  {eventTypes.slice(0, 12).map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={draft.eventType === t ? "is-active" : undefined}
                      onClick={() => {
                        patchDraft({ eventType: t });
                        setStepAsked((s) => new Set(s).add("type"));
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              ) : null}
              {nextQuestion.kind === "cuisine" ? (
                <div className="aeb-landing__chips">
                  {CUISINES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={cuisines.includes(c) ? "is-active" : undefined}
                      onClick={() => {
                        const next = cuisines.includes(c) ? cuisines.filter((x) => x !== c) : [...cuisines, c];
                        setCuisines(next);
                        patchDraft({ cuisine: next.join(", ") });
                      }}
                    >
                      {c}
                    </button>
                  ))}
                  <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={() => setStepAsked((s) => new Set(s).add("cuisine"))}>
                    Continue
                  </button>
                </div>
              ) : null}
              {nextQuestion.kind === "service" ? (
                <div className="aeb-landing__chips">
                  {serviceStyles.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={draft.serviceStyle === s ? "is-active" : undefined}
                      onClick={() => {
                        patchDraft({ serviceStyle: s });
                        setStepAsked((s0) => new Set(s0).add("service"));
                      }}
                    >
                      {s.replace(/_/g, " ")}
                    </button>
                  ))}
                </div>
              ) : null}
              {(nextQuestion.kind === "kitchen" || nextQuestion.kind === "location") ? (
                <div className="aeb-landing__chips">
                  {(matchingLocations.length > 1 ? matchingLocations : locations).slice(0, 12).map((loc) => (
                    <button
                      key={loc.locationId}
                      type="button"
                      className={draft.kitchenLocationId === loc.locationId ? "is-active" : undefined}
                      onClick={() => {
                        patchDraft({
                          kitchenLocationId: loc.locationId,
                          outletLocationId: loc.locationId,
                          propertyId: loc.propertyId || draft.propertyId,
                          venueName: loc.locationName,
                        });
                        setStepAsked((s) => {
                          const n = new Set(s);
                          n.add("kitchen");
                          n.add("location");
                          return n;
                        });
                      }}
                    >
                      {loc.locationName}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="aeb-landing__ready">Ready to prepare the complete event plan.</div>
          )}

          <div className="aeb-landing__compact-grid">
            <label>
              Event name
              <input value={draft.name} onChange={(e) => patchDraft({ name: e.target.value })} />
            </label>
            <label>
              Guests
              <input
                type="number"
                min={0}
                value={draft.expectedGuests || ""}
                onChange={(e) => patchDraft({ expectedGuests: Number(e.target.value) || 0 })}
              />
            </label>
            <label>
              Date
              <input type="date" value={draft.startDate} onChange={(e) => patchDraft({ startDate: e.target.value })} />
            </label>
            <label>
              Production buffer %
              <input
                type="range"
                min={0}
                max={25}
                value={draft.productionBuffer}
                onChange={(e) => patchDraft({ productionBuffer: Number(e.target.value) || 0 })}
              />
            </label>
          </div>
        </section>
      ) : null}

      {busy || stages.some((s) => s.status !== "pending") ? (
        <section className="aeb-landing__progress" data-testid="event-prepare-progress">
          <h4>Preparing your event</h4>
          <ul>
            {stages.map((stage) => (
              <li key={stage.id} data-status={stage.status}>
                <span>{stage.label}</span>
                <em>{stage.status === "running" ? "In progress" : stage.status === "done" ? (stage.detail || "Done") : stage.status === "failed" ? (stage.detail || "Failed") : stage.status === "skipped" ? "Skipped" : "Waiting"}</em>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
};

export default CulinaryEventBuilderLanding;
