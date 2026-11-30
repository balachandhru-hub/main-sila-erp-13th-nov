import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, LayoutGrid, List, Rows3, Search, X } from "lucide-react";
import { EmptyState, Loader } from "@vosox/shared-ui";
import {
  getMaterialFacets,
  getMaterialsPage,
  SILA_PRICE_STATUSES,
  type SilaMaterial,
  type SilaMaterialFacetValue,
  type SilaMaterialFacets,
  type SilaMaterialFilters,
} from "../../../api/silaMe/silaInventoryApi";
import SilaMaterialDialog from "./SilaMaterialDialog";
import SilaMaterialLocationsDialog from "./SilaMaterialLocationsDialog";
import SilaMaterialGroupFilter from "./SilaMaterialGroupFilter";
import SilaMaterialList, { codeWithDescription, type MaterialView } from "./SilaMaterialList";
import SilaMaterialPricePanel from "../materials/SilaMaterialPricePanel";
import SilaMaterialExcelPanel from "../materials/SilaMaterialExcelPanel";
import SilaMaterialErpPullPanel from "../materials/SilaMaterialErpPullPanel";
import { priceStatusLabel } from "../materials/materialFormat";
import "../silaMeTheme.css";
import "./SilaInventory.css";
import "./SilaInventoryCommandCenter.css";

interface SilaMaterialInventoryProps {
  /** Edit inventory fields and UOM conversions (MANAGE_SILA_LOCATION). */
  canManage: boolean;
  /** Request price changes, import the material Excel file and pull materials from the ERP (MANAGE_SILA_MASTER_DATA). */
  canManageMasterData?: boolean;
}

const PAGE_SIZES = [25, 50, 100, 200];
const VIEW_IDS: readonly MaterialView[] = ["table", "cards", "compact"];
const VIEW_KEY = "sila.materialMaster.view";
const SIZE_KEY = "sila.materialMaster.pageSize";

const VIEWS: Array<{ id: MaterialView; label: string; icon: React.ReactNode }> = [
  { id: "table", label: "Table", icon: <Rows3 size={15} aria-hidden /> },
  { id: "cards", label: "Cards", icon: <LayoutGrid size={15} aria-hidden /> },
  { id: "compact", label: "Compact", icon: <List size={15} aria-hidden /> },
];

const readStored = <T extends string | number>(key: string, allowed: readonly T[], fallback: T): T => {
  try {
    const raw = window.localStorage.getItem(key);
    const value = (typeof fallback === "number" ? Number(raw) : raw) as T;
    return allowed.includes(value) ? value : fallback;
  } catch {
    return fallback;
  }
};

const store = (key: string, value: string | number) => {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    /* storage unavailable: the choice just is not remembered */
  }
};

const facetLabel = (facet: SilaMaterialFacetValue): string =>
  `${codeWithDescription(facet.value, facet.description)} (${facet.count.toLocaleString()})`;

interface FacetSelectProps {
  id: string;
  label: string;
  value: string;
  facets: SilaMaterialFacetValue[];
  onChange: (value: string) => void;
}

const FacetSelect: React.FC<FacetSelectProps> = ({ id, label, value, facets, onChange }) => (
  <label className="lic-mm-select" htmlFor={id}>
    <span>{label}</span>
    <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">All</option>
      {facets.map((facet) => <option key={facet.value} value={facet.value}>{facetLabel(facet)}</option>)}
      {value && !facets.some((facet) => facet.value === value) && <option value={value}>{value}</option>}
    </select>
  </label>
);

/**
 * Item Master materials on the command center look. Built for large catalogs: every filter, the total and the
 * paging run on the server, so a 20,000+ material master loads one page at a time in the view the user prefers.
 */
