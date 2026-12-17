import { describe, expect, it } from 'vitest';
import projects from '../src/components/Projects.astro?raw';
import projectCard from '../src/components/ProjectCard.astro?raw';
import about from '../src/components/About.astro?raw';
import experience from '../src/components/Experience.astro?raw';
import certifications from '../src/components/Certifications.astro?raw';
import siteNav from '../src/components/SiteNav.astro?raw';
import portfolioPage from '../src/components/PortfolioPage.astro?raw';
import toolbar from '../src/components/Toolbar.astro?raw';
import bottomBar from '../src/components/BottomBar.astro?raw';
import hero from '../src/components/Hero.astro?raw';
import index from '../src/pages/index.astro?raw';
import enIndex from '../src/pages/en/index.astro?raw';
import base from '../src/layouts/Base.astro?raw';
import appTs from '../src/scripts/app.ts?raw';
import baseCss from '../src/styles/base.css?raw';
import typographyCss from '../src/styles/components/typography.css?raw';
import cardsCss from '../src/styles/components/cards.css?raw';
import certificationsCss from '../src/styles/components/certifications.css?raw';
import aboutCss from '../src/styles/components/about.css?raw';
import richTextCss from '../src/styles/components/rich-text.css?raw';
import experienceCss from '../src/styles/components/experience.css?raw';
import projectsCss from '../src/styles/components/projects.css?raw';
import heroCss from '../src/styles/components/hero.css?raw';
import layoutCss from '../src/styles/layout.css?raw';
import cardModalCss from '../src/styles/components/card-modal.css?raw';
import motionCss from '../src/styles/components/motion.css?raw';
import cvModalCss from '../src/styles/components/cv-modal.css?raw';
import cmdkCss from '../src/styles/components/cmdk.css?raw';
import reducedMotionCss from '../src/styles/components/reduced-motion.css?raw';
import themesCss from '../src/styles/themes.css?raw';

const globalCss = [
  baseCss,
  typographyCss,
  cardsCss,
  certificationsCss,
  aboutCss,
  richTextCss,
  experienceCss,
  projectsCss,
  heroCss,
  layoutCss,
  cardModalCss,
  motionCss,
  cvModalCss,
  cmdkCss,
  reducedMotionCss,
].join('\n');

/**
 * Structural and appearance invariants.
 *
 * Assertions run against sources so each structural or token decision stays
 * pinned without browser cost; the rendered geometry lives in visual.test.ts.
 */
