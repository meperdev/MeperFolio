import type { CollectionEntry } from 'astro:content';
import {
  getAbout,
  getCertifications,
  getExperience,
  getPlugins,
  getProjects,
  getSite,
} from './content';
import type { Locale } from './i18n';

export interface NavSection {
  id: string;
  key: 'about' | 'experience' | 'projects' | 'certifications';
  count?: number;
}

export interface PageData {
  locale: Locale;
  site: CollectionEntry<'site'>['data'];
  about: CollectionEntry<'about'>[];
  experience: CollectionEntry<'experience'>[];
  projects: {
    apps: CollectionEntry<'projects'>[];
    webs: CollectionEntry<'projects'>[];
    mcps: CollectionEntry<'projects'>[];
    herdrMods: CollectionEntry<'projects'>[];
  };
  plugins: CollectionEntry<'plugins'>[];
  certifications: CollectionEntry<'certifications'>[];
  navSections: NavSection[];
  stars: Record<string, number>;
  cvFile: string;
  year: number;
  hasAbout: boolean;
  hasExperience: boolean;
  hasProjects: boolean;
  hasCertifications: boolean;
}

// Build-time star counts for the modal, one request per unique repository per
// build. Fail soft: a rate limit, network error or private repo leaves the
// count absent and the build succeeds. The promise cache reserves a repo before
// awaiting so concurrent locale loads never fetch the same repo twice.
const GITHUB_REPO = /^https:\/\/github\.com\/([^/\s]+)\/([^/\s?#]+)$/;
const starCounts = new Map<string, number | null>();
const starRequests = new Map<string, Promise<number | null>>();

async function fetchStarCount(repo: string): Promise<number | null> {
  if (starCounts.has(repo)) return starCounts.get(repo) ?? null;
  const pending = starRequests.get(repo);
  if (pending) return pending;

  const match = GITHUB_REPO.exec(repo);
  if (!match) {
    starCounts.set(repo, null);
    return null;
  }
  starCounts.set(repo, null);
  const request = (async () => {
    try {
      const response = await fetch(`https://api.github.com/repos/${match[1]}/${match[2]}`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!response.ok) return null;
      const payload = (await response.json()) as { stargazers_count?: unknown };
      if (typeof payload.stargazers_count === 'number') {
        starCounts.set(repo, payload.stargazers_count);
        return payload.stargazers_count;
      }
      return null;
    } catch {
      return null;
    }
  })();
  starRequests.set(repo, request);
  return request;
}

async function loadStars(repos: Iterable<string>): Promise<Record<string, number>> {
  const unique = [...new Set(repos)];
  await Promise.all(unique.map((repo) => fetchStarCount(repo)));
  const out: Record<string, number> = {};
  for (const repo of unique) {
    const count = starCounts.get(repo);
    if (typeof count === 'number') out[repo] = count;
  }
  return out;
}

const sortById = <T extends { id: string }>(entries: T[]): T[] =>
  [...entries].sort((a, b) => a.id.localeCompare(b.id));

export async function loadPageData(locale: Locale): Promise<PageData> {
  const [about, experience, projects, plugins, certifications, sites] = await Promise.all([
    getAbout(locale),
    getExperience(locale),
    getProjects(locale),
    getPlugins(locale),
    getCertifications(locale),
    getSite(locale),
  ]);

  const site = sites[0];
  if (!site) throw new Error(`Missing site entry for locale "${locale}"`);

  const sortedProjects = sortById(projects);
  const sortedPlugins = sortById(plugins);
  const stars = await loadStars(
    sortedProjects
      .map((entry) => entry.data.repo)
      .filter((repo): repo is string => typeof repo === 'string'),
  );

  const hasAbout = about.length > 0;
  const hasExperience = experience.length > 0;
  const hasProjects = sortedProjects.length > 0 || sortedPlugins.length > 0;
  const hasCertifications = certifications.length > 0;
  const listedProjects = sortedProjects.filter((entry) => entry.data.listed !== false);

  // S4 order: About, Projects, Experience, Certifications. Counts follow the
  // same listed-only rule for projects plus published plugins; About has none.
  const navCandidates: (NavSection & { available: boolean })[] = [
    { id: 'about', key: 'about', available: hasAbout },
    {
      id: 'projects',
      key: 'projects',
      count: listedProjects.length + sortedPlugins.length,
      available: hasProjects,
    },
    {
      id: 'experience',
      key: 'experience',
      count: experience.length,
      available: hasExperience,
    },
    {
      id: 'certifications',
      key: 'certifications',
      count: certifications.length,
      available: hasCertifications,
    },
  ];
  const navSections: NavSection[] = navCandidates
    .filter((section) => section.available)
    .map(({ id, key, count }) => (typeof count === 'number' ? { id, key, count } : { id, key }));

  return {
    locale,
    site: site.data,
    about,
    experience,
    projects: {
      apps: sortedProjects.filter((entry) => entry.data.category === 'app'),
      webs: sortedProjects.filter((entry) => entry.data.category === 'web'),
      mcps: sortedProjects.filter((entry) => entry.data.category === 'mcp'),
      herdrMods: sortedProjects.filter((entry) => entry.data.category === 'herdr-mod'),
    },
    plugins: sortedPlugins,
    certifications,
    navSections,
    stars,
    cvFile: site.data.cv?.split('/').pop() ?? '',
    year: new Date().getFullYear(),
    hasAbout,
    hasExperience,
    hasProjects,
    hasCertifications,
  };
}
