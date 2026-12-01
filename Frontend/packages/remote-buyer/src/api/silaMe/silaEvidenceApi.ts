import axiosInstance from "../axiosInstance";
import { readError } from "../readError";

const BASE = "/api/v1/buyer/sila/inventory/evidence";

/** The documents a proof photo can be attached to. */
export type SilaEvidenceReference = "ADJUSTMENT" | "STOCK_COUNT" | "GOODS_ISSUE" | "ITO";

export interface SilaInventoryEvidence {
  id: string;
  referenceType: SilaEvidenceReference;
  referenceId: string;
  fileName: string;
  note?: string | null;
  dateCreated: string;
  createdBy: string;
}

export const MAX_EVIDENCE_BYTES = 8 * 1024 * 1024;

export const addInventoryEvidence = async (
  referenceType: SilaEvidenceReference,
  referenceId: string,
  file: File | Blob,
  note?: string | null,
): Promise<SilaInventoryEvidence> => {
  const form = new FormData();
  form.append("referenceType", referenceType);
  form.append("referenceId", referenceId);
  if (note) form.append("note", note);
  form.append("file", file, file instanceof File ? file.name : "evidence.jpg");
  try {
    const response = await axiosInstance.post<SilaInventoryEvidence>(BASE, form, { headers: { "Content-Type": "multipart/form-data" } });
    return response.data;
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not upload the photo."));
  }
};

export const listInventoryEvidence = async (referenceType: SilaEvidenceReference, referenceId: string): Promise<SilaInventoryEvidence[]> => {
  try {
    const response = await axiosInstance.get<SilaInventoryEvidence[]>(BASE, { params: { referenceType, referenceId } });
    return Array.isArray(response.data) ? response.data : [];
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the photos."));
  }
};

export const getInventoryEvidenceFile = async (evidenceId: string): Promise<Blob> => {
  try {
    const response = await axiosInstance.get<Blob>(`${BASE}/${evidenceId}/file`, { responseType: "blob" });
    return response.data;
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load the photo."));
  }
};
