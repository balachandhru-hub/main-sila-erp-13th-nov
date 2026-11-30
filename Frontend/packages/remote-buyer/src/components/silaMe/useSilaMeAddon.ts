import { useEffect, useState } from "react";
import { getMyOrganizationModels } from "../../api/modelApi";
import { SILA_ME_MODEL_KEY } from "./silaMeNav";

export interface SilaMeAddon {
  /** The organization has the SILA ME add-on. False until the check finishes. */
  enabled: boolean;
  /** The model check has finished, so screens can load once instead of starting again when the answer arrives. */
  ready: boolean;
}

/** Whether the signed-in organization has the SILA ME add-on; the SILA ME menu is shown only then. */
const CACHE_KEY = "sila-me-addon-enabled";
const RETRY_DELAYS_MS = [800, 2500];

const readCached = (): boolean => {
  try {
    return sessionStorage.getItem(CACHE_KEY) === "1";
  } catch {
    return false;
  }
};

const writeCached = (enabled: boolean) => {
  try {
    sessionStorage.setItem(CACHE_KEY, enabled ? "1" : "0");
  } catch {
    // Storage can be unavailable; the live answer still applies.
  }
};

/**
 * The model list is fetched with a couple of retries, and the last answer of this session keeps the menu steady while a
 * request is slow or fails once, so the SILA ME menus do not vanish on a transient error.
 */
export const useSilaMeAddon = (): SilaMeAddon => {
  const [state, setState] = useState<SilaMeAddon>(() => ({ enabled: readCached(), ready: false }));

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = (attempt: number) => {
      getMyOrganizationModels()
        .then((result) => {
          if (!active) return;
          const enabled = Array.isArray(result) && result.some((model) => model.key === SILA_ME_MODEL_KEY);
          writeCached(enabled);
          setState({ enabled, ready: true });
        })
        .catch(() => {
          if (!active) return;
          if (attempt < RETRY_DELAYS_MS.length) {
            timer = setTimeout(() => load(attempt + 1), RETRY_DELAYS_MS[attempt]);
            return;
          }
          setState((current) => ({ enabled: current.enabled, ready: true }));
        });
    };
    load(0);
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, []);

  return state;
};
