import React from "react";
import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  FileText,
  LayoutDashboard,
  ListChecks,
  Radio,
  RefreshCw,
  Settings2,
  Sparkles,
  TimerReset,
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
};

interface CulinaryEventStudioHomeProps {
  kpis: EventStudioHomeKpis;
  onOpen: (view: EventStudioHomeView) => void;
  onCreateManual: () => void;
}

const TILES: Array<{
  id: EventStudioHomeView;
  label: string;
  hint: string;
  icon: React.ReactNode;
  primary?: boolean;
}> = [
  {
    id: "builder",
    label: "AI Event Builder",
    hint: "Describe an event in plain language",
    icon: <Sparkles size={28} strokeWidth={1.8} aria-hidden="true" />,
    primary: true,
  },
  {
    id: "dashboard",
    label: "Overview Dashboard",
    hint: "Operational KPIs and attention items",
    icon: <LayoutDashboard size={28} strokeWidth={1.8} aria-hidden="true" />,
  },
  {
    id: "management",
    label: "Event Management",
    hint: "Draft, scheduled, and closed events",
    icon: <ClipboardList size={28} strokeWidth={1.8} aria-hidden="true" />,
  },
  {
    id: "calendar",
    label: "Event Calendar",
    hint: "Month, week, and agenda views",
    icon: <CalendarDays size={28} strokeWidth={1.8} aria-hidden="true" />,
  },
  {
    id: "live",
    label: "Live Events",
    hint: "Start, pause, and run in-progress events",
    icon: <Radio size={28} strokeWidth={1.8} aria-hidden="true" />,
  },
  {
    id: "recurring",
    label: "Recurring Culinary Plans",
    hint: "Daily staff meals and rotations",
    icon: <RefreshCw size={28} strokeWidth={1.8} aria-hidden="true" />,
  },
  {
    id: "templates",
    label: "Event Templates",
    hint: "Reuse approved event templates",
    icon: <ListChecks size={28} strokeWidth={1.8} aria-hidden="true" />,
  },
  {
    id: "approvals",
    label: "Approvals",
    hint: "Pending culinary approvals",
    icon: <CheckCircle2 size={28} strokeWidth={1.8} aria-hidden="true" />,
  },
  {
    id: "closed",
    label: "Closed Events",
    hint: "Reconciled and historical events",
    icon: <TimerReset size={28} strokeWidth={1.8} aria-hidden="true" />,
  },
  {
    id: "intelligence",
    label: "Event Intelligence",
    hint: "Verified history and recommendations",
    icon: <BarChart3 size={28} strokeWidth={1.8} aria-hidden="true" />,
  },
  {
    id: "reports",
    label: "Reports",
    hint: "Summary, costing, and approval packs",
    icon: <FileText size={28} strokeWidth={1.8} aria-hidden="true" />,
  },
  {
    id: "setup",
    label: "Setup",
    hint: "Event types, tolerances, and policies",
    icon: <Settings2 size={28} strokeWidth={1.8} aria-hidden="true" />,
  },
];

const CulinaryEventStudioHome: React.FC<CulinaryEventStudioHomeProps> = ({
  kpis,
  onOpen,
  onCreateManual,
}) => (
  <div className="aes-home" data-testid="event-studio-home">
    <header className="aes-home__hero">
      <div>
        <p className="aes-home__kicker">Recipe Studio · Event Studio</p>
        <h2 className="aes-home__title">Event Studio</h2>
        <p className="aes-home__subtitle">
          Plan, approve, run, and reconcile culinary events with Culinary Intelligence.
        </p>
      </div>
      <div className="aes-home__hero-actions">
        <button
          type="button"
          className="sila-studio-btn sila-studio-btn--primary"
          data-testid="event-studio-open-builder"
          onClick={() => onOpen("builder")}
        >
          <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
          <span>AI Event Builder</span>
        </button>
        <button
          type="button"
          className="sila-studio-btn sila-studio-btn--secondary"
          data-testid="event-studio-manual-create"
          onClick={onCreateManual}
        >
          Create Event
        </button>
      </div>
    </header>

    <section className="aes-home__kpis" aria-label="Event Studio KPIs">
      <button type="button" className="aes-home__kpi" onClick={() => onOpen("calendar")}>
        <span className="aes-home__kpi-label">Today</span>
        <strong className="aes-home__kpi-value">{kpis.today}</strong>
      </button>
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
      <button type="button" className="aes-home__kpi" onClick={() => onOpen("management")}>
        <span className="aes-home__kpi-label">Drafts</span>
        <strong className="aes-home__kpi-value">{kpis.drafts}</strong>
      </button>
      <button type="button" className="aes-home__kpi" onClick={() => onOpen("recurring")}>
        <span className="aes-home__kpi-label">Recurring</span>
        <strong className="aes-home__kpi-value">{kpis.recurring}</strong>
      </button>
    </section>

    <section className="aes-home__grid" aria-label="Event Studio applications">
      {TILES.map((tile) => (
        <button
          key={tile.id}
          type="button"
          className={`aes-home__tile${tile.primary ? " aes-home__tile--primary" : ""}`}
          data-testid={`event-studio-tile-${tile.id}`}
          onClick={() => onOpen(tile.id)}
        >
          <span className="aes-home__tile-icon">{tile.icon}</span>
          <span className="aes-home__tile-label">{tile.label}</span>
          <span className="aes-home__tile-hint">{tile.hint}</span>
        </button>
      ))}
    </section>
  </div>
);

export default CulinaryEventStudioHome;
