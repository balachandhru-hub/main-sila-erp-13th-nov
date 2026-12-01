import axiosInstance from "../axiosInstance";
import { readError } from "../readError";

const BASE = "/api/v1/buyer/sila/preferences";

/** The signed-in user's saved preferences of a screen (per user and tenant on the server); {} when none were saved. */
export const getPreferences = async (scope: string): Promise<unknown> => {
  try {
    return (await axiosInstance.get<unknown>(`${BASE}/${scope}`)).data ?? {};
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not load your saved filters."));
  }
};

export const savePreferences = async (scope: string, payload: unknown): Promise<void> => {
  try {
    await axiosInstance.put(`${BASE}/${scope}`, payload);
  } catch (error: unknown) {
    throw new Error(readError(error, "Could not save your filter settings."));
  }
};
