import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeftRight, X, Zap } from "lucide-react";
import { toastService } from "@vosox/shared-ui";
import {
  formatQty,
  getLiveInventoryDetail,
  getLocations,
  searchMaterials,
  type SilaLiveInventoryRow,
  type SilaLocation,
  type SilaMaterial,
} from "../../../api/silaMe/silaInventoryApi";
import { createQuickTransfer, createTransfer } from "../../../api/silaMe/silaMovementsApi";

/** Send: stock leaves the current location (it is the source). Request: the current location asks a source for stock. */
export type ItoDirection = "send" | "request";

export interface ItoPreset {
  direction: ItoDirection;
  quick: boolean;
  materialId?: string;
  /** The other end of the transfer: the destination when sending, the source when requesting. */
  counterpartyId?: string;
}

interface ItoLine {
  materialId: string;
  qty: string;
}

interface ItoMaterialInfo {
  code: string;
  description: string;
  uom: string;
}

interface SilaItoModalProps {
  preset: ItoPreset;
  locationId: string;
  currentLocation?: SilaLocation;
  /** Locations the caller works at. */
  stockLocations: SilaLocation[];
  rows: SilaLiveInventoryRow[];
  onClose: () => void;
  onCreated: () => void;
}

const samePlant = (a?: SilaLocation, b?: SilaLocation): boolean =>
  !!a && !!b && (a.plantCode ?? "").trim() !== "" && (a.plantCode ?? "").trim().toUpperCase() === (b.plantCode ?? "").trim().toUpperCase();

/**
 * Inter-outlet transfer (ITO) from Live Inventory. Standard or Quick, and raised either by the source ("Send": the stock
 * leaves this location) or by the destination ("Request": this location asks another one for stock).
 */
