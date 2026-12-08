import React from "react";
import {
  AlertTriangle,
  CalendarDays,
  ClipboardList,
  Radio,
  RefreshCw,
  Sparkles,
  Wand2,
} from "lucide-react";
import "./CulinaryEventStudioHome.css";

export type EventStudioHomeView =
  | "builder"
  | "dashboard"
  | "calendar"
  | "management"
  | "recurring"
  | "templates"
  | "approvals"
  | "closed"
  | "intelligence"
  | "reports"
  | "setup"
  | "live";

export type EventStudioHomeKpis = {
  today: number;
  upcoming: number;
  live: number;
  pendingApprovals: number;
  drafts: number;
  recurring: number;
  attention: number;
  shortages: number;
};

interface CulinaryEventStudioHomeProps {
  kpis: EventStudioHomeKpis;
  prompt: string;
  onPromptChange: (value: string) => void;
  onOpen: (view: EventStudioHomeView) => void;
  onPrepareWithAi: () => void;
  onCreateManual: () => void;
  onRecurring: () => void;
  onUseTemplate: () => void;
}

const NAV: Array<{ id: EventStudioHomeView; label: string }> = [
  { id: "dashboard", label: "Overview" },
  { id: "calendar", label: "Calendar" },
  { id: "management", label: "All Events" },
  { id: "live", label: "Live Events" },
  { id: "recurring", label: "Recurring Plans" },
  { id: "templates", label: "Templates" },
  { id: "approvals", label: "Approvals" },
  { id: "intelligence", label: "Intelligence" },
];

const CulinaryEventStudioHome: React.FC<CulinaryEventStudioHomeProps> = ({
  kpis,
  prompt,
  onPromptChange,
  onOpen,
  onPrepareWithAi,
  onCreateManual,
  onRecurring,
  onUseTemplate,
}) => (
  <div className="aes-home" data-testid="event-studio-home">
    <header className="aes-home__top">
      <div>
        <h2 className="aes-home__title">Event Studio</h2>
        <p className="aes-home__subtitle">Describe the event. SILA prepares the complete culinary plan.</p>
      </div>
      <button
        type="button"
        className="aes-home__create"
        data-testid="event-studio-create-event"
        onClick={onPrepareWithAi}
      >
        <Wand2 size={15} strokeWidth={2} aria-hidden="true" />
        Create Event
      </button>
    </header>

    <nav className="aes-home__nav" aria-label="Event Studio">
      {NAV.map((item) => (
        <button key={item.id} type="button" onClick={() => onOpen(item.id)}>
          {item.label}
        </button>
      ))}
    </nav>

    <section className="aes-home__command" aria-label="Plan with Culinary Intelligence">
      <div className="aes-home__command-row">
        <textarea
          className="aes-home__command-input"
          value={prompt}
          placeholder="What are we planning today?"
          aria-label="What are we planning today?"
          rows={2}
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              onPrepareWithAi();
            }
          }}
        />
        <button
          type="button"
          className="aes-home__prepare"
          data-testid="event-studio-prepare-btn"
          disabled={prompt.trim().length < 2}
          onClick={onPrepareWithAi}
        >
          <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
          Generate Event Plan
        </button>
      </div>
      <div className="aes-home__command-tools">
        <button type="button" className="aes-home__chip" onClick={onCreateManual}>Manual</button>
        <button type="button" className="aes-home__chip" onClick={onRecurring}>Recurring Meal Plan</button>
        <button type="button" className="aes-home__chip" onClick={() => onOpen("management")}>Previous Event</button>
        <button type="button" className="aes-home__chip" onClick={onUseTemplate}>Template</button>
      </div>
    </section>

    <section className="aes-home__kpis" aria-label="Event Studio KPIs">
      <button type="button" className="aes-home__kpi" onClick={() => onOpen("management")}>
        <span className="aes-home__kpi-label">Upcoming</span>
        <strong className="aes-home__kpi-value">{kpis.upcoming}</strong>
      </button>
      <button type="button" className="aes-home__kpi" onClick={() => onOpen("live")}>
        <span className="aes-home__kpi-label">Live</span>
        <strong className="aes-home__kpi-value">{kpis.live}</strong>
      </button>
      <button type="button" className="aes-home__kpi" onClick={() => onOpen("approvals")}>
        <span className="aes-home__kpi-label">Approvals</span>
        <strong className="aes-home__kpi-value">{kpis.pendingApprovals}</strong>
      </button>
      <button type="button" className="aes-home__kpi" onClick={() => onOpen("recurring")}>
        <span className="aes-home__kpi-label">Automated Meals</span>
        <strong className="aes-home__kpi-value">{kpis.recurring}</strong>
      </button>
      <button type="button" className="aes-home__kpi" onClick={() => onOpen("management")}>
        <span className="aes-home__kpi-label">Attention</span>
        <strong className="aes-home__kpi-value">{kpis.attention}</strong>
      </button>
      <button type="button" className="aes-home__kpi" onClick={() => onOpen("intelligence")}>
        <span className="aes-home__kpi-label">Shortages</span>
        <strong className="aes-home__kpi-value">{kpis.shortages}</strong>
      </button>
    </section>

    <section className="aes-home__panels" aria-label="Today's culinary operations">
      <article className="aes-home__panel">
        <header><CalendarDays size={16} aria-hidden="true" /><h3>Today</h3></header>
        <p>{kpis.today} events · {kpis.live} live</p>
        <button type="button" onClick={() => onOpen("calendar")}>Open calendar</button>
      </article>
      <article className="aes-home__panel">
        <header><ClipboardList size={16} aria-hidden="true" /><h3>Upcoming</h3></header>
        <p>{kpis.upcoming} upcoming · {kpis.drafts} drafts</p>
        <button type="button" onClick={() => onOpen("management")}>Review events</button>
      </article>
      <article className="aes-home__panel">
        <header><AlertTriangle size={16} aria-hidden="true" /><h3>Pending actions</h3></header>
        <p>{kpis.pendingApprovals} approvals · {kpis.attention} exceptions</p>
        <button type="button" onClick={() => onOpen("approvals")}>Resolve</button>
      </article>
      <article className="aes-home__panel">
        <header><RefreshCw size={16} aria-hidden="true" /><h3>Recurring readiness</h3></header>
        <p>{kpis.recurring} automated meal plans</p>
        <button type="button" onClick={onRecurring}>Manage plans</button>
      </article>
      <article className="aes-home__panel">
        <header><Radio size={16} aria-hidden="true" /><h3>Live execution</h3></header>
        <p>Start, modify, replenish, close</p>
        <button type="button" onClick={() => onOpen("live")}>Open live</button>
      </article>
      <article className="aes-home__panel">
        <header><Sparkles size={16} aria-hidden="true" /><h3>Culinary Intelligence</h3></header>
        <p>Generate a complete event plan from a short brief</p>
        <button type="button" onClick={onPrepareWithAi}>Open AI Event Builder</button>
      </article>
    </section>
  </div>
);

export default CulinaryEventStudioHome;
