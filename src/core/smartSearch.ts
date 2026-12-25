import type { SortDirection, SortField, Track } from './types';

const EN_LAYOUT_CHARS = "`qwertyuiop[]asdfghjkl;'zxcvbnm,./";
const RU_LAYOUT_CHARS = 'ёйцукенгшщзхъфывапролджэячсмитьбю.';

const EN_TO_RU_LAYOUT: Record<string, string> = {};
const RU_TO_EN_LAYOUT: Record<string, string> = {};

for (let i = 0; i < EN_LAYOUT_CHARS.length; i += 1) {
  const en = EN_LAYOUT_CHARS[i];
  const ru = RU_LAYOUT_CHARS[i];
  EN_TO_RU_LAYOUT[en] = ru;
  RU_TO_EN_LAYOUT[ru] = en;
}

export function convertLayoutEnToRu(input: string): string {
  return input
    .toLowerCase()
    .split('')
    .map((ch) => EN_TO_RU_LAYOUT[ch] ?? ch)
    .join('');
}

export function convertLayoutRuToEn(input: string): string {
  return input
    .toLowerCase()
    .split('')
    .map((ch) => RU_TO_EN_LAYOUT[ch] ?? ch)
    .join('');
}

const CYR_TO_LAT_MAP: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'yo',
  ж: 'zh',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'sch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
};

const LAT_DIGRAPHS: Array<[string, string]> = [
  ['sch', 'щ'],
  ['sh', 'ш'],
  ['ch', 'ч'],
  ['zh', 'ж'],
  ['ts', 'ц'],
  ['yu', 'ю'],
  ['ya', 'я'],
  ['yo', 'ё'],
  ['th', 'т'],
  ['ph', 'ф'],
  ['ck', 'к'],
  ['qu', 'кв'],
];

const LAT_TO_CYR_MAP: Record<string, string> = {
  a: 'а',
  b: 'б',
  c: 'к',
  d: 'д',
  e: 'е',
  f: 'ф',
  g: 'г',
  h: 'х',
  i: 'и',
  j: 'дж',
  k: 'к',
  l: 'л',
  m: 'м',
  n: 'н',
  o: 'о',
  p: 'п',
  q: 'к',
  r: 'р',
  s: 'с',
  t: 'т',
  u: 'у',
  v: 'в',
  w: 'в',
  x: 'кс',
  y: 'й',
  z: 'з',
};

const MUSIC_TERM_RU_TO_EN: Array<[string, string]> = [
  ['эмбиент', 'ambient'],
  ['ло-фай', 'lofi'],
  ['лофай', 'lofi'],
  ['ло фи', 'lofi'],
  ['синтвейв', 'synthwave'],
  ['джаз', 'jazz'],
  ['классика', 'classical'],
  ['фортепиано', 'piano'],
  ['пианино', 'piano'],
  ['гитара', 'guitar'],
  ['рок', 'rock'],
  ['электроника', 'electronic'],
  ['даунтемпо', 'downtempo'],
  ['чиллаут', 'chillout'],
  ['чилл', 'chill'],
  ['медитация', 'meditation'],
  ['дождь', 'rain'],
  ['моцарт', 'mozart'],
  ['бетховен', 'beethoven'],
  ['шопен', 'chopin'],
  ['вивальди', 'vivaldi'],
  ['чайковский', 'tchaikovsky'],
  ['бах', 'bach'],
  ['билли айлиш', 'billie eilish'],
  ['билли эйлиш', 'billie eilish'],
  ['нирвана', 'nirvana'],
  ['радиохед', 'radiohead'],
  ['дафт панк', 'daft punk'],
  ['пинк флойд', 'pink floyd'],
  ['космос', 'space'],
  ['ночь', 'night'],
];

export function transliterateRuToEn(input: string): string {
  let text = input.toLowerCase();
  for (const [ru, en] of MUSIC_TERM_RU_TO_EN) {
    if (text.includes(ru)) {
      text = text.split(ru).join(en);
    }
  }
  return text
    .split('')
    .map((ch) => CYR_TO_LAT_MAP[ch] ?? ch)
    .join('');
}

export function transliterateEnToRu(input: string): string {
  let text = input.toLowerCase();
  for (const [ru, en] of MUSIC_TERM_RU_TO_EN) {
    if (text.includes(en)) {
      text = text.split(en).join(ru);
    }
  }
  for (const [lat, cyr] of LAT_DIGRAPHS) {
    text = text.split(lat).join(cyr);
  }
  return text
    .split('')
    .map((ch) => LAT_TO_CYR_MAP[ch] ?? ch)
    .join('');
}

export function hasCyrillic(input: string): boolean {
  return /[а-яё]/i.test(input);
}

export function hasLatin(input: string): boolean {
  return /[a-z]/i.test(input);
}

/**
 * Computes Damerau-Levenshtein distance (handles substitutions, insertions, deletions, and adjacent swaps).
 */
export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

export function expandSearchVariants(rawQuery: string): string[] {
  const trimmed = rawQuery.trim().toLowerCase();
  if (!trimmed) return [];

  const variants = new Set<string>([trimmed]);

  if (hasLatin(trimmed)) {
    const ruLayout = convertLayoutEnToRu(trimmed);
    variants.add(ruLayout);
    variants.add(transliterateEnToRu(trimmed));
  }

  if (hasCyrillic(trimmed)) {
    const enLayout = convertLayoutRuToEn(trimmed);
    variants.add(enLayout);
    variants.add(transliterateRuToEn(trimmed));
  }

  return [...variants].filter(Boolean);
}

