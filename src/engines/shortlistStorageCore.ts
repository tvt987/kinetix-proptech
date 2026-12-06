/**
 * Kinetix PropTech — Lightweight T=0 Shortlist & Vault Badge Count Storage
 * Zero dependency on vipPassEngine QR generator so initial entry JS remains lean.
 */
export const SHORTLIST_STORAGE_KEY = 'kinetix_shortlist_v2';
export const VIP_PASSES_STORAGE_KEY = 'kinetix_vip_passes_v2';
export const DEPOSIT_HOLDS_STORAGE_KEY = 'kinetix_deposit_holds_v2';

export function resolveBrowserStorage(explicit?: Storage): Storage | null {
  if (explicit) return explicit;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadShortlistIds(validResidenceIds: string[], explicitStorage?: Storage): string[] {
  const storage = resolveBrowserStorage(explicitStorage);
  if (!storage) return [];
  try {
    const raw = storage.getItem(SHORTLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validSet = new Set(validResidenceIds);
    const deduped: string[] = [];
    for (const item of parsed) {
      if (typeof item === 'string' && validSet.has(item) && !deduped.includes(item)) {
        deduped.push(item);
      }
    }
    return deduped;
  } catch {
    return [];
  }
}

export function saveShortlistIds(ids: string[], explicitStorage?: Storage): void {
  const storage = resolveBrowserStorage(explicitStorage);
  if (!storage) return;
  try {
    storage.setItem(SHORTLIST_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota / privacy mode errors gracefully
  }
}

export function countSavedVipPasses(explicitStorage?: Storage): number {
  const storage = resolveBrowserStorage(explicitStorage);
  if (!storage) return 0;
  try {
    const raw = storage.getItem(VIP_PASSES_STORAGE_KEY);
    if (!raw) return 0;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}
