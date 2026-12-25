import { DEFAULT_EQ_STATE, DEFAULT_SETTINGS, INITIAL_PLAYLISTS, INITIAL_TRACKS } from './seedData';
import type { StoredState } from './types';

const STORAGE_KEY = 'emerald-player-state-v2';

export function createDefaultStoredState(): StoredState {
  return {
    playlists: INITIAL_PLAYLISTS,
    favoriteIds: ['trk-nocturne-01', 'trk-rain-03'],
    eq: { ...DEFAULT_EQ_STATE, bands: [...DEFAULT_EQ_STATE.bands] },
    settings: { ...DEFAULT_SETTINGS },
    queueIds: INITIAL_TRACKS.map((t) => t.id),
    currentTrackId: INITIAL_TRACKS[0].id,
  };
}

export function loadStoredState(): StoredState {
  const fallback = createDefaultStoredState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    const rawBlur = parsed.settings?.blurQuality;
    const safeBlur =
      rawBlur === 'off' || rawBlur === 'eco' || rawBlur === 'standard' ? rawBlur : 'off';

    return {
      playlists: Array.isArray(parsed.playlists) ? parsed.playlists : fallback.playlists,
      favoriteIds: Array.isArray(parsed.favoriteIds) ? parsed.favoriteIds : fallback.favoriteIds,
      eq: parsed.eq
        ? {
            ...fallback.eq,
            ...parsed.eq,
            bands:
              Array.isArray(parsed.eq.bands) && parsed.eq.bands.length === 10
                ? parsed.eq.bands
                : fallback.eq.bands,
          }
        : fallback.eq,
      settings: parsed.settings
        ? { ...fallback.settings, ...parsed.settings, blurQuality: safeBlur }
        : fallback.settings,
      queueIds:
        Array.isArray(parsed.queueIds) && parsed.queueIds.length > 0
          ? parsed.queueIds
          : fallback.queueIds,
      currentTrackId:
        typeof parsed.currentTrackId === 'string' ? parsed.currentTrackId : fallback.currentTrackId,
    };
  } catch {
    return fallback;
  }
}

export function saveStoredState(state: StoredState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
