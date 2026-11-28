import { chapterHref, getChapters } from './chapters';
import { snapRunToScroll } from './hscroll';
import { lang, switchLang, tr } from './i18n';
import { getLinks, onTeamPage } from './links';
import { afterJump, morphClose, morphOpen } from './menu-morph';
import { scrollTopFor } from './scroll-target';
import { jumpTo } from './smooth-scroll';

/**
 * FR/EN switch, in the bar. French is the left/off side, English the right/on side. Activating
 * it goes through switchLang (stores the choice and reloads into the other language).
 */
export const renderLangToggle = () => `
  <button class="lang-toggle" type="button" role="switch" aria-checked="${lang() === 'en'}" aria-label="${tr('Langue : français', 'Language: English')}">
    <span class="lang-toggle-track" aria-hidden="true">
      <span class="lang-toggle-thumb"></span>
      <span class="lang-toggle-label lang-toggle-label--fr">FR</span>
      <span class="lang-toggle-label lang-toggle-label--en">EN</span>
    </span>
  </button>
`;

/** The logo as the wordmark, painted through a mask (the file itself is white): olive on light grounds. */
export const renderWordmark = (className: string) => `
  <a href="${getLinks()[0].href}" class="wordmark ${className}">
    <span class="wordmark-mark" role="img" aria-label="À Table — By Angelo"></span>
  </a>
`;

/**
 * The open menu is the four chapter title columns, the same objects as the run's spines: the
 * name turned to read upward, the number and square at the foot, each a link to its chapter.
 * Below 1024px they are four rows with the name horizontal.
 */
const renderMenu = () => `
  <div class="menu" id="site-menu" role="dialog" aria-modal="true" aria-label="Menu" hidden data-lenis-prevent>
    <button class="menu-close menu-extra label-link" type="button">${tr('Fermer', 'Close')}</button>
    <nav class="menu-columns" aria-label="${tr('Chapitres', 'Chapters')}">
      ${getChapters()
        .map(
          ({ num, id, label, reveal }, i) => `
        <a class="menu-col${id === 'qui' || id === 'quoi' ? ' menu-col--italic' : ''}" href="${chapterHref(id)}" style="--i: ${i}">
          <span class="menu-col-photo" aria-hidden="true">
            <img src="${reveal.src}" alt="" width="1200" height="800" loading="lazy" decoding="async" data-gate-skip />
          </span>
          <span class="menu-col-mask"><span class="menu-col-word">${label}</span></span>
          <span class="menu-col-tag">${num}<span class="index-square" aria-hidden="true"></span></span>
        </a>`,
        )
        .join('')}
    </nav>
    <div class="menu-more menu-extra">
      <a class="label-link" href="/team.html"${onTeamPage() ? ' aria-current="page"' : ''}>${tr('L’équipe', 'Team')}</a>
      <a class="label-link" href="${chapterHref('contact')}">Contact</a>
    </div>
  </div>
`;

/**
 * The menu overlay, on every page. On the homepage there is no bar: each chapter's frame carries
 * Menu and Contact (story.ts). The team page keeps its thin bar.
 */
