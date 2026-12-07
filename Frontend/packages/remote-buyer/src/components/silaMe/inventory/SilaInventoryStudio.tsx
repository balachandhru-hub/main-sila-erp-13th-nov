import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  ChefHat,
  ClipboardCheck,
  ClipboardList,
  HeartPulse,
  LayoutGrid,
  MessageSquareWarning,
  PackageMinus,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
  Wallet,
  BarChart3,
  FileBarChart,
  type LucideIcon,
} from "lucide-react";
import {
  getInventoryHome,
  getMyLocations,
  type SilaInventoryHome,
  type SilaLocation,
} from "../../../api/silaMe/silaInventoryApi";
import { formatMoney } from "./liveInventoryModel";
import type { SilaMePermissions } from "../silaMePermissions";
import SilaStockHealth from "./SilaStockHealth";
import SilaRecipeAvailability from "./SilaRecipeAvailability";
import SilaInventoryAnalytics from "./SilaInventoryAnalytics";
import SilaTransfers from "../movements/SilaTransfers";
import SilaGoodsIssue from "../movements/SilaGoodsIssue";
import SilaStockAdjustments from "../movements/SilaStockAdjustments";
import SilaStockCounts from "../stockCount/SilaStockCounts";
import SilaShortageEnquiries from "../stockCount/SilaShortageEnquiries";
import SilaAlerts from "../stockCount/SilaAlerts";
import SilaShortageReport from "../control/SilaShortageReport";
import SilaPhysicalInventoryRequests from "../control/SilaPhysicalInventoryRequests";
import SilaRecommendations from "../purchasing/SilaRecommendations";
import SilaInventoryReports from "./SilaInventoryReports";
import "../silaMeTheme.css";
import "../recipes/SilaRecipes.css";
import "../pos/SilaPosStudio.css";
import "./SilaInventoryCommandCenter.css";
import "./SilaInventoryStudio.css";

export type InventoryStudioTab =
  | "overview"
  | "stock-health"
  | "recipe-availability"
  | "analytics"
  | "transfers"
  | "goods-issue"
  | "adjustments"
  | "stock-counts"
  | "enquiries"
  | "shortage-report"
  | "physical-inventory"
  | "alerts"
  | "recommendations"
  | "reports";

const TAB_FROM_NAV: Record<string, InventoryStudioTab> = {
  silaInventoryStudio: "overview",
  silaStockHealth: "stock-health",
  silaRecipeAvailability: "recipe-availability",
  silaInventoryAnalytics: "analytics",
  silaTransfers: "transfers",
  silaGoodsIssue: "goods-issue",
  silaAdjustments: "adjustments",
  silaStockCounts: "stock-counts",
  silaEnquiries: "enquiries",
  silaShortageReport: "shortage-report",
  silaPhysicalInventory: "physical-inventory",
  silaAlerts: "alerts",
  silaRecommendations: "recommendations",
  silaInventoryReports: "reports",
};

export const inventoryStudioTabFromNav = (navKey: string): InventoryStudioTab =>
  TAB_FROM_NAV[navKey] ?? "overview";

type InventoryStudioGroupKey = "overview" | "stock" | "movements" | "control" | "insights" | "reports";

const TAB_META: Record<InventoryStudioTab, { label: string; hint: string; icon: LucideIcon }> = {
  overview: { label: "Overview", hint: "Everything that needs attention", icon: LayoutGrid },
  "stock-health": { label: "Stock Health", hint: "Par coverage, low and out-of-stock items", icon: HeartPulse },
  "recipe-availability": { label: "Recipe Availability", hint: "Which dishes the current stock can still produce", icon: ChefHat },
  analytics: { label: "Analytics", hint: "Consumption, variance and valuation trends", icon: BarChart3 },
  transfers: { label: "Internal Transfers", hint: "Request, approve and receive ITOs between locations", icon: ArrowLeftRight },
  "goods-issue": { label: "Goods Issue", hint: "Issue stock to cost centres and departments", icon: PackageMinus },
  adjustments: { label: "Waste & Adjustments", hint: "Post wastage, breakage and stock corrections", icon: Trash2 },
  "stock-counts": { label: "Stock Count", hint: "Cycle counts, variance review and approval", icon: ClipboardCheck },
  enquiries: { label: "Shortage & Enquiries", hint: "Raise and review shortage enquiries", icon: MessageSquareWarning },
  "shortage-report": { label: "Shortage Report", hint: "Shortages awaiting a recount decision", icon: AlertTriangle },
  "physical-inventory": { label: "Physical Inventory", hint: "Request and schedule physical inventory documents", icon: ClipboardList },
  alerts: { label: "Alerts", hint: "Low stock, expiry and variance alerts", icon: Bell },
  recommendations: { label: "Recommendations", hint: "AI replenishment and purchasing suggestions", icon: Sparkles },
  reports: { label: "Reports", hint: "Mandatory inventory reports and custom reports with Excel export", icon: FileBarChart },
};

