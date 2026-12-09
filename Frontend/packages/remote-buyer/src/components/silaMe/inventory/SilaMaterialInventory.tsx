import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Filter, LayoutGrid, List, Rows3, Search } from "lucide-react";
import { EmptyState } from "@vosox/shared-ui";
import {
  getMaterialCount,
  getMaterialFacets,
  getMaterialsPage,
  lookupMaterialField,
  type SilaMaterial,
  type SilaMaterialFacetValue,
} from "../../../api/silaMe/silaInventoryApi";
import SilaMaterialDialog from "./SilaMaterialDialog";
import SilaMaterialLocationsDialog from "./SilaMaterialLocationsDialog";
import GroupNamingDialog from "./SilaMaterialGroupFilter";
import SilaFlexiFilter from "../flexiFilter/SilaFlexiFilter";
import FlexiAppliedBar from "../flexiFilter/FlexiAppliedBar";
import { clearFlexiLookupCache, type FlexiLookupLoader } from "../flexiFilter/FlexiMultiSelect";
import { useFlexiPreferences } from "../flexiFilter/useFlexiPreferences";
import { activeFieldCount, compactValues, type FlexiValues, type FlexiView } from "../flexiFilter/flexiFilterTypes";
import {
  MATERIAL_BUILT_IN_VIEWS,
  MATERIAL_FLEXI_FIELDS,
  MATERIAL_QUICK_FILTERS,
  hasMaterialFilters,
  isLookupField,
  isQuickFilterOn,
  parseMaterialSmartFilter,
  toLookupOption,
  toMaterialFilters,
  toggleQuickFilter,
} from "./materialFlexiSchema";
import SilaMaterialList, { type MaterialView } from "./SilaMaterialList";
import SilaMaterialDetailPanel from "../materials/SilaMaterialDetailPanel";
import SilaMaterialPricePanel from "../materials/SilaMaterialPricePanel";
import SilaMaterialExcelPanel from "../materials/SilaMaterialExcelPanel";
import SilaMaterialErpPullPanel from "../materials/SilaMaterialErpPullPanel";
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
const PREFS_SCOPE = "material-flexi-filter";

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

/**
 * Item Master materials on the command center look. Built for large catalogs: every filter, the total and the
 * paging run on the server, so a 20,000+ material master loads one page at a time in the view the user prefers.
 */
