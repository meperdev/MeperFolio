// Client-side DOM behavior:
//  - page-wide scroll reveals: one IntersectionObserver adds .is-visible per
//    element as it enters view (works for both the window scroller on mobile
//    and the deck's internal scroller on lg+), with per-batch stagger delays
//  - right section deck: active-section tracking for the nav rows
//  - snappy eased programmatic scrolling for nav anchors and back-to-top
//  - terminal typewriter, contact copy, CV preview modal, theme menu
// Motion-heavy effects are gated behind prefers-reduced-motion; the modals,
// language switching, and scrolling itself always work.
import { THEMES, THEME_NAMES, THEME_STORAGE_KEY } from '../lib/themes';
import { browserLocaleStorage, isLocale, persistLocale } from '../lib/i18n';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Gates the hidden pre-reveal states in global.css. Base.astro also adds this
// class inline pre-paint so hidden states never flash before this module runs.
document.documentElement.classList.add('js');

// --- Theme switcher ---------------------------------------------------------
// The palette itself is chosen pre-paint by the inline script in Base.astro,
// which owns the random-on-first-visit draw and the persisted choice. This only
// exposes that choice, keeps the listbox state honest, and re-syncs the
// browser-chrome colour. Switching is one attribute write, so it needs no
// reload and no motion gate.
const themeToggles = Array.from(document.querySelectorAll<HTMLElement>('[data-theme-toggle]'));
const themeMenu = document.querySelector<HTMLElement>('[data-theme-menu]');
const themeCurrents = Array.from(document.querySelectorAll<HTMLElement>('[data-theme-current]'));
const themeOptions = Array.from(document.querySelectorAll<HTMLElement>('[data-theme-option]'));
let activeThemeToggle: HTMLElement | null = null;

function visibleThemeToggle(trigger?: HTMLElement | null): HTMLElement | null {
  if (trigger && trigger.offsetParent !== null) return trigger;
  return themeToggles.find((toggle) => toggle.offsetParent !== null) ?? themeToggles[0] ?? null;
}

function syncThemeChrome(name: string): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--t-bg').trim();
  if (meta && bg) meta.setAttribute('content', bg);
  const label = THEMES.find((theme) => theme.name === name)?.label ?? name;
  for (const el of themeCurrents) el.textContent = label;
}

function setTheme(name: string, persist = true): void {
  if (!THEME_NAMES.includes(name)) return;
  const entry = THEMES.find((theme) => theme.name === name);
  document.documentElement.dataset.theme = name;
  // Mirrors the pre-paint script: CSS uses this to pick light/dark asset variants.
  document.documentElement.dataset.mode = entry?.mode ?? 'dark';
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, name);
    } catch {
      /* private mode: the palette still applies for this visit */
    }
  }
  for (const option of themeOptions) {
    option.setAttribute('aria-selected', String(option.dataset.themeOption === name));
  }
  syncThemeChrome(name);
}

