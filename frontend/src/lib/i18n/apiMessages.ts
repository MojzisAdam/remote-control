import i18n from "i18next";

/**
 * Translates a key from the "api" namespace in the current language.
 * Works outside React components (axios interceptors, apiHandler, hooks' callbacks)
 * and is evaluated at call time, so the text follows language changes.
 */
export const tApi = (key: string, options?: Record<string, unknown>): string => i18n.t(key, { ns: "api", ...options });
