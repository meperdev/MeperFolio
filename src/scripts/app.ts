// Client-side DOM behavior for MeperFolio (Kinetic Spotlight):
//  - theme switcher (22 runtime palettes synced with data-theme / data-mode)
//  - FloatingNav active-section tracking + sliding GPU indicator pill
//  - interactive Spotlight Stage & 5-card dock with keyboard arrows
//  - interactive GitHub contribution heatmap (6m / 1y toggle, tooltip, roving focus)
//  - FLIP animated project catalog filtering via Web Animations API
//  - rAF-throttled pointer specular highlight on fine pointers
//  - scroll reveals (always visible without JS), terminal typewriter, email copy
//  - command palette (zero <input>), card detail modal, CV preview modal
import { THEMES, THEME_NAMES, THEME_STORAGE_KEY } from '../lib/themes';
import { browserLocaleStorage, isLocale, persistLocale } from '../lib/i18n';

const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointerQuery = window.matchMedia('(pointer: fine)');
const prefersReducedMotion = (): boolean => reducedMotionQuery.matches;

document.documentElement.classList.add('js');

// --- Theme switcher ---------------------------------------------------------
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
  document.documentElement.dataset.mode = entry?.mode ?? 'dark';
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, name);
    } catch {
      /* private browsing: palette remains active for this visit */
    }
  }
  for (const option of themeOptions) {
    option.setAttribute('aria-selected', String(option.dataset.themeOption === name));
  }
  syncThemeChrome(name);
}

if (themeOptions.length > 0) {
  const positionThemeMenu = (trigger: HTMLElement | null): void => {
    if (!themeMenu || !trigger || themeMenu.hidden) return;
    const rect = trigger.getBoundingClientRect();
    const gap = 8;
    const margin = 8;
    const width = themeMenu.offsetWidth || 300;
    const height = themeMenu.offsetHeight || 360;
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
    themeOptions
      .find((option) => option.getAttribute('aria-selected') === 'true')
      ?.scrollIntoView({ block: 'nearest' });
  };

  for (const toggle of themeToggles) {
    toggle.addEventListener('click', () => setMenuOpen(Boolean(themeMenu?.hidden), toggle));
  }

  window.addEventListener('resize', () => positionThemeMenu(activeThemeToggle));
  window.addEventListener(
    'scroll',
    (event) => {
      if (event.target instanceof Node && themeMenu?.contains(event.target)) return;
      positionThemeMenu(activeThemeToggle);
    },
    { passive: true },
  );

  const themeMenuList = themeMenu?.querySelector<HTMLElement>('.theme-menu-list') ?? null;
  themeMenu?.addEventListener(
    'wheel',
    (event: WheelEvent) => {
      if (!themeMenuList) return;
      const target = event.target as Node | null;
      if (!target || !themeMenuList.contains(target)) {
        themeMenuList.scrollTop += event.deltaY;
        event.preventDefault();
      }
    },
    { passive: false },
  );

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

  setTheme(document.documentElement.dataset.theme ?? 'tokyo-night', false);
}

// --- Language switch link ---------------------------------------------------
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

// --- Scroll reveals ---------------------------------------------------------
const revealEls = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));

if (!prefersReducedMotion() && 'IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver(
    (entries) => {
      const revealed = entries.filter((entry) => entry.isIntersecting);
      if (revealed.length === 0) return;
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
    { threshold: 0.01, rootMargin: '0px 0px 120px 0px' },
  );
  revealEls.forEach((el) => revealObserver.observe(el));

  // Sweep elements already at/above the fold so anchor jumps or fast scrolls
  // never leave sections trapped at opacity: 0.
  const sweepVisible = (): void => {
    const cutoff = window.innerHeight + 120;
    for (const el of revealEls) {
      if (el.classList.contains('is-visible')) continue;
      if (el.getBoundingClientRect().top <= cutoff) {
        el.classList.add('is-visible');
        revealObserver.unobserve(el);
      }
    }
  };
  sweepVisible();
  window.addEventListener('scroll', sweepVisible, { passive: true });
  window.addEventListener('resize', sweepVisible);
  window.addEventListener('hashchange', sweepVisible);
} else {
  revealEls.forEach((el) => el.classList.add('is-visible'));
}

// --- FloatingNav active section + sliding indicator pill --------------------
const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-section]'));
const nav = document.querySelector<HTMLElement>('[data-split-nav]');
const navItems = nav ? Array.from(nav.querySelectorAll<HTMLElement>('[data-nav-item]')) : [];
const navIndicator = nav?.querySelector<HTMLElement>('[data-nav-indicator]') ?? null;
let activeId: string | null = null;

function updateNavOverflow(): void {
  if (!nav) return;
  const last = navItems[navItems.length - 1];
  const navRect = nav.getBoundingClientRect();
  const moreRight = last !== undefined && last.getBoundingClientRect().right > navRect.right + 1;
  nav.classList.toggle('has-more-right', moreRight);
}

function positionNavIndicator(immediate = false): void {
  if (!nav || !navIndicator) return;
  if (window.innerWidth < 1024) {
    navIndicator.classList.remove('is-ready');
    return;
  }
  const activeItem = navItems.find((item) => item.classList.contains('is-active')) ?? navItems[0];
  if (!activeItem) return;
  const link = activeItem.querySelector<HTMLElement>('.floating-nav-link') ?? activeItem;
  const navRect = nav.getBoundingClientRect();
  const linkRect = link.getBoundingClientRect();
  const x = linkRect.left - navRect.left;
  const w = linkRect.width;
  if (w <= 0) return;

  if (immediate || prefersReducedMotion()) {
    navIndicator.style.transition = 'none';
    navIndicator.style.width = `${w}px`;
    navIndicator.style.transform = `translate3d(${x}px, -50%, 0)`;
    navIndicator.classList.add('is-ready');
    void navIndicator.offsetWidth;
    navIndicator.style.transition = '';
    return;
  }

  navIndicator.style.width = `${w}px`;
  navIndicator.style.transform = `translate3d(${x}px, -50%, 0)`;
  navIndicator.classList.add('is-ready');
}

function setActiveNav(id: string): void {
  if (id === activeId) return;
  activeId = id;
  for (const s of sections) s.classList.toggle('is-active', s.id === id);
  for (const item of navItems) {
    item.classList.toggle('is-active', item.dataset.navItem === id);
  }
  positionNavIndicator(false);
  updateNavOverflow();
  const activeNavItem = navItems.find((item) => item.dataset.navItem === id);
  if (nav && activeNavItem && nav.scrollWidth > nav.clientWidth + 1) {
    const targetLeft = Math.max(
      0,
      activeNavItem.offsetLeft - (nav.clientWidth - activeNavItem.offsetWidth) / 2,
    );
    nav.scrollTo({
      left: targetLeft,
      behavior: prefersReducedMotion() ? 'instant' : 'smooth',
    });
  }
}

