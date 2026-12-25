import type { FreeMusicFile, FreeMusicRelease } from './types';

const ALLOWED_AUDIO_EXT = new Set(['mp3', 'flac', 'ogg', 'opus', 'm4a', 'wav']);

function sanitizeQuery(raw: string): string {
  return raw.replace(/[^\p{L}\p{N}\s\-_.'&]/gu, ' ').trim().slice(0, 120);
}

function parseLengthToSec(length: string | number | undefined): number {
  if (typeof length === 'number' && Number.isFinite(length)) return Math.max(0, Math.round(length));
  if (typeof length !== 'string') return 0;
  const trimmed = length.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) return Math.round(parseFloat(trimmed));
  const parts = trimmed.split(':').map((p) => parseInt(p, 10));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

function cleanTrackTitle(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '');
  return withoutExt.replace(/_/g, ' ').replace(/^\d+[\s.\-_]+/, '').trim() || withoutExt;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} МБ`;
  return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
}

export function parseArchiveSearchDocs(docs: unknown): FreeMusicRelease[] {
  if (!Array.isArray(docs)) return [];
  const results: FreeMusicRelease[] = [];

  for (const item of docs) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const identifier = typeof rec.identifier === 'string' ? rec.identifier.trim() : '';
    if (!identifier) continue;

    const rawTitle = rec.title;
    const title = Array.isArray(rawTitle)
      ? String(rawTitle[0] ?? identifier)
      : typeof rawTitle === 'string'
        ? rawTitle
        : identifier;

    const rawCreator = rec.creator;
    const creator = Array.isArray(rawCreator)
      ? String(rawCreator[0] ?? 'Независимый автор')
      : typeof rawCreator === 'string'
        ? rawCreator
        : 'Независимый автор';

    const year =
      typeof rec.year === 'string' || typeof rec.year === 'number'
        ? String(rec.year).slice(0, 4)
        : undefined;

    const downloads =
      typeof rec.downloads === 'number' && Number.isFinite(rec.downloads) ? rec.downloads : 0;

    const licenseUrl = typeof rec.licenseurl === 'string' ? rec.licenseurl : undefined;

    results.push({
      identifier,
      title: title.trim(),
      creator: creator.trim(),
      year,
      downloads,
      licenseUrl,
      coverUrl: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
      pageUrl: `https://archive.org/details/${encodeURIComponent(identifier)}`,
    });
  }

  return results;
}

export function parseArchiveFiles(
  identifier: string,
  filesRaw: unknown,
  formatFilter = 'ALL'
): FreeMusicFile[] {
  if (!Array.isArray(filesRaw)) return [];
  const wanted = formatFilter.toUpperCase();
  const safeId = encodeURIComponent(identifier);
  const files: FreeMusicFile[] = [];

  for (const entry of filesRaw) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const name = typeof rec.name === 'string' ? rec.name : '';
    if (!name) continue;

    const extMatch = name.match(/\.([a-z0-9]+)$/i);
    const ext = extMatch ? extMatch[1].toLowerCase() : '';
    if (!ALLOWED_AUDIO_EXT.has(ext)) continue;

    const fmtUpper = ext.toUpperCase();
    if (wanted !== 'ALL' && fmtUpper !== wanted) continue;

    const rawTitle = typeof rec.title === 'string' && rec.title.trim() ? rec.title.trim() : '';
    const sizeBytes =
      typeof rec.size === 'string'
        ? parseInt(rec.size, 10) || 0
        : typeof rec.size === 'number'
          ? rec.size
          : 0;
    const durationSec = parseLengthToSec(
      typeof rec.length === 'string' || typeof rec.length === 'number' ? rec.length : undefined
    );

    const encodedPath = name
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');

    files.push({
      name,
      title: rawTitle || cleanTrackTitle(name),
      format: fmtUpper,
      sizeBytes,
      durationSec,
      downloadUrl: `https://archive.org/download/${safeId}/${encodedPath}`,
    });
  }

  return files
    .sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true }))
    .slice(0, 30);
}

/**
 * Searches the public, legal Creative Commons & Public Domain audio catalog on Internet Archive.
 */
export async function searchFreeMusic(
  query: string,
  signal?: AbortSignal
): Promise<FreeMusicRelease[]> {
  const clean = sanitizeQuery(query);
  const term = clean || 'ambient';
  const lucene = `mediatype:audio AND licenseurl:*creativecommons* AND (${term})`;
  const params = new URLSearchParams({
    q: lucene,
    rows: '16',
    page: '1',
    output: 'json',
  });
  params.append('fl[]', 'identifier');
  params.append('fl[]', 'title');
  params.append('fl[]', 'creator');
  params.append('fl[]', 'year');
  params.append('fl[]', 'downloads');
  params.append('fl[]', 'licenseurl');
  params.append('sort[]', 'downloads desc');

  const response = await fetch(`https://archive.org/advancedsearch.php?${params.toString()}`, {
    signal,
  });
  if (!response.ok) {
    throw new Error('Каталог временно недоступен. Попробуйте повторить запрос позже.');
  }
  const json = (await response.json()) as { response?: { docs?: unknown } };
  return parseArchiveSearchDocs(json.response?.docs);
}

export async function fetchReleaseAudioFiles(
  identifier: string,
  formatFilter = 'ALL',
  signal?: AbortSignal
): Promise<FreeMusicFile[]> {
  const response = await fetch(
    `https://archive.org/metadata/${encodeURIComponent(identifier)}/files`,
    { signal }
  );
  if (!response.ok) {
    throw new Error('Не удалось загрузить список файлов релиза.');
  }
  const json = (await response.json()) as { result?: unknown };
  return parseArchiveFiles(identifier, json.result, formatFilter);
}
