import React, { useEffect, useState } from "react";
import { ArrowUpRight, Building2, ChefHat, Truck } from "lucide-react";
import { getCompanyCodes, getSuppliers, type SilaCompanyCode, type SilaSupplier } from "../../../api/silaMe/silaMasterDataApi";
import { getPlants, type SilaPlant } from "../../../api/silaMe/silaOrganizationApi";
import { getLocations, type SilaLocation } from "../../../api/silaMe/silaInventoryApi";
import { getProperties, type Property } from "../../../api/propertyApi";
import {
  getRecipeDashboard,
  getRecipeMasters,
  type SilaRecipeDashboard,
  type SilaRecipeMaster,
} from "../../../api/silaMe/silaRecipeToolsApi";
import { StudioShell } from "../studio";
import { RspButton, RspHeader } from "../recipes/SilaRecipeStudioProto";
import "../recipes/culinary/CulinarySuite.css";
import "../recipes/SilaRecipeStudioProto.css";
import "../recipes/SilaStudioProtoTheme.css";
import {
  MASTER_DATA_LIST_CAP,
  MASTER_DATA_ORGANIZATION_ACTIONS,
  MASTER_DATA_POLICY_ACTIONS,
  MASTER_DATA_PROCUREMENT_ACTIONS,
  type MasterDataStudioAction,
} from "./silaMasterDataStudioModel";
import type { SilaMeNavKey } from "../silaMeNav";

interface SilaMasterDataStudioProps {
  canOpen: (key: SilaMeNavKey) => boolean;
  onNavigate: (key: SilaMeNavKey) => void;
}

interface MasterDataSummary {
  companyCodes: SilaCompanyCode[] | null;
  plants: SilaPlant[] | null;
  properties: Property[] | null;
  locations: SilaLocation[] | null;
  suppliers: SilaSupplier[] | null;
  recipes: SilaRecipeDashboard | null;
  categories: SilaRecipeMaster[] | null;
  families: SilaRecipeMaster[] | null;
}

const EMPTY_SUMMARY: MasterDataSummary = {
  companyCodes: null,
  plants: null,
  properties: null,
  locations: null,
  suppliers: null,
  recipes: null,
  categories: null,
  families: null,
};

type Tone = "sky" | "emerald" | "slate" | "amber" | "rose" | "indigo";

interface BentoPill {
  id: string;
  value: React.ReactNode;
  label: string;
  tone: Tone;
  target: SilaMeNavKey;
}

interface BentoPrimary {
  id: string;
  label: string;
  value: React.ReactNode;
  hint: string;
  tone: Tone;
  target: SilaMeNavKey;
}

const formatCount = (value: number | null | undefined, capped = false): React.ReactNode => {
  if (value === null || value === undefined) return "—";
  if (capped && value >= MASTER_DATA_LIST_CAP) return `${MASTER_DATA_LIST_CAP}+`;
  return value.toLocaleString();
};