describe('structural invariants', () => {
  it('composes both locale pages from the shared PortfolioPage component', () => {
    expect(index).toMatch(/<PortfolioPage\s+locale="es"\s*\/>/);
    expect(enIndex).toMatch(/<PortfolioPage\s+locale="en"\s*\/>/);
    expect(portfolioPage).toContain("redirectToEnglish={locale === 'es'}");
  });

  it('keeps desktop controls in the toolbar and mobile controls in the bottom bar', () => {
    expect(portfolioPage).toContain('<Toolbar');
    expect(portfolioPage).toContain('<BottomBar');
    expect(portfolioPage).not.toContain('bottom-14 right-1');
    expect(toolbar).toContain('data-cmdk-open');
    expect(toolbar).toContain('<LanguageToggle');
    expect(toolbar).toContain('data-theme-toggle');
    expect(bottomBar).toContain('data-cmdk-open');
    expect(bottomBar).toContain('<LanguageToggle');
    expect(bottomBar).toContain('data-theme-toggle');
    expect(bottomBar).toContain('data-scroll-top');
  });

  it('keeps section nav rows with label and count, without chapter numbers', () => {
    expect(siteNav).toContain('site-nav-count');
    expect(siteNav).toContain('data-nav-count');
    expect(siteNav).not.toContain('nav-index');
    expect(siteNav).not.toContain('split-nav-indicator');
  });

  it('keeps page-level controls out of the identity column', () => {
    const from = portfolioPage.indexOf('<aside');
    const to = portfolioPage.indexOf('<div class="deck-col">');
    expect(from).toBeGreaterThan(0);
    expect(to).toBeGreaterThan(from);
    const column = portfolioPage.slice(from, to);
    expect(column).not.toMatch(/data-cmdk-open|data-theme-toggle|<LanguageToggle/);
    expect(column).toContain('data-identity-column');
    expect(column).toContain('<SiteNav');
  });

  it('drops section eyebrows and numbers and orders deck sections About, Projects, Experience, Certifications', () => {
    for (const [name, source] of [
      ['About', about],
      ['Experience', experience],
      ['Projects', projects],
      ['Certifications', certifications],
    ] as const) {
      expect(source, `${name} must not render an eyebrow`).not.toContain('section-eyebrow');
    }
    const positions = ['about', 'projects', 'experience', 'certifications'].map((id) =>
      portfolioPage.indexOf(`id="${id}"`),
    );
    expect(positions.every((position) => position > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it('keeps the identity column order: avatar/name/role/stack, exits, contacts, nav, signature', () => {
    expect(hero.indexOf('identity-avatar')).toBeLessThan(hero.indexOf('identity-name'));
    expect(hero.indexOf('identity-name')).toBeLessThan(hero.indexOf('identity-role'));
    expect(hero.indexOf('identity-role')).toBeLessThan(hero.indexOf('identity-tagline'));
    expect(hero.indexOf('identity-tagline')).toBeLessThan(hero.indexOf('data-hire-me'));
    expect(hero.indexOf('data-hire-me')).toBeLessThan(hero.indexOf('data-project-exit'));
    expect(hero.indexOf('data-project-exit')).toBeLessThan(hero.indexOf('data-email-copy'));
    expect(portfolioPage.indexOf('<SiteNav')).toBeLessThan(portfolioPage.indexOf('terminal-signature'));
  });

  it('keeps the palette keyboard-driven with no text input', () => {
    const palette = portfolioPage.slice(portfolioPage.indexOf('data-cmdk hidden'));
    expect(palette).not.toContain('<input');
    expect(appTs).not.toContain('data-cmdk-input');
    expect(appTs).not.toContain('applyFilter');
    expect(palette).toMatch(/data-cmdk-panel[\s\S]{0,120}tabindex="-1"/);
    expect(appTs).toMatch(/cmdkRoot\.addEventListener\('keydown'/);
    expect(appTs).toContain('panel?.focus()');
  });

  it('keeps the card buttons the only modal trigger', () => {
    expect(projects).toContain('data-card-open');
    expect(projectCard).toContain('data-card-open');
    expect(projectCard).not.toContain('<a ');
    expect(projects).not.toMatch(/data-card-open[\s\S]{0,400}<a\s/);
  });

  it('uses one project filter with no pager or inner tabs', () => {
    for (const token of [
      'role="tablist"',
      'role="tab"',
      'data-project-tabs',
      'data-project-tab=',
      'data-project-pages',
      'data-project-page=',
      'data-project-prev',
      'data-project-next',
      'data-project-counter',
      'data-project-panel',
    ]) {
      expect(projects, `Projects must not contain ${token}`).not.toContain(token);
      expect(appTs, `app.ts must not contain ${token}`).not.toContain(token);
    }
    expect(projects).toContain('data-project-filters');
    expect(projects).toMatch(/data-project-filters[\s\S]{0,80}hidden/);
    expect(projects).toContain('data-project-filter=');
    expect(projects).toContain('data-project-grid');
    expect(projects).toContain('data-featured-card');
    expect(projects).toContain('data-featured-card-template');
    expect(projects).toContain('data-project-live');
    expect(appTs).toContain('projectFilters.hidden = false');
    expect(appTs).toContain('applyProjectFilter');
    expect(portfolioPage).not.toContain('id="plugins"');
  });

  it('pins the project card anatomy and container-query grid', () => {
    expect(projectCard).toContain('class="project-card"');
    expect(projectCard).toContain('data-project-card');
    expect(projectCard).toContain('data-project-category');
    expect(projectCard).toContain("class:list={['card-cover'");
    expect(projectCard).toContain('class="card-body"');
    expect(projectCard).toContain('class="card-title"');
    expect(projectCard).toContain('class="card-meta"');
    expect(projectCard).toContain('class="card-summary"');
    expect(projectCard).not.toContain('card-tags');
    expect(projectCard).not.toContain('tag-more');
    expect(cardsCss).not.toContain('tag-more');
    expect(projectsCss).not.toContain('text-overflow: ellipsis');
    expect(projectsCss).toContain('aspect-ratio: 1 / 1');
    expect(projectsCss).toContain('aspect-ratio: 16 / 9');
    expect(projectsCss).toContain('grid-template-columns: 96px minmax(0, 1fr)');
    expect(projectsCss).toMatch(/\.card-summary[\s\S]{0,220}-webkit-line-clamp: 3/);
    expect(projectsCss).toMatch(/@container \(min-width: 480px\)[\s\S]{0,200}\.project-grid/);
    expect(projectsCss).toMatch(/@container \(min-width: 560px\)[\s\S]{0,200}\.featured-card/);
    expect(projects).toContain('entry.data.listed !== false');
    expect(projects).toContain('entry.data.featured');
  });

  it('keeps a marketplace redirect on the plugin cards', () => {
    expect(projectCard).toContain('data-card-marketplace');
    expect(portfolioPage).toContain('data-card-modal-marketplace');
    expect(appTs).toContain('cardMarketplace');
  });

  it('keeps the experience timeline treatment for multiple entries and out of single-entry renders', () => {
    expect(globalCss).toContain('@keyframes timeline-sheen');
    expect(globalCss).toMatch(/\.timeline-line::after[\s\S]{0,400}animation: timeline-sheen/);
    expect(globalCss).toMatch(/prefers-reduced-motion[\s\S]{0,1200}\.timeline-line::after\s*\{\s*animation: none/);
    expect(experience).toContain('entries.length > 1');
    expect(experience).toContain('timeline-line');
    expect(experience).toContain('experience-card');
    expect(experience).toContain('experience-meta');
  });

  it('removes the deck-section hairline while keeping inner row hairlines', () => {
    expect(layoutCss).not.toMatch(/\.deck-section \+ \.deck-section\s*\{[^}]*border-top\s*:\s*1px/);
    expect(certificationsCss).toContain('border-bottom: 1px solid var(--color-hairline)');
    expect(aboutCss).toContain('.stack-row + .stack-row');
    expect(aboutCss).toContain('border-top: 1px solid var(--color-hairline)');
  });

  it('opens the CV preview without the pages panel', () => {
    expect(portfolioPage.match(/#pagemode=none&navpanes=0/g)?.length).toBe(1);
    expect(portfolioPage).not.toContain('#pagemode=thumbs');
  });

  it('makes tags monochrome and drops the per-tech accent system', () => {
    expect(cardsCss).toContain('.tag');
    expect(cardsCss).toContain('color: var(--color-ink-muted)');
    expect(cardsCss).not.toContain('--tag-accent');
    expect(globalCss).not.toContain('--tag-accent');
    expect(globalCss).not.toContain('--cred-accent');
    for (const source of [projects, projectCard, experience, certifications]) {
      expect(source).not.toContain('tagHue');
      expect(source).not.toContain('--tag-accent');
      expect(source).not.toContain('--cred-accent');
    }
  });

  it('keeps the About stack definition list and drops the pipe lead', () => {
    expect(about).toContain('about-body');
    expect(about).toContain('data-about-skills');
    expect(about).toContain('skill.group');
    expect(about).toContain("skill.items.join(' · ')");
    expect(about).not.toContain('entry.data.lead');
    expect(about).not.toContain('section-eyebrow');
    expect(aboutCss).toContain('max-width: 62ch');
    expect(aboutCss).toContain('font-size: var(--text-body-lg)');
    expect(aboutCss).toContain('container-type: inline-size');
    expect(aboutCss).toMatch(/@container \(min-width: 480px\)/);
  });

  it('keeps certification rows unfaded, hairline-separated and without the monogram', () => {
    expect(certifications).not.toContain('cred-mark');
    expect(certifications).not.toContain('issuerMark');
    expect(certifications).not.toContain('tagHue');
    expect(certifications).not.toMatch(/<li class="cred-row"[^>]*data-reveal/);
    expect(certificationsCss).toContain('.cred-row-link');
    expect(certificationsCss).not.toContain('mask');
    expect(certificationsCss).not.toContain('::before');
    expect(certificationsCss).not.toContain('cred-accent');
  });

  it('advertises the browser identity assets in the head', () => {
    expect(base).toContain('rel="icon" href="/favicon.ico"');
    expect(base).toContain('/icons/MeperFolio/icon-32.png');
    expect(base).toContain('rel="apple-touch-icon"');
    expect(base).toContain('rel="manifest" href="/site.webmanifest"');
  });
});

describe('appearance invariants', () => {
  it('keeps the radius ladder at zero', () => {
    for (const token of ['sm', 'md', 'lg', 'xl']) {
      expect(globalCss, `--radius-${token} must stay 0px`).toContain(`--radius-${token}: 0px`);
    }
  });

  it('expresses depth as a ring, not a blurred shadow', () => {
    expect(globalCss).toContain('--shadow-elevation: var(--t-elevation)');
    expect(globalCss).toMatch(/\.card-modal-panel[\s\S]{0,300}var\(--shadow-elevation-hover\)/);
    expect(globalCss).not.toMatch(/\.card-modal-panel[\s\S]{0,300}\d+px\s+\d+px\s+rgba/);
  });

  it('keeps both palettes and their selector specificity intact', () => {
    expect(themesCss).toContain('html[data-theme="tokyo-night"]');
    expect(themesCss.match(/^:root\s*\{/gm)?.length).toBe(1);
  });

  it('keeps the swatch dot and the active check wired to the palette state', () => {
    expect(globalCss).toContain("[data-theme-option][aria-selected='true'] [data-theme-check]");
  });
});
