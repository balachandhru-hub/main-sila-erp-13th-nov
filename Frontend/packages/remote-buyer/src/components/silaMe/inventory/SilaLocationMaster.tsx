import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  FileDown,
  LayoutGrid,
  MapPin,
  Pencil,
  Plus,
  Power,
  Rows3,
  Search,
  Store,
  UploadCloud,
  Users,
  Warehouse,
  Workflow,
  X,
} from "lucide-react";
import { EmptyState, Loader, Modal, toastService } from "@vosox/shared-ui";
import { getOutlets, type Outlet } from "../../../api/outletApi";
import { getProperties, type Property } from "../../../api/propertyApi";
import {
  deactivateLocation,
  getLocationConfigurations,
  getLocations,
  silaLabel,
  type SilaLocation,
  type SilaLocationConfiguration,
} from "../../../api/silaMe/silaInventoryApi";
import { downloadLocationExcel } from "../../../api/silaMe/silaInventoryControlApi";
import {
  getLocationTypes,
  getLocationUsersByIds,
  getPlants,
  type SilaLocationTypeTemplate,
  type SilaPlant,
} from "../../../api/silaMe/silaOrganizationApi";
import SilaLocationDetail from "./SilaLocationDetail";
import SilaOrganizationTree from "./SilaOrganizationTree";
import SilaPropertyDetail from "./SilaPropertyDetail";
import {
  buildOrganizationTree,
  distinctValues,
  matchesLocationFilters,
  locationTypeKey,
} from "./silaOrganizationTree";
import SilaLocationImportDialog from "./SilaLocationImportDialog";
import { CAP, CAPABILITY_LABELS, type LocationTabId } from "./silaLocationTabs";
import { orderLocationsByHierarchy, readinessLabel, readinessTone } from "./silaLocationFormat";
import "../silaMeTheme.css";
import "./SilaInventory.css";
import "./SilaInventoryCommandCenter.css";

interface SilaLocationMasterProps {
  /** Create, edit, assign users, stocking levels, deactivate. */
  canManage: boolean;
}

type LocationView = "table" | "hierarchy" | "org" | "cards";
type StatusFilter = "ACTIVE" | "INACTIVE" | "ALL";
type ReadinessFilter = "" | "READY" | "ATTENTION" | "NOT_READY";

const PAGE_SIZES = [25, 50, 100, 200];
const VIEW_IDS: readonly LocationView[] = ["table", "hierarchy", "org", "cards"];
const VIEW_KEY = "sila.locationMaster.view";
const SIZE_KEY = "sila.locationMaster.pageSize";

const VIEWS: Array<{ id: LocationView; label: string; icon: React.ReactNode }> = [
  { id: "table", label: "Table", icon: <Rows3 size={15} aria-hidden /> },
  { id: "hierarchy", label: "Hierarchy", icon: <Workflow size={15} aria-hidden /> },
  { id: "org", label: "Organization", icon: <Building2 size={15} aria-hidden /> },
  { id: "cards", label: "Cards", icon: <LayoutGrid size={15} aria-hidden /> },
];