let scrollSpyLockUntil = 0;

function computeActiveSection(): void {
  if (performance.now() < scrollSpyLockUntil) return;
  if (sections.length === 0) {
    setActiveNav('top');
    return;
  }
  const atBottom =
    window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
  if (atBottom) {
    setActiveNav(sections[sections.length - 1]?.id ?? 'top');
    return;
  }
  const bandTop = window.innerHeight * 0.28;
  const firstTop = sections[0]?.getBoundingClientRect().top ?? Infinity;
  if (firstTop > bandTop) {
    setActiveNav('top');
    return;
  }
  let currentId = 'top';
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= bandTop) {
      currentId = section.id;
    }
  }
  setActiveNav(currentId);
}

if (nav) {
  let ticking = false;
  const onScroll = (): void => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      computeActiveSection();
      ticking = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  nav.addEventListener('scroll', updateNavOverflow, { passive: true });
  window.addEventListener('resize', () => {
    updateNavOverflow();
    positionNavIndicator(true);
    computeActiveSection();
  });
  window.addEventListener('load', () => {
    updateNavOverflow();
    positionNavIndicator(true);
  });
  document.fonts?.ready
    .then(() => {
      updateNavOverflow();
      positionNavIndicator(true);
    })
    .catch(() => {});
  computeActiveSection();
  positionNavIndicator(true);
}

// --- Smooth programmatic scrolling ------------------------------------------
const easeOutExpo = (t: number): number => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));
let scrollAnimationFrame: number | null = null;

function cancelProgrammaticScroll(): void {
  if (scrollAnimationFrame !== null) {
    cancelAnimationFrame(scrollAnimationFrame);
    scrollAnimationFrame = null;
  }
  scrollSpyLockUntil = 0;
}

window.addEventListener('wheel', cancelProgrammaticScroll, { passive: true });
window.addEventListener('touchstart', cancelProgrammaticScroll, { passive: true });

function animateScrollTo(targetTop: number, duration = 320): void {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const to = Math.max(0, Math.min(targetTop, max));

  if (scrollAnimationFrame !== null) {
    cancelAnimationFrame(scrollAnimationFrame);
    scrollAnimationFrame = null;
  }
  if (prefersReducedMotion() || duration <= 0) {
    window.scrollTo({ top: to, left: 0, behavior: 'instant' });
    scrollSpyLockUntil = 0;
    return;
  }

  const from = window.scrollY;
  const start = performance.now();
  const step = (now: number): void => {
    const progress = Math.min(1, (now - start) / duration);
    const nextY = from + (to - from) * easeOutExpo(progress);
    window.scrollTo({ top: nextY, left: 0, behavior: 'instant' });
    if (progress < 1) {
      scrollAnimationFrame = requestAnimationFrame(step);
    } else {
      scrollAnimationFrame = null;
      scrollSpyLockUntil = 0;
    }
  };
  scrollAnimationFrame = requestAnimationFrame(step);
}

function scrollToSection(target: HTMLElement): void {
  const headerOffset = window.innerWidth >= 1024 ? 78 : 56;
  const top = target.getBoundingClientRect().top + window.scrollY - headerOffset;
  setActiveNav(target.id);
  scrollSpyLockUntil = performance.now() + 360;
  animateScrollTo(top, 320);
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
    setActiveNav('top');
    scrollSpyLockUntil = performance.now() + 320;
    animateScrollTo(0, 280);
  });
}

// --- Interactive Spotlight Stage + 5-Card Dock ------------------------------
const spotlightStage = document.querySelector<HTMLElement>('[data-spotlight-stage]');

