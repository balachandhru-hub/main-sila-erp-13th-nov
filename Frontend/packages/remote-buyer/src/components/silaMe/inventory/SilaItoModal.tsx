import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, ArrowRight, Search, X, Zap } from "lucide-react";
import { toastService } from "@vosox/shared-ui";
import {
  formatQty,
  getLiveInventoryDetail,
  getLocations,
  type SilaLiveInventoryRow,
  type SilaLocation,
} from "../../../api/silaMe/silaInventoryApi";
import { createQuickTransfer, createTransfer } from "../../../api/silaMe/silaMovementsApi";
import MaterialThumb from "../shared/MaterialThumb";
import SilaItoItemPicker from "./SilaItoItemPicker";
import type { ItoPickItem } from "./itoItemPicker";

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
  const [requestedFor, setRequestedFor] = useState("");
  const [receivingPerson, setReceivingPerson] = useState("");
  const [placeSearch, setPlaceSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [allLocations, setAllLocations] = useState<SilaLocation[]>(stockLocations);
  const [extraMaterials, setExtraMaterials] = useState<Record<string, ItoMaterialInfo>>({});
  const [sourceStock, setSourceStock] = useState<Record<string, number | null>>({});
  const [extraStock, setExtraStock] = useState<Record<string, number | null>>({});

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
  const visiblePlaces = useMemo(() => {
    const text = placeSearch.trim().toLowerCase();
    const matches = text
      ? counterparties.filter((location) => `${location.locationCode} ${location.locationName} ${location.plantCode ?? ""}`.toLowerCase().includes(text))
      : counterparties;
    return matches.slice(0, 40);
  }, [counterparties, placeSearch]);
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

  const addItem = (item: ItoPickItem) => {
    setExtraMaterials((current) => ({ ...current, [item.materialId]: { code: item.code, description: item.description, uom: item.uom } }));
    setExtraStock((current) => ({ ...current, [item.materialId]: item.available }));
    setLines((current) => (current.some((line) => line.materialId === item.materialId) ? current : [...current, { materialId: item.materialId, qty: "1" }]));
  };

  const availableHere = (materialId: string): number | null => {
    const row = rows.find((entry) => entry.materialId === materialId);
    return row ? (row.availableQty ?? row.onHandQty) : (extraStock[materialId] ?? null);
  };
  const availableAtSource = (materialId: string): number | null | undefined =>
    direction === "send" ? availableHere(materialId) : sourceStock[`${counterpartyId}:${materialId}`];

  const addedIds = useMemo(() => new Set(lines.map((line) => line.materialId)), [lines]);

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
        requestedForName: requestedFor.trim() || null,
        receivingPersonName: receivingPerson.trim() || null,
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
          <div className="lic-ito2__modes">
            <div className="lic-seg" role="tablist" aria-label="Transfer direction">
              <button type="button" role="tab" aria-selected={direction === "send"} className={direction === "send" ? "is-active" : ""} onClick={() => setDirection("send")}>
                Send from here
              </button>
              <button type="button" role="tab" aria-selected={direction === "request"} className={direction === "request" ? "is-active" : ""} onClick={() => setDirection("request")}>
                Request from source
              </button>
            </div>
            <label className="lic-ito2__quick" title="Quick ITO moves the stock at once inside one property">
              <input type="checkbox" checked={quick} onChange={(event) => setQuick(event.target.checked)} />
              <Zap size={14} /> Quick
            </label>
          </div>
          <p className="lic-ito__hint">
            {direction === "send"
              ? quick
                ? "The stock leaves this location at once; the destination confirms what arrives."
                : "This location is the source. The transfer is approved before dispatch."
              : quick
                ? "Records stock you already collected. The source confirms the handover."
                : "This location is the destination. The source approves and dispatches; you receive."}
          </p>

          <div className="lic-ito2__route" data-testid="ito-route">
            <div className="lic-ito2__end">
              <small>{direction === "send" ? "From (this location)" : "To (this location)"}</small>
              <strong>{me ? `${me.locationCode} · ${me.locationName}` : "Your location"}</strong>
              {me?.plantCode && <span className="lic-mono">Plant {me.plantCode}</span>}
            </div>
            <ArrowRight size={18} className="lic-ito2__arrow" aria-hidden />
            <div className="lic-ito2__end lic-ito2__end--pick">
              <small>{direction === "send" ? "To (destination)" : "From (source)"}</small>
              {counterparty ? (
                <>
                  <strong>{counterparty.locationCode} · {counterparty.locationName}</strong>
                  {counterparty.plantCode && <span className="lic-mono">Plant {counterparty.plantCode}</span>}
                  <button type="button" className="lic-link" onClick={() => setCounterpartyId("")}>Change</button>
                </>
              ) : (
                <span className="lic-ito2__todo">Pick one below</span>
              )}
            </div>
          </div>

          {!counterparty && (
            <div className="lic-ito2__picker">
              <label className="lic-pick__box">
                <Search size={15} aria-hidden />
                <input
                  type="search"
                  value={placeSearch}
                  placeholder={direction === "send" ? "Search destination store or outlet" : "Search source store or outlet"}
                  aria-label="Search location"
                  onChange={(event) => setPlaceSearch(event.target.value)}
                />
              </label>
              <ul className="lic-ito2__places">
                {visiblePlaces.map((location) => (
                  <li key={location.id}>
                    <button type="button" onClick={() => setCounterpartyId(location.id)}>
                      <strong>{location.locationCode} · {location.locationName}</strong>
                      <small>{location.locationType === "STORE" ? "Store" : "Outlet"}{location.plantCode ? ` · Plant ${location.plantCode}` : ""}</small>
                    </button>
                  </li>
                ))}
                {visiblePlaces.length === 0 && <li className="lic-ito2__none">No matching location.</li>}
              </ul>
            </div>
          )}
          {quick && <small className="lic-ito__note">Quick ITO stays inside one property; use a standard ITO for plant-to-plant (301).</small>}

          <div className="lic-transfer-lines">
            <SilaItoItemPicker mode={direction} locationId={locationId} rows={rows} addedIds={addedIds} onPick={addItem} />
            {lines.length === 0 && <p className="lic-ito2__empty">No items yet. Search above by name, code or barcode.</p>}
            {lines.map((line, index) => {
              const info = infoOf(line.materialId);
              const available = availableAtSource(line.materialId);
              return (
                <div key={line.materialId} className="lic-transfer-line">
                  <MaterialThumb description={info?.description} size={36} />
                  <div>
                    <strong>{info?.description ?? line.materialId}</strong>
                    <small className="lic-mono">
                      {info?.code} ·{" "}
                      {available === undefined
                        ? "checking source stock…"
                        : available === null
                          ? "source stock unknown"
                          : `${formatQty(available)} ${info?.uom ?? ""} available at ${direction === "send" ? "this location" : (counterparty?.locationCode ?? "source")}`}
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
          </div>

          <div className="lic-ito__grid">
            <label className="lic-field">
              <span>Requested by (person)</span>
              <input value={requestedFor} maxLength={150} placeholder="Name of the person asking" onChange={(event) => setRequestedFor(event.target.value)} />
            </label>
            <label className="lic-field">
              <span>Receiving person</span>
              <input value={receivingPerson} maxLength={150} placeholder="Name of the person who takes it" onChange={(event) => setReceivingPerson(event.target.value)} />
            </label>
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
