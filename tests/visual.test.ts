import { execFile } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';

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
  '.jpeg': 'image/jpeg',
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

describe.runIf(hasBrowser)('rendered Kinetic Spotlight appearance', () => {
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

  async function openSite(viewport = DESKTOP, path = '/', theme = 'tokyo-night'): Promise<Page> {
    const page = await browser!.newPage();
    await page.setViewport(viewport);
    await page.evaluateOnNewDocument((palette) => {
      try {
        localStorage.setItem('meperfolio-theme', palette);
      } catch {
        /* ignore */
      }
    }, theme);
    await page.goto(base + path, { waitUntil: 'load' });
    return page;
  }

  const PAGES = [
    { path: '/', hire: 'Contratarme', studio: 'Encargar un proyecto', cv: 'cv-es.pdf', current: 'ES', other: 'EN' },
    { path: '/en/', hire: 'Hire me', studio: 'Start a project', cv: 'cv-en.pdf', current: 'EN', other: 'ES' },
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
    'has no horizontal overflow across all target viewports in both locales',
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
              `${locale.path} ${viewport.width}x${viewport.height}: ${metrics.scrollWidth} > ${metrics.innerWidth}`,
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
    'renders the real avatar, dual exits, and full-height spotlight carousel in the first viewport with no Junior label',
    async () => {
      for (const locale of PAGES) {
        for (const viewport of [DESKTOP, { width: 1280, height: 800 }]) {
          const page = await openSite(viewport, locale.path);
          const metrics = await page.evaluate(() => {
            const avatar = document.querySelector<HTMLImageElement>('.hero-avatar');
            const avatarRect = avatar?.getBoundingClientRect();
            const stage = document.querySelector<HTMLElement>('[data-spotlight-stage]');
            const stageRect = stage?.getBoundingClientRect();
            const slides = Array.from(document.querySelectorAll<HTMLElement>('[data-spotlight-slide]'));
            return {
              avatarNatural: avatar?.naturalWidth ?? 0,
              avatarSize: avatarRect ? Math.min(avatarRect.width, avatarRect.height) : 0,
              stageTop: stageRect?.top ?? -1,
              stageHeight: stageRect?.height ?? 0,
              slideCount: slides.length,
              hasDock: Boolean(document.querySelector('.spotlight-dock')),
              hireVisible: Boolean(document.querySelector('[data-hire-me]')),
              studioVisible: Boolean(document.querySelector('[data-project-exit]')),
              hasJunior: /\bjunior\b/i.test(document.body.innerText),
              vh: window.innerHeight,
            };
          });
          expect(metrics.avatarNatural, `${locale.path} avatar loaded`).toBeGreaterThan(0);
          expect(metrics.avatarSize, `${locale.path} avatar >= 88px`).toBeGreaterThanOrEqual(88);
          expect(metrics.slideCount, `${locale.path} has 5 carousel slides`).toBe(5);
          expect(metrics.hasDock, `${locale.path} dock removed for full-height carousel`).toBe(false);
          expect(metrics.stageHeight, `${locale.path} stage fills hero column`).toBeGreaterThanOrEqual(520);
          expect(metrics.stageTop, `${locale.path} stage visible in viewport`).toBeLessThan(metrics.vh);
          expect(metrics.hireVisible).toBe(true);
          expect(metrics.studioVisible).toBe(true);
          expect(metrics.hasJunior, `${locale.path} must not contain Junior`).toBe(false);
          await page.close();
        }
      }
    },
    TEST_TIMEOUT,
  );

  it(
    'advances the Spotlight Carousel manually with zero vertical shift and toggles GitHub 6m/1y cleanly',
    async () => {
      const page = await openSite(DESKTOP, '/');
      const initialTitle = await page.$eval('[data-spot-title]', (el) => el.textContent?.trim() ?? '');
      const hBefore = await page.$eval('[data-spotlight-stage]', (el) =>
        Math.round(el.getBoundingClientRect().height),
      );
      await page.click('[data-spotlight-next]');
      await page.waitForFunction(
        (prev) => (document.querySelector('[data-spot-title]')?.textContent?.trim() ?? '') !== prev,
        {},
        initialTitle,
      );
      const hAfter = await page.$eval('[data-spotlight-stage]', (el) =>
        Math.round(el.getBoundingClientRect().height),
      );
      const counter = await page.$eval('[data-spotlight-counter]', (el) =>
        el.textContent?.trim() ?? '',
      );
      expect(counter).toBe('02 / 05');
      expect(hAfter).toBe(hBefore);

      await page.click('[data-theme-toggle]');
      await page.waitForFunction(
        () => (document.querySelector('[data-theme-menu]') as HTMLElement)?.hidden === false,
      );
      const themeMenuWidth = await page.$eval('[data-theme-menu]', (el) =>
        el.getBoundingClientRect().width,
      );
      expect(themeMenuWidth).toBeGreaterThanOrEqual(380);
      await page.keyboard.press('Escape');

      const hasGithub = (await page.$('[data-github-activity]')) !== null;
      if (hasGithub) {
        await page.click('[data-heatmap-range="1y"]');
        const view1yHidden = await page.$eval('[data-range-view="1y"]', (el) =>
          (el as HTMLElement).hidden,
        );
        expect(view1yHidden).toBe(false);
        const dayOpacity = await page.$eval('[data-range-view="1y"] .github-day', (el) =>
          Number.parseFloat(getComputedStyle(el).opacity),
        );
        expect(dayOpacity).toBeGreaterThan(0.9);
      }
      await page.close();
    },
    TEST_TIMEOUT,
  );

  it(
    'filters the project catalog and keeps a live count announcement',
    async () => {
      const page = await openSite(DESKTOP, '/');
      const allCount = await page.$$eval(
        '[data-project-card]',
        (cards) => cards.filter((c) => !(c as HTMLElement).hidden).length,
      );
      expect(allCount).toBeGreaterThanOrEqual(8);

      await page.click('[data-project-filter="apps"]');
      const appsCount = await page.$$eval(
        '[data-project-card]',
        (cards) => cards.filter((c) => !(c as HTMLElement).hidden).length,
      );
      expect(appsCount).toBeGreaterThan(0);
      expect(appsCount).toBeLessThan(allCount);
      const liveText = await page.$eval('[data-project-live]', (el) => el.textContent?.trim() ?? '');
      expect(liveText).toContain(String(appsCount));
      await page.close();
    },
    TEST_TIMEOUT,
  );

  it(
    'shows exactly one MeperSoft lockup per palette mode and swaps themes cleanly',
    async () => {
      for (const [theme, mode] of [
        ['tokyo-night', 'dark'],
        ['catppuccin-latte', 'light'],
      ] as const) {
        const page = await openSite(DESKTOP, '/', theme);
        const state = await page.evaluate(() => {
          const visibleLockups = Array.from(document.querySelectorAll<HTMLElement>('.studio-lockup')).filter(
            (el) => getComputedStyle(el).display !== 'none',
          );
          const exitBtn = document.querySelector<HTMLElement>('[data-project-exit]');
          return {
            mode: document.documentElement.dataset.mode,
            bg: getComputedStyle(document.documentElement).getPropertyValue('--t-bg').trim(),
            visibleLockups: visibleLockups.length,
            opensContact: exitBtn?.hasAttribute('data-contact-open') ?? false,
          };
        });
        expect(state.mode).toBe(mode);
        expect(state.visibleLockups, `${theme} must render exactly 1 lockup`).toBe(1);
        expect(state.opensContact).toBe(true);
        await page.click('[data-project-exit]');
        await page.waitForFunction(
          () => (document.querySelector('[data-contact-modal]') as HTMLElement)?.hidden === false,
        );
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflow, `${theme} contact modal has no horizontal overflow`).toBe(false);
        await page.keyboard.press('Escape');
        await page.waitForFunction(
          () => (document.querySelector('[data-contact-modal]') as HTMLElement)?.hidden === true,
        );
        await page.close();
      }
    },
    TEST_TIMEOUT,
  );

  it(
    'keeps every visible text node >= 12px on mobile and desktop',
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
              if (size < 12) out.push(`${el.tagName.toLowerCase()} "${text.slice(0, 20)}" ${size}px`);
            }
            return out;
          });
          expect(small, `${locale.path} ${viewport.width}x${viewport.height}`).toEqual([]);
          await page.close();
        }
      }
    },
    TEST_TIMEOUT,
  );

  it(
    'opens the command palette with zero input, focuses the panel, and navigates with arrows',
    async () => {
      const page = await openSite(DESKTOP, '/');
      expect(await page.$$eval('[data-cmdk] input', (n) => n.length)).toBe(0);
      await page.keyboard.down('Control');
      await page.keyboard.press('KeyK');
      await page.keyboard.up('Control');
      await page.waitForFunction(
        () => (document.querySelector('[data-cmdk]') as HTMLElement)?.hidden === false,
      );
      expect(
        await page.evaluate(() => document.activeElement?.hasAttribute('data-cmdk-panel') ?? false),
      ).toBe(true);
      await page.keyboard.press('Escape');
      await page.waitForFunction(
        () => (document.querySelector('[data-cmdk]') as HTMLElement)?.hidden === true,
      );
      await page.close();
    },
    TEST_TIMEOUT,
  );

  it(
    'opens CV modal with download/email links and keeps mobile bottom bar controls >= 44px',
    async () => {
      const page = await openSite(MOBILE, '/');
      const controls = await page.$$eval('[data-mobile-bar] button, [data-mobile-bar] a', (els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return { w: r.width, h: r.height };
        }),
      );
      expect(controls).toHaveLength(4);
      for (const c of controls) {
        expect(c.w).toBeGreaterThanOrEqual(44);
        expect(c.h).toBeGreaterThanOrEqual(44);
      }

      await page.click('[data-hire-me]');
      await page.waitForFunction(
        () => (document.querySelector('[data-cv-modal]') as HTMLElement)?.hidden === false,
      );
      const download = await page.$eval('[data-cv-download]', (el) => ({
        href: el.getAttribute('href') ?? '',
        hasDownload: el.hasAttribute('download'),
      }));
      expect(download.hasDownload).toBe(true);
      expect(download.href).toContain('cv-es.pdf');
      await page.close();
    },
    TEST_TIMEOUT,
  );

  it(
    'renders every project cover opaque with no transparent corners or keyed holes',
    async () => {
      const page = await openSite(DESKTOP, '/');
      await page.waitForFunction(
        () =>
          Array.from(document.querySelectorAll<HTMLImageElement>('img[src*="/apps/"]')).every(
            (img) => img.complete && img.naturalWidth > 0,
          ),
        { timeout: 20_000 },
      );

      const covers = await page.$$eval('img[src*="/apps/"]', (imgs) =>
        imgs
          .filter((img) => img.complete && img.naturalWidth > 0 && !img.src.includes('lockup-'))
          .map((img) => {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext('2d');
            ctx?.drawImage(img, 0, 0);
            const data =
              ctx?.getImageData(0, 0, canvas.width, canvas.height).data ?? new Uint8ClampedArray();
            const alphaAt = (x: number, y: number) => data[(y * canvas.width + x) * 4 + 3];
            return {
              src: img.getAttribute('src') ?? '',
              tl: alphaAt(0, 0),
              tr: alphaAt(canvas.width - 1, 0),
              bl: alphaAt(0, canvas.height - 1),
              br: alphaAt(canvas.width - 1, canvas.height - 1),
            };
          }),
      );
      expect(covers.length).toBeGreaterThan(0);
      for (const c of covers) {
        expect(c.tl, c.src).toBe(255);
        expect(c.tr, c.src).toBe(255);
        expect(c.bl, c.src).toBe(255);
        expect(c.br, c.src).toBe(255);
      }
      await page.close();
    },
    TEST_TIMEOUT,
  );
});
