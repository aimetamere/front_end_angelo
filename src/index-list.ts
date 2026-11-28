import { chapterHref, getChapters } from './chapters';
import { tr } from './i18n';
import { mountImageReveal } from './image-reveal';

/**
 * The four chapters as a list under the name in the hero (below 1024px; on desktop each chapter
 * carries its own name on its spine). With a mouse, the chapter's photo follows the pointer: the
 * page's one reveal (image-reveal.ts), the same photo as in the menu and the desktop columns.
 * On touch, and with reduced motion, no picture follows.
 */
/** The four chapters as a list under the name in the hero (below 1024px). */
export const renderIndex = () => `
  <nav class="index index--hero" aria-label="${tr('Chapitres', 'Chapters')}">
    <ul class="index-list">
      ${getChapters()
        .map(
          ({ id, num, label }, i) => `
        <li>
          <a class="index-row${i === 1 || i === 2 ? ' index-row--italic' : ''}" href="${chapterHref(id)}" data-index-row="${id}">
            <span class="index-label">${label}</span>
            <span class="index-tag">${num}<span class="index-square" aria-hidden="true"></span></span>
          </a>
        </li>`,
        )
        .join('')}
    </ul>
  </nav>
`;

export const mountIndex = (root: HTMLElement) => {
  const rows = [...root.querySelectorAll<HTMLAnchorElement>('.index-row')];
  if (!rows.length) return;
  const reveal = mountImageReveal();
  rows.forEach((row, index) => reveal.attach(row, index));
};
