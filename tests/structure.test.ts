import { describe, expect, it } from 'vitest';
import projects from '../src/components/Projects.astro?raw';
import projectCard from '../src/components/ProjectCard.astro?raw';
import about from '../src/components/About.astro?raw';
import experience from '../src/components/Experience.astro?raw';
import certifications from '../src/components/Certifications.astro?raw';
import floatingNav from '../src/components/FloatingNav.astro?raw';
import bottomBar from '../src/components/BottomBar.astro?raw';
import heroSpotlight from '../src/components/HeroSpotlight.astro?raw';
import githubActivity from '../src/components/GithubActivity.astro?raw';
import studioBand from '../src/components/StudioBand.astro?raw';
import portfolioPage from '../src/components/PortfolioPage.astro?raw';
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
import floatingNavCss from '../src/styles/components/floating-nav.css?raw';
import githubActivityCss from '../src/styles/components/github-activity.css?raw';
import spotlightCss from '../src/styles/components/spotlight.css?raw';
import studioCss from '../src/styles/components/studio.css?raw';
import layoutCss from '../src/styles/layout.css?raw';
import cardModalCss from '../src/styles/components/card-modal.css?raw';
import contactModalCss from '../src/styles/components/contact-modal.css?raw';
import motionCss from '../src/styles/components/motion.css?raw';
import cvModalCss from '../src/styles/components/cv-modal.css?raw';
import cmdkCss from '../src/styles/components/cmdk.css?raw';
import reducedMotionCss from '../src/styles/components/reduced-motion.css?raw';
import themesCss from '../src/styles/themes.css?raw';
import timedRebuildWorkflow from '../.github/workflows/timed-rebuild.yml?raw';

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
  floatingNavCss,
  githubActivityCss,
  spotlightCss,
  studioCss,
  layoutCss,
  cardModalCss,
  contactModalCss,
  motionCss,
  cvModalCss,
  cmdkCss,
  reducedMotionCss,
].join('\n');

