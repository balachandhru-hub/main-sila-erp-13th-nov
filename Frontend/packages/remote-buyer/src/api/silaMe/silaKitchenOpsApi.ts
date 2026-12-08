import axiosInstance from "../axiosInstance";
import { readError } from "../readError";

const BASE = "/api/v1/buyer/sila";

export interface SilaKitchenOpsPolicyDocument {
  inventory?: Record<string, unknown>;
  consumption?: Record<string, unknown>;
  shortage?: Record<string, unknown>;
  recipe?: Record<string, unknown>;
  event?: Record<string, unknown>;
  access?: Record<string, unknown>;
  alerts?: Record<string, unknown>;
}

export interface SilaKitchenOpsPolicy {
  locationId: string;
  locationCode: string;
  locationName: string;
  automaticMseEnabled: boolean;
  shortageQtyTolerance: number;
  shortagePctTolerance: number;
  shortageFinancialTolerance?: number | null;
  shortageThresholdLogic: string;
  physicalCountRequiredForMse: boolean;
  prValidationOnShortage: boolean;
  policy: SilaKitchenOpsPolicyDocument;
  fieldSources: Record<string, string>;
}

export interface SilaKitchenOpsPolicyWrite {
  automaticMseEnabled?: boolean;
  shortageQtyTolerance?: number;
  shortagePctTolerance?: number;
  shortageFinancialTolerance?: number | null;
  shortageThresholdLogic?: string;
  physicalCountRequiredForMse?: boolean;
  prValidationOnShortage?: boolean;
  policy?: SilaKitchenOpsPolicyDocument;
}

export interface SilaKitchenShortageEvaluateRequest {
  locationId: string;
  materialId: string;
  materialCode: string;
  materialName: string;
  uom?: string;
  batch?: string;
  reconciliationPeriod: string;
  openingStock: number;
  receipts: number;
  transfersIn?: number;
  transfersOut?: number;
  accountedConsumption: number;
  recordedWaste?: number;
  physicalStock: number | null;
  unitPrice?: number | null;
  triggerSource?: string;
  evidenceJson?: string;
}

export interface SilaKitchenShortageEvaluateResult {
  outcome: string;
  alertKind: string;
  totalAvailable: number;
  expectedClosing: number;
  unexplainedShortage?: number | null;
  variancePercent?: number | null;
  varianceValue?: number | null;
  enquiryId?: string | null;
  enquiryNumber?: string | null;
  createdNewEnquiry: boolean;
  duplicateSuppressed: boolean;
  countTaskHint?: string | null;
  informationType: string;
  message: string;
}

export const getKitchenOpsPolicy = async (locationId: string): Promise<SilaKitchenOpsPolicy> => {
  try {
    const response = await axiosInstance.get<SilaKitchenOpsPolicy>(`${BASE}/locations/${locationId}/kitchen-ops-policy`);
    return response.data;
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load kitchen operations policy."));
  }
};

export const saveKitchenOpsPolicy = async (
  locationId: string,
  body: SilaKitchenOpsPolicyWrite,
): Promise<SilaKitchenOpsPolicy> => {
  try {
    const response = await axiosInstance.put<SilaKitchenOpsPolicy>(`${BASE}/locations/${locationId}/kitchen-ops-policy`, body);
    return response.data;
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not save kitchen operations policy."));
  }
};

export const evaluateKitchenShortage = async (
  body: SilaKitchenShortageEvaluateRequest,
): Promise<SilaKitchenShortageEvaluateResult> => {
  try {
    const response = await axiosInstance.post<SilaKitchenShortageEvaluateResult>(`${BASE}/kitchen-shortage/evaluate`, body);
    return response.data;
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not evaluate kitchen shortage."));
  }
};

/** Local chicken acceptance payload for API evaluate (TEST 12 / auto MSE). */
export const chickenShortageEvaluatePayload = (locationId: string, materialId: string): SilaKitchenShortageEvaluateRequest => ({
  locationId,
  materialId,
  materialCode: "CHICKEN",
  materialName: "Chicken",
  uom: "KG",
  reconciliationPeriod: "TEST-CHICKEN-5KG",
  openingStock: 2,
  receipts: 3,
  accountedConsumption: 2.75,
  physicalStock: 0,
  unitPrice: 24,
  triggerSource: "MANUAL_TEST",
  evidenceJson: JSON.stringify({ scenario: "chicken-5kg", llm: "none" }),
});