export const mountHeader = (root: HTMLElement) => {
  const bar = onTeamPage()
    ? `
    <header class="site-header">
      ${renderWordmark('site-header-logo')}
      <div class="site-header-actions">
        ${renderLangToggle()}
        <button class="site-header-menu label-link" type="button" data-menu-open aria-expanded="false" aria-controls="site-menu">Menu</button>
        <a class="site-header-contact label-link" href="${chapterHref('contact')}">Contact</a>
      </div>
    </header>`
    : '';
  root.insertAdjacentHTML('afterbegin', `${bar}${renderMenu()}`);

  const menu = root.querySelector<HTMLElement>('.menu')!;
  const close = menu.querySelector<HTMLButtonElement>('.menu-close')!;
  const html = document.documentElement;
  let opener: HTMLElement | null = null;

  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let state = false;
  let hideTimer = 0;

  const isOpen = () => state;

  // A hovered column uncovers its chapter's photo, fixed at the top of the column (CSS, on
  // .is-ready): only once the menu is fully open, and gone the moment closing starts.
  let readyTimer = 0;
  const setReady = (value: boolean) => {
    window.clearTimeout(readyTimer);
    menu.classList.toggle('is-ready', value);
  };

  /* Desktop run (title columns on the page, motion allowed): the title columns themselves grow
     into the menu and shrink back into it (menu-morph.ts). Lenis is held from the first frame of
     opening to the last frame of closing; a chapter chosen in the menu is jumped to behind it.
     Elsewhere (below 1024px, touch, the team page, reduced motion): the columns slide in from the
     right one after another, then the names rise out of their masks, then Fermer and the links
     fade in (CSS, on .is-open); closing runs it backwards and the dialog is hidden once the last
     column has left; Lenis is released at once, so a chosen chapter is already being scrolled to
     while the columns leave. With reduced motion the menu cross-fades (CSS). */
  const titleLayer = () => document.querySelector<HTMLElement>('.title-cols');
  const morphs = () =>
    html.classList.contains('run-on') && !still.matches && Boolean(titleLayer()) && typeof menu.animate === 'function';

  const announce = (open: boolean) => {
    html.classList.toggle('menu-open', open);
    document.querySelectorAll('[data-menu-open]').forEach((button) => button.setAttribute('aria-expanded', String(open)));
  };
  // Lenis holds the page still while the menu covers it (smooth-scroll.ts).
  const holdPage = (hold: boolean) => document.dispatchEvent(new CustomEvent('menu:toggle', { detail: hold }));

  const setOpen = (open: boolean, returnFocus = true, target?: HTMLElement) => {
    if (open === state) return;
    state = open;
    window.clearTimeout(hideTimer);
    announce(open);
    setReady(false);

    if (morphs()) {
      const layer = titleLayer()!;
      if (open) {
        holdPage(true);
        void morphOpen(menu, layer).then((done) => {
          if (!done || !state) return;
          setReady(true);
          close.focus({ preventScroll: true });
        });
      } else {
        const before = target
          ? async () => {
              jumpTo(scrollTopFor(target));
              snapRunToScroll();
              await afterJump();
            }
          : undefined;
        void morphClose(menu, layer, { before }).then((done) => {
          if (!done || state) return;
          holdPage(false);
          if (returnFocus) opener?.focus({ preventScroll: true });
        });
      }
      return;
    }

    if (open) {
      menu.hidden = false;
      void menu.offsetWidth; // the closed pose is laid out before the transition starts
      menu.classList.add('is-open');
      // The last column lands and its name rises by about 1s (0.35 + 3 × 0.07 + 0.6); reduced
      // motion never shows the reveal.
      readyTimer = window.setTimeout(() => setReady(true), 1000);
    } else {
      menu.classList.remove('is-open');
      // Names back (--dur-fast), then from 0.15s the four columns, last first, 70ms apart, --dur
      // each: 0.15 + 3 × 0.07 + 0.6 ≈ 0.96s. Reduced motion: a 200ms cross-fade.
      hideTimer = window.setTimeout(() => (menu.hidden = true), still.matches ? 200 : 1000);
    }
    holdPage(open);
    if (open) close.focus({ preventScroll: true });
    else if (returnFocus) opener?.focus({ preventScroll: true });
  };

  // Every Menu control on the page (one per chapter frame, or the team page's bar).
  document.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-menu-open]');
    if (!button) return;
    opener = button;
    setOpen(true);
  });
  close.addEventListener('click', () => setOpen(false));

  // A click on the overlay itself (not on a link) closes it.
  menu.addEventListener('click', (event) => {
    const target = event.target as Element;
    if (target.closest('a, button')) return;
    if (target === menu) setOpen(false);
  });

  // Choosing a destination closes the menu first, so the page can scroll to it. On the desktop
  // run the page jumps there behind the menu and the columns fold onto their places there.
  menu.querySelectorAll<HTMLAnchorElement>('a').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (link.getAttribute('aria-current') === 'page') event.preventDefault();
      const hash = link.getAttribute('href') ?? '';
      const target = hash.startsWith('#') ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
      if (target && morphs()) {
        event.preventDefault();
        history.pushState(null, '', hash);
        setOpen(false, false, target);
        return;
      }
      setOpen(false, false);
    });
  });

  document.addEventListener('keydown', (event) => {
    if (!isOpen()) return;
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    // Focus stays inside the overlay while it is open.
    if (event.key === 'Tab') {
      const focusable = [...menu.querySelectorAll<HTMLElement>('a, button')];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  // The language switch (menu, team bar, footer).
  document.addEventListener('click', (event) => {
    if ((event.target as Element).closest('.lang-toggle')) switchLang(lang() === 'en' ? 'fr' : 'en');
  });
};