if (themeOptions.length > 0) {
  // The menu is `fixed`; this anchors it to whichever toggle is visible: below
  // the desktop toolbar button, or above the mobile bottom bar when it would
  // otherwise overflow the viewport.
  const positionThemeMenu = (trigger: HTMLElement | null): void => {
    if (!themeMenu || !trigger || themeMenu.hidden) return;
    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const margin = 8;
    const width = themeMenu.offsetWidth || 240;
    const height = themeMenu.offsetHeight || 320;
    const maxLeft = window.innerWidth - width - margin;
    themeMenu.style.left = `${Math.max(margin, Math.min(rect.right - width, maxLeft))}px`;
    const below = rect.bottom + gap;
    const above = rect.top - height - gap;
    const top = below + height <= window.innerHeight - margin ? below : above;
    const maxTop = Math.max(margin, window.innerHeight - height - margin);
    themeMenu.style.top = `${Math.max(margin, Math.min(top, maxTop))}px`;
  };

  const setMenuOpen = (open: boolean, trigger?: HTMLElement | null): void => {
    if (!themeMenu) return;
    themeMenu.hidden = !open;
    for (const toggle of themeToggles) toggle.setAttribute('aria-expanded', String(open));
    if (!open) return;
    activeThemeToggle = visibleThemeToggle(trigger ?? activeThemeToggle);
    positionThemeMenu(activeThemeToggle);
    // Twenty-two rows do not fit in the panel, so open it showing the palette
    // that is actually active instead of always starting at the top.
    themeOptions
      .find((option) => option.getAttribute('aria-selected') === 'true')
      ?.scrollIntoView({ block: 'nearest' });
  };

  for (const toggle of themeToggles) {
    toggle.addEventListener('click', () => setMenuOpen(Boolean(themeMenu?.hidden), toggle));
  }

  window.addEventListener('resize', () => positionThemeMenu(activeThemeToggle));
  // The deck scrolls internally, so a fixed menu has to follow its anchor.
  window.addEventListener('scroll', () => positionThemeMenu(activeThemeToggle), {
    passive: true,
    capture: true,
  });

  for (const option of themeOptions) {
    option.addEventListener('click', () => {
      setTheme(option.dataset.themeOption ?? '');
      setMenuOpen(false);
      activeThemeToggle?.focus();
    });
  }

  themeMenu?.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const index = themeOptions.indexOf(document.activeElement as HTMLElement);
    if (index < 0) return;
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    themeOptions[(index + step + themeOptions.length) % themeOptions.length]?.focus();
  });

  document.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'Escape' && themeMenu && !themeMenu.hidden) {
      setMenuOpen(false);
      activeThemeToggle?.focus();
    }
  });

  document.addEventListener('click', (event: MouseEvent) => {
    if (!themeMenu || themeMenu.hidden) return;
    const node = event.target as Node;
    if (themeMenu.contains(node) || themeToggles.some((toggle) => toggle.contains(node))) return;
    setMenuOpen(false);
  });

  // The inline head script already set data-theme; this only mirrors it into
  // the listbox and the meta tag without re-persisting it.
  setTheme(document.documentElement.dataset.theme ?? 'tokyo-night', false);
}

// --- Desktop deck toolbar scroll state --------------------------------------
const deckToolbar = document.querySelector<HTMLElement>('[data-deck-toolbar]');
const deckScroller = document.querySelector<HTMLElement>('[data-scroll-root]');
if (deckToolbar) {
  const syncToolbar = (): void => {
    const scrollsInternally =
      deckScroller !== null && deckScroller.scrollHeight > deckScroller.clientHeight + 1;
    const scrolled = scrollsInternally ? deckScroller.scrollTop > 0 : window.scrollY > 0;
    deckToolbar.classList.toggle('is-scrolled', scrolled);
  };
  syncToolbar();
  deckScroller?.addEventListener('scroll', syncToolbar, { passive: true });
  window.addEventListener('scroll', syncToolbar, { passive: true });
}

// --- Language switch link ----------------------------------------------------
// Real link to the other locale's page: keep the current hash and persist the
// visitor's choice so the root page redirect follows it.
const localeStorage = browserLocaleStorage();
for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-locale-toggle]')) {
  const target = link.dataset.localeTarget ?? link.getAttribute('href') ?? '';
  const next = link.dataset.localeNext;
  const syncHref = (): void => {
    link.setAttribute('href', `${target}${window.location.hash}`);
  };
  syncHref();
  window.addEventListener('hashchange', syncHref);
  link.addEventListener('click', () => {
    if (isLocale(next)) persistLocale(localeStorage, next);
    syncHref();
  });
}

const deckSections = Array.from(document.querySelectorAll<HTMLElement>('[data-section]'));

// --- Scroll reveals (page-wide, per element) --------------------------------
const revealEls = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));

