import { useCallback, useEffect, useRef, useState } from "react";
import { toastService } from "@vosox/shared-ui";
import { getPreferences, savePreferences } from "../../../api/silaMe/silaPreferencesApi";
import { EMPTY_PREFERENCES, sanitizePreferences, type FlexiFieldDef, type FlexiPreferences } from "./flexiFilterTypes";

const SAVE_DELAY_MS = 600;

/**
 * The user's Flexi Filter layout and saved views of one screen. They load from the server (per user and tenant) and are
 * saved back shortly after each change; the screen works with defaults while they load or when they cannot be reached.
 */
export const useFlexiPreferences = (scope: string, defs: FlexiFieldDef[]) => {
  const [prefs, setPrefs] = useState<FlexiPreferences>(EMPTY_PREFERENCES);
  const [loaded, setLoaded] = useState(false);
  const timer = useRef<number | null>(null);
  const pending = useRef<FlexiPreferences | null>(null);
  const defsRef = useRef(defs);
  defsRef.current = defs;

  useEffect(() => {
    let active = true;
    getPreferences(scope)
      .then((raw) => {
        if (active) setPrefs(sanitizePreferences(defsRef.current, raw));
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
      if (timer.current !== null) window.clearTimeout(timer.current);
      if (pending.current) savePreferences(scope, pending.current).catch(() => undefined);
    };
  }, [scope]);

  const update = useCallback(
    (next: FlexiPreferences) => {
      setPrefs(next);
      pending.current = next;
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        pending.current = null;
        savePreferences(scope, next).catch((err: unknown) => toastService.error(err instanceof Error ? err.message : "Could not save your filter settings."));
      }, SAVE_DELAY_MS);
    },
    [scope],
  );

  return { prefs, loaded, update };
};
