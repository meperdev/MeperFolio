import { describe, expect, it } from 'vitest';
import projects from '../src/components/Projects.astro?raw';
import plugins from '../src/components/Plugins.astro?raw';
import siteNav from '../src/components/SiteNav.astro?raw';
import portfolioPage from '../src/components/PortfolioPage.astro?raw';
import toolbar from '../src/components/Toolbar.astro?raw';
import bottomBar from '../src/components/BottomBar.astro?raw';
import hero from '../src/components/Hero.astro?raw';
import about from '../src/components/About.astro?raw';
import experience from '../src/components/Experience.astro?raw';
import certifications from '../src/components/Certifications.astro?raw';
import index from '../src/pages/index.astro?raw';
import enIndex from '../src/pages/en/index.astro?raw';
import base from '../src/layouts/Base.astro?raw';
import appTs from '../src/scripts/app.ts?raw';
import baseCss from '../src/styles/base.css?raw';
import typographyCss from '../src/styles/components/typography.css?raw';
import cardsCss from '../src/styles/components/cards.css?raw';
import certificationsCss from '../src/styles/components/certifications.css?raw';
import richTextCss from '../src/styles/components/rich-text.css?raw';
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
  richTextCss,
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
 * This is the regression net for the class of bug that unit tests did not catch
 * this session. Every one of these broke once, was found by hand in a browser,
 * and is invisible to a build: a build log looks identical whether the paged
 * frame overlaps or stacks, whether the nav is centred, or whether an icon points
 * at a file that no longer exists.
 *
 * Assertions run against the sources rather than rendered output on purpose: no
 * browser dependency, no CI cost, and they pin the structural or token decision
 * instead of its pixel result. What they still cannot see is the computed
 * geometry and colour of the built page; that needs a headless browser in the
 * suite and is a dependency decision of its own.
 */