if (!reducedMotion && 'IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver(
    (entries) => {
      const revealed = entries.filter((entry) => entry.isIntersecting);
      if (revealed.length === 0) return;
      // Elements entering together cascade in reading order: sort each batch
      // top-to-bottom (DOM order as tiebreak) and stagger from there.
      revealed.sort((a, b) => {
        const delta = a.boundingClientRect.top - b.boundingClientRect.top;
        if (delta !== 0) return delta;
        return a.target.compareDocumentPosition(b.target) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      });
      revealed.forEach((entry, i) => {
        const el = entry.target as HTMLElement;
        el.style.setProperty('--reveal-delay', `${Math.min(i * 45, 180)}ms`);
        el.classList.add('is-visible');
        revealObserver.unobserve(el);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
  );
  revealEls.forEach((el) => revealObserver.observe(el));
} else {
  // Reduced motion or no IO support: everything visible immediately.
  revealEls.forEach((el) => el.classList.add('is-visible'));
}

// --- Section deck: active section + nav rows --------------------------------
const nav = document.querySelector<HTMLElement>('[data-split-nav]');
const navItems = nav ? Array.from(nav.querySelectorAll<HTMLElement>('[data-nav-item]')) : [];

function getDeckScroller(): HTMLElement | null {
  const el = document.querySelector<HTMLElement>('[data-scroll-root]');
  return el && el.scrollHeight > el.clientHeight + 1 ? el : null;
}

let activeId: string | null = null;

function updateNavOverflow(): void {
  if (!nav) return;
  const last = navItems[navItems.length - 1];
  const navRect = nav.getBoundingClientRect();
  const moreRight = last !== undefined && last.getBoundingClientRect().right > navRect.right + 1;
  nav.classList.toggle('has-more-right', moreRight);
}

if (nav) {
  updateNavOverflow();
  nav.addEventListener('scroll', updateNavOverflow, { passive: true });
  window.addEventListener('resize', updateNavOverflow);
  window.addEventListener('load', updateNavOverflow);
  document.fonts?.ready.then(updateNavOverflow).catch(() => {});
}

function setActiveSection(section: HTMLElement | null) {
  const id = section?.id ?? null;
  if (id === activeId) return;
  activeId = id;
  for (const s of deckSections) s.classList.toggle('is-active', s === section);
  for (const item of navItems) item.classList.toggle('is-active', item.dataset.navItem === id);
  updateNavOverflow();
  if (!nav || !id || nav.scrollWidth <= nav.clientWidth + 1) return;
  navItems
    .find((item) => item.dataset.navItem === id)
    ?.scrollIntoView({
      inline: 'nearest',
      block: 'nearest',
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
}

if (deckSections.length > 0) {
  // The active section is the last one whose top is above a band at ~25% of the
  // scrolling viewport. A scroll-position computation (instead of a ratio-based
  // IntersectionObserver) is deterministic even for sections taller than the
  // viewport, where a fixed intersection threshold could never be crossed.
  function computeActive() {
    const scroller = getDeckScroller();
    const isWindow = scroller === null;
    const atBottom = isWindow
      ? window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
      : scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
    if (atBottom) {
      setActiveSection(deckSections[deckSections.length - 1] ?? null);
      return;
    }

    const containerTop = isWindow ? 0 : scroller.getBoundingClientRect().top;
    const containerHeight = isWindow ? window.innerHeight : scroller.clientHeight;
    const bandTop = containerHeight * 0.25;

    let current: HTMLElement | null = null;
    for (const section of deckSections) {
      // Viewport-relative position of the section top within the scroller.
      // rect.top alone is scroll-dependent; subtracting containerTop makes the
      // comparison stable as the deck scrolls.
      const sectionTop = section.getBoundingClientRect().top - containerTop;
      if (sectionTop <= bandTop) current = section;
    }
    setActiveSection(current ?? deckSections[0]);
  }

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      computeActive();
      ticking = false;
    });
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  document.querySelector<HTMLElement>('[data-scroll-root]')?.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  computeActive();
}

// --- Programmatic scrolling --------------------------------------------------
// Native smooth scrollIntoView takes long, browser-controlled paths that made
// the deck feel sluggish. These eased rAF scrolls run ~500ms with an out-expo
// curve: quick departure, gentle landing.
const easeOutExpo = (t: number): number => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));
let scrollAnimationFrame: number | null = null;

