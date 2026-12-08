/**
 * Offline draft queue for SILA Store kitchen operations.
 * Does not represent ERP-confirmed stock. Sync must validate server-side.
 */

export type KitchenOfflineStatus =
  | "LOCAL_DRAFT"
  | "PENDING_SYNCHRONIZATION"
  | "SYNCHRONIZING"
  | "SYNCHRONIZED"
  | "CONFLICT"
  | "FAILED"
  | "REQUIRES_REVIEW";

export type KitchenOfflineKind =
  | "PHYSICAL_COUNT"
  | "WASTE_ENTRY"
  | "CHEF_JUSTIFICATION"
  | "MATERIAL_REQUEST"
  | "PRODUCTION_UPDATE"
  | "EVENT_CLOSING_REMARKS"
  | "GUEST_COUNT";

export interface KitchenOfflineOperation {
  clientOperationId: string;
  tenantReference: string;
  userReference: string;
  locationReference: string;
  businessDocumentReference?: string;
  documentVersion?: string;
  kind: KitchenOfflineKind;
  capturedAt: string;
  payload: Record<string, unknown>;
  status: KitchenOfflineStatus;
  retryCount: number;
  serverReference?: string;
  conflictServerValue?: Record<string, unknown>;
}

const STORAGE_KEY = "sila.store.kitchenOfflineQueue.v1";

const readRaw = (): KitchenOfflineOperation[] => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as KitchenOfflineOperation[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeRaw = (rows: KitchenOfflineOperation[]) => {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
};

export const loadKitchenOfflineQueue = (): KitchenOfflineOperation[] => readRaw();

export const enqueueKitchenOffline = (
  input: Omit<KitchenOfflineOperation, "clientOperationId" | "capturedAt" | "status" | "retryCount"> & {
    clientOperationId?: string;
  },
): KitchenOfflineOperation => {
  const op: KitchenOfflineOperation = {
    ...input,
    clientOperationId: input.clientOperationId || `kop-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    capturedAt: new Date().toISOString(),
    status: "PENDING_SYNCHRONIZATION",
    retryCount: 0,
  };
  const next = [op, ...readRaw().filter((row) => row.clientOperationId !== op.clientOperationId)];
  writeRaw(next);
  return op;
};

export const updateKitchenOfflineStatus = (
  clientOperationId: string,
  status: KitchenOfflineStatus,
  patch?: Partial<KitchenOfflineOperation>,
): KitchenOfflineOperation[] => {
  const next = readRaw().map((row) =>
    row.clientOperationId === clientOperationId
      ? { ...row, ...patch, status, retryCount: status === "FAILED" ? row.retryCount + 1 : row.retryCount }
      : row,
  );
  writeRaw(next);
  return next;
};

export const removeKitchenOffline = (clientOperationId: string): KitchenOfflineOperation[] => {
  const next = readRaw().filter((row) => row.clientOperationId !== clientOperationId);
  writeRaw(next);
  return next;
};

/** Duplicate protection: same client operation id must not post twice after sync. */
export const findKitchenOfflineById = (clientOperationId: string): KitchenOfflineOperation | undefined =>
  readRaw().find((row) => row.clientOperationId === clientOperationId);