const SilaItoModal: React.FC<SilaItoModalProps> = ({ preset, locationId, currentLocation, stockLocations, rows, onClose, onCreated }) => {
  const [direction, setDirection] = useState<ItoDirection>(preset.direction);
  const [quick, setQuick] = useState(preset.quick);
  const [counterpartyId, setCounterpartyId] = useState(preset.counterpartyId ?? "");
  const [lines, setLines] = useState<ItoLine[]>(preset.materialId ? [{ materialId: preset.materialId, qty: "1" }] : []);
  const [reason, setReason] = useState("");
  const [requiredBy, setRequiredBy] = useState("");
  const [busy, setBusy] = useState(false);
  const [allLocations, setAllLocations] = useState<SilaLocation[]>(stockLocations);
  const [extraMaterials, setExtraMaterials] = useState<Record<string, ItoMaterialInfo>>({});
  const [sourceStock, setSourceStock] = useState<Record<string, number | null>>({});
  const [materialSearch, setMaterialSearch] = useState("");
  const [searchResults, setSearchResults] = useState<SilaMaterial[]>([]);
  const searchSeq = useRef(0);

  useEffect(() => {
    let active = true;
    getLocations()
      .then((all) => active && all.length > 0 && setAllLocations(all))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const myIds = useMemo(() => new Set(stockLocations.map((location) => location.id)), [stockLocations]);
  const me = currentLocation ?? allLocations.find((location) => location.id === locationId);
  // A quick request records stock already taken from the source: the source confirms the handover afterwards.
  const collected = quick && direction === "request";

  const counterparties = useMemo(
    () =>
      allLocations
        .filter((location) => location.id !== locationId && location.transferEnabled !== false)
        .filter((location) => !quick || !me || location.propertyId === me.propertyId)
        .sort((a, b) => a.locationCode.localeCompare(b.locationCode)),
    [allLocations, locationId, me, quick],
  );
  const counterparty = counterparties.find((location) => location.id === counterpartyId);
  useEffect(() => {
    if (counterpartyId && !counterparties.some((location) => location.id === counterpartyId)) setCounterpartyId("");
  }, [counterparties, counterpartyId]);

  const fromLocation = direction === "send" ? me : counterparty;
  const toLocation = direction === "send" ? counterparty : me;
  const movement = fromLocation && toLocation ? (samePlant(fromLocation, toLocation) ? "311" : "301") : null;

  const infoOf = (materialId: string): ItoMaterialInfo | null => {
    const row = rows.find((entry) => entry.materialId === materialId);
    if (row) return { code: row.materialCode, description: row.description, uom: row.baseUom ?? "" };
    return extraMaterials[materialId] ?? null;
  };

  useEffect(() => {
    if (direction !== "request" || !counterpartyId) return;
    let active = true;
    lines.forEach((line) => {
      getLiveInventoryDetail(line.materialId, { currentLocationId: locationId || undefined })
        .then((detail) => {
          if (!active) return;
          const at = detail.locations.find((entry) => entry.locationId === counterpartyId);
          setSourceStock((current) => ({ ...current, [`${counterpartyId}:${line.materialId}`]: at ? (at.availableQty ?? at.onHandQty) : 0 }));
        })
        .catch(() => active && setSourceStock((current) => ({ ...current, [`${counterpartyId}:${line.materialId}`]: null })));
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [direction, counterpartyId, lines.map((line) => line.materialId).join(",")]);

  useEffect(() => {
    const term = materialSearch.trim();
    if (term.length < 2) {
      setSearchResults([]);
      return;
    }
    const seq = ++searchSeq.current;
    const timer = window.setTimeout(() => {
      searchMaterials(term)
        .then((found) => seq === searchSeq.current && setSearchResults(found.filter((material) => material.isInventoryItem).slice(0, 8)))
        .catch(() => seq === searchSeq.current && setSearchResults([]));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [materialSearch]);

  const addLine = (materialId: string, info?: ItoMaterialInfo) => {
    if (info) setExtraMaterials((current) => ({ ...current, [materialId]: info }));
    setLines((current) => (current.some((line) => line.materialId === materialId) ? current : [...current, { materialId, qty: "1" }]));
  };

  const availableHere = (materialId: string): number | null => {
    const row = rows.find((entry) => entry.materialId === materialId);
    return row ? (row.availableQty ?? row.onHandQty) : null;
  };
  const availableAtSource = (materialId: string): number | null | undefined =>
    direction === "send" ? availableHere(materialId) : sourceStock[`${counterpartyId}:${materialId}`];

  const addable = rows.filter((row) => !lines.some((line) => line.materialId === row.materialId) && (direction === "request" || (row.availableQty ?? row.onHandQty) > 0));

  const submit = async () => {
    if (!locationId || !counterpartyId || !fromLocation || !toLocation) {
      toastService.error(direction === "send" ? "Choose the destination." : "Choose the source to request from.");
      return;
    }
    if (!myIds.has(fromLocation.id) && !myIds.has(toLocation.id)) {
      toastService.error("Raise transfers for a location you work at.");
      return;
    }
    if (lines.length === 0 || lines.some((line) => !(Number(line.qty) > 0))) {
      toastService.error("Add at least one item with a quantity above zero.");
      return;
    }
    const over = lines.find((line) => {
      const available = availableAtSource(line.materialId);
      return available != null && Number(line.qty) > available;
    });
    if (over) {
      toastService.error(`${infoOf(over.materialId)?.code ?? "Item"}: only ${formatQty(availableAtSource(over.materialId) ?? 0)} available at ${fromLocation.locationCode}.`);
      return;
    }
    setBusy(true);
    try {
      const payload = {
        fromLocationId: fromLocation.id,
        toLocationId: toLocation.id,
        reason: reason.trim() || `${quick ? "Quick ITO" : "ITO"} from Live Inventory`,
        requiredBy: requiredBy || null,
        addToLocation: true,
        alreadyCollected: quick ? collected : undefined,
        items: lines.map((line) => ({ materialId: line.materialId, quantity: Number(line.qty), uom: infoOf(line.materialId)?.uom || null })),
      };
      if (quick) await createQuickTransfer(payload);
      else await createTransfer(payload);
      toastService.success(
        collected ? "Collected stock recorded; the source confirms the handover." : quick ? "Quick ITO sent." : direction === "send" ? "ITO created." : "ITO requested from the source.",
      );
      onCreated();
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not create the transfer.");
    } finally {
      setBusy(false);
    }
  };

  const title = quick ? "Quick ITO" : "Inter-Outlet Transfer (ITO)";
  const sideLabel = direction === "send" ? "Receiving outlet (destination)" : "Source outlet (to request from)";

  return (
    <div className="lic-modal-backdrop" role="presentation" onClick={onClose}>
      <div className="lic-modal lic-modal--ito" role="dialog" aria-modal="true" aria-label={title} data-testid="transfer-modal" onClick={(event) => event.stopPropagation()}>
        <header className="lic-ito__head">
          <div className="lic-ito__title">
            <span className="lic-ito__icon">{quick ? <Zap size={16} /> : <ArrowLeftRight size={16} />}</span>
            <div>
              <h2>{title}</h2>
              <p>
                {movement ? `SAP movement ${movement} · ` : ""}
                {me ? `${me.locationCode} ${me.locationName}` : "Your outlet"}
                {me?.plantCode ? ` · Plant ${me.plantCode}` : ""}
              </p>
            </div>
          </div>
          <button type="button" className="lic-ito__close" onClick={onClose} aria-label="Close transfer">
            <X size={18} />
          </button>
        </header>

        <div className="lic-ito__body">
          <div className="lic-seg" role="tablist" aria-label="Transfer direction">
            <button type="button" role="tab" aria-selected={direction === "send"} className={direction === "send" ? "is-active" : ""} onClick={() => setDirection("send")}>
              Send from here
            </button>
            <button type="button" role="tab" aria-selected={direction === "request"} className={direction === "request" ? "is-active" : ""} onClick={() => setDirection("request")}>
              Request from source
            </button>
          </div>
          <div className="lic-seg" role="tablist" aria-label="Transfer type">
            <button type="button" role="tab" aria-selected={!quick} className={!quick ? "is-active" : ""} onClick={() => setQuick(false)}>
              Standard ITO
            </button>
            <button type="button" role="tab" aria-selected={quick} className={quick ? "is-active" : ""} onClick={() => setQuick(true)}>
              Quick ITO
            </button>
          </div>
          <p className="lic-ito__hint">
            {direction === "send"
              ? quick
                ? "Quick ITO: the stock leaves this location at once under the quick-transfer policy; the destination confirms what arrives."
                : "Standard ITO: this location is the source. The transfer is raised and approved before dispatch."
              : quick
                ? "Quick ITO from the destination: records stock you already collected from the source. The source confirms the handover or disputes it."
                : "Standard ITO request: this location is the destination. The source approves, dispatches, and you receive."}
          </p>

          <div className="lic-ito__grid">
            <label className="lic-field">
              <span>{direction === "send" ? "Issuing store (source)" : "Receiving outlet (destination)"}</span>
              <input readOnly value={me ? `${me.locationCode} ${me.locationName}` : ""} className="lic-ito__readonly" />
            </label>
            <label className="lic-field">
              <span>{sideLabel}</span>
              <select value={counterpartyId} onChange={(event) => setCounterpartyId(event.target.value)} aria-label={sideLabel}>
                <option value="">{direction === "send" ? "Select destination" : "Select source"}</option>
                {counterparties.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.locationCode} · {location.locationName}
                    {location.plantCode ? ` · Plant ${location.plantCode}` : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {quick && <small className="lic-ito__note">Quick ITO stays inside one property; use a standard ITO for plant-to-plant (301).</small>}

          <div className="lic-transfer-lines">
            {lines.map((line, index) => {
              const info = infoOf(line.materialId);
              const available = availableAtSource(line.materialId);
              return (
                <div key={line.materialId} className="lic-transfer-line">
                  <div>
                    <strong>{info?.description ?? line.materialId}</strong>
                    <small className="lic-mono">
                      {info?.code} ·{" "}
                      {available === undefined
                        ? "checking source stock…"
                        : available === null
                          ? "source stock unknown"
                          : `${formatQty(available)} ${info?.uom ?? ""} available at ${direction === "send" ? "this outlet" : (counterparty?.locationCode ?? "source")}`}
                    </small>
                  </div>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={line.qty}
                    aria-label={`Quantity for ${info?.code ?? "item"}`}
                    onChange={(event) => setLines((current) => current.map((entry, i) => (i === index ? { ...entry, qty: event.target.value } : entry)))}
                  />
                  <button type="button" className="lic-icon-btn" aria-label="Remove line" onClick={() => setLines((current) => current.filter((_, i) => i !== index))}>
                    <X size={15} />
                  </button>
                </div>
              );
            })}
            <label className="lic-field">
              <span>Add item from this outlet</span>
              <select
                value=""
                onChange={(event) => event.target.value && addLine(event.target.value)}
                aria-label="Add item"
              >
                <option value="">Choose from the loaded items</option>
                {addable.map((row) => (
                  <option key={row.materialId} value={row.materialId}>
                    {row.materialCode} · {row.description}
                  </option>
                ))}
              </select>
            </label>
            {direction === "request" && (
              <div className="lic-field">
                <span>Or search any stock material</span>
                <input
                  type="search"
                  value={materialSearch}
                  placeholder="Code or description"
                  aria-label="Search material to request"
                  onChange={(event) => setMaterialSearch(event.target.value)}
                />
                {searchResults.length > 0 && (
                  <ul className="lic-ito__results">
                    {searchResults.map((material) => (
                      <li key={material.id}>
                        <button
                          type="button"
                          onClick={() => {
                            addLine(material.id, { code: material.materialCode, description: material.description, uom: material.baseUom });
                            setMaterialSearch("");
                          }}
                        >
                          <strong className="lic-mono">{material.materialCode}</strong> {material.description}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="lic-ito__grid">
            <label className="lic-field">
              <span>Reason</span>
              <input value={reason} maxLength={300} placeholder="Optional" onChange={(event) => setReason(event.target.value)} />
            </label>
            {!quick && (
              <label className="lic-field">
                <span>Required by</span>
                <input type="date" value={requiredBy} onChange={(event) => setRequiredBy(event.target.value)} />
              </label>
            )}
          </div>
        </div>

        <footer className="lic-modal__foot lic-ito__foot">
          <button type="button" className="lic-btn lic-btn--ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="lic-btn lic-btn--primary" disabled={busy || !counterpartyId || lines.length === 0} onClick={submit}>
            {busy
              ? "Working…"
              : collected
                ? "Record collected stock"
                : quick
                  ? "Send Quick ITO"
                  : direction === "send"
                    ? "Create ITO"
                    : "Request ITO"}
          </button>
        </footer>
      </div>
    </div>
  );
};

export default SilaItoModal;