function animateScrollTo(targetTop: number, duration = 480): void {
  const deck = getDeckScroller();
  const from = deck ? deck.scrollTop : window.scrollY;
  const max = deck
    ? deck.scrollHeight - deck.clientHeight
    : document.documentElement.scrollHeight - window.innerHeight;
  const to = Math.max(0, Math.min(targetTop, max));

  if (scrollAnimationFrame !== null) cancelAnimationFrame(scrollAnimationFrame);
  if (reducedMotion || duration <= 0) {
    if (deck) deck.scrollTop = to;
    else window.scrollTo(0, to);
    return;
  }

  const start = performance.now();
  const step = (now: number): void => {
    const progress = Math.min(1, (now - start) / duration);
    const value = from + (to - from) * easeOutExpo(progress);
    if (deck) deck.scrollTop = value;
    else window.scrollTo(0, value);
    scrollAnimationFrame = progress < 1 ? requestAnimationFrame(step) : null;
  };
  scrollAnimationFrame = requestAnimationFrame(step);
}

function scrollToSection(target: HTMLElement): void {
  const deck = getDeckScroller();
  // Target position inside whichever container actually scrolls.
  const top =
    deck && target.closest('[data-scroll-root]')
      ? target.getBoundingClientRect().top - deck.getBoundingClientRect().top + deck.scrollTop
      : target.getBoundingClientRect().top + window.scrollY;
  animateScrollTo(top);
}

// --- Command palette (Ctrl/Cmd+K) --------------------------------------------
// Keyboard launcher for sections and quick actions. There is no text field and
// nothing is filtered: the arrows move the selection and Enter runs it.
const cmdkRoot = document.querySelector<HTMLElement>('[data-cmdk]');
let paletteOpen = false;

