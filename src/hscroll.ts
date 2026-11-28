/**
 * Desktop: the hero, the four chapters and the contact form are one horizontal run. The run
 * section is one viewport tall per panel; its track is sticky and one viewport tall; as the
 * section passes, the track moves from the hero to the form. The title columns ride the same
 * progress (title-columns.ts). The page ends on the form.
 *
 * Eased once: the progress is read every frame from Lenis's already-smoothed scroll (frame.ts),
 * and the track and the columns are written in that same frame. No second easing, so the run
 * stops exactly when the wheel stops. Sizes are measured on resize, orientation change and fonts
 * ready, never inside the loop. Without Lenis the native scroll position is read instead.
 *
 * Below 1024px, with reduced motion, or without a mouse: nothing is pinned or moved, the panels
 * stack and the page scrolls natively.
 */
import { onFrame, scrollPosition } from './frame';
import type { TitleColumns } from './title-columns';

export const RUN_QUERY = '(min-width: 1024px) and (hover: hover) and (prefers-reduced-motion: no-preference)';
const html = document.documentElement;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** The layout class goes on before the page is built, so it is built in its final shape. */
export const wantsRun = () => {
  const on = window.matchMedia(RUN_QUERY).matches;
  html.classList.toggle('run-on', on);
  return on;
};

/** Distance from the top of the document, ignoring transforms. */
const documentTop = (element: HTMLElement) => {
  let top = 0;
  for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null) top += node.offsetTop;
  return top;
};

/** Scroll position that shows a panel of the run (chapter links, /#hash arrivals), or null. */
export const runScrollTop = (target: HTMLElement): number | null => {
  if (!html.classList.contains('run-on') || !target.classList.contains('run-panel')) return null;
  const run = target.closest<HTMLElement>('.run');
  if (!run) return null;
  const index = [...run.querySelectorAll('.run-panel')].indexOf(target);
  return documentTop(run) + index * window.innerHeight;
};

let writeNow: () => void = () => {};
/** After an instant jump (a /#hash arrival): write the run where the scroll now is. */
export const snapRunToScroll = () => writeNow();

export const mountRun = (root: HTMLElement, columns?: TitleColumns) => {
  const run = root.querySelector<HTMLElement>('.run');
  const track = run?.querySelector<HTMLElement>('.run-track');
  if (!run || !track) return;
  const panels = [...track.querySelectorAll<HTMLElement>('.run-panel')];
  const steps = Math.max(1, panels.length - 1);
  const query = window.matchMedia(RUN_QUERY);

  // Measured outside the loop.
  let top = 0;
  let travel = 0;
  let lefts: number[] = [];
  let dpr = 1;
  let written = NaN;

  const measure = () => {
    if (!query.matches) return;
    top = documentTop(run);
    travel = run.offsetHeight - window.innerHeight;
    lefts = panels.map((panel) => panel.offsetLeft);
    dpr = window.devicePixelRatio || 1;
    columns?.measure();
    written = NaN;
  };

  /* At step i the track's offset is the left of panel i; between two steps it moves
     continuously from one to the next. Rounded to device pixels, so hairlines and the turned
     words stay crisp. The columns are written here too, from this same offset. */
  const write = (scroll: number) => {
    if (!query.matches || !lefts.length) return;
    const progress = travel > 0 ? clamp((scroll - top) / travel) : 0;
    if (progress === written) return;
    written = progress;
    const at = progress * steps;
    const i = Math.min(steps - 1, Math.floor(at));
    const x = Math.round((lefts[i] + (lefts[i + 1] - lefts[i]) * (at - i)) * dpr) / dpr;
    track.style.transform = `translate3d(${-x}px, 0, 0)`;
    columns?.place(x, lefts, at);
  };

  onFrame((time) => {
    write(scrollPosition());
    columns?.tick(time);
  });
  writeNow = () => {
    written = NaN;
    write(window.scrollY);
  };

  measure();
  window.addEventListener('resize', measure);
  window.addEventListener('orientationchange', measure);
  if ('fonts' in document) document.fonts.ready.then(measure);
  window.addEventListener('load', measure);

  query.addEventListener('change', () => {
    html.classList.toggle('run-on', query.matches);
    if (query.matches) {
      measure();
      writeNow();
    } else {
      track.style.transform = '';
      columns?.reset();
    }
  });
};
