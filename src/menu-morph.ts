/**
 * Desktop run: the menu is not a separate overlay sliding in, it is the four title columns
 * growing into it, and shrinking back into them on close. One continuous, physical movement.
 *
 * FLIP, with the Web Animations API: in one frame before anything is painted, the strips are
 * measured (first), the menu is laid out in its open pose (last), the title layer is hidden, and
 * every menu column is put back onto its strip with a transform and a clip-path, then played to
 * its open pose. The column is carried and uncovered, never scaled, so its hairline and edges
 * stay crisp; only its name scales, growing from the strip's size to the menu's. Only transform,
 * clip-path and opacity animate.
 *
 * The section being read leads: its column starts first, the others follow outward, 45ms apart.
 * Closing plays the exact reverse toward the strips as they stand (or, when a chapter was chosen,
 * as they stand at that chapter: the page jumps there behind the menu first). Pressing Menu or
 * Fermer mid-way turns the running animations around instead of restarting them.
 */
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';
const OPEN_MS = 900;
const CLOSE_MS = 750;
const STAGGER = 45;
const EXTRAS_IN_AT = 550;
const EXTRAS_IN_MS = 400;
const EXTRAS_OUT_MS = 200;
/** On close the columns start once the extras are mostly gone. */
const CLOSE_AFTER = 150;

type Kind = 'open' | 'close';
let running: { kind: Kind; anims: Animation[] } | null = null;
let token = 0;

const snap = (value: number) => {
  const dpr = window.devicePixelRatio || 1;
  return Math.round(value * dpr) / dpr;
};

const center = (rect: DOMRect) => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });

interface Pair {
  col: HTMLElement;
  mask: HTMLElement;
  word: HTMLElement;
  tag: HTMLElement;
  titleCol: HTMLElement;
  strip: HTMLElement;
  stripWord: HTMLElement;
  stripTag: HTMLElement;
}

const pairs = (menu: HTMLElement, layer: HTMLElement): Pair[] => {
  const titles = [...layer.querySelectorAll<HTMLElement>('.title-col')];
  return [...menu.querySelectorAll<HTMLElement>('.menu-col')].map((col, i) => ({
    col,
    mask: col.querySelector<HTMLElement>('.menu-col-mask')!,
    word: col.querySelector<HTMLElement>('.menu-col-word')!,
    tag: col.querySelector<HTMLElement>('.menu-col-tag')!,
    titleCol: titles[i],
    strip: titles[i].querySelector<HTMLElement>('.title-col-strip')!,
    stripWord: titles[i].querySelector<HTMLElement>('.title-col-word')!,
    stripTag: titles[i].querySelector<HTMLElement>('.title-col-tag')!,
  }));
};

/** The column of the section being read: the current chapter, Pourquoi in the hero, Comment at the form. */
const leadIndex = (layer: HTMLElement, count: number) => {
  const current = [...layer.querySelectorAll('.title-col')].findIndex((col) => col.classList.contains('is-current'));
  if (current >= 0) return current;
  return layer.classList.contains('at-hero') ? 0 : count - 1;
};

interface Strip {
  /** Keyframes of each part sitting on its strip; the other end is the menu's own pose. */
  col: Keyframe;
  mask: Keyframe;
  tag: Keyframe;
  /** The strip's hairline side, drawn on the column while it is a strip. */
  edge: string;
}

/** The strip pose of every column, from the strips (first) and the open menu (last), both laid out now. */
const stripPoses = (list: Pair[]): Strip[] =>
  list.map(({ col, mask, word, tag, titleCol, strip, stripWord, stripTag }) => {
    const s = strip.getBoundingClientRect();
    const c = col.getBoundingClientRect();
    const hidden = Math.max(0, c.width - s.width);
    // A right-stack strip shows its left hairline: the column is anchored and uncovered from its
    // left edge. A left-stack strip shows its right hairline: anchored at its right edge.
    const onLeft = titleCol.classList.contains('is-left');
    // Exact, not rounded: the strips already stand on device pixels (title-columns.ts), the menu
    // columns may not (a quarter of the width), so the difference lands the edge on the strip's.
    const dx = onLeft ? s.right - c.right : s.left - c.left;
    const clip = onLeft ? `inset(0px 0px 0px ${hidden}px)` : `inset(0px ${hidden}px 0px 0px)`;
    const from = center(stripWord.getBoundingClientRect());
    const to = center(mask.getBoundingClientRect());
    const scale = stripWord.getBoundingClientRect().height / word.getBoundingClientRect().height;
    const tagFrom = center(stripTag.getBoundingClientRect());
    const tagTo = center(tag.getBoundingClientRect());
    // A column that is not the open chapter's reads at 72% black: the same as opacity 0.72.
    const ink = titleCol.classList.contains('is-current') ? 1 : 0.72;
    return {
      col: { transform: `translate3d(${dx}px, 0, 0)`, clipPath: clip },
      mask: {
        transform: `translate3d(${snap(from.x - to.x - dx)}px, ${snap(from.y - to.y)}px, 0) scale(${scale})`,
        opacity: ink,
      },
      // The number is full black on the strip and in the menu alike.
      tag: { transform: `translate3d(${snap(tagFrom.x - tagTo.x - dx)}px, ${snap(tagFrom.y - tagTo.y)}px, 0)` },
      edge: onLeft ? 'inset -1px 0 0 var(--color-umber)' : 'inset 1px 0 0 var(--color-umber)',
    };
  });

