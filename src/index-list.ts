import { chapterHref, getChapters } from './chapters';
import { tr } from './i18n';
import { webSrc } from './photos';

/**
 * The four chapters as a list under the name in the hero (below 1024px; on desktop each chapter
 * carries its own name on its spine). With a fine pointer, one preview image on the page follows
 * the pointer and shows the row's photograph.
 * On touch, and with reduced motion, no picture follows.
 */
const getRows = () => {
  const photos = [
    { src: '/photos/_DSC2660.jpg', alt: tr('Plateau de verrines de tartare garnies de fleurs comestibles, dressé par À Table', 'Tray of tartare verrines garnished with edible flowers, served by À Table') },
    { src: '/photos/_DSC3030.jpg', alt: tr('Présentoir de petits fours lors d’une réception, invités en arrière-plan', 'Petits fours stand at a reception, guests in the background') },
    { src: '/photos/_DSC2813.jpg', alt: tr('Assiette ronde de légumes farcis disposés en couronne sur un lit de salade', 'Round plate of stuffed vegetables arranged in a ring on a bed of salad') },
    { src: '/photos/_DSC2908.jpg', alt: tr('Plateau rond de petits fours sur porcelaine bleue et blanche', 'Round platter of petits fours on blue-and-white china') },
  ];
  // The web copy of each photograph (the originals are 30+ megapixels).
  return getChapters().map((chapter, i) => ({ ...chapter, src: webSrc(photos[i].src, 1200), alt: photos[i].alt }));
};

/** The four chapters as a list under the name in the hero (below 1024px). */
export const renderIndex = () => `
  <nav class="index index--hero" aria-label="${tr('Chapitres', 'Chapters')}">
    <ul class="index-list">
      ${getRows()
        .map(
          ({ id, num, label, src, alt }, i) => `
        <li>
          <a class="index-row${i === 1 || i === 2 ? ' index-row--italic' : ''}" href="${chapterHref(id)}" data-index-row="${id}" data-src="${src}" data-alt="${alt}">
            <span class="index-label">${label}</span>
            <span class="index-tag">${num}<span class="index-square" aria-hidden="true"></span></span>
          </a>
        </li>`,
        )
        .join('')}
    </ul>
  </nav>
`;

const FOLLOW_QUERY = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

export const mountIndex = (root: HTMLElement) => {
  const rows = [...root.querySelectorAll<HTMLAnchorElement>('.index-row')];
  if (!rows.length) return;

  // The one preview image on the page, fixed so it can leave the list.
  const preview = document.createElement('img');
  preview.className = 'index-preview';
  preview.alt = '';
  preview.width = 300;
  preview.height = 220;
  preview.decoding = 'async';
  preview.setAttribute('aria-hidden', 'true');
  root.append(preview);

  const follow = window.matchMedia(FOLLOW_QUERY);

  let x = 0;
  let y = 0;
  let targetX = 0;
  let targetY = 0;
  let frame = 0;
  let placed = false;

  // A short lerp each animation frame: the picture eases toward the pointer, like a light spring.
  const tick = () => {
    x += (targetX - x) * 0.2;
    y += (targetY - y) * 0.2;
    preview.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    frame = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.3 ? requestAnimationFrame(tick) : 0;
  };

  const aim = (event: PointerEvent) => {
    targetX = event.clientX;
    targetY = event.clientY;
    // The first position is taken as is; from then on the picture eases.
    if (!placed) {
      x = targetX;
      y = targetY;
      placed = true;
    }
    if (!frame) frame = requestAnimationFrame(tick);
  };

  rows.forEach((row) => {
    row.addEventListener('pointerenter', (event) => {
      if (!follow.matches || event.pointerType !== 'mouse') return;
      if (preview.getAttribute('src') !== row.dataset.src) preview.src = row.dataset.src!;
      preview.alt = row.dataset.alt ?? '';
      preview.classList.add('is-visible');
      aim(event);
    });
    row.addEventListener('pointermove', (event) => {
      if (!follow.matches || event.pointerType !== 'mouse') return;
      aim(event);
    });
  });

  root.querySelectorAll<HTMLElement>('.index-list').forEach((list) => {
    list.addEventListener('pointerleave', () => {
      preview.classList.remove('is-visible');
      placed = false;
    });
  });

  // Warm the cache so the first hover shows a picture at once.
  if (follow.matches) window.setTimeout(() => getRows().forEach(({ src }) => (new Image().src = src)), 1500);
};
