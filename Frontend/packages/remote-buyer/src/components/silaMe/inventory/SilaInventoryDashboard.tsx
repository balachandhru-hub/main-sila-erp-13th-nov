import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Layers, RefreshCw, Search, ShieldCheck, SlidersHorizontal, Truck, Wallet } from "lucide-react";
import { BarList, ChartCard, EmptyState, Loader } from "@vosox/shared-ui";
import { formatQty, getMyLocations, silaLabel, type SilaLocation } from "../../../api/silaMe/silaInventoryApi";
import {
  getInventoryDashboard,
  type SilaDashboardFilter,
  type SilaInventoryDashboard as Dashboard,
} from "../../../api/silaMe/silaInventoryControlApi";
import SilaLocationTreePicker from "./SilaLocationTreePicker";
import { buildLocationTree, defaultSelection, selectionToFilter } from "./silaLocationTree";
import SilaDashboardActions from "./SilaDashboardActions";
import SilaClusterBenchmark from "./SilaClusterBenchmark";
import SilaDashboardReplenishment from "./SilaDashboardReplenishment";
import { compactMoney, exactMoney } from "./silaMoneyFormat";
import SilaStockHealthCard from "./SilaStockHealthCard";
import "../../purchasing/Purchasing.css";
import "../silaMeTheme.css";
import "./SilaInventory.css";
import "./SilaInventoryCommandCenter.css";

export type SilaDashboardTarget = "silaLiveInventory" | "silaTransfers";

const MIN_QUERY = 2;
const RING_LENGTH = 2 * Math.PI * 28;

interface SilaInventoryDashboardProps {
  /** MANAGE_SILA_TRANSFER: raise replenishment transfers. */
  canTransfer?: boolean;
  /** REQUEST_SILA_PURCHASE: raise purchase requests. */
  canRequestPurchase?: boolean;
  /** Admin, cost controller, F&B director or finance manager: every property is selected by default. */
  canViewAll?: boolean;
  /** The buyer admin; a property GM (admin mapped to one property) starts on his property. */
  isAdmin?: boolean;
  /**
   * Opens Live Inventory (with the header search query, to pass on as SilaLiveInventory initialSearch) or the
   * transfers screen. Without it the header search and shortcuts are hidden.
   */
  onNavigate?: (key: SilaDashboardTarget, query?: string) => void;
}

