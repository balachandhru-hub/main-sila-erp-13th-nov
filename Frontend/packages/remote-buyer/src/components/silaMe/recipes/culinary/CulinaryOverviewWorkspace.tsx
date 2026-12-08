import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  ChefHat,
} from "lucide-react";
import type { SilaRecipeDashboard } from "../../../../api/silaMe/silaRecipeToolsApi";
import {
  getLifecycleDashboard,
  getMaterialRequestDashboard,
  type SilaCulinaryLifecycleDashboard,
  type SilaCulinaryMaterialRequestDashboard,
} from "../../../../api/silaMe/silaCulinaryLifecycleApi";
import {
  getEventDashboard,
  type SilaCulinaryEventDashboard,
} from "../../../../api/silaMe/silaCulinaryEventMenuApi";
import RecipeLocationScopeFilters, {
  EMPTY_RECIPE_LOCATION_SCOPE,
  type RecipeLocationScope,
} from "../RecipeLocationScopeFilters";
import type { CulinaryWorkspaceKind, SilaRecipeCatalogQuery } from "../silaRecipeRoutes";
import "./CulinarySuite.css";
import "../SilaRecipeStudioProto.css";
import "../SilaStudioProtoTheme.css";

interface CulinaryOverviewWorkspaceProps {
  dashboard: SilaRecipeDashboard | null;
  totalCatalogCount: number;
  /** Kept for callers; sample-dataset toggle was removed from the overview. */
  demoEnabled?: boolean;
  onOpenWorkspace: (target: "list" | "legacy-upload" | Exclude<CulinaryWorkspaceKind, "menus">) => void;
  onNavigateGlobal?: (navKey: string) => void;
  onOpenRecipeView?: (query: SilaRecipeCatalogQuery) => void;
}

type OverviewTone = "sky" | "emerald" | "slate" | "amber" | "rose" | "indigo";

interface OverviewPill {
  id: string;
  value: React.ReactNode;
  label: string;
  tone: OverviewTone;
  onClick: () => void;
  drill: string;
}

interface OverviewPrimary {
  id: string;
  label: string;
  value: React.ReactNode;
  hint: React.ReactNode;
  tone?: OverviewTone;
  onClick: () => void;
  drill: string;
}

const OverviewBento: React.FC<{
  title: string;
  icon: React.ReactNode;
  alert?: boolean;
  link?: { label: string; onClick: () => void };
  primary: OverviewPrimary;
  pills: OverviewPill[];
}> = ({ title, icon, alert, link, primary, pills }) => (
  <section className={`rsp-glass rsp-ov-card rsp-ov-bento-card${alert ? " rsp-ov-bento-card--alert" : ""}`} aria-label={title}>
    <div className="rsp-ov-card__head">
      <span className={`rsp-ov-eyebrow${alert ? " rsp-ov-eyebrow--alert" : ""}`}>
        {icon}
        {title}
      </span>
      {link && (
        <button type="button" className="rsp-ov-link" onClick={link.onClick}>
          {link.label}
        </button>
      )}
    </div>
    <div className="rsp-ov-bento-card__body">
      <button
        type="button"
        className={`rsp-ov-primary rsp-ov-primary--${primary.tone ?? "sky"}`}
        onClick={primary.onClick}
        aria-label={primary.drill}
        data-testid={`ov-kpi-${primary.id}`}
      >
        <span className="rsp-ov-primary__value">{primary.value}</span>
        <span className="rsp-ov-primary__label">{primary.label}</span>
        <span className="rsp-ov-primary__hint">
          {primary.hint}
          <ArrowUpRight size={12} strokeWidth={2} aria-hidden="true" />
        </span>
      </button>
      <div className="rsp-ov-pills">
        {pills.map((pill) => (
          <button
            key={pill.id}
            type="button"
            className={`rsp-ov-pill rsp-ov-pill--${pill.tone}`}
            onClick={pill.onClick}
            aria-label={pill.drill}
            data-testid={`ov-kpi-${pill.id}`}
          >
            <span className="rsp-ov-pill__dot" aria-hidden="true" />
            <span className="rsp-ov-pill__value">{pill.value}</span>
            <span>{pill.label}</span>
          </button>
        ))}
      </div>
    </div>
  </section>
);

