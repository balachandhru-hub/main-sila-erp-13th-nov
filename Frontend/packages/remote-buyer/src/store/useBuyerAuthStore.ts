import { create } from 'zustand';
import { getPersonDetail, type PersonDetailDto } from '../api/Buyerapi';
import { isErrorResponse } from '@vosox/shared-ui';

export interface BuyerAuthState {
  personDetail: PersonDetailDto | null;
  personDetailLoading: boolean;
  // Fetches the logged-in buyer's profile once (called at BuyerApp mount, which
  // happens on login success and on a full page reload) and hands it out via
  // the store, so every consumer (Header, ProfileView, chat, ...) reads the
  // same value instead of each re-fetching independently.
  fetchPersonDetail: () => Promise<void>;
  setPersonDetail: (detail: PersonDetailDto) => void;
  reset: () => void;
}

const ROLE_CACHE_KEY = 'buyer-role-name';
const PROFILE_RETRY_DELAYS_MS = [700, 1800, 4000];

/** Role name of the last loaded profile in this session; keeps role-based menus steady while the profile reloads. */
export const readCachedBuyerRoleName = (): string => {
  try {
    return sessionStorage.getItem(ROLE_CACHE_KEY) ?? '';
  } catch {
    return '';
  }
};

const writeCachedBuyerRoleName = (roleName: string | undefined | null) => {
  try {
    if (roleName) sessionStorage.setItem(ROLE_CACHE_KEY, roleName);
    else sessionStorage.removeItem(ROLE_CACHE_KEY);
  } catch {
    // Storage can be unavailable; the live profile still applies.
  }
};

export const useBuyerAuthStore = create<BuyerAuthState>((set) => ({
  personDetail: null,
  personDetailLoading: false,

  fetchPersonDetail: async () => {
    set({ personDetailLoading: true });
    // The profile decides the role-based menus (SILA ME), so a transient failure is retried instead of leaving them reduced.
    for (let attempt = 0; attempt <= PROFILE_RETRY_DELAYS_MS.length; attempt += 1) {
      const result = await getPersonDetail();
      if (!isErrorResponse(result)) {
        writeCachedBuyerRoleName(result.roleName);
        set({ personDetail: result, personDetailLoading: false });
        return;
      }
      if (result.statusCode === 401) break;
      if (attempt < PROFILE_RETRY_DELAYS_MS.length) {
        await new Promise((resolve) => setTimeout(resolve, PROFILE_RETRY_DELAYS_MS[attempt]));
      }
    }
    set({ personDetailLoading: false });
  },

  setPersonDetail: (detail: PersonDetailDto) => {
    set({ personDetail: detail });
  },

  reset: () => {
    writeCachedBuyerRoleName(null);
    set({ personDetail: null, personDetailLoading: false });
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener('session:expired', () => {
    useBuyerAuthStore.getState().reset();
  });
}
