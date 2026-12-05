import React, { useState } from "react";
import { toastService } from "@vosox/shared-ui";
import {
  identifyStockCountPhoto,
  type SilaStockCountPhotoCandidate,
} from "../../../api/silaMe/silaStockCountApi";

interface CountPhotoIdentifyProps {
  stockCountId: string;
  disabled?: boolean;
  onConfirm: (candidate: SilaStockCountPhotoCandidate) => void;
  onScanBarcodeInstead?: () => void;
}

const pct = (confidence: number | undefined): string => {
  if (confidence == null || Number.isNaN(confidence)) return "";
  return ` · ${Math.round(Math.max(0, Math.min(1, confidence)) * 100)}%`;
};

/**
 * Take Photo — AI Identify via SILA Material Recognition Engine.
 * User must confirm a Material Master candidate before counting. Inventory is not changed.
 */
const CountPhotoIdentify: React.FC<CountPhotoIdentifyProps> = ({
  stockCountId,
  disabled = false,
  onConfirm,
  onScanBarcodeInstead,
}) => {
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<SilaStockCountPhotoCandidate[]>([]);
  const [preferBarcode, setPreferBarcode] = useState(false);

  const run = async (file: File | undefined) => {
    if (!file && !hint.trim()) {
      setMessage("Take a photo or enter a product hint first.");
      return;
    }
    setBusy(true);
    setMessage(null);
    setCandidates([]);
    setPreferBarcode(false);
    try {
      const result = await identifyStockCountPhoto(stockCountId, { photo: file ?? null, hintText: hint });
      setCandidates(result.candidates);
      setPreferBarcode(Boolean(result.preferBarcodeFallback));
      setMessage(result.message || "Search the material. Inventory was not changed.");
      if (result.candidates.length > 0) {
        toastService.success(`${result.candidates.length} material match(es). Confirm one to count.`);
      }
    } catch (err: unknown) {
      const text = err instanceof Error ? err.message : "Photo identification is not available. Search the material.";
      setMessage(text);
      toastService.error(text);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sc-ai" data-testid="count-photo-identify" aria-label="Take photo — AI identify">
      <div className="sila-field">
        <label className="sila-label" htmlFor="sc-ai-hint">Product hint (optional)</label>
        <input
          id="sc-ai-hint"
          className="sila-input"
          value={hint}
          disabled={disabled || busy}
          placeholder="Brand, name, or size"
          onChange={(event) => setHint(event.target.value)}
        />
      </div>
      <div className="sc-finder-row">
        <label className="sila-btn sila-btn--primary">
          {busy ? "Recognising…" : "Take Photo — AI Identify"}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            disabled={disabled || busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              void run(file);
            }}
          />
        </label>
        {!busy && hint.trim() && (
          <button
            type="button"
            className="sila-btn sila-btn--secondary"
            disabled={disabled}
            onClick={() => void run(undefined)}
          >
            Match hint
          </button>
        )}
      </div>
      {message && <p className="sc-sub" role="status">{message}</p>}
      {preferBarcode && onScanBarcodeInstead && (
        <button type="button" className="sila-btn sila-btn--secondary sila-btn--sm" onClick={onScanBarcodeInstead}>
          Scan barcode instead
        </button>
      )}
      {candidates.length > 0 && (
        <ul className="sc-results" aria-label="AI identify candidates">
          {candidates.map((candidate) => (
            <li key={candidate.materialId}>
              <button
                type="button"
                className="sc-result"
                disabled={disabled || busy}
                onClick={() => onConfirm(candidate)}
              >
                <span>
                  Confirm {candidate.materialName}
                  <span className="sc-sub">
                    Material {candidate.materialCode}
                    {pct(candidate.confidence)}
                    {candidate.category ? ` · ${candidate.category}` : ""}
                  </span>
                </span>
                <span className="sc-sub">{candidate.baseUom}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default CountPhotoIdentify;
