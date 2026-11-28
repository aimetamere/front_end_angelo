import type { Lang } from './i18n';

// Deliberately unhurried: the mark stays a little longer than loading needs, for a calm start.
const MIN_VISIBLE_MS = 2600;
// Once everything is ready, a short breath before the page rises.
const SETTLE_MS = 400;
// Safety cap only: a stalled request must never keep the visitor on the loader.
const MAX_WAIT_MS = 15000;
// A page-to-page visit (language already known, same tab): the short reveal only.
const QUICK_MAX_WAIT_MS = 2500;
// The exit, matching style.css: the boxes fade (--dur-fast), then the overlay lifts (--dur-slow).
const BOXES_OUT_MS = 250;
const LIFT_MS = 900;
// The hero's entrance starts once the lift has uncovered most of it.
const HERO_AT = 0.55;
// The hero's entrance runs about this long (style.css, html.hero-in).
const HERO_MS = 1400;
const VISITED = 'atable-visited';

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

const lockClasses = (on: boolean) => {
  document.documentElement.classList.toggle('is-loading', on);
  document.body.classList.toggle('is-loading', on);
};

/** This tab has already shown a page of the site: the next one gets the short reveal. */
export const isQuickVisit = () => {
  try {
    return sessionStorage.getItem(VISITED) === '1';
  } catch {
    return false;
  }
};

export const mountLoader = (root: HTMLElement, quick = false) => {
  root.insertAdjacentHTML(
    'afterbegin',
    `
    <div class="page-loader">
      <div class="loader" role="status" aria-live="polite" aria-label="Chargement de la page">
        <span class="box1"></span>
        <span class="box2"></span>
        <span class="box3"></span>
      </div>
      <div class="lang-prompt" role="dialog" aria-modal="true" aria-labelledby="lang-prompt-title" hidden>
        <p class="lang-prompt-title" id="lang-prompt-title" lang="fr">Choisissez votre langue</p>
        <p class="lang-prompt-sub" lang="en">Choose your language</p>
        <div class="lang-prompt-options">
          <button type="button" data-lang="fr" lang="fr">Français</button>
          <button type="button" data-lang="en" lang="en">English</button>
        </div>
      </div>
    </div>
  `,
  );
  lockClasses(true);
  const html = document.documentElement;
  if (quick) root.querySelector('.page-loader')?.classList.add('is-quick');
  // The hero waits, composed, under the overlay for its entrance (style.css).
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) html.classList.add('hero-wait');
  // A reload starts at the top of the story, not wherever the locked page was left.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
};

/**
 * First question on a first visit: French (default, focused) or English. Shown in the dark
 * overlay before the page is built, so the page is then built once, in that language.
 */
export const askLanguage = (root: HTMLElement) =>
  new Promise<Lang>((resolve) => {
    const overlay = root.querySelector<HTMLElement>('.page-loader')!;
    const prompt = overlay.querySelector<HTMLElement>('.lang-prompt')!;
    overlay.classList.add('is-asking');
    prompt.hidden = false;
    prompt.querySelector<HTMLButtonElement>('[data-lang="fr"]')!.focus();

    prompt.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((button) => {
      button.addEventListener('click', () => {
        prompt.hidden = true;
        overlay.classList.remove('is-asking');
        resolve(button.dataset.lang === 'en' ? 'en' : 'fr');
      });
    });
  });

/** Loader label in the page language, once it is known. */
export const labelLoader = (root: HTMLElement, label: string) => {
  root.querySelector('.page-loader .loader')?.setAttribute('aria-label', label);
};

// Resolves when the image is decoded, or failed: a broken image must never keep the page locked.
const imageReady = (img: HTMLImageElement) => {
  if (typeof img.decode === 'function') return img.decode().catch(() => undefined);
  return new Promise<void>((resolve) => {
    if (img.complete) return resolve();
    img.addEventListener('load', () => resolve(), { once: true });
    img.addEventListener('error', () => resolve(), { once: true });
  });
};

const fontsReady = async () => {
  if (!('fonts' in document)) return;
  await Promise.all([
    document.fonts.load('700 1em "Cormorant Garamond"'),
    document.fonts.load('400 1em Jost'),
  ]).catch(() => undefined);
  await document.fonts.ready;
};

/**
 * Holds the loader until the page is ready: fonts and every eager image decoded (lazy ones load
 * as the visitor gets near them), and on a first visit at least 2.6s plus a 0.4s settle, for a
 * calm start. Never longer than 15s (2.5s on a quick visit).
 *
 * Then the exit, one continuous move: the boxes fade, the black overlay lifts to uncover the
 * hero, already composed underneath (nothing on the page moves or shifts), and the hero plays its
 * entrance. Scrolling stays locked until the overlay has gone; the returned promise resolves then.
 */
export const runGate = async (root: HTMLElement, beforeReveal?: () => void | Promise<void>, quick = false) => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const overlay = root.querySelector<HTMLElement>('.page-loader');
  const html = document.documentElement;

  // Menu and column thumbnails (data-gate-skip) and lazy photos load in the background.
  const images = [...root.querySelectorAll<HTMLImageElement>('img:not([data-gate-skip]):not([loading="lazy"])')];
  const tasks = [fontsReady(), ...images.map(imageReady)];
  const calm = reducedMotion || quick;

  const ready = Promise.all([...tasks, calm ? undefined : wait(MIN_VISIBLE_MS)]).then(() =>
    calm ? undefined : wait(SETTLE_MS),
  );
  await Promise.race([ready, wait(quick ? QUICK_MAX_WAIT_MS : MAX_WAIT_MS)]);

  // While still hidden: e.g. land on /#contact without a visible jump. Capped like the rest of
  // the gate, so it can never hold the page.
  if (beforeReveal) await Promise.race([Promise.resolve(beforeReveal()).catch(() => undefined), wait(3000)]);

  try {
    sessionStorage.setItem(VISITED, '1');
  } catch {
    /* private mode: every visit is a first one */
  }

  if (reducedMotion || !overlay) {
    overlay?.remove();
    html.classList.remove('hero-wait');
    lockClasses(false);
    return;
  }

  // The boxes fade, then the overlay lifts.
  overlay.classList.add('is-ready');
  if (!quick) await wait(BOXES_OUT_MS);
  overlay.classList.add('is-lifting');

  // The hero's entrance, as the lift uncovers it.
  window.setTimeout(() => {
    html.classList.add('hero-in');
    html.classList.remove('hero-wait');
    window.setTimeout(() => html.classList.remove('hero-in'), HERO_MS);
  }, LIFT_MS * HERO_AT);

  await wait(LIFT_MS);
  overlay.remove();
  lockClasses(false);
};