if (cmdkRoot) {
  const panel = cmdkRoot.querySelector<HTMLElement>('[data-cmdk-panel]');
  const listEl = cmdkRoot.querySelector<HTMLElement>('[data-cmdk-list]');
  const allItems = () => Array.from(listEl?.querySelectorAll<HTMLElement>('[data-cmdk-item]') ?? []);

  const setSelected = (target: HTMLElement | null) => {
    for (const item of allItems()) {
      const on = item === target;
      item.classList.toggle('is-selected', on);
      if (on) {
        item.setAttribute('aria-selected', 'true');
        item.scrollIntoView({ block: 'nearest' });
      } else {
        item.removeAttribute('aria-selected');
      }
    }
  };

  function closePalette() {
    paletteOpen = false;
    if (cmdkRoot) cmdkRoot.hidden = true;
  }

  function openPalette() {
    paletteOpen = true;
    if (cmdkRoot) cmdkRoot.hidden = false;
    // Focus goes to the panel, which is what receives the arrow keys. A text
    // input here also handed the palette to the browser's password manager on
    // every open, for a filter seven fixed rows never needed.
    setSelected(allItems()[0] ?? null);
    panel?.focus();
  }

  const executeItem = (item: HTMLElement) => {
    closePalette();
    if (item instanceof HTMLAnchorElement) {
      // Programmatic activation keeps the browser's native navigation; the
      // delegated click handler skips anchors so this cannot recurse.
      item.click();
      return;
    }
    const gotoId = item.getAttribute('data-cmdk-goto');
    if (gotoId) {
      const target = document.getElementById(gotoId);
      if (target) scrollToSection(target);
      return;
    }
    const action = item.getAttribute('data-cmdk-action');
    if (action === 'top') {
      animateScrollTo(0, 420);
    } else if (action === 'cv') {
      document.querySelector<HTMLButtonElement>('[data-cv-open]')?.click();
    } else if (action === 'contact') {
      // Copy in-page on purpose. A `mailto:` here hands the click to the OS and
      // launches whatever the machine has registered for mail, which is not
      // something a web palette should do. The address stays reachable from the
      // hero's mail icon, where asking for a mail client is the obvious intent.
      const email = item.dataset.cmdkEmail ?? '';
      const note = item.querySelector<HTMLElement>('[data-cmdk-contact-note]');
      if (!email) return;
      const announce = (text: string): void => {
        if (!note) return;
        note.textContent = text;
        window.setTimeout(() => {
          note.textContent = '';
        }, 1800);
      };
      if (navigator.clipboard?.writeText) {
        // Confirm first, correct later. Waiting on the clipboard promise leaves
        // the visitor with no feedback at all when the write neither resolves
        // nor rejects, which is what happens in a headless or permission-gated
        // context.
        announce(item.dataset.cmdkCopied ?? '');
        navigator.clipboard.writeText(email).catch(() => announce(email));
      } else {
        announce(email);
      }
    }
  };

  for (const trigger of document.querySelectorAll<HTMLElement>('[data-cmdk-open]')) {
    trigger.addEventListener('click', openPalette);
  }

  // Rows are activated by click as well as by Enter. Without this delegation a
  // mouse click on a palette row did nothing at all: the only rows that reacted
  // were anchors, which followed their own href with no JavaScript involved -
  // which is exactly how the mailto row ended up handing the click to the OS
  // mail client while every other row looked inert.
  listEl?.addEventListener('click', (event: MouseEvent) => {
    const item = (event.target as HTMLElement).closest<HTMLElement>('[data-cmdk-item]');
    if (!item) return;
    // Anchors are left alone so the browser navigates them natively; nothing
    // here ever assigns a URL, so there is no redirect to validate.
    if (item instanceof HTMLAnchorElement) return;
    event.preventDefault();
    executeItem(item);
  });
  cmdkRoot.querySelector('[data-cmdk-close]')?.addEventListener('click', closePalette);

  // Bound to the root, not to a row: keydown bubbles here from the focused panel
  // and from any row a click or Tab may have focused.
  cmdkRoot.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation(); // keep the page-level Escape handler out
      closePalette();
      return;
    }
    const visible = allItems();
    if (visible.length === 0) return;
    const current = visible.findIndex((item) => item.classList.contains('is-selected'));
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelected(visible[(Math.max(current, 0) + 1) % visible.length]);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelected(current <= 0 ? visible[visible.length - 1] : visible[current - 1]);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      executeItem(visible[current] ?? visible[0]);
    }
  });

  document.addEventListener('keydown', (event: KeyboardEvent) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (paletteOpen) closePalette();
      else openPalette();
    } else if (event.key === 'Escape' && paletteOpen) {
      closePalette();
    }
  });
}

// --- Contact email copy ------------------------------------------------------
for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-email-copy]')) {
  link.addEventListener('click', (event) => {
    const email = link.dataset.email ?? '';
    const copied = link.dataset.copiedLabel ?? '';
    const status = document.querySelector<HTMLElement>('[data-email-status]');
    if (!email || !navigator.clipboard?.writeText) return;
    event.preventDefault();
    navigator.clipboard
      .writeText(email)
      .then(() => {
        if (!status) return;
        status.textContent = copied;
        window.setTimeout(() => {
          if (status.textContent === copied) status.textContent = '';
        }, 1800);
      })
      .catch(() => {
        window.location.href = link.href;
      });
  });
}

for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-scroll-to]')) {
  link.addEventListener('click', (event) => {
    const id = link.getAttribute('data-scroll-to');
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    event.preventDefault();
    scrollToSection(target);
  });
}

for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-scroll-top]')) {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    animateScrollTo(0, 420);
  });
}

// --- Keyboard section navigation (ArrowUp/ArrowDown/j/k/Home/End) ------------
// The deck reads like slides, so the same keys page through sections with the
// same eased scrolls as the nav. Typing targets and an open CV modal take
// precedence over page shortcuts.
const isTypingTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

