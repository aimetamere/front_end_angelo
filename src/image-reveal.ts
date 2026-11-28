import { getChapters } from './chapters';

/**
 * The one hover effect on a chapter name: a photograph of that chapter follows the mouse. One
 * image on the page, shared by the hero's title columns, the menu and the phone/tablet list, so
 * a chapter shows the same photo everywhere and moving from one name to the next swaps it
 * without a blink.
 *
 * It trails the pointer on a light, slightly bouncy spring (stiffness 150, damping 15, mass 0.1),
 * one per axis, stepped in a rAF loop that stops once both axes are at rest. Only transform and
 * opacity change.
 *
 * Mouse only: with touch, a coarse pointer or reduced motion it never shows.
 */
export const FOLLOW_QUERY = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

const STIFFNESS = 150;
const DAMPING = 15;
const MASS = 0.1;
/** The spring is stiff for its mass: no step longer than this (seconds). */
const SUB_STEP = 0.004;
/** A frame after a long pause counts as this long at most (seconds). */
const MAX_DT = 1 / 30;
const REST = 0.1;

interface Axis {
  x: number;
  v: number;
}

const step = (s: Axis, target: number, dt: number) => {
  const force = -STIFFNESS * (s.x - target) - DAMPING * s.v;
  s.v += (force / MASS) * dt;
  s.x += s.v * dt;
};

export interface ImageReveal {
  /** Shows chapter `index`'s photo while a mouse is over `item` and `enabled()` says yes. */
  attach: (item: HTMLElement, index: number, enabled?: () => boolean) => void;
  /** Fades it out now; it stays out until the mouse moves again. */
  hide: () => void;
}

let instance: ImageReveal | null = null;

/** The page's one reveal, made on first use. */
export const mountImageReveal = (): ImageReveal => {
  if (instance) return instance;

  const photos = getChapters().map(({ reveal }) => reveal);
  const image = document.createElement('img');
  image.className = 'image-reveal';
  image.alt = '';
  image.decoding = 'async';
  image.setAttribute('aria-hidden', 'true');
  document.body.append(image);

  const follow = window.matchMedia(FOLLOW_QUERY);
  let width = 0;
  let height = 0;
  const measure = () => {
    width = image.offsetWidth;
    height = image.offsetHeight;
  };
  measure();
  window.addEventListener('resize', measure);

  const sx: Axis = { x: 0, v: 0 };
  const sy: Axis = { x: 0, v: 0 };
  let targetX = 0;
  let targetY = 0;
  let frame = 0;
  let last = 0;
  let shown = false;
  let shownIndex = -1;
  // After hide(): no showing again until the pointer has moved from here.
  let heldAt: { x: number; y: number } | null = null;

  const write = () => {
    image.style.transform = `translate3d(${sx.x - width / 2}px, ${sy.x - height / 2}px, 0)`;
  };

  const loop = (time: number) => {
    let dt = Math.min(MAX_DT, last ? (time - last) / 1000 : 1 / 60);
    last = time;
    while (dt > 0) {
      const h = Math.min(SUB_STEP, dt);
      step(sx, targetX, h);
      step(sy, targetY, h);
      dt -= h;
    }
    write();
    const resting = (s: Axis, t: number) => Math.abs(s.x - t) < REST && Math.abs(s.v) < REST;
    if (resting(sx, targetX) && resting(sy, targetY)) {
      sx.x = targetX;
      sy.x = targetY;
      sx.v = sy.v = 0;
      write();
      frame = 0;
      last = 0;
      return;
    }
    frame = requestAnimationFrame(loop);
  };

  const aim = (x: number, y: number) => {
    targetX = x;
    targetY = y;
    if (!frame) frame = requestAnimationFrame(loop);
  };

  const show = (index: number, item: HTMLElement, event: PointerEvent) => {
    if (index !== shownIndex) {
      const { src, alt } = photos[index];
      if (image.getAttribute('src') !== src) image.src = src;
      image.alt = alt;
      shownIndex = index;
      // The chapter's brand colour, as a thin inner edge: its only use on hover.
      image.style.setProperty('--reveal-edge', getComputedStyle(item).getPropertyValue('--chapter-hover').trim() || 'transparent');
    }
    if (!shown) {
      // From hidden: placed at the pointer as is, then springing from there.
      sx.x = targetX = event.clientX;
      sy.x = targetY = event.clientY;
      sx.v = sy.v = 0;
      write();
      shown = true;
      image.classList.add('is-visible');
    }
    aim(event.clientX, event.clientY);
  };

  const hide = () => {
    if (!shown) return;
    shown = false;
    image.classList.remove('is-visible');
  };

  const attach: ImageReveal['attach'] = (item, index, enabled = () => true) => {
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !follow.matches) return;
      if (heldAt) {
        if (event.type !== 'pointermove' || (event.clientX === heldAt.x && event.clientY === heldAt.y)) return;
        heldAt = null;
      }
      if (!enabled()) {
        hide();
        return;
      }
      show(index, item, event);
    };
    item.addEventListener('pointerenter', onPointer);
    item.addEventListener('pointermove', onPointer);
    item.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse') hide();
    });
  };

  // Held until the mouse moves (the run moved under a still pointer, the menu began to close).
  let pointer = { x: NaN, y: NaN };
  window.addEventListener('pointermove', (event) => (pointer = { x: event.clientX, y: event.clientY }), { passive: true });
  const hold = () => {
    heldAt = { ...pointer };
    hide();
  };

  // Warm the cache once the page has loaded, so the swaps are instant.
  let warmed = false;
  const warm = () => {
    if (warmed || !follow.matches) return;
    warmed = true;
    const go = () => photos.forEach(({ src }) => (new Image().src = src));
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(go, { timeout: 3000 });
    else setTimeout(go, 1500);
  };
  if (document.readyState === 'complete') warm();
  else window.addEventListener('load', warm, { once: true });
  follow.addEventListener('change', () => {
    if (follow.matches) warm();
    else hide();
  });

  instance = { attach, hide: hold };
  return instance;
};
