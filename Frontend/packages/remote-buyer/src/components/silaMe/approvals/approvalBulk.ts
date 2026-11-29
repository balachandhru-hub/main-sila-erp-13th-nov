export interface BulkFailure {
  id: string;
  message: string;
}

export interface BulkResult {
  succeeded: string[];
  failed: BulkFailure[];
}

/** Runs one action per id, one after another so approval levels and numbering stay in order; a failure does not stop the rest. */
export const runBulk = async (ids: readonly string[], action: (id: string) => Promise<unknown>): Promise<BulkResult> => {
  const result: BulkResult = { succeeded: [], failed: [] };
  for (const id of ids) {
    try {
      await action(id);
      result.succeeded.push(id);
    } catch (error: unknown) {
      result.failed.push({ id, message: error instanceof Error ? error.message : "Failed." });
    }
  }
  return result;
};

/** "3 approved" or "2 approved, 1 failed" for the toast after a bulk action. */
export const bulkSummary = (result: BulkResult, doneWord: string): string => {
  const done = `${result.succeeded.length} ${doneWord}`;
  return result.failed.length === 0 ? done : `${done}, ${result.failed.length} failed`;
};

export const toggleId = (selected: ReadonlySet<string>, id: string): Set<string> => {
  const next = new Set(selected);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
};

export const allSelected = (selected: ReadonlySet<string>, ids: readonly string[]): boolean =>
  ids.length > 0 && ids.every((id) => selected.has(id));
