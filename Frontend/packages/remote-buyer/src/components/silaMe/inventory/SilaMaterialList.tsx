import React, { useState } from "react";
import { Barcode, ChevronDown, ChevronRight, Eye, MapPin, Pencil, Tag } from "lucide-react";
import type { SilaMaterial } from "../../../api/silaMe/silaInventoryApi";
import MaterialThumb from "../shared/MaterialThumb";
import { codeWithDescription } from "./silaMaterialLabel";
import { codeLabel, formatPrice, priceStatusLabel, priceStatusTone, productTypeLabel } from "../materials/materialFormat";

export type MaterialView = "table" | "cards" | "compact";

export interface MaterialListActions {
  canManage: boolean;
  canManageMasterData: boolean;
  onPrice: (material: SilaMaterial) => void;
  onDisplay?: (material: SilaMaterial) => void;
  onEdit: (material: SilaMaterial) => void;
  onLocations: (material: SilaMaterial) => void;
}

interface MaterialListProps extends MaterialListActions {
  materials: SilaMaterial[];
  view: MaterialView;
}

const PILL_TONE: Record<string, string> = { success: "green", warning: "amber", danger: "red", info: "blue", neutral: "slate" };

const pillTone = (status: string | null | undefined): string => PILL_TONE[priceStatusTone(status)] ?? "slate";

export { codeWithDescription };

const typeText = (material: SilaMaterial): string =>
  material.productTypeDescription
    ? codeWithDescription(material.productType, material.productTypeDescription)
    : productTypeLabel(material.productType);

const priceText = (material: SilaMaterial): string =>
  material.unitCost === null || material.unitCost === undefined
    ? "Price missing"
    : formatPrice(material.unitCost, material.currency, material.approvedPriceUom || material.baseUom);

const proposedText = (material: SilaMaterial): string | null =>
  material.proposedUnitCost === null || material.proposedUnitCost === undefined
    ? null
    : `Proposed ${formatPrice(material.proposedUnitCost, material.currency, material.proposedPriceUom || material.baseUom)}`;

/** Aligned icon actions of a material line: price, display, edit, plants and locations. */
const RowActions: React.FC<{ material: SilaMaterial } & MaterialListActions> = ({
  material, canManage, canManageMasterData, onPrice, onDisplay, onEdit, onLocations,
}) => (
  <span className="lic-mm-actions">
    <button
      type="button"
      className="lic-icon-btn"
      title={canManageMasterData ? "Update unit price" : "View unit price"}
      aria-label={`Unit price of ${material.materialCode}`}
      onClick={() => onPrice(material)}
    >
      <Tag size={15} aria-hidden />
    </button>
    <button
      type="button"
      className="lic-icon-btn"
      title="Display material"
      aria-label={`Display ${material.materialCode}`}
      data-testid="material-display-btn"
      onClick={() => onDisplay?.(material)}
      disabled={!onDisplay}
    >
      <Eye size={15} aria-hidden />
    </button>
    {canManage && (
      <button type="button" className="lic-icon-btn" title="Edit material" aria-label={`Edit ${material.materialCode}`} onClick={() => onEdit(material)}>
        <Pencil size={15} aria-hidden />
      </button>
    )}
    {canManage && material.isInventoryItem ? (
      <button
        type="button"
        className="lic-icon-btn"
        title="Plants and storage locations"
        aria-label={`Plants and storage locations of ${material.materialCode}`}
        onClick={() => onLocations(material)}
      >
        <MapPin size={15} aria-hidden />
      </button>
    ) : (
      <span className="lic-icon-btn lic-icon-btn--ghost" aria-hidden />
    )}
  </span>
);

const ItemCell: React.FC<{ material: SilaMaterial; size?: number }> = ({ material, size = 42 }) => (
  <span className="lic-ledger__item">
    <MaterialThumb description={material.description} groupDescription={material.materialGroupDescription} size={size} />
    <span>
      <strong>{material.description || material.materialCode}</strong>
      <small className="lic-mono">{material.materialCode} · {material.baseUom}</small>
    </span>
  </span>
);

const PriceCell: React.FC<{ material: SilaMaterial }> = ({ material }) => (
  <span className="lic-mm-price">
    <strong className={`lic-mono${material.unitCost == null ? " is-missing" : ""}`}>{priceText(material)}</strong>
    {proposedText(material) && <small className="lic-mono">{proposedText(material)}</small>}
  </span>
);

const StatusPill: React.FC<{ material: SilaMaterial }> = ({ material }) => (
  <span className={`lic-pill lic-pill--${pillTone(material.priceStatus)}`}>{priceStatusLabel(material.priceStatus)}</span>
);

const InventoryPill: React.FC<{ material: SilaMaterial }> = ({ material }) =>
  material.isInventoryItem
    ? <span className="lic-pill lic-pill--green">{codeLabel(material.inventoryType || "STOCK")}</span>
    : <span className="lic-pill lic-pill--slate">{material.inventoryType ? codeLabel(material.inventoryType) : "Not stocked"}</span>;

const ClassLines: React.FC<{ material: SilaMaterial }> = ({ material }) => (
  <span className="lic-mm-class">
    <span><em>Group</em>{codeWithDescription(material.materialGroup, material.materialGroupDescription)}</span>
    <span><em>Category</em>{codeWithDescription(material.productCategory, material.productCategoryDescription)}</span>
    <span><em>Type</em>{typeText(material)}</span>
  </span>
);

