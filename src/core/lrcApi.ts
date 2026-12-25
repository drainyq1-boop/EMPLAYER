export interface LrcLookupResult {
  syncedLyrics: string | null;
  plainLyrics: string | null;
  trackName: string;
  artistName: string;
  source: 'lrclib';
}

const cache = new Map<string, LrcLookupResult | null>();

function makeKey(title: string, artist: string): string {
  return `${artist.trim().toLowerCase()}::${title.trim().toLowerCase()}`;
}

export function pickBestLrclibMatch(
  payload: unknown,
  fallbackTitle: string,
  fallbackArtist: string
): LrcLookupResult | null {
  if (!payload) return null;

  const list = Array.isArray(payload) ? payload : [payload];
  let bestSynced: LrcLookupResult | null = null;
  let bestPlain: LrcLookupResult | null = null;

  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const synced =
      typeof rec.syncedLyrics === 'string' && rec.syncedLyrics.trim() ? rec.syncedLyrics : null;
    const plain =
      typeof rec.plainLyrics === 'string' && rec.plainLyrics.trim() ? rec.plainLyrics : null;
    if (!synced && !plain) continue;

    const entry: LrcLookupResult = {
      syncedLyrics: synced,
      plainLyrics: plain,
      trackName: typeof rec.trackName === 'string' ? rec.trackName : fallbackTitle,
      artistName: typeof rec.artistName === 'string' ? rec.artistName : fallbackArtist,
      source: 'lrclib',
    };

    if (synced && !bestSynced) bestSynced = entry;
    if (plain && !bestPlain) bestPlain = entry;
  }

  return bestSynced ?? bestPlain;
}

export async function fetchLyricsFromLrclib(
  title: string,
  artist: string,
  durationSec?: number,
  signal?: AbortSignal
): Promise<LrcLookupResult | null> {
  const cleanTitle = title.trim();
  const cleanArtist = artist.trim();
  if (!cleanTitle) return null;

  const key = makeKey(cleanTitle, cleanArtist);
  if (cache.has(key)) return cache.get(key) ?? null;

  try {
    // 1. Exact lookup via /api/get
    const getParams = new URLSearchParams({
      track_name: cleanTitle,
      artist_name: cleanArtist,
    });
    if (durationSec && durationSec > 0) {
      getParams.set('duration', String(Math.round(durationSec)));
    }
    const exactRes = await fetch(`https://lrclib.net/api/get?${getParams.toString()}`, { signal });
    if (exactRes.ok) {
      const exactJson = (await exactRes.json()) as unknown;
      const picked = pickBestLrclibMatch(exactJson, cleanTitle, cleanArtist);
      if (picked?.syncedLyrics) {
        cache.set(key, picked);
        return picked;
      }
    }

    // 2. Broader fallback via /api/search
    const searchQuery = [cleanArtist, cleanTitle].filter(Boolean).join(' ');
    const searchRes = await fetch(
      `https://lrclib.net/api/search?q=${encodeURIComponent(searchQuery)}`,
      { signal }
    );
    if (!searchRes.ok) {
      cache.set(key, null);
      return null;
    }
    const searchJson = (await searchRes.json()) as unknown;
    const picked = pickBestLrclibMatch(searchJson, cleanTitle, cleanArtist);
    cache.set(key, picked);
    return picked;
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') {
      throw err;
    }
    return null;
  }
}