const MasterDataBento: React.FC<{
  title: string;
  icon: React.ReactNode;
  primary: BentoPrimary;
  pills: BentoPill[];
  canOpen: (key: SilaMeNavKey) => boolean;
  onNavigate: (key: SilaMeNavKey) => void;
}> = ({ title, icon, primary, pills, canOpen, onNavigate }) => (
  <section className="rsp-glass rsp-ov-card rsp-ov-bento-card" aria-label={title}>
    <div className="rsp-ov-card__head">
      <span className="rsp-ov-eyebrow">
        {icon}
        {title}
      </span>
    </div>
    <div className="rsp-ov-bento-card__body">
      <button
        type="button"
        className={`rsp-ov-primary rsp-ov-primary--${primary.tone}`}
        onClick={() => onNavigate(primary.target)}
        disabled={!canOpen(primary.target)}
        data-testid={`msd-kpi-${primary.id}`}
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
            onClick={() => onNavigate(pill.target)}
            disabled={!canOpen(pill.target)}
            data-testid={`msd-kpi-${pill.id}`}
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

const ActionCard: React.FC<{
  title: string;
  badge: string;
  text: string;
  actions: MasterDataStudioAction[];
  canOpen: (key: SilaMeNavKey) => boolean;
  onNavigate: (key: SilaMeNavKey) => void;
}> = ({ title, badge, text, actions, canOpen, onNavigate }) => {
  const visible = actions.filter((action) => canOpen(action.key));
  return (
    <section className="rsp-glass rsp-ov-card">
      <div className="rsp-ov-card__head">
        <h3 className="rsp-ov-card__title">{title}</h3>
        <span className="cs2-badge cs2-badge--live">{badge}</span>
      </div>
      <p className="rsp-ov-card__text">{text}</p>
      <div className="rsp-ov-card__actions">
        {visible.length === 0 && <span className="rsp-ov-card__text">Not available for your role.</span>}
        {visible.map((action, index) => (
          <button
            key={action.key}
            type="button"
            className={`sila-studio-btn ${index === 0 ? "sila-studio-btn--primary" : "sila-studio-btn--secondary"}`}
            onClick={() => onNavigate(action.key)}
          >
            {action.label}
          </button>
        ))}
      </div>
    </section>
  );
};

const SilaMasterDataStudio: React.FC<SilaMasterDataStudioProps> = ({ canOpen, onNavigate }) => {
  const [data, setData] = useState<MasterDataSummary>(EMPTY_SUMMARY);
  const [company, setCompany] = useState("");
  const [plant, setPlant] = useState("");
  const [property, setProperty] = useState("");

  useEffect(() => {
    let active = true;
    const page = { index: 0, limit: MASTER_DATA_LIST_CAP };
    const settle = <T,>(request: Promise<T>): Promise<T | null> => request.catch(() => null);
    Promise.all([
      settle(getCompanyCodes("", page)),
      settle(getPlants()),
      settle(getProperties()),
      settle(getLocations("ALL")),
      settle(getSuppliers("", "", page)),
      settle(getRecipeDashboard()),
      settle(getRecipeMasters("categories")),
      settle(getRecipeMasters("families")),
    ]).then(([companyCodes, plants, properties, locations, suppliers, recipes, categories, families]) => {
      if (!active) return;
      setData({ companyCodes, plants, properties, locations, suppliers, recipes, categories, families });
    });
    return () => {
      active = false;
    };
  }, []);

  const companyOptions = data.companyCodes ?? [];
  const plantOptions = (data.plants ?? []).filter((item) => !company || item.companyCode === company);
  const propertyOptions = (data.properties ?? []).filter(
    (item) => (!company || item.companyCode === company) && (!plant || item.plantCode === plant),
  );

  const matchesCompany = (code?: string | null) => !company || code === company;
  const plantsInScope = (data.plants ?? []).filter((item) => matchesCompany(item.companyCode) && (!plant || item.plantCode === plant));
  const propertiesInScope = (data.properties ?? []).filter(
    (item) => matchesCompany(item.companyCode) && (!plant || item.plantCode === plant) && (!property || item.id === property),
  );
  const locationsInScope = (data.locations ?? []).filter(
    (item) => matchesCompany(item.companyCode) && (!plant || item.plantCode === plant) && (!property || item.propertyId === property),
  );
  const companyCount = data.companyCodes === null
    ? null
    : company ? companyOptions.filter((item) => item.code === company).length : companyOptions.length;

  const suppliers = data.suppliers;
  const activeSuppliers = suppliers ? suppliers.filter((item) => item.status === "ACTIVE").length : null;
  const inactiveSuppliers = suppliers && activeSuppliers !== null ? suppliers.length - activeSuppliers : null;

  const changeCompany = (value: string) => {
    setCompany(value);
    setPlant("");
    setProperty("");
  };

  const changePlant = (value: string) => {
    setPlant(value);
    setProperty("");
  };

  return (
    <StudioShell className="sila-me srec-page rstudio-page rsp-page rsp-stack" testId="master-data-studio">
      <RspHeader
        title="Master Data Studio"
        subtitle="Intelligent Master Data Workspace"
        testId="master-data-studio-header"
        ariaLabel="Master Data Studio actions"
        actions={
          <>
            <RspButton tone="primary" onClick={() => onNavigate("silaCompanyCodes")} disabled={!canOpen("silaCompanyCodes")}>
              Company Codes
            </RspButton>
            <RspButton tone="glass" onClick={() => onNavigate("silaLocations")} disabled={!canOpen("silaLocations")}>
              Location Master
            </RspButton>
          </>
        }
      />

      <div className="cs2-shell rsp-overview" data-testid="master-data-studio-workspace">
        <section className="rsp-glass rsp-ov-toolbar" aria-label="Master data data source">
          <div className="rsp-ov-toolbar__copy">
            <div className="rsp-ov-toolbar__banner" role="status">
              <span className="rsp-ov-eyebrow">Live production tenant summary</span>
              <p>
                Counts reflect your authorized SILA tenant. Organization figures follow the company code, plant and property filters.
                Products, recipes and suppliers are tenant-wide.
              </p>
            </div>
            <span className="cs2-badge cs2-badge--live">Live Tenant Data</span>
          </div>
        </section>

        <section className="rsp-glass rsp-ov-filters" aria-label="Master data filters">
          <div className="sila-field">
            <label className="sila-label" htmlFor="msd-company">Company code</label>
            <select
              id="msd-company"
              className="sila-studio-select"
              style={{ width: "100%" }}
              value={company}
              onChange={(event) => changeCompany(event.target.value)}
            >
              <option value="">All company codes</option>
              {companyOptions.map((item) => (
                <option key={item.id} value={item.code}>{item.code} · {item.name}</option>
              ))}
            </select>
          </div>
          <div className="sila-field">
            <label className="sila-label" htmlFor="msd-plant">Plant</label>
            <select
              id="msd-plant"
              className="sila-studio-select"
              style={{ width: "100%" }}
              value={plant}
              onChange={(event) => changePlant(event.target.value)}
            >
              <option value="">All plants</option>
              {plantOptions.map((item) => (
                <option key={item.id} value={item.plantCode}>{item.plantCode} · {item.plantName}</option>
              ))}
            </select>
          </div>
          <div className="sila-field">
            <label className="sila-label" htmlFor="msd-property">Property</label>
            <select
              id="msd-property"
              className="sila-studio-select"
              style={{ width: "100%" }}
              value={property}
              onChange={(event) => setProperty(event.target.value)}
            >
              <option value="">All properties</option>
              {propertyOptions.map((item) => (
                <option key={item.id} value={item.id}>{item.propertyName}</option>
              ))}
            </select>
          </div>
        </section>

        <div className="rsp-ov-bento" data-testid="master-data-studio-kpis">
          <MasterDataBento
            title="Organization"
            icon={<Building2 size={14} strokeWidth={2} aria-hidden="true" />}
            canOpen={canOpen}
            onNavigate={onNavigate}
            primary={{
              id: "company-codes",
              label: "Company Codes",
              value: formatCount(companyCount, true),
              hint: "Open Company Codes",
              tone: "sky",
              target: "silaCompanyCodes",
            }}
            pills={[
              { id: "plants", value: formatCount(data.plants === null ? null : plantsInScope.length), label: "Plants", tone: "emerald", target: "silaLocations" },
              { id: "properties", value: formatCount(data.properties === null ? null : propertiesInScope.length), label: "Properties", tone: "indigo", target: "silaLocations" },
              { id: "locations", value: formatCount(data.locations === null ? null : locationsInScope.length, true), label: "Locations", tone: "slate", target: "silaLocations" },
            ]}
          />
          <MasterDataBento
            title="Products & Recipes"
            icon={<ChefHat size={14} strokeWidth={2} aria-hidden="true" />}
            canOpen={canOpen}
            onNavigate={onNavigate}
            primary={{
              id: "materials",
              label: "Materials",
              value: formatCount(data.recipes?.materialCount ?? null),
              hint: "Open Material Inventory",
              tone: "amber",
              target: "silaMaterials",
            }}
            pills={[
              { id: "recipes", value: formatCount(data.recipes?.totalRecipes ?? null), label: "Recipes", tone: "emerald", target: "silaRecipeMasterData" },
              { id: "categories", value: formatCount(data.categories?.length ?? null, true), label: "Categories", tone: "sky", target: "silaRecipeMasterData" },
              { id: "families", value: formatCount(data.families?.length ?? null, true), label: "Families", tone: "indigo", target: "silaRecipeMasterData" },
            ]}
          />
          <MasterDataBento
            title="Suppliers"
            icon={<Truck size={14} strokeWidth={2} aria-hidden="true" />}
            canOpen={canOpen}
            onNavigate={onNavigate}
            primary={{
              id: "suppliers",
              label: "Suppliers",
              value: formatCount(suppliers?.length ?? null, true),
              hint: "Open Supplier Master",
              tone: "sky",
              target: "silaSuppliers",
            }}
            pills={[
              { id: "active-suppliers", value: formatCount(activeSuppliers, true), label: "Active", tone: "emerald", target: "silaSuppliers" },
              { id: "inactive-suppliers", value: formatCount(inactiveSuppliers, true), label: "Inactive", tone: "slate", target: "silaSuppliers" },
            ]}
          />
        </div>

        <div className="rsp-ov-bento">
          <ActionCard
            title="Organization & Products"
            badge="Active"
            text="Company codes, plants, properties and operational locations, with the item master and recipe master data."
            actions={MASTER_DATA_ORGANIZATION_ACTIONS}
            canOpen={canOpen}
            onNavigate={onNavigate}
          />
          <ActionCard
            title="Procurement & Suppliers"
            badge="Active"
            text="Supplier master, purchase order import and the PO defaults each user starts from."
            actions={MASTER_DATA_PROCUREMENT_ACTIONS}
            canOpen={canOpen}
            onNavigate={onNavigate}
          />
          <ActionCard
            title="Policies & Controls"
            badge="Configured"
            text="Quick transfer rules, invoice OCR settings and the approval flows that route master data changes."
            actions={MASTER_DATA_POLICY_ACTIONS}
            canOpen={canOpen}
            onNavigate={onNavigate}
          />
        </div>
      </div>
    </StudioShell>
  );
};

export default SilaMasterDataStudio;