describe('structural invariants', () => {
  it('composes both locale pages from the shared PortfolioPage component', () => {
    expect(index).toMatch(/<PortfolioPage\s+locale="es"\s*\/>/);
    expect(enIndex).toMatch(/<PortfolioPage\s+locale="en"\s*\/>/);
    expect(portfolioPage).toContain("redirectToEnglish={locale === 'es'}");
  });

  it('uses natural document scroll without locking the desktop body viewport', () => {
    expect(base).not.toContain('lg:overflow-hidden');
    expect(base).not.toContain('lg:h-screen');
  });

  it('keeps desktop floating pill navigation and mobile bottom bar controls', () => {
    expect(portfolioPage).toContain('<FloatingNav');
    expect(portfolioPage).toContain('<BottomBar');
    expect(floatingNav).toContain('data-floating-header');
    expect(floatingNav).toContain('data-nav-indicator');
    expect(floatingNav).toContain('data-cmdk-open');
    expect(floatingNav).toContain('<LanguageToggle');
    expect(floatingNav).toContain('data-theme-toggle');
    expect(bottomBar).toContain('data-cmdk-open');
    expect(bottomBar).toContain('<LanguageToggle');
    expect(bottomBar).toContain('data-theme-toggle');
    expect(bottomBar).toContain('data-scroll-top');
  });

  it('keeps the Kinetic Spotlight hero with real avatar, dual exits, GitHub activity, and full-height carousel', () => {
    expect(portfolioPage).toContain('<HeroSpotlight');
    expect(heroSpotlight).toContain('src="/avatar.jpeg"');
    expect(heroSpotlight).toContain('data-hire-me');
    expect(heroSpotlight).toContain('data-cv-open');
    expect(heroSpotlight).toContain('data-spotlight-stage');
    expect(heroSpotlight).toContain('data-spotlight-slide');
    expect(heroSpotlight).toContain('data-spotlight-prev');
    expect(heroSpotlight).toContain('data-spotlight-next');
    expect(heroSpotlight).toContain('data-spotlight-pause');
    expect(heroSpotlight).not.toContain('spotlight-dock');
    expect(heroSpotlight).toContain('<GithubActivity');
    expect(githubActivity).toContain('data-github-activity');
    expect(githubActivity).toContain('data-heatmap-range="6m"');
    expect(githubActivity).toContain('data-heatmap-range="1y"');
    expect(githubActivity).toContain('data-heatmap-tooltip');
  });

  it('orders deck sections with About and Experience breathing between Hero Spotlight and Projects', () => {
    for (const [name, source] of [
      ['Projects', projects],
      ['Studio', studioBand],
      ['About', about],
      ['Experience', experience],
      ['Certifications', certifications],
    ] as const) {
      expect(source, `${name} must not render an eyebrow kicker`).not.toContain('section-eyebrow');
    }
    const positions = ['about', 'experience', 'projects', 'studio', 'certifications'].map((id) =>
      portfolioPage.indexOf(`id="${id}"`),
    );
    expect(positions.every((position) => position > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it('renders MeperSoft studio context from content with dark/light lockups and commission exit', () => {
    expect(studioBand).toContain('lockup-dark.png');
    expect(studioBand).toContain('lockup-light.png');
    expect(studioBand).toContain('data-project-exit');
    expect(studioBand).toContain('data-email-copy');
  });

  it('keeps the asset dark/light swap outside @layer base so component display rules never show both', () => {
    expect(baseCss).toMatch(/html\[data-mode='light'\]\s*\.asset-dark[\s\S]{0,60}display:\s*none\s*!important/);
  });

  it('keeps the palette keyboard-driven with no text input', () => {
    const palette = portfolioPage.slice(portfolioPage.indexOf('data-cmdk hidden'));
    expect(palette).not.toContain('<input');
    expect(appTs).not.toContain('data-cmdk-input');
    expect(palette).toMatch(/data-cmdk-panel[\s\S]{0,120}tabindex="-1"/);
    expect(appTs).toMatch(/cmdkRoot\.addEventListener\('keydown'/);
    expect(appTs).toContain('panel?.focus()');
  });

  it('keeps catalog filters visible in SSR with FLIP animation and balanced desktop grid', () => {
    expect(projects).toContain('data-project-filters');
    expect(projects).not.toMatch(/data-project-filters[\s\S]{0,80}\bhidden\b/);
    expect(projects).toContain('data-filter-mode="all"');
    expect(projectCard).toContain('data-card-open');
    expect(projectCard).toContain('project-card-inner');
    expect(projectsCss).toMatch(/data-filter-mode='all'[\s\S]{0,160}grid-column:\s*span 2/);
  });

  it('removes global ArrowUp/ArrowDown/j/k scroll hijacking while preserving carousel arrow nav', () => {
    expect(appTs).not.toMatch(/key === 'j'|key === 'k'/);
    expect(appTs).toContain('spotlightStage');
  });

  it('opens the CV preview without the pages panel', () => {
    expect(portfolioPage.match(/#pagemode=none&navpanes=0/g)?.length).toBe(1);
    expect(portfolioPage).not.toContain('#pagemode=thumbs');
  });

  it('makes tags monochrome and keeps experience timeline sheen for multi-entry future roles', () => {
    expect(cardsCss).toContain('.tag');
    expect(cardsCss).toContain('color: var(--color-ink-muted)');
    expect(globalCss).not.toContain('--tag-accent');
    expect(globalCss).not.toContain('--cred-accent');
    expect(globalCss).toContain('@keyframes timeline-sheen');
    expect(experience).toContain('entries.length > 1');
    expect(experience).toContain('experience-card');
  });

  it('keeps About stack cards and clean certification rows', () => {
    expect(about).toContain('data-about-skills');
    expect(about).toContain('stack-card');
    expect(certifications).toContain('cred-row-link');
    expect(certifications).not.toContain('cred-mark');
  });

  it('advertises browser identity assets in the head', () => {
    expect(base).toContain('rel="icon" href="/favicon.ico"');
    expect(base).toContain('/icons/MeperFolio/icon-32.png');
    expect(base).toContain('rel="apple-touch-icon"');
    expect(base).toContain('rel="manifest" href="/site.webmanifest"');
  });
});

describe('appearance invariants', () => {
  it('keeps the refined modern radius ladder and Geist display typography', () => {
    expect(baseCss).toContain('--radius-xs: 3px');
    expect(baseCss).toContain('--radius-sm: 8px');
    expect(baseCss).toContain('--radius-md: 12px');
    expect(baseCss).toContain('--radius-lg: 16px');
    expect(baseCss).toMatch(/h1,\s*h2,\s*h3,\s*h4\s*\{[^}]*font-family:\s*var\(--font-sans\)/);
  });

  it('maps the GitHub heatmap ramp strictly onto theme --t-field-* tokens', () => {
    expect(baseCss).toContain('--heatmap-0: var(--t-field-bg)');
    expect(baseCss).toContain('--heatmap-4: var(--t-field-crest)');
  });

  it('keeps all 22 palettes with element+attribute specificity intact', () => {
    expect(themesCss).toContain('html[data-theme="tokyo-night"]');
    expect(themesCss.match(/^:root\s*\{/gm)?.length).toBe(1);
  });

  it('keeps theme switcher checkmark wired to aria-selected', () => {
    expect(globalCss).toContain("[data-theme-option][aria-selected='true'] [data-theme-check]");
  });

  it('prevents heatmap hover jitter, anchors the signature, uses crisp chips, and skips heavy modal blur', () => {
    expect(githubActivityCss).not.toMatch(/\.github-day:hover[\s\S]{0,160}transform:\s*scale\(/);
    expect(githubActivityCss).toContain("data-active-range='6m'");
    expect(githubActivity).toContain('terminal-signature');
    expect(cardsCss).not.toMatch(/\.tag\s*\{[^}]*border-radius:\s*9999px/);
    expect(projectsCss).not.toMatch(/\.project-filter\s*\{[^}]*border-radius:\s*9999px/);
    expect(projectsCss).not.toMatch(/\.card-badge\s*\{[^}]*backdrop-filter/);
    expect(cardModalCss).not.toContain('backdrop-filter');
  });

  it('isolates theme menu scroll, syncs carousel pause without :focus-within, and removes footer signature', () => {
    const footer = portfolioPage.slice(
      portfolioPage.indexOf('<footer class="site-footer">'),
      portfolioPage.indexOf('</footer>'),
    );
    expect(footer).not.toContain('terminal-signature');
    expect(layoutCss).toMatch(/\.theme-menu\s*\{[^}]*overscroll-behavior:\s*contain/);
    expect(layoutCss).toMatch(/\.theme-menu-list\s*\{[^}]*overscroll-behavior:\s*contain/);
    expect(spotlightCss).not.toContain(':focus-within');
    expect(spotlightCss).toContain("data-pause-reason");
  });

  it('wires project screenshot galleries and auth-gated CTA behavior without modal blur', () => {
    expect(portfolioPage).toContain('data-card-gallery-nav');
    expect(portfolioPage).toContain('data-card-gallery-prev');
    expect(portfolioPage).toContain('data-card-gallery-next');
    expect(portfolioPage).toContain('data-card-gallery-thumbs');
    expect(projectCard).toContain('data-card-gallery');
    expect(projectCard).toContain('data-card-auth-gated');
    expect(heroSpotlight).toContain('data-label-screenshots');
    expect(cardModalCss).toContain('.card-modal-panel.is-gallery');
    expect(cardModalCss).not.toContain('backdrop-filter');
  });

  it('replaces all mailto links with the Resend-backed contact modal placed before cmdk', () => {
    expect(studioBand).not.toContain('mailto:');
    expect(heroSpotlight).not.toContain('mailto:');
    expect(portfolioPage).not.toContain('mailto:');
    expect(contactModalCss).not.toContain('backdrop-filter');
    const modalIdx = portfolioPage.indexOf('<ContactModal');
    const cmdkIdx = portfolioPage.indexOf('data-cmdk hidden');
    expect(modalIdx).toBeGreaterThan(0);
    expect(modalIdx).toBeLessThan(cmdkIdx);
  });

  it('uses behavior: instant inside animateScrollTo so CSS smooth scroll never compounds rAF lag', () => {
    const fn = appTs.slice(appTs.indexOf('function animateScrollTo'), appTs.indexOf('function scrollToSection'));
    expect(fn).toContain("behavior: 'instant'");
    expect(appTs).toContain('scrollSpyLockUntil');
  });

  it('keeps mobile nav scroll, touch swipe intent, and overscroll containment safe', () => {
    const setActive = appTs.slice(appTs.indexOf('function setActiveNav'), appTs.indexOf('let scrollSpyLockUntil'));
    expect(setActive).not.toContain('scrollIntoView');
    expect(setActive).toContain('nav.scrollTo');
    expect(appTs).toContain("event.pointerType !== 'mouse'");
    expect(appTs).toContain('syncModalScrollLock');
    expect(floatingNavCss).toContain('overscroll-behavior-x: contain');
    expect(projectsCss).toContain('overscroll-behavior-x: contain');
    expect(spotlightCss).toContain('touch-action: pan-y');
  });

  it('schedules a production rebuild every two days through the Vercel deploy hook', () => {
    expect(timedRebuildWorkflow).toContain("cron: '0 9 */2 * *'");
    expect(timedRebuildWorkflow).toContain('workflow_dispatch');
    expect(timedRebuildWorkflow).toContain('secrets.VERCEL_DEPLOY_HOOK_URL');
    expect(timedRebuildWorkflow).toContain('if [ -z "$DEPLOY_HOOK_URL" ]');
    expect(timedRebuildWorkflow).toContain('curl --fail --silent --show-error -X POST "$DEPLOY_HOOK_URL"');
  });
});
