import { chapterHref, getChapters } from './chapters';
import { tr } from './i18n';
import { mountImageReveal } from './image-reveal';

/**
 * Desktop run: the four chapter title columns, once, in one fixed layer above the run.
 *
 * Column i belongs to the left edge of its own panel (Pourquoi ? to #pourquoi, and so on). Its x
 * is that edge's on-screen x (the panel's offsetLeft plus the track offset hscroll.ts has just
 * written, in the same frame), clamped between two stops:
 *   left stop:  (i − 1) × column, right after the titles of the chapters already passed
 *   right stop: layer width − (5 − i) × column, its place in the stack of coming chapters
 * So it waits still in the right stack, leaves it the instant its chapter's edge reaches it, rides
 * that edge at the front of the page, and locks at its left stop as the chapter opens, staying
 * still while the chapter is read and the next one arrives. Reaching a stop is a clamp, not an
 * animation: it stops in that frame. A parked column's style is not written again.
 *
 * Hover, in the hero only, with a mouse, once the run has rested ~120ms: the chapter's photo
 * follows the pointer (image-reveal.ts). It fades out the moment the run moves (the columns slide
 * under a still mouse) and comes back only when the mouse moves. In the chapters a column has no
 * hover effect.
 *
 * It is shown only with html.run-on (CSS); below 1024px and with reduced motion each chapter
 * opens with its name as a horizontal heading instead.
 */
export interface TitleColumns {
  /** Writes the columns for this frame: the track's offset (px) and the panels' lefts (px),
   *  panel 0 being the hero and panel i chapter i. */
  place: (trackX: number, lefts: readonly number[], at: number) => void;
  /** Every frame: tells the columns whether the run is still or moving (the reveal waits for rest). */
  tick: (time: number) => void;
  /** Sizes, read on resize, fonts ready and when the run turns on; never in the frame loop. */
  measure: () => void;
  reset: () => void;
}

/** A column's width in rem; style.css --col must say the same. */
const COL_REM = 4.5;
/** The run has rested this long before a hover may show the reveal. */
const REST_MS = 120;

export const mountTitleColumns = (): TitleColumns => {
  const chapters = getChapters();
  const layer = document.createElement('nav');
  layer.className = 'title-cols';
  layer.setAttribute('aria-label', tr('Chapitres', 'Chapters'));
  layer.innerHTML = chapters
    .map(
      ({ id, num, label }, i) => `
    <a class="title-col${id === 'qui' || id === 'quoi' ? ' title-col--italic' : ''}" href="${chapterHref(id)}" style="--i: ${i}">
      <span class="title-col-strip">
        <span class="title-col-word">${label}</span>
        <span class="title-col-tag">${num}<span class="index-square" aria-hidden="true"></span></span>
      </span>
    </a>`,
    )
    .join('');
  // On <body>, outside <main>: a fixed layer never inherits a transform from the page.
  document.body.append(layer);
  const columns = [...layer.querySelectorAll<HTMLElement>('.title-col')];

  // Measured outside the frame loop.
  let unit = 0;
  let width = 0;
  let dpr = 1;
  const snap = (x: number) => Math.round(x * dpr) / dpr;

  // Last written state, per column: nothing is written twice.
  const lastX = columns.map(() => NaN);
  const onLeft = columns.map(() => false);
  let current = -1;

  // Rest.
  let lastTrackX = NaN;
  let lastMove = 0;
  let still = false;
  const reveal = mountImageReveal();

  const measure = () => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    unit = COL_REM * rem;
    width = layer.clientWidth;
    dpr = window.devicePixelRatio || 1;
    lastX.fill(NaN);
  };

  const setStill = (value: boolean) => {
    if (value === still) return;
    still = value;
    layer.classList.toggle('is-still', still);
    // A photo must not hang over the wrong name while the columns slide.
    if (!still) reveal.hide();
  };

  const place = (trackX: number, lefts: readonly number[], at: number) => {
    if (!unit) measure();
    if (trackX !== lastTrackX) {
      lastTrackX = trackX;
      lastMove = performance.now();
      setStill(false);
    }
    columns.forEach((column, index) => {
      const i = index + 1;
      const rightSlot = width - (5 - i) * unit;
      const leftSlot = (i - 1) * unit;
      // The left edge of this column's own panel, on screen.
      const edge = lefts[i] - trackX;
      const x = snap(Math.min(rightSlot, Math.max(leftSlot, edge)));
      const isLeft = x - leftSlot < rightSlot - x;
      if (isLeft !== onLeft[index]) {
        onLeft[index] = isLeft;
        column.classList.toggle('is-left', isLeft);
        lastX[index] = NaN;
      }
      if (x === lastX[index]) return;
      lastX[index] = x;
      column.style.transform = `translate3d(${x}px, 0, 0)`;
    });
    const nowCurrent = Math.round(at);
    if (nowCurrent !== current) {
      current = nowCurrent;
      // The reveal shows only in the hero.
      layer.classList.toggle('at-hero', current === 0);
      columns.forEach((column, index) => {
        const isCurrent = current === index + 1;
        column.classList.toggle('is-current', isCurrent);
        if (isCurrent) column.setAttribute('aria-current', 'true');
        else column.removeAttribute('aria-current');
      });
    }
  };

  const tick = (time: number) => {
    if (!still && lastMove && time - lastMove >= REST_MS) setStill(true);
  };

  // The chapter's photo follows the mouse: in the hero, with the run at rest.
  columns.forEach((column, index) => reveal.attach(column, index, () => still && current === 0));

  const reset = () => {
    current = -1;
    lastTrackX = NaN;
    lastX.fill(NaN);
    onLeft.fill(false);
    columns.forEach((column) => {
      column.style.transform = '';
      column.classList.remove('is-left', 'is-current');
      layer.classList.remove('at-hero');
      column.removeAttribute('aria-current');
    });
  };

  return { place, tick, measure, reset };
};
