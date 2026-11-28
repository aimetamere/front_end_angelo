import { runScrollTop } from './hscroll';

/** Where the page must scroll to bring an element to the top (minus its scroll-margin-top). */
export const scrollTopFor = (target: HTMLElement) => {
  // A panel of the desktop run, or anything inside one (a form field), sits at that panel's
  // step of the run's vertical travel.
  const inRun = runScrollTop(target.closest<HTMLElement>('.run-panel') ?? target);
  if (inRun != null) return inRun;
  // offsetTop ignores the rise-in transforms of the reveals.
  let top = 0;
  for (let node: HTMLElement | null = target; node; node = node.offsetParent as HTMLElement | null) {
    top += node.offsetTop;
  }
  const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  return Math.max(0, top - margin);
};