const Locations: React.FC<{ material: SilaMaterial; limit?: number }> = ({ material, limit = 4 }) => {
  const locations = material.storageLocations ?? [];
  if (locations.length === 0) return <small className="lic-mm-muted">No locations</small>;
  return (
    <span className="lic-mm-locs">
      <small>Plant {(material.plants ?? []).join(", ")}</small>
      <span className="sinv-chips">
        {locations.slice(0, limit).map((location) => (
          <span key={location.locationId} className="sinv-chip" title={`${location.locationName} (${location.plantCode})`}>{location.locationCode}</span>
        ))}
        {locations.length > limit && <span className="sinv-chip">+{locations.length - limit}</span>}
      </span>
    </span>
  );
};

const Details: React.FC<{ material: SilaMaterial }> = ({ material }) => (
  <dl className="lic-mm-details">
    <div><dt>Barcode</dt><dd className="lic-mono">{material.barcode || "—"}</dd></div>
    <div>
      <dt>Conversions</dt>
      <dd>
        {material.conversions.length === 0
          ? "—"
          : material.conversions.map((conversion) => (
              <span key={`${conversion.fromUom}-${conversion.toUom}`}>1 {conversion.fromUom} = {conversion.factor} {conversion.toUom}</span>
            ))}
      </dd>
    </div>
    <div>
      <dt>Valuation</dt>
      <dd>
        {material.priceControl ? (material.priceControl === "S" ? "Standard price" : "Moving average") : "—"}
        {material.valuationClass && <span>Class {material.valuationClass}</span>}
        {material.companyCode && <span>Company {material.companyCode}</span>}
      </dd>
    </div>
    <div>
      <dt>Controls</dt>
      <dd>
        {[material.batchManaged && "Batch", material.expiryManaged && "Expiry", material.serialManaged && "Serial"].filter(Boolean).join(" · ") || "—"}
        {material.expiryManaged && <span>Shelf life {material.shelfLifeDays ?? "—"} days</span>}
      </dd>
    </div>
    <div>
      <dt>Source</dt>
      <dd>
        {material.source === "ERP" ? "ERP" : "Item Master"}
        {material.updatedAt && <span>Updated {new Date(material.updatedAt).toLocaleDateString()}</span>}
      </dd>
    </div>
    <div><dt>Locations</dt><dd><Locations material={material} limit={12} /></dd></div>
  </dl>
);

const TableView: React.FC<MaterialListProps> = (props) => {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="lic-ledger lic-mm__ledger" data-testid="material-table">
      <table>
        <thead>
          <tr>
            <th aria-label="Details" className="lic-mm-col-toggle" />
            <th scope="col">Material</th>
            <th scope="col">Classification</th>
            <th scope="col" className="is-num">Unit price</th>
            <th scope="col">Price status</th>
            <th scope="col">Inventory</th>
            <th scope="col">Plant / Location</th>
            <th scope="col" className="is-num lic-mm-col-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          {props.materials.map((material) => {
            const expanded = open === material.id;
            return (
              <React.Fragment key={material.id}>
                <tr className={expanded ? "is-open" : ""}>
                  <td className="lic-mm-col-toggle">
                    <button
                      type="button"
                      className="lic-icon-btn lic-icon-btn--plain"
                      aria-expanded={expanded}
                      aria-label={`${expanded ? "Hide" : "Show"} details of ${material.materialCode}`}
                      onClick={() => setOpen(expanded ? null : material.id)}
                    >
                      {expanded ? <ChevronDown size={15} aria-hidden /> : <ChevronRight size={15} aria-hidden />}
                    </button>
                  </td>
                  <td><ItemCell material={material} /></td>
                  <td><ClassLines material={material} /></td>
                  <td className="is-num"><PriceCell material={material} /></td>
                  <td><StatusPill material={material} /></td>
                  <td><InventoryPill material={material} /></td>
                  <td><Locations material={material} /></td>
                  <td className="is-num lic-mm-col-actions"><RowActions material={material} {...props} /></td>
                </tr>
                {expanded && (
                  <tr className="lic-mm-detail-row">
                    <td colSpan={8}><Details material={material} /></td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

const CardsView: React.FC<MaterialListProps> = (props) => (
  <div className="lic-mm-grid" data-testid="material-cards">
    {props.materials.map((material) => (
      <article key={material.id} className="lic-card lic-mm-card">
        <header>
          <ItemCell material={material} size={64} />
          <StatusPill material={material} />
        </header>
        <ClassLines material={material} />
        <div className="lic-mm-card__row">
          <PriceCell material={material} />
          <InventoryPill material={material} />
        </div>
        <Locations material={material} />
        <footer>
          <small className="lic-mm-muted">
            {material.barcode ? (<><Barcode size={12} aria-hidden /> {material.barcode}</>) : material.source === "ERP" ? "ERP" : "Item Master"}
          </small>
          <RowActions material={material} {...props} />
        </footer>
      </article>
    ))}
  </div>
);

const CompactView: React.FC<MaterialListProps> = (props) => (
  <ul className="lic-mm-compact lic-card" data-testid="material-compact">
    {props.materials.map((material) => (
      <li key={material.id}>
        <ItemCell material={material} />
        <span className="lic-mm-compact__class">
          <span className="lic-pill lic-pill--blue">{material.productCategory || "—"}</span>
          <small>{typeText(material)}</small>
        </span>
        <PriceCell material={material} />
        <StatusPill material={material} />
        <RowActions material={material} {...props} />
      </li>
    ))}
  </ul>
);

/** The material master lines in the chosen view; the same rows and actions in each. */
const SilaMaterialList: React.FC<MaterialListProps> = (props) => {
  if (props.view === "cards") return <CardsView {...props} />;
  if (props.view === "compact") return <CompactView {...props} />;
  return <TableView {...props} />;
};

export default SilaMaterialList;
