import React, { useEffect, useMemo, useRef, useState } from "react";
import { Camera, ImagePlus, X } from "lucide-react";
import { toastService } from "@vosox/shared-ui";
import {
  MAX_EVIDENCE_BYTES,
  addInventoryEvidence,
  getInventoryEvidenceFile,
  listInventoryEvidence,
  type SilaEvidenceReference,
  type SilaInventoryEvidence,
} from "../../../api/silaMe/silaEvidenceApi";
import "./EvidencePicker.css";

const ACCEPTED = ["image/jpeg", "image/png"];
export const MAX_EVIDENCE_FILES = 10;

/** Uploads staged proof photos to a document that was just created. Returns how many failed. */
export const uploadEvidenceFiles = async (referenceType: SilaEvidenceReference, referenceId: string, files: File[]): Promise<number> => {
  let failed = 0;
  for (const file of files) {
    try {
      await addInventoryEvidence(referenceType, referenceId, file);
    } catch {
      failed += 1;
    }
  }
  return failed;
};

interface EvidencePickerProps {
  files: File[];
  onChange: (files: File[]) => void;
  label?: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  max?: number;
}

const checkFiles = (incoming: File[], current: number, max: number): File[] => {
  const accepted: File[] = [];
  for (const file of incoming) {
    if (!ACCEPTED.includes(file.type)) {
      toastService.error(`${file.name}: only JPEG or PNG photos can be attached.`);
    } else if (file.size > MAX_EVIDENCE_BYTES) {
      toastService.error(`${file.name}: the photo is larger than 8 MB.`);
    } else if (current + accepted.length >= max) {
      toastService.error(`At most ${max} photos can be attached.`);
      break;
    } else {
      accepted.push(file);
    }
  }
  return accepted;
};

const StagedThumb: React.FC<{ file: File; onRemove: () => void; disabled?: boolean }> = ({ file, onRemove, disabled }) => {
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <span className="evp__thumb">
      <img src={url} alt={file.name} />
      <button type="button" className="evp__remove" aria-label={`Remove ${file.name}`} disabled={disabled} onClick={onRemove}>
        <X size={12} aria-hidden />
      </button>
    </span>
  );
};

/** Take a photo or upload pictures as proof; the photos are saved with the document by the screen that owns the picker. */
const EvidencePicker: React.FC<EvidencePickerProps> = ({
  files,
  onChange,
  label = "Proof photos",
  hint = "Take a photo or upload pictures as evidence (JPEG or PNG, max 8 MB each).",
  required = false,
  disabled = false,
  max = MAX_EVIDENCE_FILES,
}) => {
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);

  const add = (list: FileList | null) => {
    if (!list) return;
    const accepted = checkFiles(Array.from(list), files.length, max);
    if (accepted.length > 0) onChange([...files, ...accepted]);
  };

  return (
    <div className="evp" data-testid="evidence-picker">
      <div className="evp__head">
        <span className="evp__label">
          {label}
          {required && <span className="sila-required">*</span>}
        </span>
        <span className="evp__actions">
          <button type="button" className="evp__btn" disabled={disabled} onClick={() => cameraRef.current?.click()}>
            <Camera size={14} aria-hidden /> Take photo
          </button>
          <button type="button" className="evp__btn" disabled={disabled} onClick={() => uploadRef.current?.click()}>
            <ImagePlus size={14} aria-hidden /> Upload
          </button>
        </span>
      </div>
      <input
        ref={cameraRef}
        type="file"
        accept="image/jpeg,image/png"
        capture="environment"
        hidden
        data-testid="evidence-camera"
        onChange={(event) => {
          add(event.target.files);
          event.target.value = "";
        }}
      />
      <input
        ref={uploadRef}
        type="file"
        accept="image/jpeg,image/png"
        multiple
        hidden
        data-testid="evidence-upload"
        onChange={(event) => {
          add(event.target.files);
          event.target.value = "";
        }}
      />
      {files.length > 0 ? (
        <div className="evp__list">
          {files.map((file, index) => (
            <StagedThumb key={`${file.name}-${file.size}-${index}`} file={file} disabled={disabled} onRemove={() => onChange(files.filter((_, i) => i !== index))} />
          ))}
        </div>
      ) : (
        <p className="evp__hint">{hint}</p>
      )}
    </div>
  );
};

export default EvidencePicker;

const SavedThumb: React.FC<{ item: SilaInventoryEvidence; onOpen: (url: string) => void }> = ({ item, onOpen }) => {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    getInventoryEvidenceFile(item.id)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => undefined);
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item.id]);
  if (!url) return <span className="evp__thumb evp__thumb--loading" aria-label={`Loading ${item.fileName}`} />;
  return (
    <button type="button" className="evp__thumb" aria-label={`Open ${item.fileName}`} onClick={() => onOpen(url)}>
      <img src={url} alt={item.fileName} />
    </button>
  );
};

interface EvidenceGalleryProps {
  referenceType: SilaEvidenceReference;
  referenceId: string;
  /** Adds new photos to a document that already exists. */
  canAdd?: boolean;
  title?: string;
}

/** The proof photos saved against a document, with an option to add more. */
export const EvidenceGallery: React.FC<EvidenceGalleryProps> = ({ referenceType, referenceId, canAdd = true, title = "Proof photos" }) => {
  const [items, setItems] = useState<SilaInventoryEvidence[]>([]);
  const [staged, setStaged] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);

  const load = async () => {
    try {
      setItems(await listInventoryEvidence(referenceType, referenceId));
    } catch {
      setItems([]);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [referenceType, referenceId]);

  const save = async () => {
    setSaving(true);
    const failed = await uploadEvidenceFiles(referenceType, referenceId, staged);
    setSaving(false);
    if (failed > 0) toastService.error(`${failed} photo(s) could not be saved.`);
    else toastService.success("Photos saved.");
    setStaged([]);
    await load();
  };

  if (!canAdd && items.length === 0) return null;

  return (
    <div className="evp evp--gallery" data-testid="evidence-gallery">
      <div className="evp__head">
        <span className="evp__label">{title}{items.length > 0 ? ` (${items.length})` : ""}</span>
      </div>
      {items.length > 0 && (
        <div className="evp__list">
          {items.map((item) => (
            <SavedThumb key={item.id} item={item} onOpen={setViewer} />
          ))}
        </div>
      )}
      {canAdd && (
        <>
          <EvidencePicker files={staged} onChange={setStaged} label="Add photos" disabled={saving} max={Math.max(0, MAX_EVIDENCE_FILES - items.length)} />
          {staged.length > 0 && (
            <button type="button" className="evp__save" disabled={saving} onClick={save}>
              {saving ? "Saving..." : `Save ${staged.length} photo${staged.length > 1 ? "s" : ""}`}
            </button>
          )}
        </>
      )}
      {viewer && (
        <div className="evp__viewer" role="dialog" aria-modal="true" aria-label="Photo" onClick={() => setViewer(null)}>
          <img src={viewer} alt="Proof" />
        </div>
      )}
    </div>
  );
};
