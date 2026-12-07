import axios from "axios";
import axiosInstance from "../axiosInstance";
import { readError } from "../readError";

const BASE = "/api/v1/buyer/sila";

const readBlobError = async (error: unknown, fallback: string): Promise<string> => {
  if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      const data = JSON.parse(await error.response.data.text()) as { message?: string; description?: string };
      return data.description || data.message || fallback;
    } catch {
      return fallback;
    }
  }
  return readError(error, fallback);
};

export const saveBlob = (blob: Blob, fileName: string): void => {
  const link = document.createElement("a");
  const href = URL.createObjectURL(blob);
  link.href = href;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
};

export interface SilaTransfersExcelFilters {
  fromDate?: string;
  toDate?: string;
  /** Comma separated statuses; empty for all. */
  status?: string;
  mode?: string;
  fromLocationId?: string;
  toLocationId?: string;
}

/** Excel of the internal transfers (summary, transfers with people and SAP document, and lines). */
export const downloadTransfersExcel = async (filters: SilaTransfersExcelFilters): Promise<void> => {
  try {
    const response = await axiosInstance.get<Blob>(`${BASE}/transfers/export`, {
      params: { ...filters, status: filters.status || undefined, mode: filters.mode || undefined },
      responseType: "blob",
    });
    saveBlob(response.data, `internal-transfers-${new Date().toISOString().slice(0, 10)}.xlsx`);
  } catch (error: unknown) {
    throw new Error(await readBlobError(error, "Could not download the transfers."));
  }
};

export interface SilaTableExcel {
  title: string;
  subtitle?: string;
  sheetName?: string;
  columns: string[];
  rows: Array<Array<string | number | null>>;
}

/** Writes a table the screen already holds as an Excel workbook. */
export const downloadTableExcel = async (table: SilaTableExcel, fileName: string): Promise<void> => {
  try {
    const response = await axiosInstance.post<Blob>(`${BASE}/reports/xlsx`, table, { responseType: "blob" });
    saveBlob(response.data, fileName.endsWith(".xlsx") ? fileName : `${fileName}.xlsx`);
  } catch (error: unknown) {
    throw new Error(await readBlobError(error, "Could not build the Excel file."));
  }
};