document.addEventListener('keydown', (event: KeyboardEvent) => {
  if (isTypingTarget(event.target)) return;
  if (paletteOpen) return; // the palette owns the keyboard while open
  const key = event.key;
  const down = key === 'ArrowDown' || key === 'j';
  const up = key === 'ArrowUp' || key === 'k';
  const home = key === 'Home';
  const end = key === 'End';
  if (!down && !up && !home && !end) return;

  for (const modal of document.querySelectorAll<HTMLElement>('[data-cv-modal]')) {
    if (!modal.hidden) return; // modal open: it owns the keyboard
  }

  event.preventDefault();

  if (home) {
    animateScrollTo(0, 420);
    return;
  }
  if (end) {
    animateScrollTo(document.documentElement.scrollHeight, 480);
    return;
  }

  const currentIndex = deckSections.findIndex((section) => section.id === activeId);
  const targetSection = down
    ? currentIndex < 0
      ? deckSections[0]
      : deckSections[Math.min(deckSections.length - 1, currentIndex + 1)]
    : currentIndex <= 0
      ? deckSections[0]
      : deckSections[currentIndex - 1];
  if (!targetSection) return;
  scrollToSection(targetSection);
});

// --- Terminal typewriter: types a Python print once on load ----------------
const termEls = Array.from(document.querySelectorAll<HTMLElement>('.terminal-text'));
const typed = termEls[0]?.dataset.terminalText ?? '';
if (termEls.length > 0) {
  if (reducedMotion) {
    termEls.forEach((el) => {
      el.textContent = typed;
    });
  } else {
    let index = 0;
    const typeDelay = 55;
    const paint = () => {
      termEls.forEach((el) => {
        el.textContent = typed.slice(0, index);
      });
    };
    const step = () => {
      if (index < typed.length) {
        index += 1;
        paint();
        window.setTimeout(step, typeDelay);
      }
    };
    step();
  }
}

// --- Project filters ---------------------------------------------------------
const projectFilters = document.querySelector<HTMLElement>('[data-project-filters]');
const projectGrid = document.querySelector<HTMLElement>('[data-project-grid]');
const featuredCard = document.querySelector<HTMLElement>('[data-featured-card]');
const featuredTemplate = document.querySelector<HTMLTemplateElement>('[data-featured-card-template]');
const projectLive = document.querySelector<HTMLElement>('[data-project-live]');

