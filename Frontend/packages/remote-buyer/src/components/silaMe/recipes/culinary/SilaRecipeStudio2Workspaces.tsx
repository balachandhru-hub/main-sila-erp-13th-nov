import React, { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { SilaCulinaryAiFeatureFlags, SilaCulinaryAiStatus } from "../../../../api/silaMe/silaCulinaryAiApi";
import type { SilaRecipeDashboard } from "../../../../api/silaMe/silaRecipeToolsApi";
import type { SilaMePermissions } from "../../silaMePermissions";
import type { CulinaryWorkspaceKind, SilaRecipeCatalogQuery, SilaRecipeRoute } from "../silaRecipeRoutes";
import {
  resolveSilaRecipeBackPath,
  silaRecipeOverviewPath,
  withSilaRecipeReturnTo,
} from "../silaRecipeRoutes";
import { StudioEmptyState } from "../../studio";
import SilaRecipeStudio2Nav from "./SilaRecipeStudio2Nav";
import CulinaryOverviewWorkspace from "./CulinaryOverviewWorkspace";
import CulinaryRecipePlannerWorkspace from "./CulinaryRecipePlannerWorkspace";
import CulinaryMaterialIntelligenceWorkspace from "./CulinaryMaterialIntelligenceWorkspace";
import CulinaryMaterialRequestsWorkspace from "./CulinaryMaterialRequestsWorkspace";
import CulinaryFoodCostStudioWorkspace from "./CulinaryFoodCostStudioWorkspace";
import CulinaryMenuEventWorkspaces from "./CulinaryMenuEventWorkspaces";
import CulinaryEventMrpStudioWorkspace from "./CulinaryEventMrpStudioWorkspace";
import CulinaryEventPnlStudioWorkspace from "./CulinaryEventPnlStudioWorkspace";
import CulinaryProductionAnalyticsReportWorkspaces from "./CulinaryProductionAnalyticsReportWorkspaces";
import CulinaryConsumptionIntelligenceWorkspace from "./CulinaryConsumptionIntelligenceWorkspace";
import CulinaryAiEngineSetupWorkspace from "./CulinaryAiEngineSetupWorkspace";
import {
  getIntelligenceFocusMeta,
  isIntelligenceFocusKind,
} from "./culinaryIntelligenceFocus";

interface SilaRecipeStudio2WorkspacesProps {
  route: SilaRecipeRoute;
  flags: SilaCulinaryAiFeatureFlags;
  aiStatus: SilaCulinaryAiStatus | null;
  dashboard: SilaRecipeDashboard | null;
  totalCatalogCount: number;
  permissions?: Partial<SilaMePermissions>;
  showOptions?: boolean;
  optionsPanelId?: string;
  onSelectRecipeRoute: (target: "list" | "legacy-upload" | CulinaryWorkspaceKind) => void;
  onNavigateGlobal?: (navKey: string) => void;
  /** Opens Recipe Master with a status filter or a POS drill-down panel. */
  onOpenRecipeView?: (query: SilaRecipeCatalogQuery) => void;
  onRefreshAiStatus: () => void;
}

export const isCulinaryWorkspaceRoute = (
  route: SilaRecipeRoute,
): route is { kind: CulinaryWorkspaceKind } =>
  route.kind !== "list" &&
  route.kind !== "new" &&
  route.kind !== "legacy-upload" &&
  route.kind !== "detail" &&
  route.kind !== "edit";

const ACTIVE_MAT_DRAFT_KEY = "sila.culinary.activeMaterialDraftId";

const SilaRecipeStudio2Workspaces: React.FC<SilaRecipeStudio2WorkspacesProps> = ({
  route,
  flags,
  aiStatus,
  dashboard,
  totalCatalogCount,
  permissions,
  showOptions = true,
  optionsPanelId = "cs2-culinary-options-panel",
  onSelectRecipeRoute,
  onNavigateGlobal,
  onOpenRecipeView,
  onRefreshAiStatus,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [handoverDraftId, setHandoverDraftId] = React.useState<string | null>(() => {
    try {
      return typeof window !== "undefined" ? window.sessionStorage.getItem(ACTIVE_MAT_DRAFT_KEY) : null;
    } catch {
      return null;
    }
  });

  const focusMeta =
    isCulinaryWorkspaceRoute(route) && isIntelligenceFocusKind(route.kind)
      ? getIntelligenceFocusMeta(route.kind)
      : null;
  const isFocusMode = Boolean(focusMeta);

  const handleFocusBack = React.useCallback(() => {
    // Stay inside Recipe Studio — never drop users on buyer HOME.
    const target = resolveSilaRecipeBackPath(
      location.pathname,
      location.state,
      silaRecipeOverviewPath(),
    );
    navigate(target);
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    if (route.kind === "menus" && onNavigateGlobal) {
      onNavigateGlobal("silaMenuStudio");
    }
  }, [route.kind, onNavigateGlobal]);

  useEffect(() => {
    if (!isFocusMode) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("sila-intelligence-focus");
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.classList.remove("sila-intelligence-focus");
    };
  }, [isFocusMode]);

  const handleSelectMaterialDraft = React.useCallback((draftId: string | null) => {
    setHandoverDraftId(draftId);
    try {
      if (typeof window !== "undefined") {
        if (draftId) window.sessionStorage.setItem(ACTIVE_MAT_DRAFT_KEY, draftId);
        else window.sessionStorage.removeItem(ACTIVE_MAT_DRAFT_KEY);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  const handleContinueToMaterials = React.useCallback(
    (draftId: string) => {
      handleSelectMaterialDraft(draftId);
      onSelectRecipeRoute("materials");
    },
    [handleSelectMaterialDraft, onSelectRecipeRoute],
  );

  const nav = showOptions && !isFocusMode ? (
    <SilaRecipeStudio2Nav
      id={optionsPanelId}
      activeRoute={route}
      flags={flags}
      aiStatus={aiStatus}
      permissions={permissions}
      onSelectRecipeRoute={onSelectRecipeRoute}
      onNavigateGlobal={onNavigateGlobal}
    />
  ) : null;

  if (!isCulinaryWorkspaceRoute(route)) {
    return nav;
  }

  const renderBody = () => {
    switch (route.kind) {
      case "menus":
        return (
          <StudioEmptyState
            title="ME Studio lives under Menu Engineering"
            description="ME Studio has been consolidated exclusively under the Menu Engineering module."
            action={
              onNavigateGlobal ? (
                <button
                  type="button"
                  className="sila-studio-btn sila-studio-btn--primary"
                  onClick={() => onNavigateGlobal("silaMenuStudio")}
                >
                  <span>Open Menu Engineering</span>
                  <ArrowUpRight size={15} strokeWidth={1.9} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  className="sila-studio-btn sila-studio-btn--secondary"
                  onClick={() => onSelectRecipeRoute("overview")}
                >
                  Return to Overview
                </button>
              )
            }
          />
        );
      case "overview":
        return (
          <CulinaryOverviewWorkspace
            dashboard={dashboard}
            totalCatalogCount={totalCatalogCount}
            demoEnabled={flags.demonstrationModeEnabled}
            onOpenWorkspace={onSelectRecipeRoute}
            onNavigateGlobal={onNavigateGlobal}
            onOpenRecipeView={onOpenRecipeView}
          />
        );
      case "ai-planner":
        return (
          <CulinaryRecipePlannerWorkspace
            onOpenWorkspace={onSelectRecipeRoute}
            onContinueToMaterialMapping={handleContinueToMaterials}
          />
        );
      case "materials":
        return (
          <CulinaryMaterialIntelligenceWorkspace
            mode="materials"
            selectedDraftId={handoverDraftId}
            onSelectDraftId={handleSelectMaterialDraft}
            onOpenWorkspace={onSelectRecipeRoute}
          />
        );
      case "material-requests":
        return (
          <CulinaryMaterialRequestsWorkspace
            selectedDraftId={handoverDraftId}
            onSelectDraftId={handleSelectMaterialDraft}
            onOpenWorkspace={onSelectRecipeRoute}
          />
        );
      case "events":
      case "procurement":
        return (
          <CulinaryMenuEventWorkspaces
            mode={route.kind}
            onOpenWorkspace={onSelectRecipeRoute}
            onExitStudio={() => onSelectRecipeRoute("overview")}
          />
        );
      case "food-cost":
        return (
          <CulinaryFoodCostStudioWorkspace
            selectedDraftId={handoverDraftId}
            onSelectDraftId={handleSelectMaterialDraft}
            onOpenWorkspace={onSelectRecipeRoute}
          />
        );
      case "mrp":
        return <CulinaryEventMrpStudioWorkspace onOpenWorkspace={onSelectRecipeRoute} />;
      case "event-pnl":
        return <CulinaryEventPnlStudioWorkspace />;
      case "production":
        return <CulinaryProductionAnalyticsReportWorkspaces mode="production" />;
      case "analytics":
        return <CulinaryProductionAnalyticsReportWorkspaces mode="analytics" />;
      case "reports":
        return <CulinaryProductionAnalyticsReportWorkspaces mode="reports" />;
      case "consumption":
        return <CulinaryConsumptionIntelligenceWorkspace onOpenWorkspace={onSelectRecipeRoute} />;
      case "ai-setup":
        return <CulinaryAiEngineSetupWorkspace onConfigUpdated={onRefreshAiStatus} />;
    }
  };

  const showSiblingTabs = (focusMeta?.siblings.length ?? 0) > 1;
  const aiMode = aiStatus?.operatingMode ?? "LOCAL";
  const isEventFamily =
    route.kind === "events" || route.kind === "mrp" || route.kind === "procurement";
  // Event Studio owns its own unified top bar (studio tabs + page icons). Skip the outer chrome there.
  const showFocusChrome = Boolean(focusMeta) && route.kind !== "events";

  return (
    <div className={`cs2-shell${isFocusMode ? " cs2-shell--focus" : ""}`}>
      {!isFocusMode && nav}
      <div
        className={`cs2-workspace-fs${isFocusMode ? " is-fullscreen" : ""}`}
        data-testid={isFocusMode ? "culinary-intelligence-focus" : undefined}
      >
        {showFocusChrome && focusMeta ? (
          <header
            className={`cs2-focus-chrome${isEventFamily ? " cs2-focus-chrome--lean" : ""}`}
            data-testid="culinary-focus-chrome"
          >
            <div className="cs2-focus-chrome__left">
              {!isEventFamily ? (
                <button
                  type="button"
                  className="rcs-icon-btn"
                  onClick={handleFocusBack}
                  data-testid="culinary-focus-back"
                  title="Back"
                  aria-label="Back"
                >
                  <ArrowLeft size={16} strokeWidth={1.9} aria-hidden="true" />
                </button>
              ) : null}
              {showSiblingTabs ? (
                <div className="cs2-focus-chrome__tabs" role="tablist" aria-label={`${focusMeta.title} workspaces`}>
                  {focusMeta.siblings.map((sibling) => (
                    <button
                      key={sibling.kind}
                      type="button"
                      role="tab"
                      aria-selected={route.kind === sibling.kind}
                      className={route.kind === sibling.kind ? "is-active" : undefined}
                      onClick={() => onSelectRecipeRoute(sibling.kind)}
                    >
                      {sibling.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="cs2-focus-chrome__title">
                  <strong>{focusMeta.title}</strong>
                </div>
              )}
            </div>
            <div className="cs2-focus-chrome__right">
              {!isEventFamily ? (
                <span className="cs2-focus-chrome__mode" title={`Provider diagnostics: ${aiMode}`}>
                  {aiMode}
                </span>
              ) : null}
            </div>
          </header>
        ) : null}
        {renderBody()}
      </div>
    </div>
  );
};

export default SilaRecipeStudio2Workspaces;
