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
    'keeps the paged frame the same height on every page',
    async () => {
      const page = await openSite();
      const frame = () =>
        page.$eval('[data-project-pages]', (el) => Math.round(el.getBoundingClientRect().height));
      const counter = () => page.$eval('[data-project-counter]', (el) => el.textContent?.trim() ?? '');

      const before = await frame();
      const counterBefore = await counter();
      await page.click('[data-project-next]');
      await page.waitForFunction(
        (previous) =>
          document.querySelector('[data-project-counter]')?.textContent?.trim() !== previous,
        {},
        counterBefore,
      );

      // The inactive page is hidden with visibility, so it still contributes height.
      // Dropping the shared grid cell pushed page 2 below page 1 instead.
      expect(await frame(), 'the frame must not resize when paging').toBe(before);
      await page.close();
    },
    TEST_TIMEOUT,
  );

  it(
    'keeps every project card the same size, with a large undistorted cover',
    async () => {
      const page = await openSite();
      await page.evaluate(() => document.getElementById('projects')?.scrollIntoView());
      // Scoped to `[data-project-panel="apps"]` on purpose: Webs and Plugins
      // tabs use the same `data-project-page` pager inside `#projects`.
      const cardsIn =
        '#projects [data-project-panel="apps"] [data-project-page="0"] [data-card-open]';
      // The reveal choreography scales cards down until they enter view, and the
      // second row never enters the observed viewport inside the snap deck, so
      // the test reveals them itself and then measures the resting geometry.
      await page.evaluate((selector) => {
        for (const card of document.querySelectorAll(selector)) {
          card.classList.add('is-visible');
        }
      }, cardsIn);
      await page.waitForFunction(
        (selector) => {
          const cards = Array.from(document.querySelectorAll(selector));
          return (
            cards.length === 4 &&
            cards.every((card) => {
              const img = card.querySelector('img');
              return (
                !!img &&
                img.complete &&
                img.naturalWidth > 0 &&
                getComputedStyle(card).transform === 'none'
              );
            })
          );
        },
        { timeout: 20_000 },
        cardsIn,
      );

      const cards = await page.$$eval(
        cardsIn,
        (nodes) =>
          nodes.map((node) => {
            const card = node.getBoundingClientRect();
            const cover = node.querySelector(':scope > div')!.getBoundingClientRect();
            const img = node.querySelector('img');
            const art = img?.getBoundingClientRect();
            return {
              title: (node as HTMLElement).dataset.cardTitle ?? '',
              height: card.height,
              cover: { top: cover.top, height: cover.height, width: cover.width },
              art: art
                ? {
                    height: art.height,
                    width: art.width,
                    left: art.left - cover.left,
                    right: cover.right - art.right,
                    top: art.top - cover.top,
                    bottom: cover.bottom - art.bottom,
                  }
                : null,
              natural: img ? { width: img.naturalWidth, height: img.naturalHeight } : null,
            };
          }),
      );

      expect(cards.map((card) => card.title)).toEqual([
        'MeperSoft',
        'Meper-Pos',
        'MeperBoard',
        'MeperHome',
      ]);

      const span = (values: number[]) => Math.max(...values) - Math.min(...values);
      // A one-row chip stack or a short description used to shorten its card and
      // leave the row ragged, so the whole page is checked, not just one row.
      expect(span(cards.map((card) => card.height)), 'every card must be the same height').toBeLessThanOrEqual(1);
      for (const row of [
        [cards[0], cards[1]],
        [cards[2], cards[3]],
      ]) {
        expect(span(row.map((card) => card.cover.height))).toBeLessThanOrEqual(1);
        expect(span(row.map((card) => card.cover.top))).toBeLessThanOrEqual(1);
      }

      for (const card of cards) {
        expect(card.art, `${card.title} must render its cover art`).not.toBeNull();
        if (!card.art || !card.natural) continue;
        // "se pierde en el centro": the tile used to be 58% of the box height,
        // then 76% and 92%; 84% is the size where the art still reads big and
        // keeps a little vertical air inside the box.
        const share = card.art.height / card.cover.height;
        expect(share, `${card.title} cover art is too small`).toBeGreaterThanOrEqual(0.78);
        expect(share, `${card.title} cover art is too big`).toBeLessThanOrEqual(0.9);
        // Never stretched: the rendered ratio has to match the file's own.
        const rendered = card.art.width / card.art.height;
        const file = card.natural.width / card.natural.height;
        expect(Math.abs(rendered - file), `${card.title} cover art is distorted`).toBeLessThan(0.02);
        expect(Math.abs(card.art.left - card.art.right), `${card.title} art is off-centre`).toBeLessThanOrEqual(1);
        expect(Math.abs(card.art.top - card.art.bottom), `${card.title} art is off-centre`).toBeLessThanOrEqual(1);
      }

      await page.close();
    },
    TEST_TIMEOUT,
  );

  it(
    'lists Look\'n\'Feel as the first plugin under the Plugins tab',
    async () => {
      const page = await openSite();
      await page.evaluate(() => document.getElementById('projects')?.scrollIntoView());
      await page.click('#projects [data-project-tab="plugins"]');
      await page.waitForFunction(
        () =>
          (document.querySelector('#projects [data-project-panel="plugins"]') as HTMLElement)
            ?.hidden === false,
      );
      const titles = await page.$$eval(
        '#projects [data-project-panel="plugins"] [data-project-page="0"] [data-card-open]',
        (cards) => cards.map((card) => (card as HTMLElement).dataset.cardTitle ?? ''),
      );
      expect(titles).toEqual(["Look'n'Feel", 'devstack', 'Work connection']);
      await page.close();
    },
    TEST_TIMEOUT,
  );

  it(
    'switches to the Webs tab, rendering A y G Negocios first with uniform opaque covers, and switches back',
    async () => {
      const page = await openSite();
      await page.evaluate(() => document.getElementById('projects')?.scrollIntoView());
      await page.click('#projects [data-project-tab="webs"]');
      await page.waitForFunction(
        () =>
          (document.querySelector('#projects [data-project-panel="webs"]') as HTMLElement)
            ?.hidden === false,
      );

      const cardsIn = '#projects [data-project-panel="webs"] [data-card-open]';
      await page.waitForFunction(
        (selector) => {
          const cards = Array.from(document.querySelectorAll(selector));
          return (
            cards.length === 2 &&
            cards.every((card) => {
              const img = card.querySelector('img');
              return (
                !!img &&
                img.complete &&
                img.naturalWidth > 0 &&
                getComputedStyle(card).transform === 'none'
              );
            })
          );
        },
        { timeout: 20_000 },
        cardsIn,
      );

      const cards = await page.$$eval(cardsIn, (nodes) =>
        nodes.map((node) => {
          const card = node.getBoundingClientRect();
          const cover = node.querySelector(':scope > div')!.getBoundingClientRect();
          const img = node.querySelector('img');
          const art = img?.getBoundingClientRect();
          let holes = 0;
          const corners: Record<string, number> = {};
          if (img) {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext('2d');
            ctx?.drawImage(img, 0, 0);
            const data = ctx?.getImageData(0, 0, canvas.width, canvas.height).data ?? new Uint8ClampedArray();
            const alphaAt = (x: number, y: number) => data[(y * canvas.width + x) * 4 + 3];
            const inset = Math.round(canvas.width * 0.12);
            for (let y = inset; y < canvas.height - inset; y += 1) {
              for (let x = inset; x < canvas.width - inset; x += 1) {
                if (alphaAt(x, y) < 255) holes += 1;
              }
            }
            corners['top-left'] = alphaAt(0, 0);
            corners['top-right'] = alphaAt(canvas.width - 1, 0);
            corners['bottom-left'] = alphaAt(0, canvas.height - 1);
            corners['bottom-right'] = alphaAt(canvas.width - 1, canvas.height - 1);
          }
          return {
            title: (node as HTMLElement).dataset.cardTitle ?? '',
            height: card.height,
            cover: { height: cover.height },
            art: art ? { height: art.height, width: art.width } : null,
            natural: img ? { width: img.naturalWidth, height: img.naturalHeight } : null,
            holes,
            corners,
          };
        }),
      );

      expect(cards.map((card) => card.title)).toEqual([
        'A y G Negocios Internacionales',
        'Portfolio Personal',
      ]);
      expect(Math.max(...cards.map((c) => c.height)) - Math.min(...cards.map((c) => c.height))).toBeLessThanOrEqual(1);
      for (const card of cards) {
        expect(card.art).not.toBeNull();
        expect(card.natural).not.toBeNull();
        if (card.art && card.natural) {
          const share = card.art.height / card.cover.height;
          expect(share).toBeGreaterThanOrEqual(0.78);
          expect(share).toBeLessThanOrEqual(0.9);
          expect(Math.abs(card.art.width / card.art.height - card.natural.width / card.natural.height)).toBeLessThan(0.02);
        }
        expect(card.holes, `${card.title} has transparent interior pixels`).toBe(0);
        for (const alpha of Object.values(card.corners)) {
          expect(alpha).toBe(255);
        }
      }

      await page.click('#projects [data-project-tab="apps"]');
      await page.waitForFunction(
        () =>
          (document.querySelector('#projects [data-project-panel="apps"]') as HTMLElement)
            ?.hidden === false &&
          (document.querySelector('#projects [data-project-panel="webs"]') as HTMLElement)
            ?.hidden === true,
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
    'animates the experience timeline and stops under reduced motion',
    async () => {
      const page = await openSite();
      await page.evaluate(() => document.getElementById('experience')?.scrollIntoView());
      await new Promise((resolve) => setTimeout(resolve, 800));

      const sheen = () =>
        page.evaluate(() => {
          const line = document.querySelector('.timeline-line');
          return line ? getComputedStyle(line, '::after').animationName : null;
        });

      expect(await sheen(), 'the rail must carry its sheen').toBe('timeline-sheen');

      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      expect(await sheen(), 'reduced motion must stop the sheen').toBe('none');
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

  describe('per-locale static pages', () => {
    const html = (path: string) => readFile(join(DIST, path), 'utf8');
    const localeTag = (source: string) => source.match(/<a\b[^>]*\bdata-locale-toggle\b[^>]*>/)?.[0] ?? '';

    const englishOnlyUi = [
      'Theme palettes',
      'View site',
      'Copy email',
      'View details for',
      'Previous projects',
      'Close CV preview',
      'Back to top',
      'Commands',
    ];
    const spanishOnlyUi = [
      'Paletas de tema',
      'Ver sitio',
      'Copiar correo',
      'Ver detalle de',
      'Proyectos anteriores',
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
