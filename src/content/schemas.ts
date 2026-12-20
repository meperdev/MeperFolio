import { z } from 'astro/zod';

// Raw Zod schemas for Astro content collections, extracted from config.ts so
// unit tests can import them without touching the `astro:content` module
// (which has no meaning outside the Astro runtime).

/** Shared shape for an optional external URL (used by projects + certifications). */
const optionalUrl = z.string().url().optional();

export const aboutSchema = z.object({
  title: z.string(),
  lead: z.string(),
  /** Stack groups shown under the About body paragraph. */
  skills: z
    .array(
      z.object({
        group: z.string(),
        items: z.array(z.string()),
      }),
    )
    .optional(),
});

export const experienceSchema = z.object({
  role: z.string(),
  company: z.string(),
  start: z.string(),
  end: z.string().optional(),
  tags: z.array(z.string()),
});

export const projectsSchema = z.object({
  title: z.string(),
  description: z.string(),
  category: z.enum(['app', 'web', 'mcp', 'herdr-mod']).default('app'),
  stack: z.array(z.string()),
  url: optionalUrl,
  /** Whether the project appears in the public projects grid and nav count. */
  listed: z.boolean().default(true),
  /** Pinned large under Todo until a category filter replaces it. */
  featured: z.boolean().default(false),
  /**
   * Flat background of a wordmark logo. When set, the cover shows the art whole
   * over this colour instead of cropping it to fill.
   */
  coverColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  /**
   * Slug of the app's brand folder under `public/apps/` (see the MeperSoft brand
   * pack). Drives the card cover; omitted when an app has no assets yet, and the
   * card then falls back to a monogram.
   */
  logo: z.string().optional(),
  /**
   * Repository behind the card's GitHub button. Separate from `url` on purpose:
   * `url` can be a live site, and a private repository must be left out rather
   * than linked into a 404.
   */
  repo: z.string().url().optional(),
  /** True when the live URL lands on a login wall so CTAs lead with screenshots instead. */
  authGated: z.boolean().default(false),
  /** Optional curated screenshots displayed in the detail modal gallery. */
  gallery: z
    .array(
      z.object({
        src: z.string(),
        caption: z.string(),
      }),
    )
    .optional(),
});

/**
 * An Omarchy plugin (bar widget). `repo` is required because publishing is the
 * point of this section; `url` is the plugin's own live site when it has one,
 * and `marketplace` its page in the Omarchy Plugin Marketplace, which every
 * card offers as the redirect to the registry where the plugin is published.
 */
export const pluginsSchema = z.object({
  title: z.string(),
  description: z.string(),
  version: z.string(),
  kind: z.string(),
  repo: z.string().url(),
  url: optionalUrl,
  marketplace: optionalUrl,
  /** Screenshot shown as the card cover, as in the Omarchy plugin registry. */
  preview: z.string().optional(),
  /** The plugin's own `manifest.json` id, shown as the registry reference. */
  id: z.string().optional(),
  /** Registry view count reported by Omarchy Plugin Marketplace. */
  views: z.number().int().nonnegative().optional(),
  /** Registry install/copy count reported by Omarchy Plugin Marketplace. */
  copies: z.number().int().nonnegative().optional(),
  /** Optional curated screenshots displayed in the detail modal gallery. */
  gallery: z
    .array(
      z.object({
        src: z.string(),
        caption: z.string(),
      }),
    )
    .optional(),
});

export const certificationsSchema = z.object({
  title: z.string(),
  issuer: z.string(),
  date: z.string(),
  url: optionalUrl,
});

export const siteSchema = z.object({
  name: z.string(),
  role: z.string(),
  /** Optional short stack line shown under the role in the identity column. */
  tagline: z.string().optional(),
  email: z.string().email(),
  /** Optional WhatsApp phone number (digits only, with country code) for secondary contact button. */
  whatsapp: z
    .string()
    .regex(/^\d{8,15}$/)
    .optional(),
  linkedin: z.string().url(),
  github: z.string().url(),
  cv: z.string().optional(),
  /** Studio behind the commission exit; url stays optional until published. */
  studio: z
    .object({
      name: z.string(),
      url: optionalUrl,
    })
    .optional(),
  nav: z.object({
    about: z.string(),
    experience: z.string(),
    projects: z.string(),
    certifications: z.string(),
    plugins: z.string(),
    contact: z.string(),
  }),
});