const GROUPS: { key: InventoryStudioGroupKey; label: string; hint: string; icon: LucideIcon; tabs: InventoryStudioTab[] }[] = [
  { key: "overview", label: "Overview", hint: "Command view", icon: LayoutGrid, tabs: [] },
  { key: "stock", label: "Stock", hint: "Health, recipes and analytics", icon: Activity, tabs: ["stock-health", "recipe-availability", "analytics"] },
  { key: "movements", label: "Movements", hint: "Transfers, issues and waste", icon: Truck, tabs: ["transfers", "goods-issue", "adjustments"] },
  {
    key: "control",
    label: "Counts & Control",
    hint: "Counts, shortages and alerts",
    icon: ShieldCheck,
    tabs: ["stock-counts", "enquiries", "shortage-report", "physical-inventory", "alerts"],
  },
  { key: "insights", label: "Recommendations", hint: "AI replenishment", icon: Sparkles, tabs: ["recommendations"] },
  { key: "reports", label: "Reports", hint: "Mandatory and custom reports", icon: FileBarChart, tabs: ["reports"] },
];

const groupOfTab = (tab: InventoryStudioTab): InventoryStudioGroupKey =>
  GROUPS.find((group) => group.tabs.includes(tab))?.key ?? "overview";

interface SilaInventoryStudioProps {
  permissions: SilaMePermissions;
  showRecommendations?: boolean;
  /** Deep-link tab when opened from a legacy inventory nav key. */
  initialTab?: InventoryStudioTab;
  initialCountId?: string | null;
  /** Deep-link open ids from Inventory Transactions (ITO / ADJ / GI). */
  initialTransferId?: string | null;
  initialAdjustmentId?: string | null;
  initialGoodsIssueId?: string | null;
  onOpenLive?: (health?: string) => void;
  onOpenCount?: (stockCountId: string) => void;
  /** Product / material number → Live Inventory. */
  onOpenProduct?: (code: string) => void;
  /** Plant / outlet / store / property / location → Location Master. */
  onOpenLocation?: (query: string) => void;
  onOpenPhysicalInventory?: () => void;
  readOnlyRecommendations?: boolean;
}

/**
 * Inventory Studio — Recipe/POS Studio shell hosting inventory operations
 * (health, transfers, counts, alerts, etc.) while Dashboard / Live Inventory /
 * Inventory Transactions stay as top-level Inventory menu entries.
 */