const SilaMaterialInventory: React.FC<SilaMaterialInventoryProps> = ({ canManage, canManageMasterData = false }) => {
  const [search, setSearch] = useState("");
  const [flexi, setFlexi] = useState<FlexiValues>({});
  const [panelOpen, setPanelOpen] = useState(false);
  const [activeViewId, setActiveViewId] = useState<string | null>(null);
  const [view, setView] = useState<MaterialView>(() => readStored<MaterialView>(VIEW_KEY, VIEW_IDS, "table"));
  const [pageSize, setPageSize] = useState(() => readStored(SIZE_KEY, PAGE_SIZES, 25));
  const [page, setPage] = useState(0);
  const [pricing, setPricing] = useState<SilaMaterial | null>(null);
  const [materials, setMaterials] = useState<SilaMaterial[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState<SilaMaterial | null>(null);
  const [detailMaterial, setDetailMaterial] = useState<SilaMaterial | null>(null);
  const [locating, setLocating] = useState<SilaMaterial | null>(null);
  const [pageDraft, setPageDraft] = useState("1");
  const [namingGroups, setNamingGroups] = useState<SilaMaterialFacetValue[] | null>(null);
  const { prefs, loaded: prefsLoaded, update: updatePrefs } = useFlexiPreferences(PREFS_SCOPE, MATERIAL_FLEXI_FIELDS);

  const filters = useMemo(() => toMaterialFilters(flexi, search), [flexi, search]);
  const pageCount = total === null ? null : Math.max(1, Math.ceil(total / pageSize));
  const filtersKey = JSON.stringify(filters);
  const inventoryOnly = !!flexi.inventoryOnly?.flag;
  const flexiCount = useMemo(() => activeFieldCount(MATERIAL_FLEXI_FIELDS, flexi) - (inventoryOnly ? 1 : 0), [flexi, inventoryOnly]);
  const hasFilters = hasMaterialFilters(filters);

  const applyFlexi = useCallback((values: FlexiValues) => {
    setFlexi(compactValues(MATERIAL_FLEXI_FIELDS, values));
    setPage(0);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const next = await getMaterialCount(filters, controller.signal);
        if (!controller.signal.aborted) setTotal(next);
      } catch {
        if (!controller.signal.aborted) setTotal(null);
      }
    }, 300);
    return () => {
      controller.abort();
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

  useEffect(() => {
    clearFlexiLookupCache();
  }, []);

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

  const clearAll = () => {
    setFlexi({});
    setSearch("");
    setActiveViewId(null);
    setPage(0);
  };

  const selectView = useCallback(
    (picked: FlexiView) => {
      setFlexi(compactValues(MATERIAL_FLEXI_FIELDS, picked.values));
      setPage(0);
      const mode = picked.extra?.view;
      if (typeof mode === "string" && (VIEW_IDS as readonly string[]).includes(mode)) changeView(mode as MaterialView);
      if (picked.layout) updatePrefs({ ...prefs, layout: picked.layout });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prefs, updatePrefs],
  );

  const defaultApplied = useRef(false);
  useEffect(() => {
    if (!prefsLoaded || defaultApplied.current) return;
    defaultApplied.current = true;
    const preferred = prefs.views.find((entry) => entry.id === prefs.defaultViewId);
    if (preferred) {
      setActiveViewId(preferred.id);
      selectView(preferred);
    }
  }, [prefsLoaded, prefs, selectView]);

  const loaders = useMemo(() => {
    const map: Record<string, FlexiLookupLoader> = {};
    for (const def of MATERIAL_FLEXI_FIELDS) {
      if (!isLookupField(def.id)) continue;
      const field = def.id;
      map[def.id] = async (text, index, limit, signal) => {
        const page = await lookupMaterialField(field, text, index, limit, signal);
        return { items: page.items.map(toLookupOption), total: page.total };
      };
    }
    return map;
  }, []);
  const loadLookup = useCallback((fieldId: string) => loaders[fieldId], [loaders]);

  const countMatches = useCallback(
    (values: FlexiValues, signal: AbortSignal) => getMaterialCount(toMaterialFilters(values, search), signal),
    [search],
  );

  const smartFilter = useCallback(
    (text: string) => parseMaterialSmartFilter(text, async (field, query) => (await lookupMaterialField(field, query, 0, 20)).items),
    [],
  );

  const openNaming = async () => {
    try {
      setNamingGroups((await getMaterialFacets({})).groups);
    } catch {
      setNamingGroups([]);
    }
  };

  const toggleQuick = (id: string) => {
    const quick = MATERIAL_QUICK_FILTERS.find((entry) => entry.id === id);
    if (!quick) return;
    applyFlexi(toggleQuickFilter(quick, flexi));
    setActiveViewId(null);
  };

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
            filters={filters}
            hasFilters={hasFilters}
            onImported={reload}
          />
        </div>
      </header>

      <section className="lic-omni lic-card lic-dash__control lic-mm-toolbar" aria-label="Search and filters">
        <div className="lic-omni__bar">
          <Search size={18} aria-hidden />
          <input
            id="sinv-mat-search"
            type="search"
            placeholder="Search code, description, group, category, type or barcode"
            aria-label="Search materials"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
          />
        </div>
        <div className="lic-lens lic-mm-scope" role="group" aria-label="Material scope">
          {([[false, "All Materials"], [true, "Inventory Items"]] as const).map(([value, label]) => (
            <button
              key={label}
              type="button"
              className={inventoryOnly === value ? "is-on" : ""}
              aria-pressed={inventoryOnly === value}
              onClick={() => {
                const next = { ...flexi };
                if (value) next.inventoryOnly = { flag: true };
                else delete next.inventoryOnly;
                applyFlexi(next);
                setActiveViewId(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="lic-mm-right">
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
          <button
            type="button"
            className={`lic-mm-flexibtn${panelOpen ? " is-open" : ""}${flexiCount > 0 ? " has-filters" : ""}`}
            aria-expanded={panelOpen}
            aria-controls="material-flexi-filter"
            onClick={() => setPanelOpen((current) => !current)}
          >
            <Filter size={15} aria-hidden />
            <span>Flexi Filter{flexiCount > 0 ? ` (${flexiCount})` : ""}</span>
            <ChevronDown size={14} aria-hidden className="lic-mm-flexibtn__chev" />
          </button>
        </div>
      </section>

      <SilaFlexiFilter
        id="material-flexi-filter"
        fields={MATERIAL_FLEXI_FIELDS}
        applied={flexi}
        onApply={applyFlexi}
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        loadLookup={loadLookup}
        countMatches={countMatches}
        prefs={prefs}
        onPrefsChange={updatePrefs}
        builtInViews={MATERIAL_BUILT_IN_VIEWS}
        activeViewId={activeViewId}
        onActiveView={setActiveViewId}
        onSelectView={selectView}
        captureExtra={() => ({ view })}
        smartFilter={smartFilter}
        fieldActions={canManageMasterData ? {
          materialGroup: <button type="button" onClick={() => void openNaming()}>Name groups</button>,
        } : undefined}
      />

      <div className="lic-mm-quick" role="group" aria-label="Quick filters">
        {MATERIAL_QUICK_FILTERS.map((quick) => (
          <button
            key={quick.id}
            type="button"
            className={isQuickFilterOn(quick, flexi) ? "is-on" : ""}
            aria-pressed={isQuickFilterOn(quick, flexi)}
            onClick={() => toggleQuick(quick.id)}
          >
            {quick.label}
          </button>
        ))}
      </div>

      <FlexiAppliedBar
        defs={MATERIAL_FLEXI_FIELDS}
        values={flexi}
        onChange={(values) => {
          applyFlexi(values);
          setActiveViewId(null);
        }}
        onClearAll={clearAll}
      />

      <section className="lic-mm__list">
        {loading ? (
          <div className="lic-mm-skeleton" role="status" aria-label="Loading materials">
            {Array.from({ length: 8 }, (_, row) => <span key={row} aria-hidden />)}
          </div>
        ) : error ? (
          <EmptyState
            variant="error"
            title="Couldn't load the materials"
            description={error}
            action={<button type="button" className="lic-btn lic-btn--ghost" onClick={reload}>Try again</button>}
          />
        ) : materials.length === 0 ? (
          <EmptyState
            title={page > 0 ? "No more materials" : hasFilters ? "No materials match the selected filters." : "No materials found"}
            action={hasFilters && page === 0 ? (
              <div className="lic-mm-empty-actions">
                <button type="button" className="lic-btn lic-btn--ghost" onClick={clearAll}>Clear Filters</button>
                <button type="button" className="lic-btn lic-btn--ghost" onClick={() => setPanelOpen(true)}>Modify Filters</button>
              </div>
            ) : undefined}
          />
        ) : (
          <SilaMaterialList
            materials={materials}
            view={view}
            canManage={canManage}
            canManageMasterData={canManageMasterData}
            onPrice={setPricing}
            onDisplay={(material) => setDetailMaterial(material)}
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

      {namingGroups && (
        <GroupNamingDialog
          groups={namingGroups}
          onClose={() => setNamingGroups(null)}
          onSaved={() => {
            setNamingGroups(null);
            clearFlexiLookupCache();
            reload();
          }}
        />
      )}
      {locating && <SilaMaterialLocationsDialog material={locating} onClose={closeLocations} onSaved={afterLocations} />}
      {editing && <SilaMaterialDialog material={editing} onClose={closeDialog} onSaved={afterSave} />}
      {detailMaterial && (
        <SilaMaterialDetailPanel
          materialId={detailMaterial.id}
          seed={detailMaterial}
          initialTab="inventory"
          canEditInventory={canManage}
          onClose={() => setDetailMaterial(null)}
        />
      )}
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
