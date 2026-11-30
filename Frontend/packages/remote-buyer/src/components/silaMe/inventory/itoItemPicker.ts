import type { SilaLiveInventoryRow } from "../../../api/silaMe/silaInventoryApi";

/** A product the transfer can take. `available` is what the issuing outlet can give (null when not known). */
export interface ItoPickItem {
  materialId: string;
  code: string;
  description: string;
  uom: string;
  available: number | null;
  barcode?: string | null;
}

export const pickItemFromRow = (row: SilaLiveInventoryRow): ItoPickItem => ({
  materialId: row.materialId,
  code: row.materialCode,
  description: row.description,
  uom: row.baseUom ?? "",
  available: row.availableQty ?? row.onHandQty ?? 0,
  barcode: row.barcode ?? null,
});

const norm = (value: string): string => value.toLowerCase().trim();

/** Every word the user typed must appear in the code, description or barcode. */
export const matchesTerm = (item: ItoPickItem, term: string): boolean => {
  const words = norm(term).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = norm(`${item.code} ${item.description} ${item.barcode ?? ""}`);
  return words.every((word) => hay.includes(word));
};

/** Code matches first, then description starts, then the rest; most stock first inside each group. */
export const rankItems = (items: ItoPickItem[], term: string): ItoPickItem[] => {
  const needle = norm(term);
  const score = (item: ItoPickItem): number => {
    if (!needle) return 3;
    const code = norm(item.code);
    if (code === needle || norm(item.barcode ?? "") === needle) return 0;
    if (code.startsWith(needle)) return 1;
    if (norm(item.description).startsWith(needle)) return 2;
    return 3;
  };
  return [...items].sort((a, b) => score(a) - score(b) || (b.available ?? 0) - (a.available ?? 0) || a.code.localeCompare(b.code));
};

/**
 * The picker list: items already loaded on the screen that match, then server hits not already in it.
 * When sending, only items the outlet can actually give are offered.
 */
export const buildPickList = (
  loaded: ItoPickItem[],
  remote: ItoPickItem[],
  term: string,
  mode: "send" | "request",
): ItoPickItem[] => {
  const sendable = (item: ItoPickItem) => mode === "request" || (item.available ?? 0) > 0;
  const seen = new Set<string>();
  const merged: ItoPickItem[] = [];
  for (const item of [...loaded.filter((entry) => matchesTerm(entry, term)), ...remote]) {
    if (seen.has(item.materialId) || !sendable(item)) continue;
    seen.add(item.materialId);
    merged.push(item);
  }
  return rankItems(merged, term);
};
