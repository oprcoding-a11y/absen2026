/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// In-memory storage fallback when standard localStorage is blocked (e.g. cross-origin iframe security constraints)
const memoryStorage: Record<string, string> = {};

export const safeStorage = {
  getItem(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      console.warn(`[SafeStorage] Blocked or failed reading key "${key}":`, e);
      return memoryStorage[key] || null;
    }
  },

  setItem(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.warn(`[SafeStorage] Blocked or failed writing key "${key}":`, e);
      memoryStorage[key] = value;
    }
  },

  removeItem(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      console.warn(`[SafeStorage] Blocked or failed removing key "${key}":`, e);
      delete memoryStorage[key];
    }
  }
};
