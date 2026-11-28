import { escapeHtml } from './api';
import { tr } from './i18n';
import { onTeamPage } from './links';
import { getPhotos, webSrc } from './photos';

export interface Chapter {
  /** Two digits: 01 … 04. */
  num: string;
  /** Element id on the homepage. */
  id: string;
  /** With its question mark (a space before it in French). */
  label: string;
  /** The photo that follows the mouse over this chapter's name (image-reveal.ts), the same in the
   *  hero's columns, the menu and the list. Four different photos, none of them the hero's. */
  reveal: { src: string; alt: string };
}

/** A photo's 800px web copy and its alt text, from the site's photo list. */
const reveal = (file: string) => {
  const photo = getPhotos().find(({ src }) => src === `/photos/${file}`)!;
  return { src: escapeHtml(webSrc(photo.src, 800)), alt: photo.alt };
};

/** The homepage's four story chapters, shared by the chapter list, the menu and the desktop columns. */
export const getChapters = (): Chapter[] => [
  { num: '01', id: 'pourquoi', label: tr('Pourquoi ?', 'Why?'), reveal: reveal('_DSC3030.jpg') },
  { num: '02', id: 'qui', label: tr('Qui ?', 'Who?'), reveal: reveal('_DSC2664.jpg') },
  { num: '03', id: 'quoi', label: tr('Quoi ?', 'What?'), reveal: reveal('_DSC2813.jpg') },
  { num: '04', id: 'comment', label: tr('Comment ?', 'How?'), reveal: reveal('_DSC2973.jpg') },
];

/** In-page hash on the homepage; a real URL from the team page. */
export const chapterHref = (id: string) => (onTeamPage() ? `/#${id}` : `#${id}`);
