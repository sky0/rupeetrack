/**
 * Pluggable Storage Adapter for RupeeTrack
 * ----------------------------------------
 * Today: LocalStorageAdapter saves everything privately on this device.
 * Later (multi-user publishing): Implement the same 4 async methods backed by
 * Firebase Auth + Firestore (users/{uid}/expenses, users/{uid}/settings/main)
 * or Supabase, then swap `window.storageAdapter` without changing UI code!
 */
(function (global) {
  "use strict";

  const STORAGE_KEY_EXP = "rupeetrack_expenses_v1";
  const STORAGE_KEY_SET = "rupeetrack_settings_v1";

  const DEFAULT_SETTINGS = {
    monthlyBudget: 35000,
    defaultPaymentMethod: "UPI",
    voiceLang: "en-IN",
    currency: "₹",
    sampleBannerDismissed: false,
    isSampleData: true
  };

  class LocalStorageAdapter {
    constructor() {
      this.mode = "local";
      this.userId = "local-device";
    }

    async listExpenses() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_EXP);
        if (!raw) return null;
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }

    async saveExpenses(list) {
      localStorage.setItem(STORAGE_KEY_EXP, JSON.stringify(list));
      return true;
    }

    async getSettings() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_SET);
        return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
      } catch {
        return { ...DEFAULT_SETTINGS };
      }
    }

    async saveSettings(settings) {
      localStorage.setItem(STORAGE_KEY_SET, JSON.stringify(settings));
      return true;
    }
  }

  /**
   * Blueprint for future multi-user cloud sync:
   *
   * class FirestoreAdapter {
   *   constructor(db, auth) { this.db = db; this.auth = auth; this.mode = "cloud"; }
   *   get userCol() { return collection(this.db, "users", this.auth.currentUser.uid, "expenses"); }
   *   async listExpenses() { ... }
   *   async saveExpenses(list) { ... } // or add/update/delete single docs
   *   async getSettings() { ... }
   *   async saveSettings(settings) { ... }
   * }
   */

  global.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
  global.storageAdapter = new LocalStorageAdapter();
})(window);