const SilaMaterialInventory: React.FC<SilaMaterialInventoryProps> = ({ canManage, canManageMasterData = false }) => {
  const [filters, setFilters] = useState<SilaMaterialFilters>({});
  const [view, setView] = useState<MaterialView>(() => readStored<MaterialView>(VIEW_KEY, VIEW_IDS, "table"));
  const [pageSize, setPageSize] = useState(() => readStored(SIZE_KEY, PAGE_SIZES, 25));
  const [page, setPage] = useState(0);
  const [pricing, setPricing] = useState<SilaMaterial | null>(null);
  const [materials, setMaterials] = useState<SilaMaterial[]>([]);
  const [facets, setFacets] = useState<SilaMaterialFacets | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState<SilaMaterial | null>(null);
  const [locating, setLocating] = useState<SilaMaterial | null>(null);
  const [pageDraft, setPageDraft] = useState("1");

  const total = facets?.total ?? null;
  const pageCount = total === null ? null : Math.max(1, Math.ceil(total / pageSize));
  const filtersKey = JSON.stringify(filters);

  const patch = useCallback((change: Partial<SilaMaterialFilters>) => {
    setFilters((current) => ({ ...current, ...change }));
    setPage(0);
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const next = await getMaterialFacets(filters);
        if (active) setFacets(next);
      } catch {
        if (active) setFacets(null);
      }
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtersKey, reloadKey]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const timer = window.setTimeout(async () => {
      try {
        const rows = await getMaterialsPage(filters, page * pageSize, pageSize);
        if (active) setMaterials(rows);
      } catch (err: unknown) {
        if (active) setError(err instanceof Error ? err.message : "Could not load the materials.");
      } finally {
        if (active) setLoading(false);
      }
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtersKey, page, pageSize, reloadKey]);

  useEffect(() => setPageDraft(String(page + 1)), [page]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  const closeDialog = useCallback(() => setEditing(null), []);
  const closeLocations = useCallback(() => setLocating(null), []);
  const afterLocations = useCallback(() => {
    setLocating(null);
    reload();
  }, [reload]);
  const afterSave = useCallback(() => {
    setEditing(null);
    reload();
  }, [reload]);
  const closePricing = useCallback(() => setPricing(null), []);
  const afterPriceSubmit = useCallback(() => {
    setPricing(null);
    reload();
  }, [reload]);

  const changeView = (next: MaterialView) => {
    setView(next);
    store(VIEW_KEY, next);
  };

  const changePageSize = (next: number) => {
    setPageSize(next);
    store(SIZE_KEY, next);
    setPage(0);
  };

  const goToPage = (target: number) => {
    const last = (pageCount ?? page + 2) - 1;
    setPage(Math.min(Math.max(0, target), last));
  };

  const hasFilters = useMemo(
    () => Object.values(filters).some((value) => value !== undefined && value !== "" && value !== false),
    [filters],
  );

  const from = materials.length === 0 ? 0 : page * pageSize + 1;
  const to = page * pageSize + materials.length;
  const hasNext = pageCount === null ? materials.length === pageSize : page + 1 < pageCount;

  return (
    <div className="sila-me sinv-page lic-page lic-mm" data-testid="material-master">
      <header className="lic-header">
        <div className="lic-brand">
          <span className="lic-logo" aria-hidden>S</span>
          <div>
            <p className="lic-eyebrow">Inventory</p>
            <h1>Material Master</h1>
          </div>
        </div>
        <div className="lic-header__right">
          <SilaMaterialExcelPanel
            canImport={canManageMasterData}
            search={filters.search ?? ""}
            priceStatus={filters.priceStatus ?? ""}
            inventoryOnly={!!filters.inventoryOnly}
            onImported={reload}
          />
        </div>
      </header>

      <section className="lic-omni lic-card lic-dash__control" aria-label="Search and filters">
        <div className="lic-omni__bar">
          <Search size={18} aria-hidden />
          <input
            id="sinv-mat-search"
            type="search"
            placeholder="Search code, description, group, category, type or barcode"
            aria-label="Search materials"
            value={filters.search ?? ""}
            onChange={(event) => patch({ search: event.target.value })}
          />
        </div>
        <div className="lic-lens" role="group" aria-label="Material scope">
          {([[false, "All materials"], [true, "Inventory items"]] as const).map(([value, label]) => (
            <button
              key={label}
              type="button"
              className={!!filters.inventoryOnly === value ? "is-on" : ""}
              aria-pressed={!!filters.inventoryOnly === value}
              onClick={() => patch({ inventoryOnly: value })}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="lic-lens lic-mm-views" role="group" aria-label="View">
          {VIEWS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={view === option.id ? "is-on" : ""}
              aria-pressed={view === option.id}
              title={`${option.label} view`}
              onClick={() => changeView(option.id)}
            >
              {option.icon}
              <span>{option.label}</span>
            </button>
          ))}
        </div>

        <div className="lic-mm-filterline">
          <div className="lic-mm-facets">
          <FacetSelect
            id="sinv-mat-f-category"
            label="Product category"
            value={filters.productCategory ?? ""}
            facets={facets?.categories ?? []}
            onChange={(value) => patch({ productCategory: value })}
          />
          <FacetSelect
            id="sinv-mat-f-type"
            label="Product type"
            value={filters.productType ?? ""}
            facets={facets?.types ?? []}
            onChange={(value) => patch({ productType: value })}
          />
          </div>

          <div className="lic-mm-pricefilter">
          <span className="lic-mm-pricefilter__label" id="sinv-mat-price-label">Price status</span>
          <div className="lic-chips" role="group" aria-labelledby="sinv-mat-price-label">
          {[["", "All prices"], ...SILA_PRICE_STATUSES.map((status) => [status, priceStatusLabel(status)])].map(([value, label]) => (
            <button
              key={value || "all"}
              type="button"
              className={`lic-chip${(filters.priceStatus ?? "") === value ? " is-on" : ""}`}
              aria-pressed={(filters.priceStatus ?? "") === value}
              onClick={() => patch({ priceStatus: value })}
            >
              {label}
            </button>
          ))}
          {hasFilters && (
            <button
              type="button"
              className="lic-chip lic-chip--reset"
              onClick={() => {
                setFilters({});
                setPage(0);
              }}
            >
              <X size={13} /> Reset
            </button>
          )}
          </div>
          </div>
        </div>
        <SilaMaterialGroupFilter
          groups={facets?.groups ?? []}
          value={filters.materialGroup ?? ""}
          canName={canManageMasterData}
          onChange={(value) => patch({ materialGroup: value })}
          onNamed={reload}
        />
      </section>

      <section className="lic-mm__list">
        {loading ? (
          <Loader size={24} message="Loading materials..." />
        ) : error ? (
          <EmptyState
            variant="error"
            title="Couldn't load the materials"
            description={error}
            action={<button type="button" className="lic-btn lic-btn--ghost" onClick={reload}>Try again</button>}
          />
        ) : materials.length === 0 ? (
          <EmptyState title={page > 0 ? "No more materials" : "No materials found"} />
        ) : (
          <SilaMaterialList
            materials={materials}
            view={view}
            canManage={canManage}
            canManageMasterData={canManageMasterData}
            onPrice={setPricing}
            onEdit={setEditing}
            onLocations={setLocating}
          />
        )}

        {!error && (page > 0 || materials.length > 0) && (
          <div className="lic-pager lic-mm-pager" data-testid="material-pager">
            <span>
              {from.toLocaleString()}–{to.toLocaleString()}
              {total !== null && <> of <strong>{total.toLocaleString()}</strong></>} materials
            </span>
            <div className="lic-mm-pager__controls">
              <label className="lic-mm-select lic-mm-select--inline" htmlFor="sinv-mat-page-size">
                <span>Rows</span>
                <select id="sinv-mat-page-size" value={pageSize} onChange={(event) => changePageSize(Number(event.target.value))}>
                  {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
                </select>
              </label>
              <button type="button" className="lic-icon-btn" aria-label="First page" title="First page" disabled={page === 0 || loading} onClick={() => goToPage(0)}>
                <ChevronsLeft size={15} aria-hidden />
              </button>
              <button type="button" className="lic-icon-btn" aria-label="Previous page" title="Previous page" disabled={page === 0 || loading} onClick={() => goToPage(page - 1)}>
                <ChevronLeft size={15} aria-hidden />
              </button>
              <form
                className="lic-mm-pager__jump"
                onSubmit={(event) => {
                  event.preventDefault();
                  const target = Number(pageDraft);
                  if (Number.isFinite(target)) goToPage(Math.floor(target) - 1);
                }}
              >
                <input
                  aria-label="Page number"
                  inputMode="numeric"
                  value={pageDraft}
                  onChange={(event) => setPageDraft(event.target.value.replace(/\D/g, ""))}
                />
                <span>{pageCount !== null ? `of ${pageCount.toLocaleString()}` : ""}</span>
              </form>
              <button type="button" className="lic-icon-btn" aria-label="Next page" title="Next page" disabled={!hasNext || loading} onClick={() => goToPage(page + 1)}>
                <ChevronRight size={15} aria-hidden />
              </button>
              <button
                type="button"
                className="lic-icon-btn"
                aria-label="Last page"
                title="Last page"
                disabled={pageCount === null || !hasNext || loading}
                onClick={() => goToPage((pageCount ?? 1) - 1)}
              >
                <ChevronsRight size={15} aria-hidden />
              </button>
            </div>
          </div>
        )}
      </section>

      {canManageMasterData && <SilaMaterialErpPullPanel onPulled={reload} />}

      {locating && <SilaMaterialLocationsDialog material={locating} onClose={closeLocations} onSaved={afterLocations} />}
      {editing && <SilaMaterialDialog material={editing} onClose={closeDialog} onSaved={afterSave} />}
      {pricing && (
        <SilaMaterialPricePanel
          material={pricing}
          canRequest={canManageMasterData}
          onClose={closePricing}
          onSubmitted={afterPriceSubmit}
        />
      )}
    </div>
  );
};

export default SilaMaterialInventory;
