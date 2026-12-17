import { execFile } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';

/**
 * Computed geometry and colour, measured in a real browser over the built site.
 *
 * The rest of the suite reads sources, so it pins intent; this file pins pixels.
 * Every case below reproduces something that shipped wrong and was only found by
 * looking at the rendered page: the paged frame stacking, covers with white
 * corners or transparent holes, the theme switch not applying, the control
 * cluster scrolled out of reach, and a palette whose arrows did nothing.
 *
 * It runs Chromium from the system, so there is no browser download. With no
 * browser present the suite is skipped with a named reason instead of failing on
 * a machine that cannot run it.
 */
const run = promisify(execFile);
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const CHROMIUM = process.env.CHROMIUM_PATH ?? '/usr/bin/chromium';
const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const TEST_TIMEOUT = 60_000;

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
};

const hasBrowser = await stat(CHROMIUM).then(
  (stats) => stats.isFile(),
  () => false,
);

let server: Server | undefined;
let browser: Browser | undefined;
let base = '';

/** Serves dist/ over http. Built artifacts, not sources: this measures output. */
function serveDist(root: string): Promise<string> {
  server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
      let file = join(root, normalize(path).replace(/^(\.\.[/\\])+/, ''));
      try {
        if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
      } catch {
        file = join(root, 'index.html');
      }
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolve) => {
    server?.listen(0, '127.0.0.1', () => {
      const address = server?.address();
      resolve(`http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`);
    });
  });
}

