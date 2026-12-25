import type {
  CueParseResult,
  LrcLine,
  RepeatMode,
  ReplayGainMode,
  SortDirection,
  SortField,
  Track,
} from './types';

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatTotalDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0 мин';
  const totalMins = Math.round(totalSeconds / 60);
  if (totalMins < 60) return `${totalMins} мин`;
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hours} ч ${mins} мин` : `${hours} ч`;
}

export function parseLrc(raw: string | undefined): LrcLine[] {
  if (!raw || !raw.trim()) return [];
  const lines = raw.split(/\r?\n/);
  const result: LrcLine[] = [];
  const timeTagRegex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

  for (const line of lines) {
    const matches = [...line.matchAll(timeTagRegex)];
    if (matches.length === 0) continue;

    const text = line.replace(timeTagRegex, '').trim();
    if (!text) continue;

    for (const match of matches) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      const fracStr = match[3] ?? '0';
      const frac =
        fracStr.length === 1
          ? parseInt(fracStr, 10) / 10
          : fracStr.length === 2
            ? parseInt(fracStr, 10) / 100
            : parseInt(fracStr, 10) / 1000;
      result.push({
        timeSec: minutes * 60 + seconds + frac,
        text,
      });
    }
  }

  return result.sort((a, b) => a.timeSec - b.timeSec);
}

export function findActiveLrcIndex(lines: LrcLine[], currentTimeSec: number): number {
  if (lines.length === 0) return -1;
  let active = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].timeSec <= currentTimeSec + 0.15) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}

function unquote(value: string): string {
  return value.trim().replace(/^"(.*)"$/, '$1').trim();
}

function parseCueTimestamp(ts: string): number {
  const parts = ts.trim().split(':').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return 0;
  const [minutes, seconds, frames] = parts;
  return minutes * 60 + seconds + frames / 75;
}

export function parseCueSheet(raw: string, fallbackTotalSec = 2400): CueParseResult {
  const lines = raw.split(/\r?\n/);
  const errors: string[] = [];
  let albumTitle = 'Без названия';
  let albumPerformer = 'Неизвестный исполнитель';
  let fileName = '';

  const draftTracks: Array<{
    index: number;
    title: string;
    performer: string;
    startSec: number;
  }> = [];

  let current: {
    index: number;
    title: string;
    performer: string;
    startSec: number;
    hasIndex01: boolean;
  } | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const upper = line.toUpperCase();

    if (upper.startsWith('FILE ')) {
      const fileMatch = line.match(/^FILE\s+"([^"]+)"/i) ?? line.match(/^FILE\s+(\S+)/i);
      if (fileMatch) fileName = fileMatch[1];
      continue;
    }

    if (upper.startsWith('TRACK ')) {
      if (current) {
        draftTracks.push({
          index: current.index,
          title: current.title || `Трек ${current.index}`,
          performer: current.performer || albumPerformer,
          startSec: current.startSec,
        });
      }
      const trackMatch = line.match(/^TRACK\s+(\d+)/i);
      const index = trackMatch ? parseInt(trackMatch[1], 10) : draftTracks.length + 1;
      current = {
        index,
        title: '',
        performer: '',
        startSec: 0,
        hasIndex01: false,
      };
      continue;
    }

    if (upper.startsWith('TITLE ')) {
      const val = unquote(line.slice(5));
      if (current) current.title = val;
      else albumTitle = val;
      continue;
    }

    if (upper.startsWith('PERFORMER ')) {
      const val = unquote(line.slice(9));
      if (current) current.performer = val;
      else albumPerformer = val;
      continue;
    }

    if (upper.startsWith('INDEX 01 ') && current) {
      current.startSec = parseCueTimestamp(line.slice(9));
      current.hasIndex01 = true;
      continue;
    }
  }

  if (current) {
    draftTracks.push({
      index: current.index,
      title: current.title || `Трек ${current.index}`,
      performer: current.performer || albumPerformer,
      startSec: current.startSec,
    });
  }

  if (draftTracks.length === 0) {
    errors.push('В файле CUE не найдено ни одного блока TRACK.');
  }

  const tracks = draftTracks.map((track, idx) => {
    const next = draftTracks[idx + 1];
    const endSec = next
      ? Math.max(track.startSec + 1, next.startSec)
      : Math.max(track.startSec + 180, fallbackTotalSec);
    return { ...track, endSec };
  });

  return { albumTitle, albumPerformer, fileName, tracks, errors };
}

export function filterAndSortTracks(
  tracks: Track[],
  query: string,
  formatFilter: string,
  sortField: SortField,
  sortDirection: SortDirection
): Track[] {
  const normalizedQuery = query.trim().toLowerCase();
  const normalizedFormat = formatFilter.trim().toUpperCase();

  const filtered = tracks.filter((track) => {
    if (normalizedFormat && normalizedFormat !== 'ALL' && track.format.toUpperCase() !== normalizedFormat) {
      return false;
    }
    if (!normalizedQuery) return true;
    return (
      track.title.toLowerCase().includes(normalizedQuery) ||
      track.artist.toLowerCase().includes(normalizedQuery) ||
      track.album.toLowerCase().includes(normalizedQuery) ||
      track.format.toLowerCase().includes(normalizedQuery)
    );
  });

  const dir = sortDirection === 'asc' ? 1 : -1;
  return [...filtered].sort((a, b) => {
    if (sortField === 'duration') {
      return (a.durationSec - b.durationSec) * dir;
    }
    return a[sortField].localeCompare(b[sortField], 'ru', { sensitivity: 'base' }) * dir;
  });
}

export function computeReplayGainDb(
  mode: ReplayGainMode,
  trackGainDb: number,
  albumGainDb: number
): number {
  if (mode === 'track') return clamp(trackGainDb, -15, 12);
  if (mode === 'album') return clamp(albumGainDb, -15, 12);
  return 0;
}

export function dbToLinearGain(db: number): number {
  return Math.pow(10, db / 20);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function moveQueueItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    fromIndex >= items.length ||
    toIndex < 0 ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function computeNextIndex(
  currentIndex: number,
  length: number,
  repeatMode: RepeatMode,
  shuffle: boolean,
  randomValue = 0.5
): number {
  if (length <= 0) return -1;
  if (repeatMode === 'one' && currentIndex >= 0) return currentIndex;
  if (length === 1) return repeatMode === 'all' ? 0 : -1;

  if (shuffle) {
    const pick = Math.floor(clamp(randomValue, 0, 0.9999) * (length - 1));
    return pick >= currentIndex ? pick + 1 : pick;
  }

  const next = currentIndex + 1;
  if (next < length) return next;
  return repeatMode === 'all' ? 0 : -1;
}

export function computePrevIndex(
  currentIndex: number,
  length: number,
  repeatMode: RepeatMode
): number {
  if (length <= 0) return -1;
  const prev = currentIndex - 1;
  if (prev >= 0) return prev;
  return repeatMode === 'all' ? length - 1 : 0;
}
