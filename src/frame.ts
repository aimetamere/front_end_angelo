/**
 * The one animation-frame loop of the page. Every scroll-linked motion is written here, in the
 * same frame: first the scroller steps (Lenis, smooth-scroll.ts), then everything that follows
 * the scroll (the desktop run and its title columns, hscroll.ts) reads the scroll position that
 * scroller has just produced. So the page, the run and the columns move as one body, eased once.
 *
 * Without Lenis (reduced motion) the position is the native window.scrollY.
 */
type Step = (time: number) => void;

let scroller: Step | null = null;
let readScroll = () => window.scrollY;
const followers = new Set<Step>();
let running = false;

const loop = (time: number) => {
  scroller?.(time);
  followers.forEach((step) => step(time));
  requestAnimationFrame(loop);
};

const start = () => {
  if (running) return;
  running = true;
  requestAnimationFrame(loop);
};

/** The smooth scroller steps first in each frame and becomes the source of the scroll position. */
export const setScroller = (step: Step, position: () => number) => {
  scroller = step;
  readScroll = position;
  start();
};

/** The scroll position for this frame: Lenis's own smoothed value when it runs. */
export const scrollPosition = () => readScroll();

/** Runs every frame, after the scroller. */
export const onFrame = (step: Step) => {
  followers.add(step);
  start();
};