const CulinaryOverviewWorkspace: React.FC<CulinaryOverviewWorkspaceProps> = ({
  dashboard,
  totalCatalogCount,
  onOpenWorkspace,
  onNavigateGlobal,
  onOpenRecipeView,
}) => {
  const openRecipes = (query: SilaRecipeCatalogQuery) => {
    if (onOpenRecipeView) onOpenRecipeView(query);
    else onOpenWorkspace("list");
  };
  const [locationScope, setLocationScope] = useState<RecipeLocationScope>(EMPTY_RECIPE_LOCATION_SCOPE);
  const [lifecycleDash, setLifecycleDash] = useState<SilaCulinaryLifecycleDashboard | null>(null);
  const [mrqDash, setMrqDash] = useState<SilaCulinaryMaterialRequestDashboard | null>(null);
  const [eventDash, setEventDash] = useState<SilaCulinaryEventDashboard | null>(null);

  useEffect(() => {
    getLifecycleDashboard().then(setLifecycleDash).catch(() => {});
    getMaterialRequestDashboard().then(setMrqDash).catch(() => {});
    getEventDashboard().then(setEventDash).catch(() => {});
  }, []);

  const onLocationScopeChange = useCallback((next: RecipeLocationScope) => {
    setLocationScope(next);
  }, []);

  const totalRecipes = dashboard?.totalRecipes ?? totalCatalogCount;
  const activeRecipes = dashboard?.activeRecipes ?? 0;
  const draftRecipes = dashboard?.draftRecipes ?? 0;
  const pendingApprovals = dashboard?.pendingApprovalTotal ?? 0;
  const posFailed = dashboard?.failedPosSales ?? 0;
  const posPosted = dashboard?.consumptionPostedToday ?? 0;
  const aboveFoodCost = lifecycleDash?.aboveFoodCostTarget ?? 0;
  const upcomingEvents = eventDash?.upcomingEvents ?? 0;
  const aiDrafts = lifecycleDash?.aiRecipeDrafts ?? 0;
  const materialMappings = lifecycleDash?.materialMappingPending ?? 0;
  const materialRequests = mrqDash?.totalRequests ?? 0;

  return (
    <div className="cs2-shell rsp-overview" data-testid="culinary-overview-workspace">
      <RecipeLocationScopeFilters
        value={locationScope}
        onChange={onLocationScopeChange}
        testId="culinary-overview-filters"
        className="rsp-ov-location-filter"
      />

      <div className="rsp-ov-bento" data-testid="culinary-overview-kpis">
        <OverviewBento
          title="Catalog Health"
          icon={<ChefHat size={14} strokeWidth={2} aria-hidden="true" />}
          link={{ label: "View All", onClick: () => openRecipes({}) }}
          primary={{
            id: "total-recipes",
            label: "Total Recipes",
            value: totalRecipes,
            hint: "Live Recipe Master",
            onClick: () => openRecipes({}),
            drill: "Open all recipes",
          }}
          pills={[
            { id: "active-recipes", value: activeRecipes, label: "Active", tone: "emerald", onClick: () => openRecipes({ status: "ACTIVE" }), drill: "Open active recipes" },
            { id: "draft-recipes", value: draftRecipes, label: "Drafts", tone: "slate", onClick: () => openRecipes({ status: "DRAFT" }), drill: "Open draft recipes" },
            { id: "pending-approvals", value: pendingApprovals, label: "Pending", tone: "amber", onClick: () => openRecipes({ status: "PENDING_APPROVAL" }), drill: "Open recipes pending approval" },
          ]}
        />
        <OverviewBento
          title="Action Required"
          icon={<AlertTriangle size={14} strokeWidth={2} aria-hidden="true" />}
          alert
          primary={{
            id: "pos-failed",
            label: "POS Failed",
            value: posFailed,
            hint: "Needs mapping or stock posting",
            tone: "rose",
            onClick: () => openRecipes({ view: "failed-pos" }),
            drill: "Open failed POS sale lines",
          }}
          pills={[
            { id: "pos-posted-today", value: posPosted, label: "Posted today", tone: "indigo", onClick: () => openRecipes({ view: "posted-consumption" }), drill: "Open consumption posted today" },
            { id: "above-food-cost", value: aboveFoodCost, label: "Above food cost", tone: "amber", onClick: () => onOpenWorkspace("food-cost"), drill: "Open Food Cost Studio" },
          ]}
        />
        <OverviewBento
          title="Planning & Costing"
          icon={<Activity size={14} strokeWidth={2} aria-hidden="true" />}
          primary={{
            id: "upcoming-events",
            label: "Upcoming Events",
            value: upcomingEvents,
            hint: `Approved: ${eventDash?.approvedEvents ?? 0}`,
            onClick: () => onOpenWorkspace("events"),
            drill: "Open Event Planner",
          }}
          pills={[
            { id: "ai-drafts", value: aiDrafts, label: "AI drafts", tone: "indigo", onClick: () => onOpenWorkspace("ai-planner"), drill: "Open AI Recipe Builder drafts" },
            { id: "material-mappings", value: materialMappings, label: "Mappings", tone: "amber", onClick: () => onOpenWorkspace("materials"), drill: "Open Material Intelligence" },
            { id: "material-requests", value: materialRequests, label: "Material requests", tone: "sky", onClick: () => onOpenWorkspace("material-requests"), drill: "Open Material Requests" },
          ]}
        />
      </div>

      <div className="rsp-ov-bento">
        <section className="rsp-glass rsp-ov-card">
          <div className="rsp-ov-card__head">
            <h3 className="rsp-ov-card__title">Planning &amp; Simulation Tools</h3>
            <span className="cs2-badge cs2-badge--demo">Interactive</span>
          </div>
          <p className="rsp-ov-card__text">
            Run recipe scaling, event material requirements, and event P&amp;L simulations before committing operational records.
          </p>
          <div className="rsp-ov-card__actions">
            <button type="button" className="sila-studio-btn sila-studio-btn--primary" onClick={() => onOpenWorkspace("ai-planner")}>
              AI Recipe Builder
            </button>
            <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={() => onOpenWorkspace("mrp")}>
              Event Material Req.
            </button>
            <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={() => onOpenWorkspace("event-pnl")}>
              Event P&amp;L
            </button>
          </div>
        </section>

        <section className="rsp-glass rsp-ov-card">
          <div className="rsp-ov-card__head">
            <h3 className="rsp-ov-card__title">Core Operations &amp; Governance</h3>
            <span className="cs2-badge cs2-badge--live">Active</span>
          </div>
          <p className="rsp-ov-card__text">
            Navigate directly to recipe catalogue management, legacy uploads, approvals, and consolidated transaction history.
          </p>
          <div className="rsp-ov-card__actions">
            <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={() => onOpenWorkspace("list")}>
              Recipe Master
            </button>
            <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={() => onOpenWorkspace("legacy-upload")}>
              Legacy Recipe Upload
            </button>
            {onNavigateGlobal && (
              <>
                <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={() => onNavigateGlobal("silaRecipeApprovals")}>
                  Approvals
                </button>
                <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={() => onNavigateGlobal("silaMeTracker")}>
                  History &amp; Tracker
                </button>
              </>
            )}
          </div>
        </section>

        <section className="rsp-glass rsp-ov-card">
          <div className="rsp-ov-card__head">
            <h3 className="rsp-ov-card__title">Analytics &amp; AI Configuration</h3>
            <span className="cs2-badge cs2-badge--live">Configured</span>
          </div>
          <p className="rsp-ov-card__text">
            Inspect culinary analytics, export executive reports, or configure local and external AI engine policies.
          </p>
          <div className="rsp-ov-card__actions">
            <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={() => onOpenWorkspace("analytics")}>
              <BarChart3 size={14} strokeWidth={1.9} aria-hidden="true" />
              <span>Analytics</span>
            </button>
            <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={() => onOpenWorkspace("reports")}>
              Report Studio
            </button>
            <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={() => onOpenWorkspace("ai-setup")}>
              AI Engine Setup
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

export default CulinaryOverviewWorkspace;