if (projectFilters && projectGrid) {
  const filterButtons = Array.from(
    projectFilters.querySelectorAll<HTMLButtonElement>('[data-project-filter]'),
  );
  const categoryFor = (key: string): string => {
    if (key === 'all') return 'all';
    if (key === 'apps') return 'app';
    if (key === 'webs') return 'web';
    if (key === 'plugins') return 'plugin';
    if (key === 'tools') return 'tool';
    return 'all';
  };
  const featuredCategory = featuredCard?.dataset.featuredCategory ?? '';
  let featuredRegular: HTMLElement | null = null;

  const updateFilterOverflow = (): void => {
    const last = filterButtons[filterButtons.length - 1];
    const bar = projectFilters.getBoundingClientRect();
    const moreRight = !!last && last.getBoundingClientRect().right > bar.right + 1;
    projectFilters.classList.toggle('has-more-right', moreRight);
  };

  const announce = (count: number): void => {
    if (!projectLive) return;
    const templateText =
      count === 1 ? projectLive.dataset.liveOne ?? '' : projectLive.dataset.liveMany ?? '';
    projectLive.textContent = templateText.replace('{count}', String(count));
  };

  const ensureFeaturedRegular = (show: boolean): void => {
    if (!featuredTemplate) return;
    if (!show) {
      featuredRegular?.remove();
      featuredRegular = null;
      return;
    }
    if (featuredRegular) return;
    const fragment = featuredTemplate.content.cloneNode(true) as DocumentFragment;
    const node = fragment.firstElementChild as HTMLElement | null;
    if (!node) return;
    const firstWeb = projectGrid.querySelector<HTMLElement>(
      '[data-project-card][data-project-category="web"]',
    );
    projectGrid.insertBefore(fragment, firstWeb ?? null);
    featuredRegular = node;
  };

  const applyProjectFilter = (key: string, speech = true): void => {
    for (const button of filterButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.projectFilter === key));
    }
    const match = categoryFor(key);
    const featuredMatches =
      match !== 'all' && featuredCategory !== '' && match === featuredCategory;
    ensureFeaturedRegular(featuredMatches);
    if (featuredCard) featuredCard.hidden = key !== 'all';
    let visibleCount = 0;
    if (key === 'all' && featuredCard) visibleCount += 1;
    for (const card of Array.from(projectGrid.querySelectorAll<HTMLElement>('[data-project-card]'))) {
      const show = match === 'all' || card.dataset.projectCategory === match;
      card.hidden = !show;
      if (show) visibleCount += 1;
    }
    if (speech) announce(visibleCount);
    updateFilterOverflow();
  };

  projectFilters.hidden = false;
  for (const button of filterButtons) {
    button.addEventListener('click', () => {
      const key = button.dataset.projectFilter;
      if (key) applyProjectFilter(key);
    });
  }
  projectFilters.addEventListener('scroll', updateFilterOverflow, { passive: true });
  window.addEventListener('resize', updateFilterOverflow);
  window.addEventListener('load', updateFilterOverflow);
  document.fonts?.ready.then(updateFilterOverflow).catch(() => {});
  applyProjectFilter('all', false);
}