const money = (value: number, currency?: string | null): string =>
  `${currency ? `${currency} ` : ""}${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

/** Inventory control center of the caller's stores and outlets, narrowed by location, type and material group. */
const SilaInventoryDashboard: React.FC<SilaInventoryDashboardProps> = ({ canTransfer = true, canRequestPurchase = false, canViewAll = true, isAdmin = false, onNavigate }) => {
  const [locations, setLocations] = useState<SilaLocation[]>([]);
  const [filter, setFilter] = useState<SilaDashboardFilter>({});
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [groupInput, setGroupInput] = useState("");
  const [query, setQuery] = useState("");
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    getMyLocations()
      .then((data) => {
        if (!active) return;
        setLocations(data);
        setSelected(defaultSelection(buildLocationTree(data), data, { canViewAll, isAdmin }));
      })
      .catch(() => {
        // The picker stays empty; the dashboard itself still loads for all the caller's locations.
        if (!active) return;
        setLocations([]);
        setSelected(new Set());
      });
    return () => {
      active = false;
    };
  }, []);

  const tree = useMemo(() => buildLocationTree(locations), [locations]);
  const scopeFilter = useMemo(() => (selected && tree.length > 0 ? selectionToFilter(tree, selected) : {}), [selected, tree]);

  useEffect(() => {
    if (selected === null) return undefined;
    let active = true;
    setLoading(true);
    setError(null);
    getInventoryDashboard({ ...filter, ...scopeFilter })
      .then((data) => {
        if (active) setDashboard(data);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load the inventory dashboard.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter, scopeFilter, selected === null, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  const currency = dashboard?.currency;
  const note = (key: string) => dashboard?.kpis.notes?.find((item) => item.key === key);
  const statValue = (key: string, value: number) => (note(key)?.configured === false ? "N/A" : value);
  const trimmedQuery = query.trim();
  const health = dashboard?.health;
  const stockItems = health ? health.healthy + health.low + health.out + health.excess : 0;
  const criticalItems = health ? health.low + health.out : 0;
  const coverage = stockItems > 0 ? Math.round(((stockItems - criticalItems) / stockItems) * 100) : null;
  const singleId = selected && selected.size === 1 ? [...selected][0] : undefined;
  const currentLocation = singleId ? locations.find((location) => location.id === singleId) : undefined;
  const openTransfers = dashboard?.kpis.openTransfers ?? 0;
  const lastSync = useMemo(() => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), [dashboard]);

  return (
    <div className="lic-page lic-dash pdash-page" data-testid="inventory-control-center">
      <header className="lic-header">
        <div className="lic-brand">
          <span className="lic-logo" aria-hidden>S</span>
          <div>
            <p className="lic-eyebrow">Inventory</p>
            <h1>Inventory Control Center</h1>
            <p className="lic-dash__lede">Real-time stock visibility, replenishment, transfers and inventory exceptions.</p>
          </div>
        </div>
        <div className="lic-header__right">
          {tree.length > 0 && selected && (
            <SilaLocationTreePicker tree={tree} selected={selected} onApply={setSelected} />
          )}
          <span className={`lic-live${error ? " lic-live--idle" : ""}`} title="Based on the last successful SAP-backed inventory query">
            <span className="lic-dot" aria-hidden /> SAP {error ? "Offline" : "Live"}
          </span>
          <button type="button" className="lic-icon-btn" onClick={reload} disabled={loading} aria-label="Refresh dashboard" title="Refresh">
            <RefreshCw size={16} />
          </button>
          {onNavigate && (
            <>
              <button type="button" className="lic-btn lic-btn--ghost" onClick={() => onNavigate("silaLiveInventory")}>
                <Layers size={16} /> Live Inventory
              </button>
              {canTransfer && (
                <button type="button" className="lic-btn lic-btn--primary" onClick={() => onNavigate("silaTransfers")}>
                  + Internal Transfer
                </button>
              )}
            </>
          )}
        </div>
      </header>

      <div className="lic-bento">
        <button
          type="button"
          className="lic-card lic-kpi lic-kpi--health"
          onClick={() => onNavigate?.("silaLiveInventory")}
          disabled={!onNavigate}
          data-testid="kpi-store-health"
        >
          <div className="lic-kpi__head">
            <span className="lic-kpi__icon lic-kpi__icon--green"><ShieldCheck size={18} /></span>
            <span className="lic-kpi__label">Store health &amp; par coverage</span>
          </div>
          <div className="lic-kpi__body">
            <svg className="lic-ring" viewBox="0 0 70 70" aria-hidden>
              <circle cx="35" cy="35" r="28" className="lic-ring__track" />
              <circle
                cx="35"
                cy="35"
                r="28"
                className="lic-ring__value"
                strokeDasharray={RING_LENGTH}
                strokeDashoffset={RING_LENGTH * (1 - (coverage ?? 0) / 100)}
                transform="rotate(-90 35 35)"
              />
            </svg>
            <div>
              <strong className="lic-kpi__num">{coverage == null ? "—" : `${coverage}%`}</strong>
              <span className="lic-kpi__sub">{dashboard ? `${criticalItems} critical / low of ${stockItems} items` : "Loading..."}</span>
            </div>
          </div>
          {dashboard && (
            <div className="lic-kpi__split lic-kpi__split--4">
              <span className="lic-stat"><strong>{statValue("LOW_STOCK", dashboard.kpis.lowStock)}</strong><span>Low stock</span></span>
              <span className="lic-stat"><strong>{statValue("OUT_OF_STOCK", dashboard.kpis.outOfStock)}</strong><span>Out of stock</span></span>
              <span className="lic-stat"><strong>{dashboard.kpis.negativeStock}</strong><span>Negative</span></span>
              <span className="lic-stat"><strong>{dashboard.kpis.openAlerts}</strong><span>Open alerts</span></span>
            </div>
          )}
        </button>

        <button
          type="button"
          className="lic-card lic-kpi lic-kpi--supply"
          onClick={() => onNavigate?.("silaTransfers")}
          disabled={!onNavigate}
          data-testid="kpi-supply-chain"
        >
          <div className="lic-kpi__head">
            <span className="lic-kpi__icon lic-kpi__icon--blue"><Truck size={18} /></span>
            <span className="lic-kpi__label">Supply chain &amp; movement</span>
          </div>
          <div className="lic-kpi__split">
            <span className="lic-stat"><strong>{dashboard ? dashboard.kpis.openTransfers : "—"}</strong><span>Open transfers</span></span>
            <span className="lic-stat"><strong>{dashboard ? dashboard.kpis.openCounts : "—"}</strong><span>Open counts</span></span>
            <span className="lic-stat">
              <strong>{dashboard ? dashboard.movementToday.reduce((sum, bucket) => sum + bucket.count, 0) : "—"}</strong>
              <span>Movements today</span>
            </span>
          </div>
          <div className={`lic-transit${openTransfers > 0 ? " lic-transit--active" : ""}`} aria-hidden>
            <span />
          </div>
        </button>

        <div className="lic-card lic-kpi lic-kpi--value" data-testid="kpi-valuation">
          <div className="lic-kpi__head">
            <span className="lic-kpi__icon lic-kpi__icon--amber"><Wallet size={18} /></span>
            <span className="lic-kpi__label">Live outlet valuation &amp; sync</span>
            <span className="lic-kpi__stamp lic-mono">Synced {lastSync}</span>
          </div>
          <div className="lic-kpi__money-row">
            <strong className="lic-kpi__money" data-testid="kpi-valuation-headline">
              {dashboard
                ? note("STOCK_VALUE")?.configured === false
                  ? "Not configured"
                  : compactMoney(dashboard.kpis.stockValue, currency)
                : "—"}
            </strong>
            {dashboard && note("STOCK_VALUE")?.configured !== false && (
              <span className="lic-kpi__exact" data-testid="kpi-valuation-exact">{exactMoney(dashboard.kpis.stockValue, currency)}</span>
            )}
          </div>
          <span className="lic-kpi__sub">
            {note("STOCK_VALUE")?.note ?? `On hand at Item Master cost${currentLocation ? ` · ${currentLocation.locationCode}` : ""}`}
          </span>
          {onNavigate && (
            <button type="button" className="lic-btn lic-btn--soft" onClick={() => onNavigate("silaLiveInventory")}>
              <SlidersHorizontal size={15} /> Stock Count
            </button>
          )}
        </div>
      </div>

      <section className="lic-omni lic-card lic-dash__control" aria-label="Search and filters">
        <form
          className="lic-omni__bar"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            if (trimmedQuery.length >= MIN_QUERY) onNavigate?.("silaLiveInventory", trimmedQuery);
          }}
        >
          <Search size={18} aria-hidden />
          <label className="sila-visually-hidden" htmlFor="sinv-dash-search">Search materials</label>
          <input
            id="sinv-dash-search"
            type="search"
            placeholder="Search material code or name"
            value={query}
            maxLength={100}
            onChange={(event) => setQuery(event.target.value)}
          />
          <kbd>Enter</kbd>
        </form>
        <div className="lic-lens" role="group" aria-label="Location type">
          {([["", "All"], ["STORE", "Stores"], ["OUTLET", "Outlets"]] as const).map(([value, label]) => (
            <button
              key={value || "all"}
              type="button"
              className={(filter.locationType ?? "") === value ? "is-on" : ""}
              aria-pressed={(filter.locationType ?? "") === value}
              onClick={() => setFilter((current) => ({ ...current, locationType: value || undefined }))}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="lic-field">
          <span>Business date</span>
          <input
            id="sinv-dash-date"
            type="date"
            value={filter.businessDate ?? ""}
            onChange={(event) => setFilter((current) => ({ ...current, businessDate: event.target.value || undefined }))}
          />
        </label>
        <form
          className="lic-field lic-field--group"
          onSubmit={(event) => {
            event.preventDefault();
            setFilter((current) => ({ ...current, materialGroup: groupInput.trim() || undefined }));
          }}
        >
          <label htmlFor="sinv-dash-group"><span>Material group</span></label>
          <input id="sinv-dash-group" value={groupInput} maxLength={100} onChange={(event) => setGroupInput(event.target.value)} />
          <button type="submit" className="lic-chip">Apply</button>
          {filter.materialGroup && (
            <button
              type="button"
              className="lic-chip lic-chip--reset"
              onClick={() => {
                setGroupInput("");
                setFilter((current) => ({ ...current, materialGroup: undefined }));
              }}
            >
              Clear
            </button>
          )}
        </form>
      </section>

      {loading && !dashboard ? (
        <Loader size={24} message="Loading the dashboard..." />
      ) : error ? (
        <EmptyState
          variant="error"
          title="Couldn't load the dashboard"
          description={error}
          action={<button type="button" className="sila-btn sila-btn--secondary" onClick={reload}>Try again</button>}
        />
      ) : !dashboard ? null : (
        <>
          <SilaClusterBenchmark
            rows={dashboard.valueByLocation}
            currency={currency}
            selectedLocationId={singleId}
            onSelect={(locationId) => setSelected(new Set([locationId]))}
          />

          <div className="pdash-panels lic-dash__panels">
            <SilaStockHealthCard health={dashboard.health} month={dashboard.month} />
            <ChartCard
              title="Transfer Center"
              empty={dashboard.transferStages.every((stage) => stage.count === 0)}
              emptyText="No transfers currently in transit."
            >
              <BarList
                preserveOrder
                items={dashboard.transferStages.map((stage) => ({ key: stage.status, label: stage.label || silaLabel(stage.status), value: stage.count }))}
              />
            </ChartCard>
          </div>

          <SilaDashboardActions actions={dashboard.actions} canRequestPurchase={canRequestPurchase} canTransfer={canTransfer} onChanged={reload} />
          <SilaDashboardReplenishment
            rows={dashboard.replenishment}
            canTransfer={canTransfer}
            canRequestPurchase={canRequestPurchase}
            onChanged={reload}
          />

          <div className="pdash-panels">
              <ChartCard
                title="Inventory Movement Today"
                empty={dashboard.movementToday.every((bucket) => bucket.count === 0)}
                emptyText="No inventory movements today."
              >
                <BarList
                  preserveOrder
                  items={dashboard.movementToday.map((bucket) => ({
                    key: bucket.key,
                    label: bucket.label,
                    value: bucket.count,
                    display:
                      bucket.configured === false
                        ? "Not configured"
                        : bucket.count === 0
                          ? "No activity"
                          : `${bucket.count} ${bucket.count === 1 ? "movement" : "movements"}`,
                    detail: bucket.value ? money(bucket.value, currency) : bucket.note,
                  }))}
                />
              </ChartCard>
          </div>
          <div className="pdash-panels">
              <ChartCard
                title="Top Consumption"
                subtitle="Last 7 days"
                empty={dashboard.topConsumption.length === 0}
                emptyText="No consumption transactions in the last 7 days."
              >
                <BarList
                  items={dashboard.topConsumption.map((row) => ({
                    key: row.materialId,
                    label: `${row.materialCode} · ${row.materialName}`,
                    value: row.value > 0 ? row.value : row.quantity,
                    display: `${formatQty(row.quantity)} ${row.uom}`,
                    detail: [row.value > 0 ? money(row.value, currency) : null, row.locationName].filter(Boolean).join(" · ") || undefined,
                  }))}
                />
              </ChartCard>
          </div>
        </>
      )}
    </div>
  );
};

export default SilaInventoryDashboard;