describe('structural invariants', () => {
  it('keeps the paged frames overlapping in one grid cell', () => {
    // Dropping `col-start-1 row-start-1` turns the pages into separate grid rows.
    // Because the inactive page is hidden with `visibility` it still occupies
    // layout, so page 1 hugged the top and page 2 was pushed to the bottom. The
    // frame-stability check passed anyway: page1+page2 is stable too.
    for (const [name, source] of [['Projects', projects], ['Plugins', plugins]] as const) {
      expect(source, `${name} must keep every page in the same grid cell`).toContain('col-start-1 row-start-1');
      expect(source).toContain('data-project-pages');
      expect(source).toContain('data-project-page=');
    }
  });

  it('never hides a page with display:none', () => {
    // `display: none` removes the page from layout, it stops contributing height,
    // and the static frame collapses - which is the jumping the frame exists to
    // prevent. The hiding lives in global.css as visibility + opacity.
    expect(globalCss).toContain(".project-page[data-active='false']");
    expect(globalCss).toMatch(/\[data-active='false'\][\s\S]{0,120}visibility: hidden/);
  });

  it('references project icons by their real extension', () => {
    // The originals are png in the brand pack and the shipped files are webp.
    // Pointing at the wrong extension renders a broken cover with no build error.
    expect(projects).not.toMatch(/\/apps\/\$\{[^}]+\}\/icon\.png/);
    expect(projects).toContain('/icon.webp');
  });

  it('composes both locale pages from the shared PortfolioPage component', () => {
    expect(index).toMatch(/<PortfolioPage\s+locale="es"\s*\/>/);
    expect(enIndex).toMatch(/<PortfolioPage\s+locale="en"\s*\/>/);
    expect(portfolioPage).toContain('redirectToEnglish={locale === \'es\'}');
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
    // A text field in the panel made the browser offer its password manager on
    // every open, for a filter that seven fixed rows never needed. Removing it
    // moves the arrow keys off the input, so the two halves are pinned together:
    // no field in the markup, and the key handling bound to the palette itself.
    const palette = portfolioPage.slice(portfolioPage.indexOf('data-cmdk hidden'));
    expect(palette).not.toContain('<input');
    expect(appTs).not.toContain('data-cmdk-input');
    expect(appTs).not.toContain('applyFilter');
    // The panel must be focusable, or nothing ever receives the arrows.
    expect(palette).toMatch(/data-cmdk-panel[\s\S]{0,120}tabindex="-1"/);
    expect(appTs).toMatch(/cmdkRoot\.addEventListener\('keydown'/);
    expect(appTs).toContain('panel?.focus()');
  });

  it('keeps the card buttons the only modal trigger', () => {
    // The palette rows and the cards are activated by delegation, so nothing may
    // nest an interactive element inside a card button.
    expect(projects).toContain('data-card-open');
    expect(projects).not.toMatch(/data-card-open[\s\S]{0,600}<a\s/);
  });

  it('reserves the room every project card needs to be the same height', () => {
    // The measured version of this lives in visual.test.ts. These are the cheap
    // tripwires: a full-height column, a two-row chip gutter, a one-line title
    // and a two-line description floor. Drop one and the grid goes ragged again
    // with nothing in the build log to show it.
    expect(projects).toContain('flex h-full flex-col');
    expect(projects).toContain('min-h-[60px]');
    expect(projects).toContain('line-clamp-1');
    expect(projects).toContain('min-h-[46px]');
  });

  it('keeps a marketplace redirect on the plugin cards', () => {
    // Every plugin is published in the Omarchy Plugin Marketplace, so the card's
    // modal carries the redirect: the payload from the card, the action in the
    // modal, and the wiring that fills its href. assets.test.ts pins the URL
    // format against each entry's own manifest id.
    expect(plugins).toContain('data-card-marketplace');
    expect(portfolioPage).toContain('data-card-modal-marketplace');
    expect(appTs).toContain('cardMarketplace');
  });

  it('keeps the experience timeline in motion', () => {
    // The rail draws in on reveal (the entrance) and then carries a slow accent
    // sheen, which is the "sensation of movement" the owner asked for. Both the
    // keyframes and the reduced-motion switch-off are pinned, because an
    // infinite animation that survives prefers-reduced-motion is a bug.
    expect(globalCss).toContain('@keyframes timeline-sheen');
    expect(globalCss).toMatch(/\.timeline-line::after[\s\S]{0,400}animation: timeline-sheen/);
    expect(globalCss).toMatch(/prefers-reduced-motion[\s\S]{0,900}\.timeline-line::after\s*\{\s*animation: none/);
  });

  it('opens the CV preview without the pages panel', () => {
    // The panel is the viewer's own sidebar: it narrows the page and the owner
    // wants the page itself to open, with the panel out of the way. `pagemode`
    // was read the wrong way round once ("oculto" came through as "culto"), so
    // both halves are pinned: no thumbs mode, and navpanes off.
    expect(portfolioPage.match(/#pagemode=none&navpanes=0/g)?.length).toBe(1);
    expect(portfolioPage).not.toContain('#pagemode=thumbs');
  });

  it('splits projects into Apps, Webs, Plugins, MCP and Herdr mods tabs inside one deck section', () => {
    expect(projects).toContain('role="tablist"');
    expect(projects).toContain('role="tab"');
    expect(projects).toContain('role="tabpanel"');
    expect(projects).toContain('data-project-tabs');
    expect(projects).toContain('data-project-tab=');
    expect(projects).toContain('data-project-panel=');
    expect(projects).toContain("key: 'mcps' as const");
    expect(projects).toContain("key: 'herdr-mods' as const");
    expect(portfolioPage).not.toContain('id="plugins"');
  });

  it('advertises the browser identity assets in the head', () => {
    // The tab showed a blank globe because nothing in the head pointed at the
    // brand pack's MeperFolio icons; a missing favicon is invisible in a build.
    expect(base).toContain('rel="icon" href="/favicon.ico"');
    expect(base).toContain('/icons/MeperFolio/icon-32.png');
    expect(base).toContain('rel="apple-touch-icon"');
    expect(base).toContain('rel="manifest" href="/site.webmanifest"');
  });
});

describe('appearance invariants', () => {
  it('keeps the radius ladder at zero', () => {
    // Omarchy's hard-edged surfaces are the system's identity. The library radii
    // are zeroed in global.css while rounded-full circles stay available, so a
    // soft radius creeping back into the ladder is a theme regression.
    for (const token of ['sm', 'md', 'lg', 'xl']) {
      expect(globalCss, `--radius-${token} must stay 0px`).toContain(`--radius-${token}: 0px`);
    }
  });

  it('expresses depth as a ring, not a blurred shadow', () => {
    // Depth is a 1px white-alpha ring. The floating panels take the ring token, so
    // a literal blurred shadow would mean the rule was replaced by hand.
    expect(globalCss).toContain('--shadow-elevation: var(--t-elevation)');
    expect(globalCss).toMatch(/\.card-modal-panel[\s\S]{0,300}var\(--shadow-elevation-hover\)/);
    expect(globalCss).not.toMatch(/\.card-modal-panel[\s\S]{0,300}\d+px\s+\d+px\s+rgba/);
  });

  it('keeps both palettes and their selector specificity intact', () => {
    // The cascade bug: a bare `[data-theme=x]` ties with `:root`, so the minifier
    // could pin every theme to the fallback. themes.test.ts owns the detail; this
    // is the cheap tripwire next to the other appearance rules.
    expect(themesCss).toContain('html[data-theme="tokyo-night"]');
    expect(themesCss.match(/^:root\s*\{/gm)?.length).toBe(1);
  });

  it('ships the checkerboard cover for plugins without a screenshot', () => {
    // The registry look depends on the grid field existing as a class, not only on
    // the utility being applied inline.
    expect(globalCss).toContain('.theme-grid');
    expect(plugins).toContain('theme-grid');
  });

  it('keeps the swatch dot and the active check wired to the palette state', () => {
    // The check follows `aria-selected` through CSS rather than a JS-set class, so
    // the rule has to exist for the active palette to be readable.
    expect(globalCss).toContain("[data-theme-option][aria-selected='true'] [data-theme-check]");
  });
});