const OPEN_COL: Keyframe = { transform: 'translate3d(0px, 0, 0)', clipPath: 'inset(0px 0px 0px 0px)' };
const OPEN_PART: Keyframe = { transform: 'translate3d(0px, 0px, 0) scale(1)', opacity: 1 };
const OPEN_TAG: Keyframe = { transform: 'translate3d(0px, 0px, 0)' };

const prepare = (list: Pair[], poses: Strip[]) =>
  list.forEach(({ col, mask }, i) => {
    col.style.boxShadow = poses[i].edge;
    col.style.willChange = 'transform, clip-path';
    mask.style.willChange = 'transform, opacity';
  });

const clean = (menu: HTMLElement) =>
  menu.querySelectorAll<HTMLElement>('.menu-col, .menu-col-mask').forEach((el) => {
    el.style.boxShadow = '';
    el.style.willChange = '';
    el.style.flexGrow = '';
  });

const settle = (anims: Animation[]) => Promise.all(anims.map((anim) => anim.finished)).catch(() => undefined);

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Turns the running movement around; resolves true if it reached its end without a new turn. */
const turn = async (kind: Kind, mine: number) => {
  const current = running!;
  current.kind = kind;
  current.anims.forEach((anim) => anim.reverse());
  await settle(current.anims);
  return mine === token;
};

const finishOpen = (menu: HTMLElement) => {
  running?.anims.forEach((anim) => anim.cancel());
  running = null;
  clean(menu);
  menu.classList.remove('is-morph');
};

const finishClose = (menu: HTMLElement, layer: HTMLElement) => {
  menu.hidden = true;
  menu.classList.remove('is-open', 'is-morph');
  layer.style.visibility = '';
  running?.anims.forEach((anim) => anim.cancel());
  running = null;
  clean(menu);
};

/** Grows the title columns into the menu. Resolves true once open, false if turned around. */
export const morphOpen = async (menu: HTMLElement, layer: HTMLElement): Promise<boolean> => {
  const mine = ++token;
  if (running?.kind === 'close') {
    if (!(await turn('open', mine))) return false;
    finishOpen(menu);
    return true;
  }

  const list = pairs(menu, layer);
  // First is read from the strips; last from the menu in its open pose (no transitions, no sheet,
  // names in place: .is-morph). Then the strips hide, in the same frame.
  menu.hidden = false;
  menu.classList.add('is-open', 'is-morph');
  const poses = stripPoses(list);
  layer.style.visibility = 'hidden';
  prepare(list, poses);

  const lead = leadIndex(layer, list.length);
  const anims: Animation[] = [];
  list.forEach(({ col, mask, tag }, i) => {
    const timing: KeyframeAnimationOptions = { duration: OPEN_MS, easing: EASE_OUT, delay: Math.abs(i - lead) * STAGGER, fill: 'both' };
    anims.push(col.animate([poses[i].col, OPEN_COL], timing));
    anims.push(mask.animate([poses[i].mask, OPEN_PART], timing));
    anims.push(tag.animate([poses[i].tag, OPEN_TAG], timing));
  });
  menu.querySelectorAll<HTMLElement>('.menu-extra').forEach((extra) => {
    anims.push(extra.animate([{ opacity: 0 }, { opacity: 1 }], { duration: EXTRAS_IN_MS, delay: EXTRAS_IN_AT, easing: EASE_OUT, fill: 'both' }));
  });
  running = { kind: 'open', anims };

  await settle(anims);
  if (mine !== token) return false;
  finishOpen(menu);
  return true;
};

export interface CloseOptions {
  /** Runs behind the menu before the strips are measured: the jump to a chosen chapter. */
  before?: () => void | Promise<void>;
}

/** Shrinks the menu back into the title columns. Resolves true once closed, false if turned around. */
export const morphClose = async (menu: HTMLElement, layer: HTMLElement, options: CloseOptions = {}): Promise<boolean> => {
  const mine = ++token;
  if (running?.kind === 'open') {
    if (!(await turn('close', mine))) return false;
    finishClose(menu, layer);
    return true;
  }

  const list = pairs(menu, layer);
  // Hover can no longer change a column's width mid-way: the widths are frozen as they stand.
  list.forEach(({ col }) => (col.style.flexGrow = getComputedStyle(col).flexGrow));
  menu.classList.add('is-morph');
  if (options.before) {
    await options.before();
    if (mine !== token) return false;
  }
  const poses = stripPoses(list);
  prepare(list, poses);

  const lead = leadIndex(layer, list.length);
  const far = Math.max(...list.map((_, i) => Math.abs(i - lead)));
  const anims: Animation[] = [];
  menu.querySelectorAll<HTMLElement>('.menu-extra').forEach((extra) => {
    anims.push(extra.animate([{ opacity: 1 }, { opacity: 0 }], { duration: EXTRAS_OUT_MS, easing: EASE_OUT, fill: 'both' }));
  });
  list.forEach(({ col, mask, tag }, i) => {
    const timing: KeyframeAnimationOptions = {
      duration: CLOSE_MS,
      easing: EASE_IN_OUT,
      // The far columns fold first, the section being read last.
      delay: CLOSE_AFTER + (far - Math.abs(i - lead)) * STAGGER,
      fill: 'both',
    };
    anims.push(col.animate([OPEN_COL, poses[i].col], timing));
    anims.push(mask.animate([OPEN_PART, poses[i].mask], timing));
    anims.push(tag.animate([OPEN_TAG, poses[i].tag], timing));
  });
  running = { kind: 'close', anims };

  await settle(anims);
  if (mine !== token) return false;
  finishClose(menu, layer);
  return true;
};

/** A frame, so a jump behind the menu is written (track and columns) and laid out. */
export const afterJump = nextFrame;