/**
 * Returns the best Latin query string for remote catalogs like Internet Archive
 * (handles Russian layout mistakes like 'd,btyn' -> 'эмбиент' -> 'ambient' as well as Cyrillic queries).
 */
export function resolveRemoteCatalogQuery(rawQuery: string): string {
  const trimmed = rawQuery.trim().toLowerCase();
  if (!trimmed) return 'ambient';

  // First check if a Cyrillic query maps directly via dictionary/transliteration
  if (hasCyrillic(trimmed)) {
    return transliterateRuToEn(trimmed);
  }

  // Check if Latin input is actually Russian typed on QWERTY (e.g. 'd,btyn' / 'nb[fz ufdfym')
  const asRu = convertLayoutEnToRu(trimmed);
  for (const [ru, en] of MUSIC_TERM_RU_TO_EN) {
    if (asRu.includes(ru)) {
      return transliterateRuToEn(asRu);
    }
  }

  return trimmed;
}

function tokenFuzzyMatch(queryToken: string, candidateText: string): number {
  if (!queryToken) return 0;
  if (candidateText.includes(queryToken)) return 1;

  const words = candidateText.split(/[\s\-_.,:;()«»"']+/g).filter(Boolean);
  const maxAllowedDist = queryToken.length <= 3 ? 1 : queryToken.length <= 6 ? 2 : 3;

  let best = 0;
  for (const word of words) {
    // Prefix tolerance helps partial typing feel instant
    if (word.startsWith(queryToken.slice(0, Math.max(2, queryToken.length - 1)))) {
      best = Math.max(best, 0.72);
    }
    const dist = levenshteinDistance(queryToken, word);
    if (dist <= maxAllowedDist) {
      const score = Math.max(0.35, 1 - dist / Math.max(queryToken.length, word.length));
      best = Math.max(best, score);
    }
  }
  return best;
}

/**
 * Scores a track against a raw query using exact matching, keyboard layout switching,
 * bidirectional transliteration, and Damerau-Levenshtein fuzzy search.
 * Returns 0 if no match, or (0..1] relevance score.
 */
export function scoreTrackSmartMatch(track: Track, rawQuery: string): number {
  const variants = expandSearchVariants(rawQuery);
  if (variants.length === 0) return 1;

  const haystacks = [
    track.title.toLowerCase(),
    track.artist.toLowerCase(),
    track.album.toLowerCase(),
    track.format.toLowerCase(),
  ];
  const combined = haystacks.join(' ');
  const combinedTranslitEn = transliterateRuToEn(combined);

  let bestScore = 0;

  for (const variant of variants) {
    if (haystacks[0].includes(variant)) {
      bestScore = Math.max(bestScore, 1.0);
      continue;
    }
    if (combined.includes(variant) || combinedTranslitEn.includes(variant)) {
      bestScore = Math.max(bestScore, 0.9);
      continue;
    }

    const tokens = variant.split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;

    let sum = 0;
    let allMatched = true;
    for (const token of tokens) {
      const tokenScore = Math.max(
        tokenFuzzyMatch(token, combined),
        tokenFuzzyMatch(token, combinedTranslitEn)
      );
      if (tokenScore === 0) {
        allMatched = false;
        break;
      }
      sum += tokenScore;
    }

    if (allMatched) {
      bestScore = Math.max(bestScore, (sum / tokens.length) * 0.85);
    }
  }

  return bestScore;
}

export function smartFilterAndSortTracks(
  tracks: Track[],
  query: string,
  formatFilter: string,
  sortField: SortField,
  sortDirection: SortDirection
): { tracks: Track[]; resolvedHint: string | null } {
  const normalizedFormat = formatFilter.trim().toUpperCase();
  const trimmedQuery = query.trim();

  let matched: Array<{ track: Track; score: number }> = [];

  for (const track of tracks) {
    if (
      normalizedFormat &&
      normalizedFormat !== 'ALL' &&
      track.format.toUpperCase() !== normalizedFormat
    ) {
      continue;
    }
    const score = trimmedQuery ? scoreTrackSmartMatch(track, trimmedQuery) : 1;
    if (score > 0) {
      matched.push({ track, score });
    }
  }

  const dir = sortDirection === 'asc' ? 1 : -1;
  matched = matched.sort((a, b) => {
    if (trimmedQuery && Math.abs(b.score - a.score) > 0.15) {
      return b.score - a.score;
    }
    if (sortField === 'duration') {
      return (a.track.durationSec - b.track.durationSec) * dir;
    }
    return a.track[sortField].localeCompare(b.track[sortField], 'ru', { sensitivity: 'base' }) * dir;
  });

  // Provide helpful layout hint when query was pure Latin matching Russian tracks
  let resolvedHint: string | null = null;
  if (trimmedQuery && hasLatin(trimmedQuery) && matched.length > 0) {
    const ruLayout = convertLayoutEnToRu(trimmedQuery);
    if (ruLayout !== trimmedQuery.toLowerCase()) {
      const directHit = tracks.some((t) =>
        `${t.title} ${t.artist} ${t.album}`.toLowerCase().includes(trimmedQuery.toLowerCase())
      );
      const layoutHit = tracks.some((t) =>
        `${t.title} ${t.artist} ${t.album}`.toLowerCase().includes(ruLayout)
      );
      if (!directHit && layoutHit) {
        resolvedHint = ruLayout;
      }
    }
  }

  return { tracks: matched.map((m) => m.track), resolvedHint };
}
