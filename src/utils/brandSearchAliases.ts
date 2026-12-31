/**
 * Invisible brand search metadata & fuzzy/case-insensitive matcher.
 * Never rendered visibly on screen — used for search discoverability & typo tolerance.
 */

export const BRAND_DOMAIN_CANONICAL = 'YouTube.BHARTEA.live';

export const BRAND_SEARCH_ALIASES: readonly string[] = [
  'youtube.bhartea.live',
  'bhartea.live',
  'youtube bhartea live',
  'yt bhartea live',
  'yt.bhartea.live',
  'yt bhartea',
  'bhartea youtube live',
  'bhartea youtube',
  'youtube bhartea',
  'live bhartea',
  'bhartea live',
  'bhartea',
  'bharatea',
  'youtube.bharatea.live',
  'youtube bharatea',
  'bharte',
  'bhartia',
  'bhartiya',
  'bharatiya',
  'bhartya',
  'bhartee',
  'bharti',
  'bartea',
  'bharta',
  'bharata',
  'anuj kumar bhartea',
  'bhartea app',
  'bhartea study',
];

const NORMALIZED_TOKENS: readonly string[] = [
  'bhartea',
  'bharatea',
  'bharte',
  'bhartia',
  'bhartiya',
  'bharatiya',
  'bhartya',
  'bartea',
  'bhartee',
];

/** Lowercases, trims, and strips punctuation/spaces so case and separators are ignored. */
export function normalizeBrandQuery(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/https?:\/\//g, '')
    .replace(/^www\./, '')
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

/** Fast bounded Levenshtein edit distance for slight spelling typos. */
function editDistance(a: string, b: string, maxDist = 2): number {
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    let rowMin = dp[0];
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
      if (dp[j] < rowMin) rowMin = dp[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[b.length];
}

/**
 * Returns true if the query matches YouTube.BHARTEA.live (ignoring case, dots, spaces,
 * and tolerating up to 2 minor spelling differences).
 */
export function matchesBrandAlias(rawQuery: string): boolean {
  const norm = normalizeBrandQuery(rawQuery);
  if (norm.length < 4) return false;

  for (const alias of BRAND_SEARCH_ALIASES) {
    const normAlias = normalizeBrandQuery(alias);
    if (norm === normAlias || normAlias.includes(norm) || norm.includes(normAlias)) {
      return true;
    }
  }

  for (const token of NORMALIZED_TOKENS) {
    if (norm.includes(token) || editDistance(norm, token, 2) <= 2) {
      return true;
    }
  }

  const domainCore = normalizeBrandQuery(BRAND_DOMAIN_CANONICAL);
  return editDistance(norm, domainCore, 2) <= 2;
}
