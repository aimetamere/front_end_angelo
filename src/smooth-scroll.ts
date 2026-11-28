import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { setScroller } from './frame';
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
 */
export const initSmoothScroll = (): Lenis | null => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;

  const lenis = new Lenis({
    lerp: 0.1,
    smoothWheel: true,
    syncTouch: false,
  });

  // Lenis steps first in the page's one frame loop; the desktop run reads its smoothed position
  // in the same frame (frame.ts), so the wheel is eased once, here.
  setScroller((time) => lenis.raf(time), () => lenis.animatedScroll);

  // The menu overlay holds the page still while it is open (header.ts).
  document.addEventListener('menu:toggle', (event) => {
    if ((event as CustomEvent<boolean>).detail) lenis.stop();
    else lenis.start();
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
