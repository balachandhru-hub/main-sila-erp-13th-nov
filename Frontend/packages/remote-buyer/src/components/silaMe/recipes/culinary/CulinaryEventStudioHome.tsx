import React, { useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  Mic,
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
}) => {
  const [attachHint] = useState(false);

  return (
    <div className="aes-home" data-testid="event-studio-home">
      <header className="aes-home__top">
        <div>
          <h2 className="aes-home__title">Event Studio</h2>
          <p className="aes-home__subtitle">Describe the event. SILA prepares the complete culinary plan.</p>
        </div>
        <nav className="aes-home__nav" aria-label="Event Studio">
          {NAV.map((item) => (
            <button key={item.id} type="button" onClick={() => onOpen(item.id)}>
              {item.label}
            </button>
          ))}
        </nav>
      </header>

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
            className="sila-studio-btn sila-studio-btn--primary aes-home__prepare"
            data-testid="event-studio-prepare-btn"
            disabled={prompt.trim().length < 2}
            onClick={onPrepareWithAi}
          >
            <Wand2 size={15} strokeWidth={2} aria-hidden="true" />
            <span>Prepare My Event</span>
          </button>
        </div>
        <div className="aes-home__command-tools">
          <button type="button" className="aes-home__chip" onClick={onPrepareWithAi}>
            <Sparkles size={13} aria-hidden="true" /> Plan with AI
          </button>
          <button type="button" className="aes-home__chip" onClick={onCreateManual}>
            Create Manually
          </button>
          <button type="button" className="aes-home__chip" onClick={onRecurring}>
            Recurring Meal Plan
          </button>
          <button type="button" className="aes-home__chip" onClick={() => onOpen("management")}>
            Use Previous Event
          </button>
          <button type="button" className="aes-home__chip" onClick={onUseTemplate}>
            Use Template
          </button>
          <span className="aes-home__voice">
            <Mic size={13} aria-hidden="true" /> Voice ready
          </span>
          {attachHint ? null : null}
        </div>
      </section>

      <section className="aes-home__kpis" aria-label="Event Studio KPIs">
        <button type="button" className="aes-home__kpi" onClick={() => onOpen("management")}>
          <span className="aes-home__kpi-label">Upcoming Events</span>
          <strong className="aes-home__kpi-value">{kpis.upcoming}</strong>
        </button>
        <button type="button" className="aes-home__kpi" onClick={() => onOpen("live")}>
          <span className="aes-home__kpi-label">Live Events</span>
          <strong className="aes-home__kpi-value">{kpis.live}</strong>
        </button>
        <button type="button" className="aes-home__kpi" onClick={() => onOpen("approvals")}>
          <span className="aes-home__kpi-label">Pending Approvals</span>
          <strong className="aes-home__kpi-value">{kpis.pendingApprovals}</strong>
        </button>
        <button type="button" className="aes-home__kpi" onClick={() => onOpen("recurring")}>
          <span className="aes-home__kpi-label">Automated Meals</span>
          <strong className="aes-home__kpi-value">{kpis.recurring}</strong>
        </button>
        <button type="button" className="aes-home__kpi" onClick={() => onOpen("management")}>
          <span className="aes-home__kpi-label">Needs Attention</span>
          <strong className="aes-home__kpi-value">{kpis.attention}</strong>
        </button>
        <button type="button" className="aes-home__kpi" onClick={() => onOpen("intelligence")}>
          <span className="aes-home__kpi-label">Material Shortages</span>
          <strong className="aes-home__kpi-value">{kpis.shortages}</strong>
        </button>
      </section>

      <section className="aes-home__panels" aria-label="Today's culinary operations">
        <article className="aes-home__panel">
          <header>
            <CalendarDays size={16} aria-hidden="true" />
            <h3>Today&apos;s Culinary Operations</h3>
          </header>
          <p>{kpis.today} events scheduled today · {kpis.live} live now</p>
          <button type="button" onClick={() => onOpen("calendar")}>Open calendar</button>
        </article>
        <article className="aes-home__panel">
          <header>
            <ClipboardList size={16} aria-hidden="true" />
            <h3>Upcoming Events</h3>
          </header>
          <p>{kpis.upcoming} upcoming · {kpis.drafts} drafts in progress</p>
          <button type="button" onClick={() => onOpen("management")}>Review events</button>
        </article>
        <article className="aes-home__panel">
          <header>
            <AlertTriangle size={16} aria-hidden="true" />
            <h3>Pending Actions</h3>
          </header>
          <p>{kpis.pendingApprovals} approvals · {kpis.attention} exceptions</p>
          <button type="button" onClick={() => onOpen("approvals")}>Resolve actions</button>
        </article>
        <article className="aes-home__panel">
          <header>
            <Sparkles size={16} aria-hidden="true" />
            <h3>Culinary Intelligence</h3>
          </header>
          <p>Plan the next buffet from a short description or previous event.</p>
          <button type="button" onClick={onPrepareWithAi}>Prepare My Event</button>
        </article>
        <article className="aes-home__panel">
          <header>
            <RefreshCw size={16} aria-hidden="true" />
            <h3>Recurring Meal Readiness</h3>
          </header>
          <p>{kpis.recurring} automated meal plans configured</p>
          <button type="button" onClick={onRecurring}>Manage plans</button>
        </article>
        <article className="aes-home__panel">
          <header>
            <Radio size={16} aria-hidden="true" />
            <h3>Live Execution</h3>
          </header>
          <p>Start approved events, update guests, record waste and close.</p>
          <button type="button" onClick={() => onOpen("live")}>Open live events</button>
        </article>
      </section>
    </div>
  );
};

export default CulinaryEventStudioHome;