describe.runIf(hasBrowser)('rendered appearance', () => {
  beforeAll(async () => {
    await run('npx', ['astro', 'build'], { cwd: ROOT });
    base = await serveDist(DIST);
    browser = await puppeteer.launch({
      executablePath: CHROMIUM,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });
  }, 180_000);

  afterAll(async () => {
    await browser?.close();
    await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  });

  async function openSite(viewport = DESKTOP, path = '/'): Promise<Page> {
    const page = await browser!.newPage();
    await page.setViewport(viewport);
    await page.goto(base + path, { waitUntil: 'load' });
    return page;
  }

  const scrollToBottom = (page: Page) =>
    page.evaluate(() => {
      const root = document.querySelector<HTMLElement>('[data-scroll-root]');
      if (root && root.scrollHeight > root.clientHeight + 1) root.scrollTop = root.scrollHeight;
      else {
        document.documentElement.style.scrollBehavior = 'auto';
        window.scrollTo(0, document.body.scrollHeight);
      }
    });

  it(
    'opens the palette with no text field, taking focus on the panel',
    async () => {
      const page = await openSite();

      // The password manager was offered because a text field existed at all.
      expect(await page.$$eval('[data-cmdk] input', (nodes) => nodes.length)).toBe(0);

      await page.keyboard.down('Control');
      await page.keyboard.press('KeyK');
      await page.keyboard.up('Control');
      await page.waitForFunction(
        () => (document.querySelector('[data-cmdk]') as HTMLElement)?.hidden === false,
      );

      // Without focus landing on the panel, the arrows reach nothing at all.
      expect(
        await page.evaluate(() => document.activeElement?.hasAttribute('data-cmdk-panel') ?? false),
        'the panel must take focus',
      ).toBe(true);

      const selected = () =>
        page.evaluate(
          () =>
            document.querySelector('[data-cmdk-item][aria-selected="true"]')?.textContent?.trim() ?? '',
        );
      const first = await selected();
      expect(first, 'the palette opens with a row already selected').not.toBe('');

      await page.keyboard.press('ArrowDown');
      expect(await selected(), 'ArrowDown moves the selection').not.toBe(first);
      await page.keyboard.press('ArrowUp');
      expect(await selected(), 'ArrowUp moves it back').toBe(first);

      await page.keyboard.press('Escape');
      await page.waitForFunction(
        () => (document.querySelector('[data-cmdk]') as HTMLElement)?.hidden === true,
      );
      await page.close();
    },
    TEST_TIMEOUT,
  );

  it(
    'renders every project cover opaque, corners included, with no keyed holes',
    async () => {
      const page = await openSite();
      // Covers are lazy, so they only fetch once the section is in view. Waiting on
      // every image on the page would wait forever for the ones never scrolled to.
      await page.evaluate(() => document.getElementById('projects')?.scrollIntoView());
      await page.waitForFunction(
        () =>
          Array.from(document.images).some(
            (img) => img.src.includes('/apps/') && img.complete && img.naturalWidth > 0,
          ),
        { timeout: 20_000 },
      );

      const covers = await page.$$eval('img[src*="/apps/"]', (imgs) =>
        imgs
          .filter((img) => img.complete && img.naturalWidth > 0)
          .map((img) => {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext('2d');
            ctx?.drawImage(img, 0, 0);
            const data = ctx?.getImageData(0, 0, canvas.width, canvas.height).data ?? new Uint8ClampedArray();
            const alphaAt = (x: number, y: number) => data[(y * canvas.width + x) * 4 + 3];
            // Two bugs live here. A transparent corner is the frame showing through
            // (the tile's rounded edge or the pack's white ring), and a transparent
            // patch inside is a keyed hole where the light fur was. The covers are
            // full-bleed squares, so both are wrong now.
            const inset = Math.round(canvas.width * 0.12);
            let holes = 0;
            for (let y = inset; y < canvas.height - inset; y += 1) {
              for (let x = inset; x < canvas.width - inset; x += 1) {
                if (alphaAt(x, y) < 255) holes += 1;
              }
            }
            return {
              src: img.getAttribute('src') ?? '',
              holes,
              corners: {
                'top-left': alphaAt(0, 0),
                'top-right': alphaAt(canvas.width - 1, 0),
                'bottom-left': alphaAt(0, canvas.height - 1),
                'bottom-right': alphaAt(canvas.width - 1, canvas.height - 1),
              },
            };
          }),
      );

      expect(covers.length, 'at least one cover must be measurable').toBeGreaterThan(0);
      for (const cover of covers) {
        expect(cover.holes, `${cover.src} has transparent pixels inside it`).toBe(0);
        for (const [corner, alpha] of Object.entries(cover.corners)) {
          expect(alpha, `${cover.src} ${corner} alpha`).toBe(255);
        }
      }
      await page.close();
    },
    TEST_TIMEOUT,
  );

  it(
    'applies a different computed background per palette',
    async () => {
      const page = await openSite();
      const names = await page.$$eval('[data-theme-option]', (options) =>
        options
          .map((option) => option.getAttribute('data-theme-option'))
          .filter((name): name is string => !!name),
      );
      expect(names.length, 'the switcher must offer several palettes').toBeGreaterThan(1);

      // The cascade bug: a bare [data-theme=x] ties with :root, so a minifier that
      // reorders the blocks pins every palette to the fallback colour.
      const sampled = names.slice(0, 6);
      const backgrounds = new Set<string>();
      for (const name of sampled) {
        backgrounds.add(
          await page.evaluate((theme) => {
            document.documentElement.dataset.theme = theme;
            return getComputedStyle(document.documentElement).getPropertyValue('--t-bg').trim();
          }, name),
        );
      }
      expect(backgrounds.size, 'palettes must not collapse onto one colour').toBeGreaterThanOrEqual(
        Math.min(4, sampled.length),
      );
      await page.close();
    },
    TEST_TIMEOUT,
  );

  describe('responsive shell', () => {
    const PAGES = [
      {
        path: '/',
        current: 'ES',
        other: 'EN',
        otherHref: '/en/',
        hire: 'Contratarme',
        start: 'Encargar un proyecto',
        download: 'Descargar PDF',
        emailMe: 'Escribirme',
        subject: 'Proyecto con MeperSoft',
        cv: 'cv-es.pdf',
      },
      {
        path: '/en/',
        current: 'EN',
        other: 'ES',
        otherHref: '/',
        hire: 'Hire me',
        start: 'Start a project',
        download: 'Download PDF',
        emailMe: 'Email me',
        subject: 'Project with MeperSoft',
        cv: 'cv-en.pdf',
      },
    ] as const;

    const VIEWPORTS = [
      { width: 360, height: 740 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1024, height: 640 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ];

    it(
      'has no horizontal overflow at every target viewport',
      async () => {
        const failures: string[] = [];
        for (const locale of PAGES) {
          for (const viewport of VIEWPORTS) {
            const page = await openSite(viewport, locale.path);
            const metrics = await page.evaluate(() => ({
              scrollWidth: document.documentElement.scrollWidth,
              innerWidth: window.innerWidth,
            }));
            if (metrics.scrollWidth > metrics.innerWidth) {
              failures.push(
                `${locale.path} ${viewport.width}x${viewport.height}: scrollWidth ${metrics.scrollWidth} > ${metrics.innerWidth}`,
              );
            }
            await page.close();
          }
        }
        expect(failures).toEqual([]);
      },
      TEST_TIMEOUT,
    );

    it(
      'fits the identity column and both exits without internal scroll on short laptops',
      async () => {
        for (const locale of PAGES) {
          for (const viewport of [
            { width: 1024, height: 640 },
            { width: 1280, height: 720 },
          ]) {
            const page = await openSite(viewport, locale.path);
            const metrics = await page.evaluate(() => {
              const column = document.querySelector<HTMLElement>('[data-identity-column]')!;
              const columnRect = column.getBoundingClientRect();
              const exits = Array.from(
                document.querySelectorAll<HTMLElement>('[data-hire-me], [data-project-exit]'),
              ).map((el) => {
                const rect = el.getBoundingClientRect();
                return {
                  top: rect.top,
                  bottom: rect.bottom,
                  height: rect.height,
                  width: rect.width,
                };
              });
              return {
                clientHeight: column.clientHeight,
                scrollHeight: column.scrollHeight,
                top: columnRect.top,
                bottom: columnRect.bottom,
                exits,
              };
            });
            expect(
              metrics.scrollHeight,
              `${locale.path} ${viewport.width}x${viewport.height} identity column must not overflow internally`,
            ).toBeLessThanOrEqual(metrics.clientHeight + 1);
            expect(metrics.exits).toHaveLength(2);
            for (const exit of metrics.exits) {
              expect(exit.height).toBeGreaterThanOrEqual(44);
              expect(exit.width).toBeGreaterThan(0);
              expect(exit.top).toBeGreaterThanOrEqual(metrics.top - 1);
              expect(exit.bottom).toBeLessThanOrEqual(metrics.bottom + 1);
            }
            await page.close();
          }
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'keeps the mobile bottom bar, sticky nav, footer clearance and theme menu inside the viewport',
      async () => {
        for (const locale of PAGES) {
          const page = await openSite(MOBILE, locale.path);
          const bar = await page.$eval('[data-mobile-bar]', (el) => {
            const rect = el.getBoundingClientRect();
            const style = getComputedStyle(el);
            return {
              display: style.display,
              height: rect.height,
              top: rect.top,
              bottom: rect.bottom,
            };
          });
          expect(bar.display, `${locale.path} bottom bar must be visible`).not.toBe('none');
          expect(bar.height).toBeGreaterThanOrEqual(56);
          expect(bar.bottom).toBeLessThanOrEqual(MOBILE.height + 1);

          const controls = await page.$$eval(
            '[data-mobile-bar] button, [data-mobile-bar] a',
            (els) =>
              els.map((el) => {
                const rect = el.getBoundingClientRect();
                return { width: rect.width, height: rect.height };
              }),
          );
          expect(controls).toHaveLength(4);
          for (const control of controls) {
            expect(control.width).toBeGreaterThanOrEqual(44);
            expect(control.height).toBeGreaterThanOrEqual(44);
          }

          const sticky = await page.evaluate(async () => {
            const identity = document.querySelector<HTMLElement>('[data-identity-block]')!;
            const nav = document.querySelector<HTMLElement>('[data-split-nav]')!;
            const target = window.scrollY + identity.getBoundingClientRect().bottom + 120;
            document.documentElement.style.scrollBehavior = 'auto';
            window.scrollTo(0, target);
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const navRect = nav.getBoundingClientRect();
            const identityRect = identity.getBoundingClientRect();
            return {
              navTop: navRect.top,
              navHeight: navRect.height,
              identityBottom: identityRect.bottom,
            };
          });
          expect(Math.abs(sticky.navTop), 'section nav must stick at top 0').toBeLessThanOrEqual(1);
          expect(sticky.identityBottom).toBeLessThanOrEqual(0);
          expect(sticky.navHeight).toBeGreaterThanOrEqual(47);

          await scrollToBottom(page);
          await new Promise((resolve) => setTimeout(resolve, 150));
          const clearance = await page.evaluate(() => {
            const footer = document.querySelector('footer')!.getBoundingClientRect();
            const bottomBar = document.querySelector('[data-mobile-bar]')!.getBoundingClientRect();
            return { footerBottom: footer.bottom, barTop: bottomBar.top };
          });
          expect(
            clearance.footerBottom,
            'the footer must end above the bottom bar',
          ).toBeLessThanOrEqual(clearance.barTop + 1);

          await page.click('[data-mobile-bar] [data-theme-toggle]');
          await page.waitForFunction(
            () => (document.querySelector('[data-theme-menu]') as HTMLElement)?.hidden === false,
          );
          const menu = await page.evaluate(() => {
            const rect = document.querySelector('[data-theme-menu]')!.getBoundingClientRect();
            const bottomBar = document.querySelector('[data-mobile-bar]')!.getBoundingClientRect();
            return {
              top: rect.top,
              bottom: rect.bottom,
              left: rect.left,
              right: rect.right,
              barTop: bottomBar.top,
              innerWidth: window.innerWidth,
              innerHeight: window.innerHeight,
            };
          });
          expect(menu.top).toBeGreaterThanOrEqual(0);
          expect(menu.left).toBeGreaterThanOrEqual(0);
          expect(menu.right).toBeLessThanOrEqual(menu.innerWidth + 1);
          expect(menu.bottom).toBeLessThanOrEqual(menu.innerHeight + 1);
          expect(menu.bottom, 'the theme menu must open upward from the bar').toBeLessThanOrEqual(
            menu.barTop + 1,
          );
          await page.close();
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'keeps the desktop toolbar clear of section headings and marks the active locale',
      async () => {
        for (const locale of PAGES) {
          const page = await openSite(DESKTOP, locale.path);
          const localeState = await page.evaluate(() => {
            const current = document.querySelector<HTMLElement>(
              '[data-deck-toolbar] [data-locale-current]',
            )!;
            const other = document.querySelector<HTMLAnchorElement>(
              '[data-deck-toolbar] [data-locale-toggle]',
            )!;
            return {
              currentText: current.textContent?.trim(),
              ariaCurrent: current.getAttribute('aria-current'),
              otherText: other.textContent?.trim(),
              otherHref: other.getAttribute('href'),
            };
          });
          expect(localeState.currentText).toBe(locale.current);
          expect(localeState.ariaCurrent).toBe('page');
          expect(localeState.otherText).toBe(locale.other);
          expect(localeState.otherHref).toBe(locale.otherHref);

          const overlaps = await page.evaluate(async () => {
            const deck = document.querySelector<HTMLElement>('[data-scroll-root]')!;
            const toolbar = document.querySelector<HTMLElement>('[data-deck-toolbar]')!;
            const headings = Array.from(document.querySelectorAll<HTMLElement>('[data-section] h2'));
            const found: string[] = [];
            const toolbarRect = toolbar.getBoundingClientRect();
            const deckRect = deck.getBoundingClientRect();
            if (deckRect.top < toolbarRect.bottom - 1) {
              found.push('deck scroller starts inside the toolbar');
            }
            const max = Math.max(0, deck.scrollHeight - deck.clientHeight);
            for (let step = 0; step <= 8; step += 1) {
              deck.scrollTop = Math.round((max * step) / 8);
              await new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)),
              );
              const bar = toolbar.getBoundingClientRect();
              const clip = deck.getBoundingClientRect();
              for (const heading of headings) {
                const raw = heading.getBoundingClientRect();
                const left = Math.max(raw.left, clip.left);
                const right = Math.min(raw.right, clip.right);
                const top = Math.max(raw.top, clip.top);
                const bottom = Math.min(raw.bottom, clip.bottom);
                if (right <= left || bottom <= top) continue;
                const intersects = !(right <= bar.left || left >= bar.right || bottom <= bar.top || top >= bar.bottom);
                if (intersects) found.push(`step ${step}: ${heading.textContent?.trim()}`);
              }
            }
            return found;
          });
          expect(overlaps, `${locale.path} toolbar must not intersect section headings`).toEqual([]);
          await page.close();
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'keeps every visible text node at 12px or larger on both pages',
      async () => {
        for (const locale of PAGES) {
          for (const viewport of [MOBILE, DESKTOP]) {
            const page = await openSite(viewport, locale.path);
            const small = await page.evaluate(() => {
              const out: string[] = [];
              const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
              const seen = new Set<Element>();
              let node: Node | null;
              while ((node = walker.nextNode())) {
                const text = node.textContent?.trim() ?? '';
                if (!text) continue;
                const el = node.parentElement;
                if (!el || seen.has(el)) continue;
                if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName)) continue;
                const style = getComputedStyle(el);
                if (style.display === 'none' || style.visibility === 'hidden') continue;
                const rect = el.getBoundingClientRect();
                if (rect.width <= 0 || rect.height <= 0) continue;
                seen.add(el);
                const size = Number.parseFloat(style.fontSize);
                if (size < 12) out.push(`${el.tagName.toLowerCase()} "${text.slice(0, 24)}" ${size}px`);
              }
              return out;
            });
            expect(
              small,
              `${locale.path} at ${viewport.width}x${viewport.height} has visible text below 12px`,
            ).toEqual([]);
            await page.close();
          }
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'wires the two exits and the CV modal actions',
      async () => {
        for (const locale of PAGES) {
          const page = await openSite(DESKTOP, locale.path);
          const hireText = await page.$eval('[data-hire-me]', (el) => el.textContent?.trim() ?? '');
          expect(hireText).toContain(locale.hire);

          const secondary = await page.$eval('[data-project-exit]', (el) => ({
            text: el.textContent?.trim() ?? '',
            href: el.getAttribute('href') ?? '',
          }));
          expect(secondary.text).toContain(locale.start);
          expect(secondary.href).toMatch(/^mailto:/);
          const decodedHref = decodeURIComponent(secondary.href);
          expect(decodedHref).toContain('santiago.villabona.aponte@gmail.com');
          expect(decodedHref).toContain(`subject=${locale.subject}`);
          expect(decodedHref).not.toMatch(/^https?:/);

          await page.click('[data-hire-me]');
          await page.waitForFunction(
            () => (document.querySelector('[data-cv-modal]') as HTMLElement)?.hidden === false,
          );
          const download = await page.$eval('[data-cv-download]', (el) => ({
            text: el.textContent?.trim() ?? '',
            href: el.getAttribute('href') ?? '',
            download: el.hasAttribute('download'),
          }));
          expect(download.text).toContain(locale.download);
          expect(download.download).toBe(true);
          expect(download.href).toContain(locale.cv);

          const emailMe = await page.$eval('[data-cv-email]', (el) => ({
            text: el.textContent?.trim() ?? '',
            href: el.getAttribute('href') ?? '',
          }));
          expect(emailMe.text).toContain(locale.emailMe);
          expect(emailMe.href).toMatch(/^mailto:/);
          await page.close();
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'shares one 400px measure across exits, nav and counts only list sections',
      async () => {
        for (const locale of PAGES) {
          const page = await openSite(DESKTOP, locale.path);
          const rects = await page.evaluate(() => {
            const rect = (selector: string) => {
              const el = document.querySelector<HTMLElement>(selector);
              if (!el) return null;
              const box = el.getBoundingClientRect();
              return { left: box.left, right: box.right, width: box.width };
            };
            return {
              hire: rect('[data-hire-me]'),
              studio: rect('[data-project-exit]'),
              nav: rect('[data-split-nav]'),
              activeRow: rect('[data-split-nav] .site-nav-item.is-active'),
            };
          });
          expect(rects.hire).not.toBeNull();
          expect(rects.studio).not.toBeNull();
          expect(rects.nav).not.toBeNull();
          expect(rects.activeRow).not.toBeNull();
          const reference = rects.hire!;
          for (const key of ['studio', 'nav', 'activeRow'] as const) {
            expect(Math.abs(rects[key]!.left - reference.left), `${locale.path} ${key} left`).toBeLessThanOrEqual(1);
            expect(Math.abs(rects[key]!.right - reference.right), `${locale.path} ${key} right`).toBeLessThanOrEqual(1);
          }
          expect(reference.width).toBeLessThanOrEqual(400.5);

          const counts = await page.evaluate(() =>
            Object.fromEntries(
              Array.from(document.querySelectorAll<HTMLElement>('[data-nav-item]')).map((item) => [
                item.dataset.navItem,
                item.querySelector('[data-nav-count]')?.textContent?.trim() ?? null,
              ]),
            ),
          );
          expect(counts.about, 'About row carries no count').toBeNull();
          expect(counts.projects).toMatch(/^\d+$/);
          expect(counts.experience).toMatch(/^\d+$/);
          expect(counts.certifications).toMatch(/^\d+$/);
          await page.close();
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'renders exactly one visible signature per breakpoint and moves it into the footer below lg',
      async () => {
        for (const locale of PAGES) {
          for (const viewport of [MOBILE, { width: 768, height: 1024 }, DESKTOP]) {
            const page = await openSite(viewport, locale.path);
            const signature = await page.evaluate(() => {
              const all = Array.from(document.querySelectorAll<HTMLElement>('.terminal-signature'));
              const visible = all.filter((el) => {
                const style = getComputedStyle(el);
                const rect = el.getBoundingClientRect();
                return (
                  style.display !== 'none' &&
                  style.visibility !== 'hidden' &&
                  rect.width > 0 &&
                  rect.height > 0
                );
              });
              return {
                total: all.length,
                visible: visible.length,
                inFooter: visible.map((el) => Boolean(el.closest('footer'))),
                inColumn: visible.map((el) => Boolean(el.closest('[data-identity-column]'))),
              };
            });
            expect(signature.total, `${locale.path} ${viewport.width} signature nodes`).toBe(2);
            expect(signature.visible, `${locale.path} ${viewport.width} visible signature`).toBe(1);
            if (viewport.width < 1024) {
              expect(signature.inFooter[0], 'below lg signature lives in the footer').toBe(true);
            } else {
              expect(signature.inColumn[0], 'on lg signature stays in the identity column').toBe(true);
            }
            await page.close();
          }
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'shares one inline gutter below lg across identity, nav, sections and footer',
      async () => {
        for (const locale of PAGES) {
          for (const viewport of [MOBILE, { width: 768, height: 1024 }]) {
            const page = await openSite(viewport, locale.path);
            const xs = await page.evaluate(() => {
              const left = (selector: string) => {
                const el = document.querySelector<HTMLElement>(selector);
                return el ? el.getBoundingClientRect().left : null;
              };
              return {
                name: left('.identity-name'),
                firstNav: left('[data-nav-item] .site-nav-label'),
                heading: left('[data-section] h2'),
                footer: left('footer p.font-mono'),
              };
            });
            const expected = viewport.width < 640 ? 24 : 32;
            for (const [key, value] of Object.entries(xs)) {
              expect(value, `${locale.path} ${viewport.width} ${key} exists`).not.toBeNull();
              expect(
                Math.abs((value as number) - (xs.name as number)),
                `${locale.path} ${viewport.width} ${key} aligns with the name`,
              ).toBeLessThanOrEqual(1);
              expect(
                Math.abs((value as number) - expected),
                `${locale.path} ${viewport.width} ${key} sits on the gutter`,
              ).toBeLessThanOrEqual(1);
            }
            await page.close();
          }
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'fades an overflowing mobile nav on the right and scrolls the active item into view',
      async () => {
        const page = await openSite(MOBILE, '/');
        const initial = await page.evaluate(() => {
          const nav = document.querySelector<HTMLElement>('[data-split-nav]')!;
          const style = getComputedStyle(nav);
          const first = document.querySelector('[data-nav-item] .site-nav-label')!.getBoundingClientRect();
          return {
            more: nav.classList.contains('has-more-right'),
            mask: `${style.maskImage} ${style.getPropertyValue('-webkit-mask-image')}`,
            firstLeft: Math.round(first.left),
          };
        });
        expect(initial.more).toBe(true);
        expect(initial.mask).not.toBe('none none');
        expect(initial.firstLeft).toBe(24);

        await page.evaluate(() => {
          document.documentElement.style.scrollBehavior = 'auto';
          window.scrollTo(0, document.body.scrollHeight);
        });
        await page.waitForFunction(
          () => document.querySelector('[data-nav-item="certifications"]')?.classList.contains('is-active'),
          { timeout: 5000 },
        );
        await page.waitForFunction(
          () => {
            const nav = document.querySelector<HTMLElement>('[data-split-nav]')!;
            const item = document.querySelector<HTMLElement>('[data-nav-item="certifications"]')!;
            const n = nav.getBoundingClientRect();
            const r = item.getBoundingClientRect();
            return r.left >= n.left - 1 && r.right <= n.right + 1 && !nav.classList.contains('has-more-right');
          },
          { timeout: 5000 },
        );
        const scrollLeft = await page.$eval('[data-split-nav]', (el) => el.scrollLeft);
        expect(scrollLeft).toBeGreaterThan(0);
        await page.close();
      },
      TEST_TIMEOUT,
    );
  });

  it(
    'keeps the wheel scrolling over the outer right gutter',
    async () => {
      // 1920px leaves a 320px band between the centered max-w-7xl grid and the
      // viewport edge. That band used to be plain body: the deck stopped at the
      // grid edge, so the wheel died as soon as the pointer cleared the content.
      const wide = { width: 1920, height: 1080 };
      const page = await openSite(wide);

      const deckRight = await page.$eval(
        '[data-scroll-root]',
        (el) => el.getBoundingClientRect().right,
      );
      expect(Math.round(deckRight), 'the deck must reach the viewport edge').toBe(wide.width);
      expect(
        await page.evaluate(
          () => !!document.elementFromPoint(window.innerWidth - 2, 400)?.closest('[data-scroll-root]'),
        ),
        'the viewport edge must belong to the deck',
      ).toBe(true);

      await page.mouse.move(wide.width - 2, 400);
      await page.mouse.wheel({ deltaY: 400 });
      await new Promise((resolve) => setTimeout(resolve, 350));
      expect(
        await page.$eval('[data-scroll-root]', (el) => el.scrollTop),
        'a wheel over the gutter must scroll the deck',
      ).toBeGreaterThan(0);

      await page.close();
    },
    TEST_TIMEOUT,
  );

  describe('section internals', () => {
    const LOCALES = [
      {
        path: '/',
        all: 'Todo',
        webs: 'Webs',
        tools: 'Herramientas',
        live: 'proyectos',
        portfolio: 'Portfolio Personal',
        aboutGroups: ['Frontend', 'Backend', 'Datos', 'IA y flujo de trabajo'],
        featuredTail: 'cotizaciones se guardan antes del envío de correo.',
      },
      {
        path: '/en/',
        all: 'All',
        webs: 'Websites',
        tools: 'Tools',
        live: 'projects',
        portfolio: 'Personal Portfolio',
        aboutGroups: ['Frontend', 'Backend', 'Data', 'AI & workflow'],
        featuredTail: 'quote requests are persisted before sending email.',
      },
    ] as const;
    const aboutItems = [
      'React · TypeScript · Next.js · Astro · Tailwind CSS',
      '.NET · Blazor · Python · Go',
      'SQL Server · PostgreSQL · Supabase · IndexedDB',
      'Agentic Coding Workflows · MCP · Claude Code',
    ];

    const waitFilters = (page: Page) =>
      page.waitForFunction(
        () => (document.querySelector('[data-project-filters]') as HTMLElement)?.hidden === false,
      );

    it(
      'lists every listed project and plugin, excludes MeperSoft and matches the Todo count',
      async () => {
        for (const locale of LOCALES) {
          const page = await openSite(DESKTOP, locale.path);
          await waitFilters(page);
          const state = await page.evaluate(() => {
            const filter = (key: string) => {
              const button = document.querySelector<HTMLElement>(`[data-project-filter="${key}"]`);
              return {
                label: button?.querySelector('.project-filter-label')?.textContent?.trim() ?? '',
                count: Number(button?.querySelector('[data-filter-count]')?.textContent?.trim() ?? NaN),
                pressed: button?.getAttribute('aria-pressed') ?? '',
              };
            };
            return {
              filterHidden: (document.querySelector('[data-project-filters]') as HTMLElement)?.hidden,
              filterLabels: ['all', 'apps', 'webs', 'plugins', 'tools'].map(
                (key) => filter(key).label,
              ),
              counts: Object.fromEntries(
                ['all', 'apps', 'webs', 'plugins', 'tools'].map((key) => [key, filter(key).count]),
              ),
              navCount: document.querySelector('[data-nav-item="projects"] [data-nav-count]')?.textContent?.trim(),
              gridTitles: Array.from(
                document.querySelectorAll<HTMLElement>('[data-project-grid] [data-project-card]'),
              ).map((card) => card.querySelector('.card-title')?.textContent?.trim() ?? ''),
              featuredVisible: !(document.querySelector<HTMLElement>('[data-featured-card]')!).hidden,
              oldPagerNodes: document.querySelectorAll(
                '[data-project-tabs], [data-project-tab], [data-project-pages], [data-project-page], [data-project-prev], [data-project-next], [data-project-counter], [data-project-panel]',
              ).length,
            };
          });
          expect(state.filterHidden).toBe(false);
          expect(state.navCount).toBe('11');
          expect(state.filterLabels).toEqual([
            locale.all,
            'Apps',
            locale.webs,
            'Plugins',
            locale.tools,
          ]);
          expect(state.counts).toEqual({ all: 11, apps: 4, webs: 2, plugins: 3, tools: 2 });
          expect(state.featuredVisible).toBe(true);
          expect(state.gridTitles).toEqual([
            'Meper-Pos',
            'MeperBoard',
            'MeperHome',
            'VidMetrics Pulse',
            locale.portfolio,
            "Look'n'Feel",
            'devstack',
            'Work connection',
            'LocalTrees',
            'LocalTrees for Herdr',
          ]);
          expect(state.gridTitles).not.toContain('MeperSoft');
          expect(state.gridTitles).not.toContain('A y G Negocios Internacionales');
          expect(state.oldPagerNodes).toBe(0);
          await page.close();
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'shows the featured A y G card first under Todo and as a regular card under Webs',
      async () => {
        for (const locale of LOCALES) {
          const page = await openSite(DESKTOP, locale.path);
          await waitFilters(page);
          const featured = await page.evaluate(() => {
            const card = document.querySelector<HTMLElement>('[data-featured-card]')!;
            const desc = card.querySelector('[data-featured-desc]')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
            const details = card.querySelector<HTMLElement>('[data-card-open]')!;
            const site = card.querySelector<HTMLAnchorElement>('[data-featured-site]')!;
            const gridTitles = Array.from(
              document.querySelectorAll('[data-project-grid] [data-project-card]:not([hidden]) .card-title'),
            ).map((el) => el.textContent?.trim() ?? '');
            return {
              title: card.querySelector('.card-title')?.textContent?.trim() ?? '',
              desc,
              cardDesc: (details.dataset.cardDesc ?? '').replace(/\s+/g, ' ').trim(),
              siteHref: site.getAttribute('href') ?? '',
              siteText: site.textContent?.trim() ?? '',
              gridTitles,
            };
          });
          expect(featured.title).toBe('A y G Negocios Internacionales');
          expect(featured.desc).toBe(featured.cardDesc);
          expect(featured.desc.length).toBeGreaterThan(180);
          expect(featured.desc).toContain(locale.featuredTail);
          expect(featured.siteHref).toBe('https://aygnegocios.mepersoft.app/');
          expect(featured.siteText).toContain(locale.path === '/' ? 'Ver sitio' : 'View site');
          expect(featured.gridTitles).not.toContain('A y G Negocios Internacionales');

          await page.click('[data-project-filter="webs"]');
          await page.waitForFunction(
            () =>
              (document.querySelector<HTMLElement>('[data-featured-card]'))?.hidden === true &&
              Array.from(
                document.querySelectorAll<HTMLElement>('[data-project-grid] [data-project-card]:not([hidden])'),
              ).length === 2,
          );
          const webs = await page.evaluate(() => ({
            featuredHidden: (document.querySelector<HTMLElement>('[data-featured-card]')!).hidden,
            titles: Array.from(
              document.querySelectorAll('[data-project-grid] [data-project-card]:not([hidden]) .card-title'),
            ).map((el) => el.textContent?.trim() ?? ''),
            regularIsButton: Array.from(
              document.querySelectorAll('[data-project-grid] [data-project-card]:not([hidden])'),
            ).every((el) => el.tagName === 'BUTTON' && el.hasAttribute('data-card-open')),
          }));
          expect(webs.featuredHidden).toBe(true);
          expect(webs.titles).toEqual(['A y G Negocios Internacionales', locale.portfolio]);
          expect(webs.regularIsButton).toBe(true);
          await page.close();
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'filters exactly by category, updates aria-pressed, focus and the live region',
      async () => {
        for (const locale of LOCALES) {
          const page = await openSite(DESKTOP, locale.path);
          await waitFilters(page);
          const expected = [
            {
              key: 'apps',
              titles: ['Meper-Pos', 'MeperBoard', 'MeperHome', 'VidMetrics Pulse'],
              category: 'app',
              count: 4,
            },
            {
              key: 'webs',
              titles: ['A y G Negocios Internacionales', locale.portfolio],
              category: 'web',
              count: 2,
            },
            {
              key: 'plugins',
              titles: ["Look'n'Feel", 'devstack', 'Work connection'],
              category: 'plugin',
              count: 3,
            },
            {
              key: 'tools',
              titles: ['LocalTrees', 'LocalTrees for Herdr'],
              category: 'tool',
              count: 2,
            },
          ] as const;
          for (const filter of expected) {
            await page.click(`[data-project-filter="${filter.key}"]`);
            await page.waitForFunction(
              (key) =>
                document.querySelector(`[data-project-filter="${key}"]`)?.getAttribute('aria-pressed') === 'true',
              {},
              filter.key,
            );
            const state = await page.evaluate(() => {
              const buttons = Array.from(document.querySelectorAll<HTMLElement>('[data-project-filter]'));
              const cards = Array.from(
                document.querySelectorAll<HTMLElement>('[data-project-grid] [data-project-card]:not([hidden])'),
              );
              return {
                pressed: Object.fromEntries(
                  buttons.map((button) => [button.dataset.projectFilter, button.getAttribute('aria-pressed')]),
                ),
                focused: document.activeElement?.getAttribute('data-project-filter') ?? '',
                titles: cards.map((card) => card.querySelector('.card-title')?.textContent?.trim() ?? ''),
                categories: cards.map((card) => card.dataset.projectCategory ?? ''),
                live: document.querySelector('[data-project-live]')?.textContent?.trim() ?? '',
                featuredVisible: !(document.querySelector<HTMLElement>('[data-featured-card]')!).hidden,
              };
            });
            expect(state.titles).toEqual(filter.titles);
            expect(new Set(state.categories)).toEqual(new Set([filter.category]));
            expect(state.pressed[filter.key]).toBe('true');
            for (const other of ['all', 'apps', 'webs', 'plugins', 'tools']) {
              if (other !== filter.key) expect(state.pressed[other]).toBe('false');
            }
            expect(state.focused).toBe(filter.key);
            expect(state.live).toBe(`${filter.count} ${locale.live}`);
            expect(state.featuredVisible).toBe(false);
          }
          await page.click('[data-project-filter="all"]');
          await page.waitForFunction(
            () => document.querySelector('[data-project-filter="all"]')?.getAttribute('aria-pressed') === 'true',
          );
          const allState = await page.evaluate(() => ({
            live: document.querySelector('[data-project-live]')?.textContent?.trim() ?? '',
            featuredVisible: !(document.querySelector<HTMLElement>('[data-featured-card]')!).hidden,
            gridCount: document.querySelectorAll('[data-project-grid] [data-project-card]:not([hidden])').length,
          }));
          expect(allState.live).toBe(`11 ${locale.live}`);
          expect(allState.featuredVisible).toBe(true);
          expect(allState.gridCount).toBe(10);
          await page.close();
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'never scrolls the page behind the desktop deck and keeps its controls in one stable row',
      async () => {
        for (const locale of LOCALES) {
          for (const viewport of [
            { width: 1024, height: 640 },
            { width: 1280, height: 720 },
            DESKTOP,
          ]) {
            const page = await openSite(viewport, locale.path);
            await waitFilters(page);
            const state = await page.evaluate(() => {
              document.getElementById('projects')?.scrollIntoView({ behavior: 'instant' });
              const tops = Array.from(
                document.querySelectorAll<HTMLElement>('[data-project-filter]'),
              ).map((button) => Math.round(button.getBoundingClientRect().top));
              return {
                overflow: document.documentElement.scrollHeight - window.innerHeight,
                pageScroll: document.documentElement.scrollTop + document.body.scrollTop,
                filterRows: new Set(tops).size,
                locales: Array.from(document.querySelectorAll('.locale-switch > *')).map((node) =>
                  node.textContent?.trim(),
                ),
              };
            });
            expect(state, `${locale.path} ${viewport.width}x${viewport.height}`).toEqual({
              overflow: 0,
              pageScroll: 0,
              filterRows: 1,
              locales: ['ES', 'EN'],
            });
            await page.close();
          }
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'finishes the dialogs and touch controls on phones and desktop',
      async () => {
        for (const viewport of [MOBILE, DESKTOP]) {
          const phone = viewport === MOBILE;
          const page = await openSite(viewport);
          await waitFilters(page);

          const shell = await page.evaluate(() => {
            const link = document.querySelector<HTMLElement>('.site-nav-item.is-active .site-nav-link')!;
            const range = document.createRange();
            range.selectNodeContents(link);
            const short = Array.from(
              document.querySelectorAll<HTMLElement>('.featured-action, .exit-button, .project-filter'),
            )
              .filter((node) => node.getBoundingClientRect().height < 44)
              .map((node) => node.textContent?.trim());
            return {
              inset: range.getBoundingClientRect().left - link.getBoundingClientRect().left,
              hint: document.querySelector('.site-footer [data-cmdk-open]')!.getClientRects().length > 0,
              short,
            };
          });
          expect(shell.inset, 'the active tint needs room around its label').toBeGreaterThanOrEqual(11);
          expect(shell.hint, 'keyboard hint only where there is a keyboard').toBe(!phone);
          if (phone) expect(shell.short).toEqual([]);

          const modal = async (selector: string) => {
            await page.$eval(selector, (node) => (node as HTMLElement).click());
            await page.waitForFunction(() => {
              const dialog = document.querySelector<HTMLElement>('[data-card-modal]')!;
              const panel = dialog.querySelector('.card-modal-panel')!;
              const img = dialog.querySelector<HTMLImageElement>('[data-card-modal-img]')!;
              return !dialog.hidden && img.complete && panel.getAnimations().length === 0;
            });
            return page.evaluate(() => {
              const cover = document.querySelector<HTMLElement>('.card-modal-cover')!;
              const img = cover.querySelector<HTMLImageElement>('img')!;
              const a = cover.getBoundingClientRect();
              const b = img.getBoundingClientRect();
              return {
                gap: Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top), Math.abs(a.bottom - b.bottom)),
                fit: getComputedStyle(img).objectFit,
                background: getComputedStyle(cover).backgroundColor,
                scrolled: document.querySelector('.card-modal-panel')!.scrollTop,
                short: Array.from(
                  document.querySelectorAll<HTMLElement>('.card-modal-action, .card-modal-x'),
                )
                  .filter((node) => node.getClientRects().length > 0)
                  .filter((node) => node.getBoundingClientRect().height < 44)
                  .map((node) => node.className),
              };
            });
          };

          const wordmark = await modal('[data-featured-details]');
          expect(wordmark.gap).toBeLessThanOrEqual(1.5);
          expect(wordmark.fit).toBe('contain');
          expect(wordmark.scrolled, 'opens at the top, close button in view').toBe(0);
          expect(wordmark.background).toBe('rgb(13, 39, 62)');
          if (phone) expect(wordmark.short).toEqual([]);
          await page.keyboard.press('Escape');

          // The wordmark colour must not leak into the next project.
          const art = await modal('[data-project-grid] [data-project-card]');
          expect(art.gap).toBeLessThanOrEqual(1.5);
          expect(art.fit).toBe('cover');
          expect(art.background).not.toBe('rgb(13, 39, 62)');
          await page.keyboard.press('Escape');

          await page.keyboard.down('Control');
          await page.keyboard.press('KeyK');
          await page.keyboard.up('Control');
          await page.waitForFunction(
            () => (document.querySelector('[data-cmdk]') as HTMLElement)?.hidden === false,
          );
          const palette = await page.evaluate(() => ({
            outline: getComputedStyle(document.querySelector('[data-cmdk-panel]')!).outlineStyle,
            keys: document.querySelector('.cmdk-footer')!.getClientRects().length > 0,
            // offsetHeight ignores the panel's opening scale animation.
            row: document.querySelector<HTMLElement>('.cmdk-item')!.offsetHeight,
          }));
          expect(palette.outline, 'the selected row already shows focus').toBe('none');
          expect(palette.keys).toBe(!phone);
          if (phone) expect(palette.row).toBeGreaterThanOrEqual(44);
          await page.keyboard.press('Escape');

          await page.focus('[data-hire-me]');
          await page.keyboard.press('Enter');
          const cvFocus = () =>
            page.evaluate(() => ({
              inside: !!document.activeElement?.closest('[data-cv-modal]'),
              behind: document.querySelector('main')!.inert,
              origin: document.activeElement?.hasAttribute('data-hire-me') ?? false,
            }));
          expect(await cvFocus()).toEqual({ inside: true, behind: true, origin: false });
          await page.keyboard.press('Escape');
          expect(await cvFocus()).toEqual({ inside: false, behind: false, origin: true });

          if (phone) {
            await page.$eval('[data-hire-me]', (node) => (node as HTMLElement).click());
            const heights = await page.$$eval('.cv-modal-action, .cv-modal-close', (nodes) =>
              nodes.map((node) => (node as HTMLElement).offsetHeight),
            );
            expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
          }
          await page.close();
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'keeps covers full-bleed and turns grid cards into compact rows on phones',
      async () => {
        for (const locale of LOCALES) {
          for (const viewport of [MOBILE, DESKTOP]) {
            const page = await openSite(viewport, locale.path);
            await waitFilters(page);
            await page.evaluate(() => document.getElementById('projects')?.scrollIntoView());
            const metrics = await page.evaluate(() => {
              const featured = document.querySelector<HTMLElement>('[data-featured-card]')!;
              const fRect = featured.getBoundingClientRect();
              const fCoverEl = featured.querySelector<HTMLElement>('.featured-cover')!;
              const fCover = fCoverEl.getBoundingClientRect();
              const fImg = fCoverEl.querySelector('img');
              const fImgRect = fImg?.getBoundingClientRect() ?? null;
              const cards = Array.from(
                document.querySelectorAll<HTMLElement>('[data-project-grid] [data-project-card]:not([hidden])'),
              ).map((card) => {
                const rect = card.getBoundingClientRect();
                const coverEl = card.querySelector<HTMLElement>('.card-cover')!;
                const cover = coverEl.getBoundingClientRect();
                const img = coverEl.querySelector('img');
                const imgRect = img?.getBoundingClientRect() ?? null;
                const title = card.querySelector('.card-title')!.getBoundingClientRect();
                return {
                  title: card.querySelector('.card-title')?.textContent?.trim() ?? '',
                  card: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, height: rect.height },
                  cover: { left: cover.left, right: cover.right, top: cover.top, bottom: cover.bottom, width: cover.width, height: cover.height },
                  coverImg: imgRect && img
                    ? { width: imgRect.width, height: imgRect.height, fit: getComputedStyle(img).objectFit }
                    : null,
                  titleLeft: title.left,
                };
              });
              const rows = new Map<number, number[]>();
              for (const card of cards) {
                const key = Math.round(card.card.top / 4);
                rows.set(key, [...(rows.get(key) ?? []), card.card.height]);
              }
              return {
                featured: {
                  card: { left: fRect.left, right: fRect.right, top: fRect.top, bottom: fRect.bottom },
                  cover: { left: fCover.left, right: fCover.right, top: fCover.top, bottom: fCover.bottom, width: fCover.width, height: fCover.height },
                  coverBackground: getComputedStyle(fCoverEl).backgroundColor,
                  coverImg: fImgRect && fImg
                    ? { width: fImgRect.width, height: fImgRect.height, fit: getComputedStyle(fImg).objectFit }
                    : null,
                },
                cards,
                rows: Array.from(rows.values()),
              };
            });

            expect(Math.abs(metrics.featured.cover.left - metrics.featured.card.left)).toBeLessThanOrEqual(1);
            expect(Math.abs(metrics.featured.cover.top - metrics.featured.card.top)).toBeLessThanOrEqual(1);
            if (viewport.width === 390) {
              expect(Math.abs(metrics.featured.cover.right - metrics.featured.card.right)).toBeLessThanOrEqual(1);
              expect(
                Math.abs(metrics.featured.cover.width / metrics.featured.cover.height - 16 / 9),
              ).toBeLessThan(0.08);
            } else {
              expect(Math.abs(metrics.featured.cover.bottom - metrics.featured.card.bottom)).toBeLessThanOrEqual(1);
              const panelWidth = metrics.featured.card.right - metrics.featured.card.left;
              expect(metrics.featured.cover.width / panelWidth).toBeGreaterThan(0.34);
              expect(metrics.featured.cover.width / panelWidth).toBeLessThan(0.46);
            }
            if (metrics.featured.coverImg) {
              // A wordmark must stay whole: contained, over its own flat colour.
              expect(metrics.featured.coverImg.fit).toBe('contain');
              expect(metrics.featured.coverBackground).toBe('rgb(13, 39, 62)');
              expect(Math.abs(metrics.featured.coverImg.width - metrics.featured.cover.width)).toBeLessThanOrEqual(1);
              expect(Math.abs(metrics.featured.coverImg.height - metrics.featured.cover.height)).toBeLessThanOrEqual(1);
            }

            for (const card of metrics.cards) {
              expect(Math.abs(card.cover.left - card.card.left), `${card.title} cover left`).toBeLessThanOrEqual(1);
              expect(Math.abs(card.cover.top - card.card.top), `${card.title} cover top`).toBeLessThanOrEqual(1);
              if (viewport.width === 390) {
                expect(Math.abs(card.cover.width - 96), `${card.title} phone cover width`).toBeLessThanOrEqual(1);
                expect(Math.abs(card.cover.bottom - card.card.bottom), `${card.title} phone cover fills the row`).toBeLessThanOrEqual(1);
                expect(card.cover.right, `${card.title} cover sits left of title`).toBeLessThanOrEqual(card.titleLeft + 1);
                expect(card.card.height, `${card.title} is a row`).toBeGreaterThan(96);
              } else {
                expect(Math.abs(card.cover.right - card.card.right), `${card.title} cover right`).toBeLessThanOrEqual(1);
                expect(Math.abs(card.cover.width / card.cover.height - 1), `${card.title} cover square`).toBeLessThan(0.03);
              }
              if (card.coverImg) {
                expect(card.coverImg.fit, `${card.title} image fit`).toBe('cover');
                expect(Math.abs(card.coverImg.width - card.cover.width)).toBeLessThanOrEqual(1);
                expect(Math.abs(card.coverImg.height - card.cover.height)).toBeLessThanOrEqual(1);
              }
            }
            for (const heights of metrics.rows) {
              if (heights.length > 1) {
                expect(
                  Math.max(...heights) - Math.min(...heights),
                  `${locale.path} ${viewport.width} row heights`,
                ).toBeLessThanOrEqual(1);
              }
            }
            await page.close();
          }
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'drops card tags and keeps one-line whole-word meta rows with deterministic +N',
      async () => {
        const expectedMeta: Record<string, string> = {
          'Meper-Pos': 'App · Next.js · NestJS +3',
          MeperBoard: 'App · Next.js +2',
          MeperHome: 'App · React · TypeScript +3',
          devstack: 'Plugin · v1.14.0',
          'Work connection': 'Plugin · v1.2.0',
        };
        for (const locale of LOCALES) {
          const page = await openSite(DESKTOP, locale.path);
          await waitFilters(page);
          const state = await page.evaluate(() => {
            const cards = Array.from(
              document.querySelectorAll<HTMLElement>('[data-project-grid] [data-project-card]'),
            );
            return {
              tagNodes: document.querySelectorAll(
                '[data-project-grid] [data-project-card] .tag, [data-project-grid] [data-project-card] .card-tags',
              ).length,
              ellipsisText: cards.filter((card) => (card.textContent ?? '').includes('…')).map((card) => card.dataset.cardTitle),
              ellipsisStyle: cards
                .flatMap((card) => Array.from(card.querySelectorAll<HTMLElement>('*')))
                .filter((el) => getComputedStyle(el).textOverflow === 'ellipsis')
                .map((el) => el.className),
              rows: cards.map((card) => {
                const meta = card.querySelector<HTMLElement>('.card-meta')!;
                const style = getComputedStyle(meta);
                const rect = meta.getBoundingClientRect();
                return {
                  title: card.querySelector('.card-title')?.textContent?.trim() ?? '',
                  text: meta.textContent?.trim() ?? '',
                  whiteSpace: style.whiteSpace,
                  textOverflow: style.textOverflow,
                  height: rect.height,
                  lineHeight: Number.parseFloat(style.lineHeight) || 16,
                };
              }),
            };
          });
          expect(state.tagNodes).toBe(0);
          expect(state.ellipsisText).toEqual([]);
          expect(state.ellipsisStyle).toEqual([]);
          for (const row of state.rows) {
            expect(row.whiteSpace, `${row.title} meta nowrap`).toBe('nowrap');
            expect(row.textOverflow, `${row.title} meta not ellipsised`).not.toBe('ellipsis');
            expect(row.height, `${row.title} meta single line`).toBeLessThanOrEqual(row.lineHeight * 1.3 + 1);
            if (expectedMeta[row.title]) {
              expect(row.text, `${row.title} meta text`).toBe(expectedMeta[row.title]);
            }
          }
          await page.close();
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'keeps only the toolbar hairline near the toolbar when a section scrolls',
      async () => {
        for (const locale of LOCALES) {
          const page = await openSite(DESKTOP, locale.path);
          await waitFilters(page);
          const result = await page.evaluate(async () => {
            document.documentElement.style.scrollBehavior = 'auto';
            const deck = document.querySelector<HTMLElement>('[data-scroll-root]')!;
            const projects = document.getElementById('projects')!;
            deck.scrollTop = projects.getBoundingClientRect().top - deck.getBoundingClientRect().top + deck.scrollTop;
            await new Promise((resolve) => setTimeout(resolve, 250));
            const toolbar = document.querySelector<HTMLElement>('[data-deck-toolbar]')!;
            const bar = toolbar.getBoundingClientRect();
            const bandTop = bar.bottom - 1.5;
            const bandBottom = bar.bottom + 24;
            const alpha = (color: string): number => {
              const match = color.match(/rgba?\(([^)]+)\)/);
              if (!match) return 0;
              const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number);
              return parts.length > 3 ? parts[3] ?? 1 : 1;
            };
            const lines: string[] = [];
            for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
              const style = getComputedStyle(el);
              if (style.display === 'none' || style.visibility === 'hidden') continue;
              const rect = el.getBoundingClientRect();
              if (rect.width < bar.width * 0.6) continue;
              if (
                Number.parseFloat(style.borderTopWidth) > 0 &&
                alpha(style.borderTopColor) > 0 &&
                rect.top >= bandTop &&
                rect.top <= bandBottom
              ) {
                lines.push(`top ${el.tagName}.${el.className}`);
              }
              if (
                Number.parseFloat(style.borderBottomWidth) > 0 &&
                alpha(style.borderBottomColor) > 0 &&
                rect.bottom >= bandTop &&
                rect.bottom <= bandBottom
              ) {
                lines.push(`bottom ${el.tagName}.${el.className}`);
              }
            }
            const toolbarStyle = getComputedStyle(toolbar);
            return {
              lines,
              toolbarBorder: Number.parseFloat(toolbarStyle.borderBottomWidth),
              scrolled: toolbar.classList.contains('is-scrolled'),
            };
          });
          expect(result.scrolled).toBe(true);
          expect(result.toolbarBorder).toBeGreaterThan(0);
          expect(result.lines, `${locale.path} hairlines near toolbar`).toHaveLength(1);
          await page.close();
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'keeps card title, card meta, tag text, experience meta and certification date above 4.5:1 in every palette',
      async () => {
        const page = await openSite(DESKTOP, '/');
        await waitFilters(page);
        const failures = await page.evaluate(() => {
          type RGBA = [number, number, number, number];
          const parse = (value: string): RGBA => {
            const match = value.match(/rgba?\(([^)]+)\)/);
            if (!match) return [0, 0, 0, 0];
            const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number);
            return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
          };
          const over = (fg: RGBA, bg: RGBA): RGBA => {
            const a = fg[3] + bg[3] * (1 - fg[3]);
            if (a === 0) return [0, 0, 0, 0];
            return [
              (fg[0] * fg[3] + bg[0] * bg[3] * (1 - fg[3])) / a,
              (fg[1] * fg[3] + bg[1] * bg[3] * (1 - fg[3])) / a,
              (fg[2] * fg[3] + bg[2] * bg[3] * (1 - fg[3])) / a,
              a,
            ];
          };
          const background = (el: Element): RGBA => {
            const layers: RGBA[] = [];
            let node: Element | null = el;
            while (node) {
              const bg = parse(getComputedStyle(node).backgroundColor);
              if (bg[3] > 0) layers.push(bg);
              if (bg[3] >= 1) break;
              node = node.parentElement;
            }
            let color: RGBA = [0, 0, 0, 1];
            for (let i = layers.length - 1; i >= 0; i -= 1) color = over(layers[i], color);
            return color;
          };
          const luminance = (color: RGBA) => {
            const channel = (v: number) => {
              const n = v / 255;
              return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
            };
            return 0.2126 * channel(color[0]) + 0.7152 * channel(color[1]) + 0.0722 * channel(color[2]);
          };
          const contrast = (el: Element): number => {
            const bg = background(el);
            const fg = over(parse(getComputedStyle(el).color), bg);
            const l1 = luminance(fg);
            const l2 = luminance(bg);
            return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          };
          const targets: [string, string][] = [
            ['card title', '[data-project-grid] [data-project-card] .card-title'],
            ['card meta', '[data-project-grid] [data-project-card] .card-meta'],
            ['tag text', '#experience .experience-tags .tag'],
            ['experience meta', '#experience .experience-meta'],
            ['certification date', '#certifications .cred-date'],
          ];
          const themes = Array.from(document.querySelectorAll<HTMLElement>('[data-theme-option]')).map(
            (option) => option.getAttribute('data-theme-option') ?? '',
          );
          const out: string[] = [];
          for (const theme of themes) {
            document.documentElement.dataset.theme = theme;
            for (const [label, selector] of targets) {
              const el = document.querySelector(selector);
              if (!el) {
                out.push(`${theme} missing ${label}`);
                continue;
              }
              const ratio = contrast(el);
              if (ratio < 4.5) out.push(`${theme} ${label}: ${ratio.toFixed(2)}`);
            }
          }
          return out;
        });
        expect(failures).toEqual([]);
        await page.close();
      },
      TEST_TIMEOUT,
    );

    it(
      'keeps the last certification row fully visible after scrolling to it',
      async () => {
        for (const locale of LOCALES) {
          const page = await openSite(DESKTOP, locale.path);
          await page.evaluate(() => {
            document.getElementById('certifications')?.scrollIntoView();
          });
          await new Promise((resolve) => setTimeout(resolve, 500));
          const state = await page.evaluate(() => {
            const rows = Array.from(document.querySelectorAll<HTMLElement>('.cred-row'));
            const last = rows[rows.length - 1];
            const style = last ? getComputedStyle(last) : null;
            return {
              count: rows.length,
              opacity: style?.opacity ?? '',
              visibility: style?.visibility ?? '',
              mask: `${style?.maskImage ?? ''} ${style?.getPropertyValue('-webkit-mask-image') ?? ''}`.trim(),
              firstDate: document.querySelector('.cred-date')?.textContent?.trim() ?? '',
            };
          });
          expect(state.count).toBe(3);
          expect(state.opacity).toBe('1');
          expect(state.visibility).toBe('visible');
          expect(state.mask.replace(/none/g, '').trim(), 'no mask on the last row').toBe('');
          expect(state.firstDate).toBe(locale.path === '/' ? 'ago 2026' : 'Aug 2026');
          await page.close();
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'renders one experience entry without a timeline, formatted dates and localised present label',
      async () => {
        for (const locale of LOCALES) {
          const page = await openSite(DESKTOP, locale.path);
          const state = await page.evaluate(() => {
            const company = document.querySelector('#experience .experience-company')!;
            const dates = document.querySelector<HTMLElement>('#experience .experience-dates')!;
            const companyRect = company.getBoundingClientRect();
            const datesRect = dates.getBoundingClientRect();
            return {
              timelineNodes: document.querySelectorAll('.timeline-line, .timeline-dot').length,
              cards: document.querySelectorAll('#experience .experience-card').length,
              company: company.textContent?.trim() ?? '',
              dates: dates.textContent?.trim() ?? '',
              datesWhiteSpace: getComputedStyle(dates).whiteSpace,
              companyBottom: companyRect.bottom,
              datesTop: datesRect.top,
              tags: document.querySelectorAll('#experience .tag').length,
            };
          });
          expect(state.timelineNodes).toBe(0);
          expect(state.cards).toBe(1);
          expect(state.company).toBe('Control Online International');
          expect(state.dates).toBe(
            locale.path === '/en/' ? 'May 2026 — Present' : 'may 2026 — Actualmente',
          );
          expect(state.datesWhiteSpace).toBe('nowrap');
          expect(state.datesTop).toBeGreaterThanOrEqual(state.companyBottom - 1);
          expect(state.tags).toBeGreaterThan(0);
          await page.close();
        }
      },
      TEST_TIMEOUT,
    );

    it(
      'renders every about skills group in order and the body paragraph without the pipe lead',
      async () => {
        for (const locale of LOCALES) {
          const page = await openSite(DESKTOP, locale.path);
          const state = await page.evaluate(() => {
            const about = document.querySelector('#about')!;
            const body = about.querySelector<HTMLElement>('.about-body');
            return {
              groups: Array.from(about.querySelectorAll('[data-about-skills] .stack-group')).map(
                (el) => el.textContent?.trim() ?? '',
              ),
              items: Array.from(about.querySelectorAll('[data-about-skills] .stack-items')).map(
                (el) => el.textContent?.trim() ?? '',
              ),
              text: about.textContent ?? '',
              bodySize: body ? Number.parseFloat(getComputedStyle(body).fontSize) : 0,
            };
          });
          expect(state.groups).toEqual(locale.aboutGroups);
          expect(state.items).toEqual(aboutItems);
          expect(state.text).not.toMatch(/\s\|\s/);
          expect(state.text).not.toContain('Junior | React');
          expect(state.bodySize).toBeGreaterThanOrEqual(17.9);
          expect(state.bodySize).toBeLessThanOrEqual(18.2);
          await page.close();
        }
      },
      TEST_TIMEOUT,
    );
  });

  describe('per-locale static pages', () => {
    const html = (path: string) => readFile(join(DIST, path), 'utf8');
    const localeTag = (source: string) => source.match(/<a\b[^>]*\bdata-locale-toggle\b[^>]*>/)?.[0] ?? '';

    const englishOnlyUi = [
      'Theme palettes',
      'View site',
      'Copy email',
      'View details for',
      'Close CV preview',
      'Back to top',
      'Commands',
    ];
    const spanishOnlyUi = [
      'Paletas de tema',
      'Ver sitio',
      'Copiar correo',
      'Ver detalle de',
      'Cerrar vista del CV',
      'Volver arriba',
      'Comandos',
    ];

    it('builds Spanish at / and English at /en/ with the right lang and localised metadata', async () => {
      const esHtml = await html('index.html');
      const enHtml = await html('en/index.html');

      expect(esHtml).toMatch(/<html\b[^>]*\blang="es"/);
      expect(enHtml).toMatch(/<html\b[^>]*\blang="en"/);
      expect(esHtml).toContain('<title>Santiago Villabona — Desarrollador Junior</title>');
      expect(enHtml).toContain('<title>Santiago Villabona — Junior Developer</title>');
      expect(esHtml).toContain('<meta name="description" content="Desarrollador Junior"');
      expect(enHtml).toContain('<meta name="description" content="Junior Developer"');
      expect(esHtml).toMatch(/<meta\b[^>]*property="og:locale"[^>]*content="es_ES"/);
      expect(enHtml).toMatch(/<meta\b[^>]*property="og:locale"[^>]*content="en_US"/);
    });

    it('ships only one language per page with no data-locale duplicate copies', async () => {
      const esHtml = await html('index.html');
      const enHtml = await html('en/index.html');

      for (const source of [esHtml, enHtml]) {
        expect(source).not.toMatch(/\bdata-locale(?:=|\s|>)/);
      }
      for (const phrase of englishOnlyUi) {
        expect(esHtml, `Spanish page must not carry "${phrase}"`).not.toContain(phrase);
        expect(enHtml, `English page must carry "${phrase}"`).toContain(phrase);
      }
      for (const phrase of spanishOnlyUi) {
        expect(enHtml, `English page must not carry "${phrase}"`).not.toContain(phrase);
        expect(esHtml, `Spanish page must carry "${phrase}"`).toContain(phrase);
      }
    });

    it('declares canonical and hreflang alternates on both locale pages', async () => {
      const esHtml = await html('index.html');
      const enHtml = await html('en/index.html');

      for (const [source, canonical] of [
        [esHtml, 'https://folio.mepersoft.app/'],
        [enHtml, 'https://folio.mepersoft.app/en/'],
      ] as const) {
        expect(source).toMatch(
          new RegExp(`<link\\b[^>]*rel="canonical"[^>]*href="${canonical.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`),
        );
        expect(source).toMatch(/<link\b[^>]*hreflang="es"[^>]*href="https:\/\/folio\.mepersoft\.app\/"/);
        expect(source).toMatch(/<link\b[^>]*hreflang="en"[^>]*href="https:\/\/folio\.mepersoft\.app\/en\/"/);
        expect(source).toMatch(/<link\b[^>]*hreflang="x-default"[^>]*href="https:\/\/folio\.mepersoft\.app\/"/);
      }
    });

    it('points the language switch link at the other locale route', async () => {
      const esHtml = await html('index.html');
      const enHtml = await html('en/index.html');

      expect(localeTag(esHtml)).toMatch(/\bhref="\/en\/"/);
      expect(localeTag(enHtml)).toMatch(/\bhref="\/"/);
    });

    it(
      'redirects the root to English only after an explicit English choice',
      async () => {
        const page = await browser!.newPage();
        try {
          // A browser (or crawler) asking for English with no stored choice
          // must stay on the Spanish root, or the Spanish page drops out of
          // the index.
          await page.setExtraHTTPHeaders({ 'Accept-Language': 'en-US,en;q=0.9' });
          await page.evaluateOnNewDocument(() => {
            Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] });
          });
          await page.goto(`${base}/#projects`, { waitUntil: 'load' });
          expect(new URL(page.url()).pathname).toBe('/');

          // An explicit earlier choice redirects and keeps the section hash.
          await page.evaluate(() => localStorage.setItem('locale', 'en'));
          // reload(): goto() to the same URL with a hash is a same-document
          // navigation and would never re-run the head script.
          await page.reload({ waitUntil: 'load' });
          await page.waitForFunction(() => location.pathname === '/en/');
          expect(new URL(page.url()).hash).toBe('#projects');

          // /en/ never redirects, whatever is stored.
          await page.evaluate(() => localStorage.setItem('locale', 'es'));
          await page.goto(`${base}/en/`, { waitUntil: 'load' });
          expect(new URL(page.url()).pathname).toBe('/en/');
        } finally {
          await page.close();
        }
      },
      TEST_TIMEOUT,
    );

    it('keeps shipping the og image', async () => {
      const stats = await stat(join(DIST, 'og.png'));
      expect(stats.size).toBeGreaterThan(0);
    });

    it('renders the English page in the browser', async () => {
      const page = await openSite(DESKTOP, '/en/');
      expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
      expect(await page.$$eval('[data-locale]', (nodes) => nodes.length)).toBe(0);
      expect(await page.$eval('[data-scroll-root]', (el) => el.getBoundingClientRect().width)).toBeGreaterThan(0);

      await page.keyboard.down('Control');
      await page.keyboard.press('KeyK');
      await page.keyboard.up('Control');
      await page.waitForFunction(
        () => (document.querySelector('[data-cmdk]') as HTMLElement)?.hidden === false,
      );
      const selected = await page.evaluate(
        () => document.querySelector('[data-cmdk-item][aria-selected="true"]')?.textContent?.trim() ?? '',
      );
      expect(selected).toContain('About');
      await page.close();
    });
  });
});

if (!hasBrowser) {
  describe('rendered appearance', () => {
    it.skip(`no browser at ${CHROMIUM}: set CHROMIUM_PATH to run the rendered checks`, () => {});
  });
}