const READINESS_CHIPS: Array<[ReadinessFilter, string]> = [
  ["", "All"],
  ["READY", "Ready"],
  ["ATTENTION", "Needs attention"],
  ["NOT_READY", "Not ready"],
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

type Dialog =
  | { kind: "import" }
  | { kind: "deactivate"; location: SilaLocation };

type Editing = { location: SilaLocation | null; tab: LocationTabId; propertyId?: string } | null;
type EditingProperty = { property: Property | null; tab: "general" | "sublocations" } | null;

const typeIcon = (type: string) =>
  type === "STORE" ? <Warehouse size={15} aria-hidden /> : type === "VENUE" ? <Building2 size={15} aria-hidden /> : <Store size={15} aria-hidden />;

const SHOWN_CAPABILITIES = [CAP.INVENTORY, CAP.RECEIVING, CAP.PROCUREMENT, CAP.GOODS_ISSUE, CAP.STOCK_TRANSFER, CAP.POS, CAP.RECIPE, CAP.PRODUCTION];

interface RowProps {
  location: SilaLocation;
  configuration?: SilaLocationConfiguration;
  canManage: boolean;
  onOpen: (location: SilaLocation, tab?: LocationTabId) => void;
  onDeactivate: (location: SilaLocation) => void;
}

const CapabilityChips: React.FC<{ configuration?: SilaLocationConfiguration; location: SilaLocation }> = ({ configuration, location }) => {
  if (location.locationType === "VENUE") return <small className="lic-mm-muted">Groups locations</small>;
  if (!configuration) return <small className="lic-mm-muted">—</small>;
  const enabled = configuration.capabilities.filter((row) => row.enabled && SHOWN_CAPABILITIES.includes(row.key as never));
  if (enabled.length === 0) return <small className="lic-mm-muted">None enabled</small>;
  return (
    <span className="lic-lm-chips">
      {enabled.slice(0, 4).map((row) => <span key={row.key} className="lic-lm-chip">{CAPABILITY_LABELS[row.key]?.label ?? row.key}</span>)}
      {enabled.length > 4 && <span className="lic-lm-chip lic-lm-chip--more" title={enabled.slice(4).map((row) => CAPABILITY_LABELS[row.key]?.label ?? row.key).join(", ")}>+{enabled.length - 4}</span>}
    </span>
  );
};

const ReadinessPill: React.FC<{ configuration?: SilaLocationConfiguration }> = ({ configuration }) => {
  if (!configuration) return <small className="lic-mm-muted">—</small>;
  const { readiness } = configuration;
  const failed = readiness.checks.filter((check) => !check.passed).map((check) => check.message);
  return (
    <span className={`lic-pill lic-pill--${readinessTone(readiness.status)}`} title={failed.length > 0 ? failed.join("\n") : "Every configuration check passes"}>
      {readinessLabel(readiness.status)}
    </span>
  );
};

const StatusPill: React.FC<{ location: SilaLocation }> = ({ location }) => (
  <span className={`lic-pill lic-pill--${location.status === "INACTIVE" ? "amber" : "green"}`}>{location.status === "INACTIVE" ? "Inactive" : "Active"}</span>
);

const RowActions: React.FC<RowProps> = ({ location, canManage, onOpen, onDeactivate }) => {
  const inactive = location.status === "INACTIVE";
  const stocked = location.locationType !== "VENUE";
  return (
    <span className="lic-mm-actions">
      <button type="button" className="lic-icon-btn" title={canManage && !inactive ? "Open and edit" : "Open"} aria-label={`Open ${location.locationName}`} onClick={() => onOpen(location)}>
        <Pencil size={15} aria-hidden />
      </button>
      {stocked ? (
        <button type="button" className="lic-icon-btn" title="Product stock levels" aria-label={`Stock levels of ${location.locationName}`} onClick={() => onOpen(location, "stockLevels")}>
          <Warehouse size={15} aria-hidden />
        </button>
      ) : (
        <span className="lic-icon-btn lic-icon-btn--ghost" aria-hidden />
      )}
      <button type="button" className="lic-icon-btn" title="User access" aria-label={`Users of ${location.locationName}`} onClick={() => onOpen(location, "access")}>
        <Users size={15} aria-hidden />
      </button>
      {canManage && !inactive ? (
        <button type="button" className="lic-icon-btn" title="Deactivate" aria-label={`Deactivate ${location.locationName}`} onClick={() => onDeactivate(location)}>
          <Power size={15} aria-hidden />
        </button>
      ) : (
        <span className="lic-icon-btn lic-icon-btn--ghost" aria-hidden />
      )}
    </span>
  );
};

const NameCell: React.FC<{ location: SilaLocation; depth?: number }> = ({ location, depth = 0 }) => (
  <span className="lic-ledger__item" style={depth > 0 ? { paddingLeft: depth * 22 } : undefined}>
    <span className="lic-class-ico">{typeIcon(location.locationType)}</span>
    <span>
      <strong>{location.locationName}</strong>
      <small className="lic-mono">
        {location.locationCode}
        {location.shortName ? ` · ${location.shortName}` : ""}
      </small>
    </span>
  </span>
);

const ClassCell: React.FC<{ location: SilaLocation; typeName: (location: SilaLocation) => string }> = ({ location, typeName }) => (
  <span className="lic-mm-class">
    <span>{typeName(location)}</span>
    <small className="lic-mm-muted">
      {location.locationType === "OUTLET" && location.outletName
        ? location.outletName
        : location.locationCategory || (location.locationType === "STORE" && location.storeCategory ? silaLabel(location.storeCategory) : "—")}
    </small>
  </span>
);

interface ListProps {
  typeName: (location: SilaLocation) => string;
  managerName: (location: SilaLocation) => string;
  rows: Array<{ location: SilaLocation; depth: number }>;
  configurations: Map<string, SilaLocationConfiguration>;
  canManage: boolean;
  onOpen: (location: SilaLocation, tab?: LocationTabId) => void;
  onDeactivate: (location: SilaLocation) => void;
}

const TableView: React.FC<ListProps> = ({ rows, configurations, canManage, onOpen, onDeactivate, typeName, managerName }) => (
  <div className="lic-ledger lic-mm__ledger" data-testid="location-table">
    <table>
      <thead>
        <tr>
          <th scope="col">Location code / name</th>
          <th scope="col">Type</th>
          <th scope="col">Category</th>
          <th scope="col">Business unit</th>
          <th scope="col">Company code</th>
          <th scope="col">Plant</th>
          <th scope="col">Parent property</th>
          <th scope="col">Storage location</th>
          <th scope="col">Location manager</th>
          <th scope="col">Capabilities</th>
          <th scope="col">Readiness</th>
          <th scope="col" className="is-num">Users</th>
          <th scope="col">Status</th>
          <th scope="col" className="is-num lic-mm-col-actions">Actions</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ location, depth }) => {
          const configuration = configurations.get(location.id);
          return (
            <tr key={location.id}>
              <td><NameCell location={location} depth={depth} /></td>
              <td><ClassCell location={location} typeName={typeName} /></td>
              <td>{location.locationCategory || "—"}</td>
              <td>{location.businessUnit || "—"}</td>
              <td>{location.companyCode || "—"}</td>
              <td>{location.plantCode || "—"}</td>
              <td>
                {location.propertyName || "—"}
                {location.parentLocationName && <small className="lic-mm-muted"> in {location.parentLocationName}</small>}
              </td>
              <td className="lic-mono">{location.storageLocationCode || "—"}</td>
              <td>{managerName(location) || "—"}</td>
              <td><CapabilityChips configuration={configuration} location={location} /></td>
              <td><ReadinessPill configuration={configuration} /></td>
              <td className="is-num">{location.userCount ?? 0}</td>
              <td><StatusPill location={location} /></td>
              <td className="is-num lic-mm-col-actions">
                <RowActions location={location} configuration={configuration} canManage={canManage} onOpen={onOpen} onDeactivate={onDeactivate} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

const CardsView: React.FC<ListProps> = ({ rows, configurations, canManage, onOpen, onDeactivate, typeName }) => (
  <div className="lic-mm-grid" data-testid="location-cards">
    {rows.map(({ location }) => {
      const configuration = configurations.get(location.id);
      return (
        <article key={location.id} className="lic-card lic-mm-card">
          <header className="lic-mm-card__head">
            <NameCell location={location} />
            <StatusPill location={location} />
          </header>
          <div className="lic-mm-card__row">
            <ClassCell location={location} typeName={typeName} />
            <ReadinessPill configuration={configuration} />
          </div>
          <small className="lic-mm-muted">
            <MapPin size={12} aria-hidden /> {location.propertyName || "—"}
            {location.parentLocationName ? ` · in ${location.parentLocationName}` : ""}
          </small>
          <CapabilityChips configuration={configuration} location={location} />
          <footer className="lic-mm-card__foot">
            <small className="lic-mm-muted">{location.userCount ?? 0} users</small>
            <RowActions location={location} configuration={configuration} canManage={canManage} onOpen={onOpen} onDeactivate={onDeactivate} />
          </footer>
        </article>
      );
    })}
  </div>
);

/**
 * Location Master on the Material Master look: omni search, facet filters, readiness chips, table / hierarchy / cards,
 * and a full-page detail with the configuration tabs. Locations of one organization are few enough to load at once;
 * filtering and paging run in the browser.
 */
const SilaLocationMaster: React.FC<SilaLocationMasterProps> = ({ canManage }) => {
  const [locations, setLocations] = useState<SilaLocation[]>([]);
  const [configurations, setConfigurations] = useState<Map<string, SilaLocationConfiguration>>(new Map());
  const [properties, setProperties] = useState<Property[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [plants, setPlants] = useState<SilaPlant[]>([]);
  const [templates, setTemplates] = useState<SilaLocationTypeTemplate[]>([]);
  const [managers, setManagers] = useState<Map<string, string>>(new Map());
  const [companyFilter, setCompanyFilter] = useState("");
  const [plantFilter, setPlantFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
  const [managerFilter, setManagerFilter] = useState("");
  const [capabilityFilter, setCapabilityFilter] = useState("");
  const [editingProperty, setEditingProperty] = useState<EditingProperty>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [propertyFilter, setPropertyFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ACTIVE");
  const [readinessFilter, setReadinessFilter] = useState<ReadinessFilter>("");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<LocationView>(() => readStored<LocationView>(VIEW_KEY, VIEW_IDS, "table"));
  const [pageSize, setPageSize] = useState(() => readStored(SIZE_KEY, PAGE_SIZES, 50));
  const [page, setPage] = useState(0);
  const [pageDraft, setPageDraft] = useState("1");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [deactivating, setDeactivating] = useState(false);
  const [downloading, setDownloading] = useState<"template" | "export" | null>(null);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError(null);
    try {
      const [locationRows, propertyRows, outletRows, configurationRows, plantRows, templateRows] = await Promise.all([
        getLocations(statusFilter),
        getProperties().catch(() => [] as Property[]),
        canManage ? getOutlets().catch(() => [] as Outlet[]) : Promise.resolve<Outlet[]>([]),
        getLocationConfigurations(statusFilter).catch(() => [] as SilaLocationConfiguration[]),
        getPlants().catch(() => [] as SilaPlant[]),
        getLocationTypes().catch(() => [] as SilaLocationTypeTemplate[]),
      ]);
      setPlants(plantRows);
      setTemplates(templateRows);
      const managerIds = Array.from(new Set(locationRows.map((row) => row.managerUserId).filter((id): id is string => !!id)));
      getLocationUsersByIds(managerIds)
        .then((users) => setManagers(new Map(users.map((user) => [user.userId, user.name || user.userName]))))
        .catch(() => undefined);
      setLocations(locationRows);
      setProperties(propertyRows);
      setOutlets(outletRows);
      setConfigurations(new Map(configurationRows.map((row) => [row.locationId, row])));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load the locations.");
    } finally {
      setLoading(false);
    }
  }, [canManage, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const download = async (kind: "template" | "export") => {
    setDownloading(kind);
    try {
      await downloadLocationExcel(kind);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not download the file.");
    } finally {
      setDownloading(null);
    }
  };

  const propertyOptions = useMemo(() => {
    const names = new Map<string, string>();
    locations.forEach((location) => names.set(location.propertyId, location.propertyName || "—"));
    return Array.from(names.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [locations]);

  const term = search.trim().toLowerCase();
  const typeName = useCallback(
    (location: SilaLocation) => templates.find((row) => row.code === location.locationTypeCode)?.name ?? (location.locationType === "VENUE" ? "Venue" : silaLabel(location.locationType)),
    [templates],
  );
  const managerName = useCallback(
    (location: SilaLocation) => (location.managerUserId ? managers.get(location.managerUserId) : undefined) ?? location.locationManager ?? "",
    [managers],
  );
  const visible = useMemo(() => {
    const filters = {
      companyCode: companyFilter, plantCode: plantFilter, propertyId: propertyFilter, typeCode: typeFilter, category: categoryFilter,
      businessUnit: unitFilter, managerUserId: managerFilter, capability: capabilityFilter, term: search, readiness: readinessFilter,
    };
    const filtered = locations.filter((location) => {
      const configuration = configurations.get(location.id);
      const enabled = configuration ? new Set(configuration.capabilities.filter((row) => row.enabled).map((row) => row.key)) : undefined;
      return matchesLocationFilters(location, filters, enabled, configuration?.readiness.status, managerName(location));
    });
    return view === "hierarchy"
      ? orderLocationsByHierarchy(filtered)
      : [...filtered].sort((a, b) => a.locationName.localeCompare(b.locationName)).map((location) => ({ location, depth: 0 }));
  }, [locations, propertyFilter, typeFilter, readinessFilter, search, configurations, view, companyFilter, plantFilter, categoryFilter, unitFilter, managerFilter, capabilityFilter, managerName]);

  const visibleIds = useMemo(() => new Set(visible.map((row) => row.location.id)), [visible]);
  const tree = useMemo(() => buildOrganizationTree(plants, properties, locations), [plants, properties, locations]);
  const companyOptions = useMemo(() => distinctValues(locations.map((row) => row.companyCode)), [locations]);
  const plantOptions = useMemo(() => distinctValues(locations.filter((row) => !companyFilter || row.companyCode === companyFilter).map((row) => row.plantCode)), [locations, companyFilter]);
  const categoryOptions = useMemo(() => distinctValues(locations.map((row) => row.locationCategory)), [locations]);
  const unitOptions = useMemo(() => distinctValues(locations.map((row) => row.businessUnit)), [locations]);
  const managerOptions = useMemo(() => {
    const names = new Map<string, string>();
    locations.forEach((row) => { if (row.managerUserId) names.set(row.managerUserId, managers.get(row.managerUserId) ?? row.locationManager ?? row.managerUserId); });
    return Array.from(names.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [locations, managers]);
  const typeOptions = useMemo(() => {
    const labels = new Map<string, string>();
    locations.forEach((row) => labels.set(locationTypeKey(row), typeName(row)));
    return Array.from(labels.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [locations, typeName]);

  const filtersKey = `${propertyFilter}|${typeFilter}|${readinessFilter}|${term}|${statusFilter}|${view}|${companyFilter}|${plantFilter}|${categoryFilter}|${unitFilter}|${managerFilter}|${capabilityFilter}`;
  useEffect(() => setPage(0), [filtersKey]);

  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const rows = visible.slice(safePage * pageSize, safePage * pageSize + pageSize);
  useEffect(() => setPageDraft(String(safePage + 1)), [safePage]);
  const goToPage = (target: number) => setPage(Math.min(Math.max(0, target), pageCount - 1));

  const hasFilters = !!(propertyFilter || typeFilter || readinessFilter || search || statusFilter !== "ACTIVE" || companyFilter || plantFilter || categoryFilter || unitFilter || managerFilter || capabilityFilter);

  const open = useCallback((location: SilaLocation | null, tab: LocationTabId = "general", propertyId?: string) => setEditing({ location, tab, propertyId }), []);

  const handleDeactivate = async (location: SilaLocation) => {
    setDeactivating(true);
    try {
      await deactivateLocation(location.id);
      toastService.success(`${location.locationName} deactivated.`);
      setDialog(null);
      load(true);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not deactivate the location.");
    } finally {
      setDeactivating(false);
    }
  };

  const changeView = (next: LocationView) => {
    setView(next);
    store(VIEW_KEY, next);
  };

  const changePageSize = (next: number) => {
    setPageSize(next);
    store(SIZE_KEY, next);
    setPage(0);
  };

  if (editingProperty) {
    const currentProperty = editingProperty.property ? properties.find((row) => row.id === editingProperty.property?.id) ?? editingProperty.property : null;
    return (
      <SilaPropertyDetail
        key={editingProperty.property?.id ?? "new-property"}
        property={currentProperty}
        properties={properties}
        locations={locations}
        canManage={canManage}
        initialTab={editingProperty.tab}
        onBack={() => setEditingProperty(null)}
        onChanged={() => load(true)}
        onCreateSublocation={(property) => { setEditingProperty(null); open(null, "general", property.id); }}
        onOpenLocation={(location) => { setEditingProperty(null); open(location); }}
      />
    );
  }

  if (editing) {
    // The saved location is looked up again after a save so the page shows what the server holds.
    const current = editing.location ? locations.find((row) => row.id === editing.location?.id) ?? editing.location : null;
    return (
      <SilaLocationDetail
        key={editing.location?.id ?? "new"}
        location={current}
        configuration={current ? configurations.get(current.id) ?? null : null}
        properties={properties}
        outlets={outlets}
        locations={locations}
        canManage={canManage && current?.status !== "INACTIVE"}
        initialTab={editing.tab}
        defaultPropertyId={editing.propertyId}
        onBack={() => setEditing(null)}
        onSaved={() => {
          if (!editing.location) setEditing(null);
          load(true);
        }}
      />
    );
  }

  const listProps: ListProps = { typeName, managerName, rows, configurations, canManage, onOpen: open, onDeactivate: (location) => setDialog({ kind: "deactivate", location }) };

  return (
    <div className="sila-me sinv-page lic-page lic-mm lic-lm" data-testid="location-master">
      <header className="lic-header">
        <div className="lic-brand">
          <span className="lic-logo" aria-hidden>S</span>
          <div>
            <p className="lic-eyebrow">Inventory</p>
            <h1>Location Master</h1>
          </div>
        </div>
        <div className="lic-header__right lic-lm-header-actions">
          {canManage && (
            <>
              <button type="button" className="lic-btn lic-btn--ghost" disabled={downloading !== null} onClick={() => download("template")}>
                <FileDown size={15} aria-hidden /> {downloading === "template" ? "Downloading..." : "Template"}
              </button>
              <button type="button" className="lic-btn lic-btn--ghost" disabled={downloading !== null} onClick={() => download("export")}>
                <Download size={15} aria-hidden /> {downloading === "export" ? "Exporting..." : "Export"}
              </button>
              <button type="button" className="lic-btn lic-btn--ghost" onClick={() => setDialog({ kind: "import" })}>
                <UploadCloud size={15} aria-hidden /> Import
              </button>
              <button type="button" className="lic-btn lic-btn--ghost" onClick={() => setEditingProperty({ property: null, tab: "general" })}>
                <Building2 size={15} aria-hidden /> New property
              </button>
              <button type="button" className="lic-btn lic-btn--primary" onClick={() => open(null)}>
                <Plus size={15} aria-hidden /> New location
              </button>
            </>
          )}
        </div>
      </header>

      <section className="lic-omni lic-card lic-dash__control" aria-label="Search and filters">
        <div className="lic-omni__bar">
          <Search size={18} aria-hidden />
          <input
            id="sinv-loc-search"
            type="search"
            placeholder="Search code, name, storage location, property or parent"
            aria-label="Search locations"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="lic-lens" role="group" aria-label="Location status">
          {([["ACTIVE", "Active"], ["INACTIVE", "Inactive"], ["ALL", "All"]] as const).map(([value, label]) => (
            <button key={value} type="button" className={statusFilter === value ? "is-on" : ""} aria-pressed={statusFilter === value} onClick={() => setStatusFilter(value)}>
              {label}
            </button>
          ))}
        </div>
        <div className="lic-lens lic-mm-views" role="group" aria-label="View">
          {VIEWS.map((option) => (
            <button key={option.id} type="button" className={view === option.id ? "is-on" : ""} aria-pressed={view === option.id} title={`${option.label} view`} onClick={() => changeView(option.id)}>
              {option.icon}
              <span>{option.label}</span>
            </button>
          ))}
        </div>

        <div className="lic-mm-filterline">
          <div className="lic-mm-facets">
            <label className="lic-mm-select" htmlFor="sinv-loc-company">
              <span>Company code</span>
              <select id="sinv-loc-company" value={companyFilter} onChange={(event) => { setCompanyFilter(event.target.value); setPlantFilter(""); }}>
                <option value="">All</option>
                {companyOptions.map((code) => <option key={code} value={code}>{code}</option>)}
              </select>
            </label>
            <label className="lic-mm-select" htmlFor="sinv-loc-plant">
              <span>Plant</span>
              <select id="sinv-loc-plant" value={plantFilter} onChange={(event) => setPlantFilter(event.target.value)}>
                <option value="">All</option>
                {plantOptions.map((code) => <option key={code} value={code}>{code}</option>)}
              </select>
            </label>
            <label className="lic-mm-select" htmlFor="sinv-loc-property">
              <span>Property</span>
              <select id="sinv-loc-property" value={propertyFilter} onChange={(event) => setPropertyFilter(event.target.value)}>
                <option value="">All</option>
                {propertyOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            <label className="lic-mm-select" htmlFor="sinv-loc-type">
              <span>Location type</span>
              <select id="sinv-loc-type" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
                <option value="">All</option>
                {typeOptions.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </select>
            </label>
            <label className="lic-mm-select" htmlFor="sinv-loc-category">
              <span>Category</span>
              <select id="sinv-loc-category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
                <option value="">All</option>
                {categoryOptions.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
            <label className="lic-mm-select" htmlFor="sinv-loc-unit">
              <span>Business unit</span>
              <select id="sinv-loc-unit" value={unitFilter} onChange={(event) => setUnitFilter(event.target.value)}>
                <option value="">All</option>
                {unitOptions.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
            <label className="lic-mm-select" htmlFor="sinv-loc-manager">
              <span>Location manager</span>
              <select id="sinv-loc-manager" value={managerFilter} onChange={(event) => setManagerFilter(event.target.value)}>
                <option value="">All</option>
                {managerOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            <label className="lic-mm-select" htmlFor="sinv-loc-capability">
              <span>Capability</span>
              <select id="sinv-loc-capability" value={capabilityFilter} onChange={(event) => setCapabilityFilter(event.target.value)}>
                <option value="">All</option>
                {SHOWN_CAPABILITIES.map((key) => <option key={key} value={key}>{CAPABILITY_LABELS[key]?.label ?? key}</option>)}
              </select>
            </label>
          </div>
          <div className="lic-mm-pricefilter">
            <span className="lic-mm-pricefilter__label" id="sinv-loc-readiness-label">Readiness</span>
            <div className="lic-chips" role="group" aria-labelledby="sinv-loc-readiness-label">
              {READINESS_CHIPS.map(([value, label]) => (
                <button key={value || "all"} type="button" className={`lic-chip${readinessFilter === value ? " is-on" : ""}`} aria-pressed={readinessFilter === value} onClick={() => setReadinessFilter(value)}>
                  {label}
                </button>
              ))}
              {hasFilters && (
                <button
                  type="button"
                  className="lic-chip lic-chip--reset"
                  onClick={() => {
                    setPropertyFilter("");
                    setCompanyFilter("");
                    setPlantFilter("");
                    setCategoryFilter("");
                    setUnitFilter("");
                    setManagerFilter("");
                    setCapabilityFilter("");
                    setTypeFilter("");
                    setReadinessFilter("");
                    setSearch("");
                    setStatusFilter("ACTIVE");
                  }}
                >
                  <X size={13} /> Reset
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="lic-mm__list">
        {loading ? (
          <Loader size={24} message="Loading locations..." />
        ) : error ? (
          <EmptyState variant="error" title="Couldn't load the locations" description={error} action={<button type="button" className="lic-btn lic-btn--ghost" onClick={() => load()}>Try again</button>} />
        ) : view === "org" ? (
          <SilaOrganizationTree
            tree={tree}
            canManage={canManage}
            visibleIds={visibleIds}
            typeName={typeName}
            onOpenProperty={(property) => setEditingProperty({ property, tab: "general" })}
            onOpenLocation={(location) => open(location)}
            onAddSublocation={(property) => open(null, "general", property.id)}
          />
        ) : visible.length === 0 ? (
          <EmptyState
            title={locations.length === 0 ? "No locations yet" : "No locations match the filters"}
            description={locations.length === 0 ? "Create a property first, then add venues, stores and outlets." : undefined}
          />
        ) : view === "cards" ? (
          <CardsView {...listProps} />
        ) : (
          <TableView {...listProps} />
        )}

        {!error && !loading && visible.length > 0 && view !== "org" && (
          <div className="lic-pager lic-mm-pager" data-testid="location-pager">
            <span>
              {(safePage * pageSize + 1).toLocaleString()}–{(safePage * pageSize + rows.length).toLocaleString()} of <strong>{visible.length.toLocaleString()}</strong> locations
            </span>
            <div className="lic-mm-pager__controls">
              <label className="lic-mm-select lic-mm-select--inline" htmlFor="sinv-loc-page-size">
                <span>Rows</span>
                <select id="sinv-loc-page-size" value={pageSize} onChange={(event) => changePageSize(Number(event.target.value))}>
                  {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
                </select>
              </label>
              <button type="button" className="lic-icon-btn" aria-label="First page" title="First page" disabled={safePage === 0} onClick={() => goToPage(0)}>
                <ChevronsLeft size={15} aria-hidden />
              </button>
              <button type="button" className="lic-icon-btn" aria-label="Previous page" title="Previous page" disabled={safePage === 0} onClick={() => goToPage(safePage - 1)}>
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
                <input aria-label="Page number" inputMode="numeric" value={pageDraft} onChange={(event) => setPageDraft(event.target.value.replace(/\D/g, ""))} />
                <span>of {pageCount.toLocaleString()}</span>
              </form>
              <button type="button" className="lic-icon-btn" aria-label="Next page" title="Next page" disabled={safePage + 1 >= pageCount} onClick={() => goToPage(safePage + 1)}>
                <ChevronRight size={15} aria-hidden />
              </button>
              <button type="button" className="lic-icon-btn" aria-label="Last page" title="Last page" disabled={safePage + 1 >= pageCount} onClick={() => goToPage(pageCount - 1)}>
                <ChevronsRight size={15} aria-hidden />
              </button>
            </div>
          </div>
        )}
      </section>

      {dialog?.kind === "import" && (
        <SilaLocationImportDialog
          onClose={() => setDialog(null)}
          onImported={() => {
            setDialog(null);
            load(true);
          }}
        />
      )}
      {dialog?.kind === "deactivate" && (
        <Modal
          isOpen
          onClose={() => setDialog(null)}
          variant="warning"
          size="sm"
          headerProps={{ heading: "Deactivate location" }}
          bodyProps={{
            content: `Deactivate ${dialog.location.locationName} (${dialog.location.locationCode})?`,
            contentDescription: "Only a location without stock can be deactivated.",
          }}
          footerProps={{
            secondaryButton: { text: "Cancel", variant: "secondary", onClick: () => setDialog(null), disabled: deactivating },
            primaryButton: { text: "Deactivate", onClick: () => handleDeactivate(dialog.location), loading: deactivating },
          }}
        />
      )}
    </div>
  );
};

export default SilaLocationMaster;
