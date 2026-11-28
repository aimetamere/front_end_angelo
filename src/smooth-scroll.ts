import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { setScroller } from './frame';
import { RUN_QUERY, runScrollTop } from './hscroll';
import { scrollTopFor } from './scroll-target';

/**
 * One root Lenis instance for the whole document, the only scroller. Skipped under
 * prefers-reduced-motion, where native scrolling (and native anchor jumps) stay in place.
 *
 * Only the mouse wheel and trackpad are eased. A finger is left entirely to the browser, on every
 * touch device whatever its width: native one-to-one tracking, native momentum, the iOS
 * rubber-band, and scrolling on the compositor so the Safari toolbar stays smooth. In Lenis 1.3
 * that is `syncTouch: false`: Lenis then returns before preventDefault on touch events and only
 * follows the native scroll position. (`syncTouch: true` does the opposite: it cancels every
 * touchmove and replaces the browser's momentum with its own.)
 *
 * Desktop run (html.run-on): sideways gestures move it too. Lenis takes the dominant axis of each
 * wheel event (gestureOrientation 'both'), so a two-finger swipe, a tilt wheel or Shift + wheel
 * advances the run like the vertical wheel, eased once by the same instance; areas marked
 * data-lenis-prevent keep their own scrolling. overscroll-behavior-x: none (CSS, on run-on) stops
 * the browser's back/forward swipe at the ends. Arrow keys, Page Up/Down, Home and End step
 * through the panels.
 */
let instance: Lenis | null = null;

/** An instant jump, even while the menu holds Lenis still (the menu's fold to a chosen chapter). */
export const jumpTo = (top: number) => {
  if (instance) instance.scrollTo(top, { immediate: true, force: true });
  else window.scrollTo({ top, behavior: 'instant' });
};

export const initSmoothScroll = (): Lenis | null => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;

  const lenis = new Lenis({
    lerp: 0.1,
    smoothWheel: true,
    syncTouch: false,
  });
  instance = lenis;

  // Lenis steps first in the page's one frame loop; the desktop run reads its smoothed position
  // in the same frame (frame.ts), so the wheel is eased once, here.
  setScroller((time) => lenis.raf(time), () => lenis.animatedScroll);

  // The menu overlay holds the page still while it is open (header.ts).
  let menuOpen = false;
  document.addEventListener('menu:toggle', (event) => {
    menuOpen = (event as CustomEvent<boolean>).detail;
    if (menuOpen) lenis.stop();
    else lenis.start();
  });

  // Sideways gestures on the desktop run, on the same query that toggles html.run-on (hscroll.ts).
  const run = window.matchMedia(RUN_QUERY);
  const setGestures = () => {
    lenis.options.gestureOrientation = run.matches ? 'both' : 'vertical';
  };
  setGestures();
  run.addEventListener('change', setGestures);

  // Keys on the desktop run: one panel at a time, through Lenis, so the columns lock as on scroll.
  const panels = [...document.querySelectorAll<HTMLElement>('.run .run-panel')];
  // A key's scrollTo is programmatic, so Lenis's targetScroll stays behind: remember its target
  // while that move runs, so a second press steps on from it.
  let keyTarget: number | null = null;
  const typing = (node: EventTarget | null) =>
    node instanceof HTMLElement && (node.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(node.tagName));
  document.addEventListener('keydown', (event) => {
    if (!run.matches || menuOpen || !panels.length || event.defaultPrevented) return;
    if (event.altKey || event.ctrlKey || event.metaKey || typing(event.target)) return;
    const first = runScrollTop(panels[0]);
    if (first === null) return;
    // From where the scroll is heading, so repeated presses keep stepping.
    const heading = keyTarget !== null && lenis.isScrolling === 'smooth' ? keyTarget : lenis.targetScroll;
    const here = Math.round((heading - first) / window.innerHeight);
    const at = Math.min(panels.length - 1, Math.max(0, here));
    let next: number;
    switch (event.key) {
      case 'ArrowRight':
      case 'PageDown':
        next = at + 1;
        break;
      case 'ArrowLeft':
      case 'PageUp':
        next = at - 1;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = panels.length - 1;
        break;
      default:
        return;
    }
    // Before the run (never on this page) or past it, the key keeps its native meaning.
    if (here < 0 || here > panels.length - 1) return;
    event.preventDefault();
    const top = runScrollTop(panels[Math.min(panels.length - 1, Math.max(0, next))]);
    if (top === null) return;
    keyTarget = top;
    lenis.scrollTo(top, { onComplete: () => (keyTarget = null) });
  });

  // In-page links go through Lenis instead of jumping past it.
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link) return;

    const hash = link.getAttribute('href')!;
    const target = hash === '#' ? 0 : document.getElementById(decodeURIComponent(hash.slice(1)));
    if (target === null) return;
    event.preventDefault();

    // A number, not the element: chapters inside the desktop pin sit sideways (scroll-target.ts).
    lenis.scrollTo(target === 0 ? 0 : scrollTopFor(target));
    history.pushState(null, '', hash === '#' ? location.pathname + location.search : hash);
  });

  return lenis;
};
