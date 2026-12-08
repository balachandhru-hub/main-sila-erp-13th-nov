import React, { useEffect, useMemo, useState } from "react";
import { getMyLocations, type SilaLocation } from "../../../api/silaMe/silaInventoryApi";
import { getProperties, type Property } from "../../../api/propertyApi";
import SilaSearchableSelect from "../SilaSearchableSelect";

export type RecipeLocationScope = {
  propertyId: string;
  outletId: string;
  locationId: string;
};

interface RecipeLocationScopeFiltersProps {
  value: RecipeLocationScope;
  onChange: (next: RecipeLocationScope) => void;
  testId?: string;
  className?: string;
  /** Hide event-type stub; catalog only needs property/outlet/kitchen. */
  compact?: boolean;
}

const locationTypeOf = (location: SilaLocation): string => (location.locationType || "").toUpperCase();
const isOutletLocation = (location: SilaLocation): boolean => {
  const type = locationTypeOf(location);
  return type.includes("OUTLET") || Boolean(location.outletId && location.outletName);
};
const isKitchenLocation = (location: SilaLocation): boolean => {
  const type = locationTypeOf(location);
  return type.includes("KITCHEN") || type.includes("BAR") || type.includes("PREP");
};

/** Property → Outlet → Kitchen cascade for Recipe Studio (overview + Recipe Master). */
const RecipeLocationScopeFilters: React.FC<RecipeLocationScopeFiltersProps> = ({
  value,
  onChange,
  testId = "recipe-location-scope-filters",
  className = "",
}) => {
  const [locations, setLocations] = useState<SilaLocation[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);

  useEffect(() => {
    getMyLocations()
      .then(setLocations)
      .catch(() => setLocations([]));
    getProperties()
      .then(setProperties)
      .catch(() => setProperties([]));
  }, []);

  const propertyOptions = useMemo(() => {
    const nameById = new Map(properties.map((property) => [property.id, property.propertyName]));
    const byId = new Map<string, string>();
    for (const location of locations) {
      if (!location.propertyId || byId.has(location.propertyId)) continue;
      const label =
        nameById.get(location.propertyId) ||
        location.propertyName ||
        (location.plantCode ? `Plant ${location.plantCode}` : null) ||
        (location.companyCode ? `CoCd ${location.companyCode}` : null);
      if (!label) continue;
      byId.set(location.propertyId, label);
    }
    for (const property of properties) {
      if (!property.propertyName?.trim()) continue;
      if (!byId.has(property.id)) byId.set(property.id, property.propertyName);
    }
    return [
      { value: "", label: "All authorized properties" },
      ...[...byId.entries()]
        .map(([optionValue, label]) => ({ value: optionValue, label }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    ];
  }, [locations, properties]);

  const outletOptions = useMemo(() => {
    const scoped = locations.filter(
      (location) => isOutletLocation(location) && (!value.propertyId || location.propertyId === value.propertyId),
    );
    const byKey = new Map<string, string>();
    for (const location of scoped) {
      const key = location.outletId || location.id;
      if (byKey.has(key)) continue;
      byKey.set(key, location.outletName || `${location.locationName} (${location.locationCode})`);
    }
    return [
      { value: "", label: value.propertyId ? "All outlets in property" : "All outlets" },
      ...[...byKey.entries()]
        .map(([optionValue, label]) => ({ value: optionValue, label }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    ];
  }, [locations, value.propertyId]);

  const kitchenOptions = useMemo(() => {
    const scoped = locations.filter((location) => {
      if (!isKitchenLocation(location)) return false;
      if (value.propertyId && location.propertyId !== value.propertyId) return false;
      if (value.outletId) {
        const matchesOutlet =
          location.outletId === value.outletId ||
          location.id === value.outletId ||
          location.parentLocationId === value.outletId;
        if (!matchesOutlet) return false;
      }
      return true;
    });
    return [
      {
        value: "",
        label: value.outletId
          ? "All kitchens for outlet"
          : value.propertyId
            ? "All kitchens in property"
            : "All kitchens",
      },
      ...scoped
        .map((location) => ({
          value: location.id,
          label: `${location.locationName} (${location.locationCode})`,
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    ];
  }, [locations, value.propertyId, value.outletId]);

  return (
    <section
      className={`rsp-glass rsp-location-filters ${className}`.trim()}
      aria-label="Property outlet kitchen filters"
      data-testid={testId}
    >
      <div className="sila-field" data-testid={`${testId}-property`}>
        <SilaSearchableSelect
          label="Property"
          placeholder="All authorized properties"
          value={value.propertyId}
          options={propertyOptions}
          onChange={(propertyId) => onChange({ propertyId, outletId: "", locationId: "" })}
          infoText={locations.length === 0 ? "No authorized properties yet." : undefined}
        />
      </div>
      <div className="sila-field" data-testid={`${testId}-outlet`}>
        <SilaSearchableSelect
          label="Outlet"
          placeholder={value.propertyId ? "All outlets in property" : "All outlets"}
          value={value.outletId}
          options={outletOptions}
          onChange={(outletId) => onChange({ ...value, outletId, locationId: "" })}
          disabled={Boolean(value.propertyId) && outletOptions.length <= 1}
          infoText={
            value.propertyId && outletOptions.length <= 1 ? "This property has no outlets." : undefined
          }
        />
      </div>
      <div className="sila-field" data-testid={`${testId}-kitchen`}>
        <SilaSearchableSelect
          label="Kitchen"
          placeholder={
            value.outletId
              ? "All kitchens for outlet"
              : value.propertyId
                ? "All kitchens in property"
                : "All kitchens"
          }
          value={value.locationId}
          options={kitchenOptions}
          onChange={(locationId) => onChange({ ...value, locationId })}
          disabled={Boolean(value.propertyId || value.outletId) && kitchenOptions.length <= 1}
          infoText={
            (value.propertyId || value.outletId) && kitchenOptions.length <= 1
              ? "No kitchens match this filter."
              : undefined
          }
        />
      </div>
    </section>
  );
};

export default RecipeLocationScopeFilters;