if (spotlightStage) {
  const slideButtons = Array.from(
    spotlightStage.querySelectorAll<HTMLButtonElement>('[data-spotlight-slide]'),
  );
  const prevBtn = spotlightStage.querySelector<HTMLButtonElement>('[data-spotlight-prev]');
  const nextBtn = spotlightStage.querySelector<HTMLButtonElement>('[data-spotlight-next]');
  const pauseBtn = spotlightStage.querySelector<HTMLButtonElement>('[data-spotlight-pause]');
  const counterEl = spotlightStage.querySelector<HTMLElement>('[data-spotlight-counter]');
  const plateEl = spotlightStage.querySelector<HTMLElement>('[data-spot-plate]');
  const imgEl = spotlightStage.querySelector<HTMLImageElement>('[data-spot-img]');
  const monogramEl = spotlightStage.querySelector<HTMLElement>('[data-spot-monogram]');
  const titleEl = spotlightStage.querySelector<HTMLElement>('[data-spot-title]');
  const catEl = spotlightStage.querySelector<HTMLElement>('[data-spot-cat]');
  const descEl = spotlightStage.querySelector<HTMLElement>('[data-spot-desc]');
  const tagsEl = spotlightStage.querySelector<HTMLElement>('[data-spot-tags]');
  const siteLink = spotlightStage.querySelector<HTMLAnchorElement>('[data-spot-site]');
  const repoLink = spotlightStage.querySelector<HTMLAnchorElement>('[data-spot-repo]');
  const marketLink = spotlightStage.querySelector<HTMLAnchorElement>('[data-spot-marketplace]');
  const detailsBtn = spotlightStage.querySelector<HTMLButtonElement>('[data-spot-details]');

  const AUTOPLAY_MS = 5500;
  let currentIndex = 0;
  let userPaused = prefersReducedMotion();
  let isHovered = false;
  let isKeyboardFocused = false;
  let swapTimer: number | null = null;

  spotlightStage.style.setProperty('--carousel-duration', `${AUTOPLAY_MS}ms`);

  const syncAutoplayState = (): void => {
    const shouldRun =
      !userPaused && !prefersReducedMotion() && !document.hidden && slideButtons.length > 1;
    spotlightStage.dataset.autoplay = shouldRun ? 'running' : 'paused';
    if (isHovered || isKeyboardFocused) {
      spotlightStage.dataset.pauseReason = 'hover';
    } else {
      delete spotlightStage.dataset.pauseReason;
    }
    if (pauseBtn) {
      pauseBtn.setAttribute('aria-pressed', String(userPaused));
      pauseBtn.setAttribute(
        'aria-label',
        userPaused ? pauseBtn.dataset.labelPlay ?? '' : pauseBtn.dataset.labelPause ?? '',
      );
      const pauseIcon = pauseBtn.querySelector<HTMLElement>('.icon-pause-state');
      const playIcon = pauseBtn.querySelector<HTMLElement>('.icon-play-state');
      if (pauseIcon) pauseIcon.hidden = userPaused;
      if (playIcon) playIcon.hidden = !userPaused;
    }
  };

  const restartProgressBar = (): void => {
    const active = slideButtons[currentIndex];
    const fill = active?.querySelector<HTMLElement>('.spotlight-progress-fill');
    if (!fill) return;
    fill.style.animation = 'none';
    void fill.offsetWidth;
    fill.style.animation = '';
  };

  const showSlide = (rawIndex: number, direction: 'next' | 'prev' = 'next'): void => {
    if (slideButtons.length === 0) return;
    const total = slideButtons.length;
    const targetIndex = ((rawIndex % total) + total) % total;
    const button = slideButtons[targetIndex];
    if (!button) return;
    currentIndex = targetIndex;

    for (let i = 0; i < total; i += 1) {
      slideButtons[i]?.setAttribute('aria-pressed', String(i === targetIndex));
    }

    if (counterEl) {
      counterEl.textContent = `${String(targetIndex + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    }

    const title = button.dataset.spotEntryTitle ?? '';
    const cat = button.dataset.spotEntryCat ?? '';
    const desc = button.dataset.spotEntryDesc ?? '';
    const stackRaw = button.dataset.spotEntryStack ?? '';
    const meta = button.dataset.spotEntryMeta ?? '';
    const cover = button.dataset.spotEntryCover ?? '';
    const coverMode = button.dataset.spotEntryCoverMode ?? 'none';
    const coverColor = button.dataset.spotEntryCoverColor ?? '';
    const iconMark = button.dataset.spotEntryIconMark === 'true';
    const monogram = button.dataset.spotEntryMonogram ?? '';
    const site = button.dataset.spotEntrySite ?? '';
    const repo = button.dataset.spotEntryRepo ?? '';
    const marketplace = button.dataset.spotEntryMarketplace ?? '';
    const stars = button.dataset.spotEntryStars ?? '';
    const views = button.dataset.spotEntryViews ?? '';
    const copies = button.dataset.spotEntryCopies ?? '';
    const authGated = button.dataset.spotEntryAuthGated === 'true';
    const galleryRaw = button.dataset.spotEntryGallery ?? '';
    const leadWithShots = authGated && galleryRaw !== '';
    const detailsLabel = button.dataset.spotEntryDetailsLabel ?? title;

    spotlightStage.classList.remove('is-swapping-next', 'is-swapping-prev');
    void spotlightStage.offsetWidth;
    spotlightStage.classList.add(direction === 'prev' ? 'is-swapping-prev' : 'is-swapping-next');
    if (swapTimer !== null) window.clearTimeout(swapTimer);
    swapTimer = window.setTimeout(() => {
      spotlightStage.classList.remove('is-swapping-next', 'is-swapping-prev');
      swapTimer = null;
    }, 320);

    if (plateEl) {
      plateEl.classList.toggle('is-wordmark', coverColor !== '');
      plateEl.classList.toggle('is-icon-mark', iconMark);
      plateEl.style.backgroundColor = coverColor;
    }
    if (imgEl) {
      if (cover) {
        imgEl.src = cover;
        imgEl.alt = `${title} preview`;
        imgEl.hidden = false;
      } else {
        imgEl.removeAttribute('src');
        imgEl.hidden = true;
      }
    }
    if (monogramEl) {
      monogramEl.textContent = monogram;
      monogramEl.hidden = Boolean(cover);
    }
    if (titleEl) titleEl.textContent = title;
    if (catEl) catEl.textContent = cat;
    if (descEl) descEl.textContent = desc;

    if (tagsEl) {
      tagsEl.textContent = '';
      for (const tech of stackRaw.split('||').filter(Boolean)) {
        const li = document.createElement('li');
        li.className = 'tag';
        li.textContent = tech;
        tagsEl.append(li);
      }
    }

    if (siteLink) {
      siteLink.hidden = !site || leadWithShots;
      if (site) siteLink.href = site;
    }
    if (repoLink) {
      repoLink.hidden = !repo || (Boolean(site) && !leadWithShots);
      if (repo) repoLink.href = repo;
    }
    if (marketLink) {
      marketLink.hidden = !marketplace || Boolean(site);
      if (marketplace) marketLink.href = marketplace;
    }

    if (detailsBtn) {
      detailsBtn.dataset.cardTitle = title;
      detailsBtn.dataset.cardDesc = desc;
      detailsBtn.dataset.cardMeta = meta;
      detailsBtn.dataset.cardStars = stars;
      detailsBtn.dataset.cardViews = views;
      detailsBtn.dataset.cardCopies = copies;
      detailsBtn.dataset.cardCover = cover;
      detailsBtn.dataset.cardCoverMode = coverMode;
      detailsBtn.dataset.cardCoverColor = coverColor;
      detailsBtn.dataset.cardIconMark = iconMark ? 'true' : '';
      detailsBtn.dataset.cardMonogram = monogram;
      detailsBtn.dataset.cardRepo = repo;
      detailsBtn.dataset.cardSite = site;
      detailsBtn.dataset.cardMarketplace = marketplace;
      detailsBtn.dataset.cardAuthGated = authGated ? 'true' : '';
      detailsBtn.dataset.cardGallery = galleryRaw;
      detailsBtn.classList.toggle('spotlight-btn-primary', leadWithShots);
      detailsBtn.textContent = leadWithShots
        ? detailsBtn.dataset.labelScreenshots ?? detailsBtn.dataset.labelDetails ?? ''
        : detailsBtn.dataset.labelDetails ?? '';
      detailsBtn.setAttribute('aria-label', detailsLabel);
    }

    restartProgressBar();
    syncAutoplayState();
  };

  prevBtn?.addEventListener('click', (event) => {
    showSlide(currentIndex - 1, 'prev');
    if (event.detail > 0) prevBtn.blur();
  });
  nextBtn?.addEventListener('click', (event) => {
    showSlide(currentIndex + 1, 'next');
    if (event.detail > 0) nextBtn.blur();
  });
  pauseBtn?.addEventListener('click', (event) => {
    userPaused = !userPaused;
    syncAutoplayState();
    if (event.detail > 0) pauseBtn.blur();
  });

  slideButtons.forEach((button, idx) => {
    button.addEventListener('click', (event) => {
      if (idx !== currentIndex) {
        showSlide(idx, idx > currentIndex ? 'next' : 'prev');
      }
      if (event.detail > 0) button.blur();
    });
  });

  spotlightStage.addEventListener('animationend', (event: AnimationEvent) => {
    if (event.animationName !== 'spotlight-progress-run') return;
    if (spotlightStage.dataset.autoplay !== 'running') return;
    if (spotlightStage.dataset.pauseReason) return;
    const activeFill = slideButtons[currentIndex]?.querySelector<HTMLElement>(
      '.spotlight-progress-fill',
    );
    if (event.target !== activeFill) return;
    showSlide(currentIndex + 1, 'next');
  });

  spotlightStage.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      showSlide(currentIndex + 1, 'next');
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      showSlide(currentIndex - 1, 'prev');
    }
  });

  // Pause autoplay cleanly while hovering (mouse only), keyboard-focusing inside, or tab hidden.
  spotlightStage.addEventListener('pointerenter', (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    isHovered = true;
    syncAutoplayState();
  });
  spotlightStage.addEventListener('pointerleave', (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    isHovered = false;
    syncAutoplayState();
  });
  spotlightStage.addEventListener('pointerdown', () => {
    isKeyboardFocused = false;
    syncAutoplayState();
  });
  spotlightStage.addEventListener('focusin', (event) => {
    const target = event.target as Element | null;
    isKeyboardFocused = Boolean(target?.matches(':focus-visible'));
    syncAutoplayState();
  });
  spotlightStage.addEventListener('focusout', (event) => {
    const next = event.relatedTarget as Node | null;
    if (!next || !spotlightStage.contains(next)) {
      isKeyboardFocused = false;
      syncAutoplayState();
    }
  });
  document.addEventListener('visibilitychange', syncAutoplayState);

  // Horizontal touch swipe support on mobile (strictly horizontal intent).
  let touchStartX: number | null = null;
  let touchStartY: number | null = null;
  spotlightStage.addEventListener(
    'touchstart',
    (event) => {
      const touch = event.touches[0];
      touchStartX = touch?.clientX ?? null;
      touchStartY = touch?.clientY ?? null;
    },
    { passive: true },
  );
  spotlightStage.addEventListener(
    'touchcancel',
    () => {
      touchStartX = null;
      touchStartY = null;
    },
    { passive: true },
  );
  spotlightStage.addEventListener(
    'touchend',
    (event) => {
      if (touchStartX === null || touchStartY === null) return;
      const touch = event.changedTouches[0];
      const dx = (touch?.clientX ?? touchStartX) - touchStartX;
      const dy = (touch?.clientY ?? touchStartY) - touchStartY;
      touchStartX = null;
      touchStartY = null;
      if (Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(dy) * 1.4) return;
      showSlide(currentIndex + (dx < 0 ? 1 : -1), dx < 0 ? 'next' : 'prev');
    },
    { passive: true },
  );

  syncAutoplayState();
}

// --- Interactive GitHub Contribution Heatmap --------------------------------
const githubCard = document.querySelector<HTMLElement>('[data-github-activity]');

if (githubCard) {
  const rangeButtons = Array.from(
    githubCard.querySelectorAll<HTMLButtonElement>('[data-heatmap-range]'),
  );
  const views = Array.from(githubCard.querySelectorAll<HTMLElement>('[data-range-view]'));
  const scrollWrap = githubCard.querySelector<HTMLElement>('[data-heatmap-scroll]');
  const shell = githubCard.querySelector<HTMLElement>('[data-heatmap-shell]');
  const tooltip = githubCard.querySelector<HTMLElement>('[data-heatmap-tooltip]');

  const updateHeatmapFade = (): void => {
    if (!scrollWrap) return;
    const moreLeft = scrollWrap.scrollLeft > 2;
    const moreRight =
      scrollWrap.scrollWidth > scrollWrap.clientWidth + 2 &&
      scrollWrap.scrollLeft + scrollWrap.clientWidth < scrollWrap.scrollWidth - 2;
    scrollWrap.classList.toggle('has-more-left', moreLeft);
    scrollWrap.classList.toggle('has-more-right', moreRight);
  };

  let activeCell: HTMLElement | null = null;

  const hideTooltip = (): void => {
    activeCell = null;
    if (tooltip) tooltip.hidden = true;
  };

  const showTooltip = (cell: HTMLElement): void => {
    if (!tooltip || !shell) return;
    if (cell === activeCell) return;
    activeCell = cell;
    const text = cell.dataset.tooltip ?? '';
    if (!text) return;
    tooltip.textContent = text;
    tooltip.hidden = false;
    const shellRect = shell.getBoundingClientRect();
    const cellRect = cell.getBoundingClientRect();
    const tipWidth = tooltip.offsetWidth || 160;
    const center = cellRect.left - shellRect.left + cellRect.width / 2;
    const left = Math.max(8, Math.min(center - tipWidth / 2, shellRect.width - tipWidth - 8));
    tooltip.style.left = `${left}px`;
    const above = cellRect.top - shellRect.top - tooltip.offsetHeight - 8;
    const below = cellRect.bottom - shellRect.top + 8;
    tooltip.style.top = `${above >= 4 ? above : Math.max(4, below)}px`;
  };

  const setRange = (key: string): void => {
    for (const btn of rangeButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.heatmapRange === key));
    }
    for (const view of views) {
      view.hidden = view.dataset.rangeView !== key;
    }
    hideTooltip();
    if (scrollWrap) {
      scrollWrap.dataset.activeRange = key;
      scrollWrap.scrollLeft = key === '1y' ? scrollWrap.scrollWidth : 0;
    }
    updateHeatmapFade();
  };

  for (const btn of rangeButtons) {
    btn.addEventListener('click', () => {
      const key = btn.dataset.heatmapRange;
      if (key) setRange(key);
    });
  }

  githubCard.addEventListener('pointerover', (event) => {
    const cell = (event.target as Element | null)?.closest<HTMLElement>('.github-day');
    if (cell) showTooltip(cell);
  });

  shell?.addEventListener('pointerleave', hideTooltip);

  githubCard.addEventListener('focusin', (event) => {
    const cell = (event.target as Element | null)?.closest<HTMLElement>('.github-day');
    if (cell) showTooltip(cell);
  });

  shell?.addEventListener('focusout', (event) => {
    const next = event.relatedTarget as Node | null;
    if (!next || !shell.contains(next)) hideTooltip();
  });

  githubCard.addEventListener('keydown', (event: KeyboardEvent) => {
    const current = (event.target as Element | null)?.closest<HTMLButtonElement>('.github-day');
    if (!current) return;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const view = current.closest<HTMLElement>('[data-range-view]');
    if (!view) return;
    const w = Number(current.dataset.week ?? 0);
    const d = Number(current.dataset.day ?? 0);
    const dw = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const dd = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    const target = view.querySelector<HTMLButtonElement>(
      `.github-day[data-week="${w + dw}"][data-day="${d + dd}"]`,
    );
    if (!target) return;
    current.tabIndex = -1;
    target.tabIndex = 0;
    target.focus();
  });

  scrollWrap?.addEventListener('scroll', () => {
    updateHeatmapFade();
    hideTooltip();
  }, { passive: true });
  window.addEventListener('resize', updateHeatmapFade);
  updateHeatmapFade();
}

// --- Pointer-following radial specular sheen (fine pointers only) -----------
if (finePointerQuery.matches && !prefersReducedMotion()) {
  const specularNodes = Array.from(document.querySelectorAll<HTMLElement>('[data-specular]'));
  for (const el of specularNodes) {
    let rafId: number | null = null;
    let lastX = 0;
    let lastY = 0;
    el.addEventListener('pointermove', (event: PointerEvent) => {
      if (prefersReducedMotion()) return;
      lastX = event.clientX;
      lastY = event.clientY;
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        el.style.setProperty('--spot-x', `${lastX - rect.left}px`);
        el.style.setProperty('--spot-y', `${lastY - rect.top}px`);
        el.style.setProperty('--spot-opacity', '1');
        rafId = null;
      });
    });
    el.addEventListener('pointerleave', () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      el.style.setProperty('--spot-opacity', '0');
    });
  }
}

// --- FLIP Animated Project Filters ------------------------------------------
const projectFilters = document.querySelector<HTMLElement>('[data-project-filters]');
const projectGrid = document.querySelector<HTMLElement>('[data-project-grid]');
const projectLive = document.querySelector<HTMLElement>('[data-project-live]');

if (projectFilters && projectGrid) {
  const filterButtons = Array.from(
    projectFilters.querySelectorAll<HTMLButtonElement>('[data-project-filter]'),
  );
  const cards = Array.from(projectGrid.querySelectorAll<HTMLElement>('[data-project-card]'));
  const categoryFor = (key: string): string => {
    if (key === 'apps') return 'app';
    if (key === 'webs') return 'web';
    if (key === 'plugins') return 'plugin';
    if (key === 'tools') return 'tool';
    return 'all';
  };

  const updateFilterOverflow = (): void => {
    const last = filterButtons[filterButtons.length - 1];
    const bar = projectFilters.getBoundingClientRect();
    projectFilters.classList.toggle(
      'has-more-right',
      Boolean(last && last.getBoundingClientRect().right > bar.right + 1),
    );
  };

  const announce = (count: number): void => {
    if (!projectLive) return;
    const template =
      count === 1 ? projectLive.dataset.liveOne ?? '' : projectLive.dataset.liveMany ?? '';
    projectLive.textContent = template.replace('{count}', String(count));
  };

  const applyProjectFilter = (key: string, animate = true): void => {
    for (const btn of filterButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.projectFilter === key));
    }

    const match = categoryFor(key);
    const shouldAnimate = animate && !prefersReducedMotion();
    projectGrid.dataset.filterMode = match === 'all' ? 'all' : 'filtered';

    // FLIP First: snapshot visible positions and cancel any running animations.
    const prevRects = new Map<HTMLElement, DOMRect>();
    const wasVisible = new Set<HTMLElement>();
    for (const card of cards) {
      for (const anim of card.getAnimations()) anim.cancel();
      if (!card.hidden) {
        wasVisible.add(card);
        if (shouldAnimate) prevRects.set(card, card.getBoundingClientRect());
      }
    }

    let visibleCount = 0;
    const entering: HTMLElement[] = [];
    for (const card of cards) {
      const show = match === 'all' || card.dataset.projectCategory === match;
      card.hidden = !show;
      if (show) {
        visibleCount += 1;
        if (shouldAnimate && !wasVisible.has(card)) entering.push(card);
      }
    }

    if (shouldAnimate) {
      const easing = 'cubic-bezier(0.16, 1, 0.3, 1)';
      for (const card of cards) {
        if (card.hidden || !wasVisible.has(card)) continue;
        const first = prevRects.get(card);
        if (!first) continue;
        const last = card.getBoundingClientRect();
        const dx = first.left - last.left;
        const dy = first.top - last.top;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          card.animate(
            [
              { transform: `translate(${dx}px, ${dy}px)` },
              { transform: 'translate(0, 0)' },
            ],
            { duration: 280, easing },
          );
        }
      }
      entering.forEach((card, idx) => {
        card.animate(
          [
            { opacity: 0, transform: 'translateY(10px) scale(0.985)' },
            { opacity: 1, transform: 'translateY(0) scale(1)' },
          ],
          { duration: 260, delay: Math.min(idx * 30, 120), easing, fill: 'backwards' },
        );
      });
    }

    if (animate) announce(visibleCount);
    updateFilterOverflow();
  };

  for (const btn of filterButtons) {
    btn.addEventListener('click', () => {
      const key = btn.dataset.projectFilter;
      if (key) applyProjectFilter(key, true);
    });
  }

  projectFilters.addEventListener('scroll', updateFilterOverflow, { passive: true });
  window.addEventListener('resize', updateFilterOverflow);
  updateFilterOverflow();
}

let openContactModal: ((preset?: string, trigger?: HTMLElement | null) => void) | null = null;

function syncModalScrollLock(): void {
  const anyOpen = ['[data-card-modal]', '[data-contact-modal]', '[data-cv-modal]', '[data-cmdk]'].some(
    (sel) => {
      const el = document.querySelector<HTMLElement>(sel);
      return Boolean(el && !el.hidden);
    },
  );
  document.documentElement.classList.toggle('modal-open', anyOpen);
}

// --- Command palette (Ctrl/Cmd+K, zero <input>) -----------------------------
const cmdkRoot = document.querySelector<HTMLElement>('[data-cmdk]');
let paletteOpen = false;
let cmdkLastFocus: HTMLElement | null = null;

if (cmdkRoot) {
  const panel = cmdkRoot.querySelector<HTMLElement>('[data-cmdk-panel]');
  const listEl = cmdkRoot.querySelector<HTMLElement>('[data-cmdk-list]');
  const allItems = () => Array.from(listEl?.querySelectorAll<HTMLElement>('[data-cmdk-item]') ?? []);

  const setSelected = (target: HTMLElement | null): void => {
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

  const closePalette = (): void => {
    if (!paletteOpen) return;
    paletteOpen = false;
    cmdkRoot.hidden = true;
    syncModalScrollLock();
    cmdkLastFocus?.focus();
    cmdkLastFocus = null;
  };

  const openPalette = (): void => {
    cmdkLastFocus = document.activeElement as HTMLElement | null;
    paletteOpen = true;
    cmdkRoot.hidden = false;
    syncModalScrollLock();
    setSelected(allItems()[0] ?? null);
    panel?.focus();
  };

  const executeItem = (item: HTMLElement): void => {
    closePalette();
    if (item instanceof HTMLAnchorElement) {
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
      setActiveNav('top');
      scrollSpyLockUntil = performance.now() + 320;
      animateScrollTo(0, 280);
    } else if (action === 'cv') {
      document.querySelector<HTMLButtonElement>('[data-cv-open]')?.click();
    } else if (action === 'project') {
      openContactModal?.('app', cmdkLastFocus);
    } else if (action === 'contact') {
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

  listEl?.addEventListener('click', (event: MouseEvent) => {
    const item = (event.target as HTMLElement).closest<HTMLElement>('[data-cmdk-item]');
    if (!item || item instanceof HTMLAnchorElement) return;
    event.preventDefault();
    executeItem(item);
  });

  cmdkRoot.querySelector('[data-cmdk-close]')?.addEventListener('click', closePalette);

  cmdkRoot.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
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

// --- Contact email copy (scoped per action container) -----------------------
for (const control of document.querySelectorAll<HTMLElement>('[data-email-copy]')) {
  control.addEventListener('click', (event) => {
    const email = control.dataset.email ?? '';
    const copied = control.dataset.copiedLabel ?? '';
    const container = control.closest<HTMLElement>('[data-email-container]');
    const status =
      container?.querySelector<HTMLElement>('[data-email-status]') ??
      document.querySelector<HTMLElement>('[data-email-status]');
    if (!email) return;
    event.preventDefault();
    const fallbackShow = (): void => {
      if (status) status.textContent = email;
    };
    if (!navigator.clipboard?.writeText) {
      fallbackShow();
      return;
    }
    navigator.clipboard
      .writeText(email)
      .then(() => {
        control.classList.add('is-copied');
        if (status) status.textContent = copied;
        window.setTimeout(() => {
          control.classList.remove('is-copied');
          if (status && status.textContent === copied) status.textContent = '';
        }, 1800);
      })
      .catch(fallbackShow);
  });
}

// --- Terminal typewriter ----------------------------------------------------
const termEls = Array.from(document.querySelectorAll<HTMLElement>('.terminal-text'));
const typed = termEls[0]?.dataset.terminalText ?? '';
if (termEls.length > 0) {
  if (prefersReducedMotion()) {
    termEls.forEach((el) => {
      el.textContent = typed;
    });
  } else {
    let index = 0;
    const paint = (): void => {
      termEls.forEach((el) => {
        el.textContent = typed.slice(0, index);
      });
    };
    const step = (): void => {
      if (index < typed.length) {
        index += 1;
        paint();
        window.setTimeout(step, 52);
      }
    };
    step();
  }
}

// --- Card detail modal ------------------------------------------------------
const cardModal = document.querySelector<HTMLElement>('[data-card-modal]');
if (cardModal) {
  interface GalleryItem {
    src: string;
    caption: string;
  }

  const panel = cardModal.querySelector<HTMLElement>('.card-modal-panel');
  const coverEl = cardModal.querySelector<HTMLElement>('[data-card-modal-cover]');
  const img = cardModal.querySelector<HTMLImageElement>('[data-card-modal-img]');
  const monogram = cardModal.querySelector<HTMLElement>('[data-card-modal-monogram]');
  const galleryNav = cardModal.querySelector<HTMLElement>('[data-card-gallery-nav]');
  const galleryPrev = cardModal.querySelector<HTMLButtonElement>('[data-card-gallery-prev]');
  const galleryNext = cardModal.querySelector<HTMLButtonElement>('[data-card-gallery-next]');
  const galleryMeta = cardModal.querySelector<HTMLElement>('[data-card-gallery-meta]');
  const galleryCaption = cardModal.querySelector<HTMLElement>('[data-card-gallery-caption]');
  const galleryCounter = cardModal.querySelector<HTMLElement>('[data-card-gallery-counter]');
  const galleryThumbs = cardModal.querySelector<HTMLElement>('[data-card-gallery-thumbs]');
  const titleEl = cardModal.querySelector<HTMLElement>('[data-card-modal-title]');
  const descEl = cardModal.querySelector<HTMLElement>('[data-card-modal-desc]');
  const stackEl = cardModal.querySelector<HTMLElement>('[data-card-modal-stack]');
  const repoLink = cardModal.querySelector<HTMLAnchorElement>('[data-card-modal-repo]');
  const siteLink = cardModal.querySelector<HTMLAnchorElement>('[data-card-modal-site]');
  const siteLinkLabel = cardModal.querySelector<HTMLElement>('[data-card-modal-site-label]');
  const marketplaceLink = cardModal.querySelector<HTMLAnchorElement>(
    '[data-card-modal-marketplace]',
  );
  const starsEl = cardModal.querySelector<HTMLElement>('[data-card-modal-stars]');
  const starsCountEl = cardModal.querySelector<HTMLElement>('[data-card-modal-stars-count]');
  const viewsEl = cardModal.querySelector<HTMLElement>('[data-card-modal-views]');
  const viewsCountEl = cardModal.querySelector<HTMLElement>('[data-card-modal-views-count]');
  const copiesEl = cardModal.querySelector<HTMLElement>('[data-card-modal-copies]');
  const copiesCountEl = cardModal.querySelector<HTMLElement>('[data-card-modal-copies-count]');
  const focusables = (): HTMLElement[] =>
    Array.from(
      cardModal.querySelectorAll<HTMLElement>('a:not([hidden]), button:not([hidden])'),
    );
  let lastFocus: HTMLElement | null = null;
  let activeGallery: GalleryItem[] = [];
  let galleryIndex = 0;

  const parseGallery = (raw: string | undefined): GalleryItem[] => {
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item): item is GalleryItem =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as GalleryItem).src === 'string' &&
          typeof (item as GalleryItem).caption === 'string',
      );
    } catch {
      return [];
    }
  };

  const renderGallerySlide = (rawIndex: number, title: string): void => {
    if (activeGallery.length === 0) return;
    const total = activeGallery.length;
    galleryIndex = ((rawIndex % total) + total) % total;
    const current = activeGallery[galleryIndex];
    if (!current) return;
    if (img) {
      img.hidden = false;
      img.src = current.src;
      img.alt = `${title} — ${current.caption}`;
    }
    if (galleryCaption) galleryCaption.textContent = current.caption;
    if (galleryCounter) {
      galleryCounter.textContent = `${String(galleryIndex + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    }
    if (galleryThumbs) {
      const buttons = Array.from(galleryThumbs.querySelectorAll<HTMLButtonElement>('button'));
      buttons.forEach((btn, idx) => {
        btn.setAttribute('aria-selected', String(idx === galleryIndex));
      });
    }
  };

  const closeCardModal = (): void => {
    cardModal.hidden = true;
    syncModalScrollLock();
    activeGallery = [];
    galleryIndex = 0;
    lastFocus?.focus();
    lastFocus = null;
  };

  const fill = (card: HTMLElement): void => {
    const title = card.dataset.cardTitle ?? '';
    const authGated = card.dataset.cardAuthGated === 'true';
    const gallery = parseGallery(card.dataset.cardGallery);
    activeGallery = gallery;
    galleryIndex = 0;
    const hasGallery = gallery.length > 0;

    panel?.classList.toggle('is-gallery', hasGallery);
    if (galleryNav) galleryNav.hidden = gallery.length <= 1;
    if (galleryMeta) galleryMeta.hidden = !hasGallery;
    if (galleryThumbs) {
      galleryThumbs.textContent = '';
      galleryThumbs.hidden = gallery.length <= 1;
      if (gallery.length > 1) {
        gallery.forEach((shot, idx) => {
          const thumb = document.createElement('button');
          thumb.type = 'button';
          thumb.className = 'card-gallery-thumb';
          thumb.setAttribute('role', 'tab');
          thumb.setAttribute('aria-selected', String(idx === 0));
          thumb.setAttribute('aria-label', shot.caption);
          const thumbImg = document.createElement('img');
          thumbImg.src = shot.src;
          thumbImg.alt = '';
          thumbImg.loading = 'lazy';
          thumbImg.decoding = 'async';
          thumb.append(thumbImg);
          thumb.addEventListener('click', () => renderGallerySlide(idx, title));
          galleryThumbs.append(thumb);
        });
      }
    }

    if (hasGallery) {
      coverEl?.classList.remove('is-wordmark', 'is-icon-mark');
      if (coverEl) coverEl.style.backgroundColor = '';
      if (monogram) {
        monogram.hidden = true;
        monogram.textContent = '';
      }
      renderGallerySlide(0, title);
    } else {
      const mode = card.dataset.cardCoverMode ?? 'none';
      const base = card.dataset.cardCover ?? '';
      const light = document.documentElement.dataset.mode === 'light';
      const src = mode === 'lockup' ? `${base}/lockup-${light ? 'light' : 'dark'}.png` : base;

      if (img) {
        img.hidden = mode === 'none' || !src;
        if (src) {
          img.src = src;
          img.alt = `${title} preview`;
        }
        const color = card.dataset.cardCoverColor ?? '';
        const iconMark = card.dataset.cardIconMark === 'true';
        coverEl?.classList.toggle('is-wordmark', color !== '');
        coverEl?.classList.toggle('is-icon-mark', iconMark);
        if (coverEl) coverEl.style.backgroundColor = color;
      }
      if (monogram) {
        monogram.hidden = mode !== 'none';
        monogram.textContent = mode === 'none' ? card.dataset.cardMonogram ?? '' : '';
      }
    }

    if (titleEl) titleEl.textContent = title;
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
      siteLink.classList.toggle('card-modal-action-primary', !authGated);
      if (siteLinkLabel) {
        siteLinkLabel.textContent = authGated
          ? siteLink.dataset.labelPrivate ?? siteLink.dataset.labelSite ?? ''
          : siteLink.dataset.labelSite ?? '';
      }
    }

    const marketplace = card.dataset.cardMarketplace ?? '';
    if (marketplaceLink) {
      marketplaceLink.hidden = !marketplace;
      if (marketplace) marketplaceLink.href = marketplace;
    }

    const stars = card.dataset.cardStars ?? '';
    if (starsEl) {
      starsEl.hidden = stars === '';
      if (starsCountEl) starsCountEl.textContent = stars;
    }

    const views = card.dataset.cardViews ?? '';
    if (viewsEl) {
      viewsEl.hidden = views === '';
      if (viewsCountEl) viewsCountEl.textContent = views;
    }

    const copies = card.dataset.cardCopies ?? '';
    if (copiesEl) {
      copiesEl.hidden = copies === '';
      if (copiesCountEl) copiesCountEl.textContent = copies;
    }
  };

  galleryPrev?.addEventListener('click', () => {
    renderGallerySlide(galleryIndex - 1, titleEl?.textContent ?? '');
  });
  galleryNext?.addEventListener('click', () => {
    renderGallerySlide(galleryIndex + 1, titleEl?.textContent ?? '');
  });

  if (coverEl) {
    let galleryTouchX: number | null = null;
    let galleryTouchY: number | null = null;
    coverEl.addEventListener(
      'touchstart',
      (event) => {
        const touch = event.touches[0];
        galleryTouchX = touch?.clientX ?? null;
        galleryTouchY = touch?.clientY ?? null;
      },
      { passive: true },
    );
    coverEl.addEventListener(
      'touchcancel',
      () => {
        galleryTouchX = null;
        galleryTouchY = null;
      },
      { passive: true },
    );
    coverEl.addEventListener(
      'touchend',
      (event) => {
        if (activeGallery.length <= 1 || galleryTouchX === null || galleryTouchY === null) return;
        const touch = event.changedTouches[0];
        const dx = (touch?.clientX ?? galleryTouchX) - galleryTouchX;
        const dy = (touch?.clientY ?? galleryTouchY) - galleryTouchY;
        galleryTouchX = null;
        galleryTouchY = null;
        if (Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(dy) * 1.4) return;
        renderGallerySlide(galleryIndex + (dx < 0 ? 1 : -1), titleEl?.textContent ?? '');
      },
      { passive: true },
    );
  }

  document.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    const card = target?.closest<HTMLElement>('[data-card-open]');
    if (!card) return;
    lastFocus = card;
    fill(card);
    cardModal.hidden = false;
    syncModalScrollLock();
    requestAnimationFrame(() => {
      panel?.scrollTo(0, 0);
      focusables()[0]?.focus({ preventScroll: true });
    });
  });

  for (const closer of cardModal.querySelectorAll<HTMLElement>('[data-card-modal-close]')) {
    closer.addEventListener('click', closeCardModal);
  }

  document.addEventListener('keydown', (event: KeyboardEvent) => {
    if (cardModal.hidden) return;
    if (event.key === 'Escape') {
      closeCardModal();
      return;
    }
    if (activeGallery.length > 1 && event.key === 'ArrowRight') {
      event.preventDefault();
      renderGallerySlide(galleryIndex + 1, titleEl?.textContent ?? '');
      return;
    }
    if (activeGallery.length > 1 && event.key === 'ArrowLeft') {
      event.preventDefault();
      renderGallerySlide(galleryIndex - 1, titleEl?.textContent ?? '');
      return;
    }
    if (event.key === 'Tab') {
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

// --- CV preview modal -------------------------------------------------------
let cvLastFocus: HTMLElement | null = null;

function setCvModal(open: boolean): void {
  const modal = document.querySelector<HTMLElement>('[data-cv-modal]');
  if (!modal || modal.hidden === !open) return;
  if (open) cvLastFocus = document.activeElement as HTMLElement | null;
  modal.hidden = !open;
  syncModalScrollLock();
  for (const el of document.querySelectorAll<HTMLElement>(
    'main, [data-floating-header], [data-mobile-bar]',
  )) {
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

// --- Contact modal (Resend-backed /api/contact) -----------------------------
const contactModal = document.querySelector<HTMLElement>('[data-contact-modal]');
if (contactModal) {
  const form = contactModal.querySelector<HTMLFormElement>('[data-contact-form]');
  const successView = contactModal.querySelector<HTMLElement>('[data-contact-success]');
  const sentEmailEl = contactModal.querySelector<HTMLElement>('[data-contact-sent-email]');
  const errorEl = contactModal.querySelector<HTMLElement>('[data-contact-error]');
  const nameInput = contactModal.querySelector<HTMLInputElement>('[data-contact-name]');
  const emailInput = contactModal.querySelector<HTMLInputElement>('[data-contact-email]');
  const messageInput = contactModal.querySelector<HTMLTextAreaElement>('[data-contact-message]');
  const typeInput = contactModal.querySelector<HTMLInputElement>('[data-contact-type-input]');
  const typeButtons = Array.from(
    contactModal.querySelectorAll<HTMLButtonElement>('[data-contact-type]'),
  );
  const submitBtn = contactModal.querySelector<HTMLButtonElement>('[data-contact-submit]');
  const submitLabel = contactModal.querySelector<HTMLElement>('[data-contact-submit-label]');
  const waLink = contactModal.querySelector<HTMLAnchorElement>('[data-contact-whatsapp]');
  const waNumber = contactModal.dataset.whatsapp ?? '';
  const locale = contactModal.dataset.locale === 'en' ? 'en' : 'es';
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  let contactLastFocus: HTMLElement | null = null;
  let wasSubmitted = false;

  const setInertBackground = (inert: boolean): void => {
    for (const el of document.querySelectorAll<HTMLElement>(
      'main, [data-floating-header], [data-mobile-bar]',
    )) {
      el.inert = inert;
    }
  };

  const setSelectedType = (key: string): void => {
    const valid = typeButtons.some((btn) => btn.dataset.contactType === key) ? key : 'app';
    if (typeInput) typeInput.value = valid;
    for (const btn of typeButtons) {
      btn.setAttribute('aria-checked', String(btn.dataset.contactType === valid));
    }
  };

  const showError = (text: string): void => {
    if (!errorEl) return;
    errorEl.textContent = text;
    errorEl.hidden = !text;
  };

  const setSending = (sending: boolean): void => {
    if (submitBtn) submitBtn.disabled = sending;
    if (submitLabel && form) {
      submitLabel.textContent = sending
        ? form.dataset.labelSending ?? ''
        : form.dataset.labelSubmit ?? '';
    }
  };

  const closeContactModal = (): void => {
    if (contactModal.hidden) return;
    contactModal.hidden = true;
    syncModalScrollLock();
    setInertBackground(false);
    showError('');
    setSending(false);
    if (wasSubmitted) {
      form?.reset();
      setSelectedType('app');
      if (form) form.hidden = false;
      if (successView) successView.hidden = true;
      wasSubmitted = false;
    }
    contactLastFocus?.focus();
    contactLastFocus = null;
  };

  openContactModal = (preset?: string, trigger?: HTMLElement | null): void => {
    setCvModal(false);
    contactLastFocus = trigger ?? (document.activeElement as HTMLElement | null);
    if (preset) setSelectedType(preset);
    showError('');
    setSending(false);
    if (form) form.hidden = false;
    if (successView) successView.hidden = true;
    wasSubmitted = false;
    contactModal.hidden = false;
    syncModalScrollLock();
    setInertBackground(true);
    requestAnimationFrame(() => nameInput?.focus({ preventScroll: true }));
  };

  const focusables = (): HTMLElement[] =>
    Array.from(
      contactModal.querySelectorAll<HTMLElement>(
        'a[href]:not([hidden]), button:not([hidden]):not(:disabled), input:not([type="hidden"]):not(.contact-hp):not([disabled]), textarea:not([disabled])',
      ),
    ).filter((el) => el.offsetParent !== null);

  typeButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      setSelectedType(btn.dataset.contactType ?? 'app');
    });
    btn.addEventListener('keydown', (event: KeyboardEvent) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const step = event.key === 'ArrowRight' ? 1 : -1;
      const next = typeButtons[(idx + step + typeButtons.length) % typeButtons.length];
      if (!next) return;
      setSelectedType(next.dataset.contactType ?? 'app');
      next.focus();
    });
  });

  if (waLink && waNumber) {
    waLink.addEventListener('click', () => {
      const name = nameInput?.value.trim() ?? '';
      const msg = messageInput?.value.trim() ?? '';
      const parts = [
        locale === 'en' ? 'Hi Santiago!' : '¡Hola Santiago!',
        name ? (locale === 'en' ? `I'm ${name}.` : `Soy ${name}.`) : '',
        msg,
      ].filter(Boolean);
      waLink.href = `https://wa.me/${waNumber}?text=${encodeURIComponent(parts.join(' '))}`;
    });
  }

  document.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    const trigger = target?.closest<HTMLElement>('[data-contact-open]');
    if (!trigger) return;
    event.preventDefault();
    openContactModal?.(trigger.dataset.contactPreset, trigger);
  });

  for (const closer of contactModal.querySelectorAll<HTMLElement>('[data-contact-close]')) {
    closer.addEventListener('click', closeContactModal);
  }

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = nameInput?.value.trim() ?? '';
    const email = emailInput?.value.trim() ?? '';
    const message = messageInput?.value.trim() ?? '';
    const projectType = typeInput?.value ?? 'app';
    const website = form.querySelector<HTMLInputElement>('input[name="website"]')?.value ?? '';

    if (
      name.length < 2 ||
      name.length > 80 ||
      email.length > 120 ||
      !emailRe.test(email) ||
      message.length < 10 ||
      message.length > 2000
    ) {
      showError(form.dataset.errorValidation ?? '');
      return;
    }

    showError('');
    setSending(true);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, projectType, message, locale, website }),
      });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean };
      if (!response.ok || !data.ok) {
        const msg =
          response.status === 400
            ? form.dataset.errorValidation ?? ''
            : form.dataset.errorGeneric ?? '';
        showError(msg);
        setSending(false);
        return;
      }

      wasSubmitted = true;
      if (sentEmailEl) sentEmailEl.textContent = email;
      form.hidden = true;
      if (successView) successView.hidden = false;
      setSending(false);
      requestAnimationFrame(() =>
        successView?.querySelector<HTMLButtonElement>('[data-contact-close]')?.focus(),
      );
    } catch {
      showError(form.dataset.errorGeneric ?? '');
      setSending(false);
    }
  });

  document.addEventListener('keydown', (event: KeyboardEvent) => {
    if (contactModal.hidden) return;
    if (event.key === 'Escape') {
      event.stopPropagation();
      closeContactModal();
      return;
    }
    if (event.key === 'Tab') {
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