const SilaInventoryStudio: React.FC<SilaInventoryStudioProps> = ({
  permissions: can,
  showRecommendations = false,
  initialTab = "overview",
  initialCountId = null,
  initialTransferId = null,
  initialAdjustmentId = null,
  initialGoodsIssueId = null,
  onOpenLive,
  onOpenCount,
  onOpenProduct,
  onOpenLocation,
  onOpenPhysicalInventory,
  readOnlyRecommendations = false,
}) => {
  const tabs = useMemo(() => {
    const keys: InventoryStudioTab[] = ["overview", "stock-health", "recipe-availability", "analytics", "transfers"];
    if (can.postGoodsIssue) keys.push("goods-issue");
    if (can.postAdjustment) keys.push("adjustments");
    keys.push("stock-counts", "enquiries");
    if (can.approveCount) keys.push("shortage-report");
    keys.push("physical-inventory", "alerts");
    if (showRecommendations) keys.push("recommendations");
    keys.push("reports");
    return keys.map((key) => ({ key, label: TAB_META[key].label }));
  }, [can.approveCount, can.postAdjustment, can.postGoodsIssue, showRecommendations]);

  const groups = useMemo(
    () =>
      GROUPS.map((group) => ({
        ...group,
        visibleTabs: group.tabs.filter((key) => tabs.some((item) => item.key === key)),
      })).filter((group) => group.key === "overview" || group.visibleTabs.length > 0),
    [tabs],
  );

  const [locations, setLocations] = useState<SilaLocation[]>([]);
  const [locationId, setLocationId] = useState("");
  const [home, setHome] = useState<SilaInventoryHome | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let active = true;
    getMyLocations()
      .then((data) => {
        if (!active) return;
        const stocked = data.filter((location) => location.locationType !== "VENUE");
        setLocations(stocked);
        const assigned = stocked.filter((location) => location.assigned);
        const first = (assigned.length > 0 ? assigned : stocked)[0];
        if (first) setLocationId(first.id);
      })
      .catch(() => {
        if (active) setLocations([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!locationId) {
      setHome(null);
      return;
    }
    let active = true;
    getInventoryHome(locationId)
      .then((data) => {
        if (active) setHome(data);
      })
      .catch(() => {
        if (active) setHome(null);
      });
    return () => {
      active = false;
    };
  }, [locationId, refreshTick]);

  const [tab, setTab] = useState<InventoryStudioTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!tabs.some((item) => item.key === tab)) {
      setTab("overview");
    }
  }, [tab, tabs]);

  const activeGroup = groupOfTab(tab);
  const currentGroup = groups.find((group) => group.key === activeGroup) ?? groups[0];
  const live = home != null;
  const lowItems = home?.lowStockItems ?? 0;
  const stockItems = home?.stockItems ?? 0;
  const coverage = stockItems > 0 ? Math.max(0, Math.min(100, Math.round(((stockItems - lowItems) / stockItems) * 100))) : null;
  const ringLength = 2 * Math.PI * 28;

  const tabBadge = (key: InventoryStudioTab): number => {
    if (!home) return 0;
    switch (key) {
      case "transfers":
        return home.pendingTransferApprovals + home.inTransitToReceive;
      case "stock-counts":
        return home.openStockCounts;
      case "enquiries":
        return home.openEnquiries;
      case "alerts":
        return home.openAlerts;
      case "stock-health":
        return home.lowStockItems;
      default:
        return 0;
    }
  };
  const groupBadge = (keys: InventoryStudioTab[]) => keys.reduce((sum, key) => sum + tabBadge(key), 0);

  return (
    <div className="sila-me srec-page rstudio-page pstudio-page istudio-inv-page" data-testid="inventory-studio">
      <header className="istudio-inv-hero istudio-inv-hero--compact lic-header">
        <div className="lic-brand">
          <span className="lic-logo" aria-hidden>S</span>
          <div>
            <p className="lic-eyebrow">Inventory</p>
            <h1 className="pstudio-hero__title">Inventory Studio</h1>
          </div>
        </div>
        <div className="lic-header__right">
          {locations.length > 0 && (
            <label className="lic-outlet" title="Location used for the overview figures">
              <span className="lic-dot" aria-hidden />
              <select value={locationId} onChange={(event) => setLocationId(event.target.value)} aria-label="Overview location">
                {locations.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.locationCode} · {location.locationName}
                  </option>
                ))}
              </select>
            </label>
          )}
          <span className={`lic-live${live ? "" : " lic-live--idle"}`} title="Based on the last successful SAP-backed inventory query">
            <span className="lic-dot" aria-hidden /> SAP {live ? "Live" : "Idle"}
          </span>
          <button type="button" className="lic-icon-btn" onClick={() => setRefreshTick((n) => n + 1)} aria-label="Refresh overview" title="Refresh">
            <RefreshCw size={16} />
          </button>
          {onOpenLive && (
            <button type="button" className="lic-btn lic-btn--primary" onClick={() => onOpenLive()}>
              <ScanLine size={16} /> Live Inventory
            </button>
          )}
        </div>
      </header>

      <nav className="istudio-inv-groups" aria-label="Inventory Studio sub-functions">
        <div className="lic-lens" role="group" aria-label="Function group">
          {groups.map((group) => {
            const Icon = group.icon;
            const badge = group.key === "overview" ? 0 : groupBadge(group.visibleTabs);
            return (
              <button
                key={group.key}
                type="button"
                className={activeGroup === group.key ? "is-on" : ""}
                aria-pressed={activeGroup === group.key}
                onClick={() => setTab(group.key === "overview" ? "overview" : group.visibleTabs[0])}
              >
                <Icon size={15} /> {group.label}
                {badge > 0 && <span className="istudio-inv-badge">{badge}</span>}
              </button>
            );
          })}
        </div>
        {currentGroup.key !== "overview" && currentGroup.visibleTabs.length > 1 && (
          <div className="lic-chips" role="tablist" aria-label={`${currentGroup.label} sub-functions`}>
            {currentGroup.visibleTabs.map((key) => {
              const Icon = TAB_META[key].icon;
              const badge = tabBadge(key);
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  id={`istudio-inv-tab-${key}`}
                  aria-controls={`istudio-inv-panel-${key}`}
                  aria-selected={tab === key}
                  className={`lic-chip${tab === key ? " is-on" : ""}`}
                  onClick={() => setTab(key)}
                >
                  <Icon size={13} /> {TAB_META[key].label}
                  {badge > 0 && <span className="istudio-inv-badge">{badge}</span>}
                </button>
              );
            })}
          </div>
        )}
      </nav>

      <div
        role="tabpanel"
        id={`istudio-inv-panel-${tab}`}
        aria-labelledby={`istudio-inv-tab-${tab}`}
        className="srec-stack istudio-inv-body"
      >
        {tab === "overview" && (
          <>
            <div className="lic-bento" data-testid="inventory-studio-kpis">
              <button type="button" className="lic-card lic-kpi" onClick={() => setTab("stock-health")}>
                <div className="lic-kpi__head">
                  <span className="lic-kpi__icon lic-kpi__icon--green"><ShieldCheck size={18} /></span>
                  <span className="lic-kpi__label">Store health &amp; par coverage</span>
                </div>
                <div className="lic-kpi__body">
                  <svg className="lic-ring" viewBox="0 0 64 64" aria-hidden>
                    <circle className="lic-ring__track" cx="32" cy="32" r="28" />
                    <circle
                      className="lic-ring__value"
                      cx="32"
                      cy="32"
                      r="28"
                      strokeDasharray={ringLength}
                      strokeDashoffset={ringLength * (1 - (coverage ?? 0) / 100)}
                      transform="rotate(-90 32 32)"
                    />
                  </svg>
                  <div>
                    <strong className="lic-kpi__num">{coverage == null ? "—" : `${coverage}%`}</strong>
                    <span className="lic-kpi__sub">{lowItems} critical / low of {stockItems || "—"} items</span>
                  </div>
                </div>
              </button>

              <div className="lic-card lic-kpi">
                <div className="lic-kpi__head">
                  <span className="lic-kpi__icon lic-kpi__icon--blue"><Truck size={18} /></span>
                  <span className="lic-kpi__label">Supply chain &amp; movement</span>
                </div>
                <div className="lic-kpi__split">
                  <button type="button" className="lic-stat" onClick={() => setTab("transfers")}>
                    <strong>{home?.pendingTransferApprovals ?? "—"}</strong>
                    <span>To approve</span>
                  </button>
                  <button type="button" className="lic-stat" onClick={() => setTab("transfers")}>
                    <strong>{home?.inTransitToReceive ?? "—"}</strong>
                    <span>In transit</span>
                  </button>
                  <button type="button" className="lic-stat" onClick={() => setTab("stock-counts")}>
                    <strong>{home?.openStockCounts ?? "—"}</strong>
                    <span>Open counts</span>
                  </button>
                </div>
              </div>

              <div className="lic-card lic-kpi">
                <div className="lic-kpi__head">
                  <span className="lic-kpi__icon lic-kpi__icon--amber"><Wallet size={18} /></span>
                  <span className="lic-kpi__label">Live outlet valuation &amp; exceptions</span>
                </div>
                <strong className="lic-kpi__money">
                  {home?.stockValue != null ? formatMoney(home.stockValue, home.stockCurrency || "AED") : "—"}
                </strong>
                <span className="lic-kpi__sub">
                  {home ? `${home.openAlerts} open alerts · ${home.openEnquiries} open enquiries` : "On hand at Item Master cost"}
                </span>
              </div>
            </div>

            <div className="istudio-inv-sections">
              {groups
                .filter((group) => group.key !== "overview")
                .map((group) => {
                  const GroupIcon = group.icon;
                  return (
                    <section key={group.key} className="lic-card istudio-inv-section" aria-label={group.label}>
                      <header className="istudio-inv-section__head">
                        <span className="lic-kpi__icon lic-kpi__icon--blue"><GroupIcon size={18} /></span>
                        <div>
                          <h2>{group.label}</h2>
                          <p>{group.hint}</p>
                        </div>
                      </header>
                      <div className="istudio-inv-overview-grid">
                        {group.visibleTabs.map((key) => {
                          const Icon = TAB_META[key].icon;
                          const badge = tabBadge(key);
                          return (
                            <button key={key} type="button" className="istudio-inv-card" onClick={() => setTab(key)}>
                              <span className="istudio-inv-card__icon"><Icon size={17} /></span>
                              <strong>{TAB_META[key].label}</strong>
                              <span className="istudio-inv-card__hint">{TAB_META[key].hint}</span>
                              {badge > 0 && <span className="istudio-inv-badge istudio-inv-card__badge">{badge}</span>}
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
            </div>
          </>
        )}

        {tab === "stock-health" && (
          <SilaStockHealth
            onOpenLive={(health) => {
              onOpenLive?.(health);
            }}
          />
        )}
        {tab === "recipe-availability" && <SilaRecipeAvailability onOpenProduct={onOpenProduct} />}
        {tab === "analytics" && <SilaInventoryAnalytics />}
        {tab === "transfers" && (
          <SilaTransfers
            canApprove={can.approveTransfer}
            initialTransferId={initialTransferId}
            onOpenProduct={onOpenProduct}
            onOpenLocation={onOpenLocation}
          />
        )}
        {tab === "goods-issue" && can.postGoodsIssue && (
          <SilaGoodsIssue
            initialGoodsIssueId={initialGoodsIssueId}
            onOpenProduct={onOpenProduct}
            onOpenLocation={onOpenLocation}
          />
        )}
        {tab === "adjustments" && can.postAdjustment && (
          <SilaStockAdjustments
            initialAdjustmentId={initialAdjustmentId}
            onOpenProduct={onOpenProduct}
            onOpenLocation={onOpenLocation}
          />
        )}
        {tab === "stock-counts" && (
          <SilaStockCounts
            canApprove={can.approveCount}
            initialCountId={initialCountId}
            onOpenLocation={onOpenLocation}
          />
        )}
        {tab === "enquiries" && (
          <SilaShortageEnquiries canReview={can.approveCount} onOpenProduct={onOpenProduct} />
        )}
        {tab === "shortage-report" && can.approveCount && (
          <SilaShortageReport onOpenCount={(id) => onOpenCount?.(id)} />
        )}
        {tab === "physical-inventory" && (
          <SilaPhysicalInventoryRequests
            canRequest={can.manageCount}
            canSchedule={can.approveCount}
            onOpenCount={(id) => onOpenCount?.(id)}
            onOpenLocation={onOpenLocation}
          />
        )}
        {tab === "alerts" && (
          <SilaAlerts
            onCountRequested={(id) => onOpenCount?.(id)}
            onPhysicalInventoryRequested={() => {
              setTab("physical-inventory");
              onOpenPhysicalInventory?.();
            }}
          />
        )}
        {tab === "reports" && <SilaInventoryReports />}
        {tab === "recommendations" && showRecommendations && (
          <SilaRecommendations readOnly={readOnlyRecommendations} />
        )}
      </div>
    </div>
  );
};

export default SilaInventoryStudio;
