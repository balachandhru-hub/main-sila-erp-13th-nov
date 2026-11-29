import React from "react";
import { Building2, Factory, MapPin, Plus, Warehouse } from "lucide-react";
import type { Property } from "../../../api/propertyApi";
import type { SilaLocation } from "../../../api/silaMe/silaInventoryApi";
import type { CompanyNode } from "./silaOrganizationTree";

interface SilaOrganizationTreeProps {
  tree: CompanyNode[];
  canManage: boolean;
  /** Locations that pass the page filters; the others are not drawn. */
  visibleIds: ReadonlySet<string>;
  typeName: (location: SilaLocation) => string;
  onOpenProperty: (property: Property) => void;
  onOpenLocation: (location: SilaLocation) => void;
  onAddSublocation: (property: Property) => void;
}

/** Organization hierarchy: Company Code, Plant, Property, then the locations of the property. */
const SilaOrganizationTree: React.FC<SilaOrganizationTreeProps> = ({ tree, canManage, visibleIds, typeName, onOpenProperty, onOpenLocation, onAddSublocation }) => (
  <div className="lic-card lic-lm-tree" data-testid="location-org-tree">
    {tree.length === 0 && <p className="lic-lm-sub">No company code, plant or property yet.</p>}
    {tree.map((company) => (
      <details key={company.companyCode} open>
        <summary>
          <Building2 size={15} aria-hidden />
          <span className="lic-lm-tree__kind">Company code</span>
          <strong>{company.companyCode}</strong>
        </summary>
        {company.plants.map((plant) => (
          <details key={plant.key} open>
            <summary>
              <Factory size={15} aria-hidden />
              <span className="lic-lm-tree__kind">Plant</span>
              <strong>{plant.plantCode}</strong>
              {plant.plantName && <small className="lic-mm-muted">{plant.plantName}</small>}
              {plant.status === "INACTIVE" && <span className="lic-pill lic-pill--amber">Inactive</span>}
            </summary>
            {plant.properties.length === 0 && <p className="lic-lm-tree__leaf lic-mm-muted">No property in this plant.</p>}
            {plant.properties.map(({ property, rows }) => {
              const shown = rows.filter((row) => visibleIds.has(row.location.id));
              return (
                <details key={property.id} open>
                  <summary>
                    <MapPin size={15} aria-hidden />
                    <span className="lic-lm-tree__kind">Property</span>
                    <strong>{property.propertyName}</strong>
                    <small className="lic-mm-muted">{rows.length} location(s)</small>
                    <button type="button" className="lic-lm-link" onClick={(event) => { event.preventDefault(); onOpenProperty(property); }}>Open</button>
                    {canManage && (
                      <button type="button" className="lic-lm-link" aria-label={`Add sublocation to ${property.propertyName}`}
                        onClick={(event) => { event.preventDefault(); onAddSublocation(property); }}>
                        <Plus size={12} aria-hidden /> Add sublocation
                      </button>
                    )}
                  </summary>
                  {shown.length === 0 && <p className="lic-lm-tree__leaf lic-mm-muted">No location to show.</p>}
                  {shown.map(({ location, depth }) => (
                    <div key={location.id} className="lic-lm-tree__leaf" style={{ marginLeft: 16 + depth * 18 }}>
                      <Warehouse size={14} aria-hidden />
                      <button type="button" className="lic-lm-link" onClick={() => onOpenLocation(location)}>{location.locationName}</button>
                      <small className="lic-mono">{location.locationCode}</small>
                      <small className="lic-mm-muted">{typeName(location)}</small>
                      {location.status === "INACTIVE" && <span className="lic-pill lic-pill--amber">Inactive</span>}
                    </div>
                  ))}
                </details>
              );
            })}
          </details>
        ))}
      </details>
    ))}
  </div>
);

export default SilaOrganizationTree;
