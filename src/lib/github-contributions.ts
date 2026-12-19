export interface ContributionDay {
  date: string;
  level: 0 | 1 | 2 | 3 | 4;
  count: number;
}

export type ContributionWeek = ContributionDay[];

export interface GithubContributions {
  username: string;
  profileUrl: string;
  total: number;
  days: ContributionDay[];
  weeks: ContributionWeek[];
}

const GITHUB_PROFILE = /^https:\/\/github\.com\/([^/\s?#]+)\/?$/;
const TOTAL_RE = /([0-9,]+)\s+contributions?\s+in\s+the\s+last\s+year/i;
const TOOLTIP_RE = /<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/gi;
const DAY_TAG_RE = /<td\b[^>]*\bdata-date="(\d{4}-\d{2}-\d{2})"[^>]*>/gi;

const contributionsCache = new Map<string, GithubContributions | null>();
const contributionsRequests = new Map<string, Promise<GithubContributions | null>>();

export function extractGithubUsername(githubUrl: string): string | null {
  const match = GITHUB_PROFILE.exec(githubUrl.trim());
  return match ? match[1] : null;
}

function parseTooltipCount(rawText: string): number {
  const text = rawText.replace(/<[^>]*>/g, '').trim();
  if (/^no\s+contributions?/i.test(text)) return 0;
  const countMatch = /^([0-9,]+)\s+contributions?/i.exec(text);
  if (!countMatch) return 0;
  return Number.parseInt(countMatch[1].replace(/,/g, ''), 10) || 0;
}

function toLevel(raw: string | undefined): 0 | 1 | 2 | 3 | 4 {
  const value = Number.parseInt(raw ?? '0', 10);
  if (value === 1 || value === 2 || value === 3 || value === 4) return value;
  return 0;
}

function groupIntoWeeks(days: ContributionDay[]): ContributionWeek[] {
  const weeks: ContributionWeek[] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }
  return weeks;
}

/**
 * Parses GitHub's public `/users/<name>/contributions` HTML fragment into a
 * sorted daily list and 7-day columns. Returns `null` when no day cells match.
 */
export function parseContributionsHtml(
  html: string,
  username: string,
): GithubContributions | null {
  if (!html || !username.trim()) return null;

  const countsById = new Map<string, number>();
  for (const match of html.matchAll(TOOLTIP_RE)) {
    const targetId = match[1];
    if (targetId) countsById.set(targetId, parseTooltipCount(match[2] ?? ''));
  }

  const days: ContributionDay[] = [];
  for (const match of html.matchAll(DAY_TAG_RE)) {
    const tag = match[0];
    const date = match[1];
    const id = /\bid="([^"]+)"/i.exec(tag)?.[1];
    const levelRaw = /\bdata-level="([0-4])"/i.exec(tag)?.[1];
    if (!date || levelRaw === undefined) continue;
    days.push({
      date,
      level: toLevel(levelRaw),
      count: id ? countsById.get(id) ?? 0 : 0,
    });
  }

  if (days.length === 0) return null;

  days.sort((a, b) => a.date.localeCompare(b.date));

  const totalMatch = TOTAL_RE.exec(html);
  const parsedTotal = totalMatch
    ? Number.parseInt(totalMatch[1].replace(/,/g, ''), 10)
    : Number.NaN;
  const summedTotal = days.reduce((acc, day) => acc + day.count, 0);
  const total = Number.isFinite(parsedTotal) ? parsedTotal : summedTotal;

  return {
    username,
    profileUrl: `https://github.com/${encodeURIComponent(username)}`,
    total,
    days,
    weeks: groupIntoWeeks(days),
  };
}

/**
 * Build-time cached fetch for public GitHub contribution activity.
 * Fails soft (`null`) on offline, timeout, rate limit, or unexpected markup so
 * static builds and tests never break.
 */
export async function fetchGithubContributions(
  username: string | null,
): Promise<GithubContributions | null> {
  if (!username) return null;
  if (contributionsCache.has(username)) return contributionsCache.get(username) ?? null;
  const pending = contributionsRequests.get(username);
  if (pending) return pending;

  const request = (async () => {
    try {
      const response = await fetch(
        `https://github.com/users/${encodeURIComponent(username)}/contributions`,
        {
          headers: { 'User-Agent': 'MeperFolio' },
          signal: AbortSignal.timeout(6000),
        },
      );
      if (!response.ok) {
        contributionsCache.set(username, null);
        return null;
      }
      const html = await response.text();
      const parsed = parseContributionsHtml(html, username);
      contributionsCache.set(username, parsed);
      return parsed;
    } catch {
      contributionsCache.set(username, null);
      return null;
    } finally {
      contributionsRequests.delete(username);
    }
  })();

  contributionsRequests.set(username, request);
  return request;
}