// --- Card detail modal ------------------------------------------------------
// One modal serves every project and plugin card. Cards are buttons carrying
// their own payload in data attributes, so nothing here hard-codes an entry and
// no modal markup is duplicated per locale.
const cardModal = document.querySelector<HTMLElement>('[data-card-modal]');
if (cardModal) {
  const img = cardModal.querySelector<HTMLImageElement>('[data-card-modal-img]');
  const monogram = cardModal.querySelector<HTMLElement>('[data-card-modal-monogram]');
  const titleEl = cardModal.querySelector<HTMLElement>('[data-card-modal-title]');
  const descEl = cardModal.querySelector<HTMLElement>('[data-card-modal-desc]');
  const stackEl = cardModal.querySelector<HTMLElement>('[data-card-modal-stack]');
  const repoLink = cardModal.querySelector<HTMLAnchorElement>('[data-card-modal-repo]');
  const siteLink = cardModal.querySelector<HTMLAnchorElement>('[data-card-modal-site]');
  const marketplaceLink = cardModal.querySelector<HTMLAnchorElement>(
    '[data-card-modal-marketplace]',
  );
  const starsEl = cardModal.querySelector<HTMLElement>('[data-card-modal-stars]');
  const starsCountEl = cardModal.querySelector<HTMLElement>('[data-card-modal-stars-count]');
  const focusables = (): HTMLElement[] =>
    Array.from(
      cardModal.querySelectorAll<HTMLElement>('a:not([hidden]), button:not([hidden])'),
    );
  let lastFocus: HTMLElement | null = null;

  const closeCardModal = (): void => {
    cardModal.hidden = true;
    lastFocus?.focus();
    lastFocus = null;
  };

  const fill = (card: HTMLElement): void => {
    const mode = card.dataset.cardCoverMode ?? 'none';
    const base = card.dataset.cardCover ?? '';
    // The lockup pair ships in dark and light variants; the palette kind decides
    // which one. Reading it here avoids putting the asset-* classes on this
    // image, which would hide a single-preview cover on a light palette.
    const light = document.documentElement.dataset.mode === 'light';
    const src = mode === 'lockup' ? `${base}/lockup-${light ? 'light' : 'dark'}.png` : base;

    if (img) {
      img.hidden = mode === 'none' || !src;
      if (src) img.src = src;
      const cover = img.parentElement;
      const color = card.dataset.cardCoverColor ?? '';
      cover?.classList.toggle('is-wordmark', color !== '');
      if (cover) cover.style.backgroundColor = color;
    }
    if (monogram) {
      monogram.hidden = mode !== 'none';
      monogram.textContent = mode === 'none' ? (card.dataset.cardMonogram ?? '') : '';
    }
    if (titleEl) titleEl.textContent = card.dataset.cardTitle ?? '';
    if (descEl) descEl.textContent = card.dataset.cardDesc ?? '';

    if (stackEl) {
      stackEl.textContent = '';
      for (const tech of (card.dataset.cardMeta ?? '').split(' · ').filter(Boolean)) {
        const li = document.createElement('li');
        li.className = 'tag';
        li.textContent = tech;
        stackEl.append(li);
      }
      stackEl.hidden = stackEl.childElementCount === 0;
    }

    const repo = card.dataset.cardRepo ?? '';
    const site = card.dataset.cardSite ?? '';
    if (repoLink) {
      repoLink.hidden = !repo;
      if (repo) repoLink.href = repo;
    }
    if (siteLink) {
      siteLink.hidden = !site;
      if (site) siteLink.href = site;
    }

    // Plugin cards carry the page of the Omarchy Plugin Marketplace where the
    // plugin is published; project cards leave it empty and the action is gone.
    const marketplace = card.dataset.cardMarketplace ?? '';
    if (marketplaceLink) {
      marketplaceLink.hidden = !marketplace;
      if (marketplace) marketplaceLink.href = marketplace;
    }

    // Star count is build-time data; absent when the repo is missing, private
    // or the fetch failed, in which case the label stays hidden entirely.
    const stars = card.dataset.cardStars ?? '';
    if (starsEl) {
      starsEl.hidden = stars === '';
      if (starsCountEl) starsCountEl.textContent = stars;
    }
  };

  // Delegated so regular cards, the featured detail action and the cloned
  // featured card all open the same modal.
  document.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    const card = target?.closest<HTMLElement>('[data-card-open]');
    if (!card) return;
    lastFocus = card;
    fill(card);
    cardModal.hidden = false;
    // The first action sits below the fold on phones: focus it without
    // scrolling the title and close button out of view.
    focusables()[0]?.focus({ preventScroll: true });
    cardModal.querySelector('.card-modal-panel')?.scrollTo(0, 0);
  });

  for (const closer of cardModal.querySelectorAll<HTMLElement>('[data-card-modal-close]')) {
    closer.addEventListener('click', closeCardModal);
  }

  document.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !cardModal.hidden) closeCardModal();
    // Keep focus inside the dialog while it is open.
    if (event.key === 'Tab' && !cardModal.hidden) {
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  });
}

// --- CV preview modal ---
// Focus moves into the dialog and back to its trigger; the page behind is inert.
let cvLastFocus: HTMLElement | null = null;

function setCvModal(open: boolean): void {
  const modal = document.querySelector<HTMLElement>('[data-cv-modal]');
  if (!modal || modal.hidden === !open) return;
  if (open) cvLastFocus = document.activeElement as HTMLElement | null;
  modal.hidden = !open;
  for (const el of document.querySelectorAll<HTMLElement>('main, [data-mobile-bar]')) {
    el.inert = open;
  }
  if (open) {
    modal.querySelector<HTMLElement>('a[href], button')?.focus();
  } else {
    cvLastFocus?.focus();
    cvLastFocus = null;
  }
}

for (const button of document.querySelectorAll<HTMLElement>('[data-cv-open]')) {
  button.addEventListener('click', () => setCvModal(true));
}

for (const el of document.querySelectorAll<HTMLElement>('[data-cv-close]')) {
  el.addEventListener('click', () => setCvModal(false));
}

document.addEventListener('keydown', (event: KeyboardEvent) => {
  if (event.key === 'Escape') setCvModal(false);
});
