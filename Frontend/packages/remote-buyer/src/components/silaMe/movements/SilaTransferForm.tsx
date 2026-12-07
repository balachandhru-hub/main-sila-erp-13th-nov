import React, { useMemo, useState } from "react";
import { Modal, toastService } from "@vosox/shared-ui";
import type { SilaLocation } from "../../../api/silaMe/silaInventoryApi";
import { createQuickTransfer, createTransfer } from "../../../api/silaMe/silaMovementsApi";
import SilaSearchableSelect, { silaLocationOptions } from "../SilaSearchableSelect";
import MovementLinesEditor, { toLineWrites, validateLines, type MovementLine } from "./MovementLinesEditor";
import { todayInput } from "./movementFormat";

interface SilaTransferFormProps {
  /** Quick: the stock leaves the source at once, no approval. */
  quick: boolean;
  /** All transfer-enabled locations of the organization. */
  locations: SilaLocation[];
  /** Ids of the locations the user works at. */
  myLocationIds: string[];
  onClose: () => void;
  onCreated: (transferId: string) => void;
}

/** New standard transfer request, or a quick transfer sent at once. Same-plant = 311; plant-to-plant = 301. */
const SilaTransferForm: React.FC<SilaTransferFormProps> = ({ quick, locations, myLocationIds, onClose, onCreated }) => {
  // Already collected: the requester took the stock from any location to one of his own locations.
  const [alreadyCollected, setAlreadyCollected] = useState(false);
  const sources = useMemo(
    () => (quick && !alreadyCollected ? locations.filter((location) => myLocationIds.includes(location.id)) : locations),
    [quick, alreadyCollected, locations, myLocationIds],
  );
  const [fromId, setFromId] = useState(sources.length === 1 ? sources[0].id : "");
  const [toId, setToId] = useState("");
  const [requiredBy, setRequiredBy] = useState("");
  const [reason, setReason] = useState("");
  const [requestedFor, setRequestedFor] = useState("");
  const [receivingPerson, setReceivingPerson] = useState("");
  const [lines, setLines] = useState<MovementLine[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const from = locations.find((location) => location.id === fromId);
  const fromPlant = (from?.plantCode || "").trim().toUpperCase();
  // Same-plant outlets/stores (311) or other plants (301). Backend refuses same-plant cross-company.
  const destinations = from
    ? locations.filter((location) => {
        if (location.id === from.id) return false;
        if (alreadyCollected && !myLocationIds.includes(location.id)) return false;
        if (quick) {
          // Quick ITO stays same-plant only (matches Live Inventory Quick ITO policy).
          const toPlant = (location.plantCode || "").trim().toUpperCase();
          return !!fromPlant && !!toPlant && fromPlant === toPlant;
        }
        return true;
      })
    : [];

  const handleCollected = (value: boolean) => {
    setAlreadyCollected(value);
    setFromId("");
    setToId("");
  };

  const handleFrom = (value: string) => {
    setFromId(value);
    const nextFrom = locations.find((location) => location.id === value);
    const currentTo = locations.find((location) => location.id === toId);
    if (!nextFrom || !currentTo || currentTo.id === nextFrom.id) {
      setToId("");
      return;
    }
    if (quick) {
      const nextPlant = (nextFrom.plantCode || "").trim().toUpperCase();
      const toPlant = (currentTo.plantCode || "").trim().toUpperCase();
      if (!nextPlant || !toPlant || nextPlant !== toPlant) setToId("");
    }
  };

  const handleSubmit = async () => {
    if (!fromId || !toId) {
      setFormError("Select the source and the destination.");
      return;
    }
    if (alreadyCollected && !myLocationIds.includes(toId)) {
      setFormError("Record collected stock for a destination you work at.");
      return;
    }
    if (!quick && !myLocationIds.includes(fromId) && !myLocationIds.includes(toId)) {
      setFormError("Request transfers for a location you work at.");
      return;
    }
    const lineError = validateLines(lines);
    if (lineError) {
      setFormError(lineError);
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        fromLocationId: fromId,
        toLocationId: toId,
        reason: reason.trim() || null,
        requestedForName: requestedFor.trim() || null,
        receivingPersonName: receivingPerson.trim() || null,
        requiredBy: requiredBy || null,
        items: toLineWrites(lines),
        alreadyCollected: quick ? alreadyCollected : undefined,
      };
      const id = quick ? await createQuickTransfer(payload) : await createTransfer(payload);
      toastService.success(alreadyCollected ? "Collected stock recorded." : quick ? "Quick transfer sent." : "Transfer requested.");
      onCreated(id);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not save the transfer.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={saving ? () => undefined : onClose}
      size="xl"
      headerProps={{ heading: quick ? "Quick transfer" : "New transfer" }}
      footerProps={{
        primaryButton: { text: quick ? "Send now" : "Request transfer", onClick: handleSubmit, loading: saving, disabled: saving },
        secondaryButton: { text: "Cancel", onClick: onClose, disabled: saving },
      }}
    >
      <div className="sila-root sila-me smov-dialog">
        <div className="sila-alert sila-alert--warning" role="note">
          {quick
            ? alreadyCollected
              ? "Records stock you already took from the source. The source confirms the handover, or disputes it."
              : "Quick transfers are same-plant only (SAP 311). Use a standard transfer for plant-to-plant (SAP 301)."
            : "Same-plant destinations post as SAP 311. Destinations on another plant post as SAP 301 (plant-to-plant)."}
        </div>
        {quick && (
          <label className="sila-choice" htmlFor="smov-transfer-collected">
            <input
              id="smov-transfer-collected"
              type="checkbox"
              checked={alreadyCollected}
              disabled={saving}
              onChange={(event) => handleCollected(event.target.checked)}
            />
            Record already collected
          </label>
        )}
        <div className="sila-form-grid">
          <SilaSearchableSelect
            label="From"
            required
            placeholder="Select the source"
            value={fromId}
            disabled={saving}
            options={silaLocationOptions(sources)}
            onChange={handleFrom}
          />
          <SilaSearchableSelect
            label="To"
            required
            placeholder={from ? "Select the destination" : "Select the source first"}
            value={toId}
            disabled={saving || !from}
            options={silaLocationOptions(destinations)}
            onChange={setToId}
          />
          {!quick && (
            <div className="sila-field">
              <label className="sila-label" htmlFor="smov-transfer-required">Required by</label>
              <input
                id="smov-transfer-required"
                className="sila-input"
                type="date"
                min={todayInput()}
                value={requiredBy}
                disabled={saving}
                onChange={(event) => setRequiredBy(event.target.value)}
              />
            </div>
          )}
          <div className="sila-field">
            <label className="sila-label" htmlFor="smov-transfer-requested-for">Requested by (person)</label>
            <input
              id="smov-transfer-requested-for"
              className="sila-input"
              value={requestedFor}
              maxLength={120}
              placeholder="Who asked for this stock"
              disabled={saving}
              onChange={(event) => setRequestedFor(event.target.value)}
            />
          </div>
          <div className="sila-field">
            <label className="sila-label" htmlFor="smov-transfer-receiving">Receiving person</label>
            <input
              id="smov-transfer-receiving"
              className="sila-input"
              value={receivingPerson}
              maxLength={120}
              placeholder="Who will receive it"
              disabled={saving}
              onChange={(event) => setReceivingPerson(event.target.value)}
            />
          </div>
          <div className="sila-field sila-field--full">
            <label className="sila-label" htmlFor="smov-transfer-reason">Reason</label>
            <input
              id="smov-transfer-reason"
              className="sila-input"
              value={reason}
              maxLength={500}
              disabled={saving}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
        </div>

        <MovementLinesEditor idPrefix="smov-transfer" lines={lines} onChange={setLines} disabled={saving} />

        {formError && <p className="sila-error-text" role="alert">{formError}</p>}
      </div>
    </Modal>
  );
};

export default SilaTransferForm;
