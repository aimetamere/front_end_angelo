import { escapeHtml } from './api';
import { tr } from './i18n';
import { onTeamPage } from './links';
import { apiHero, getPhotos, webSrc } from './photos';

export interface Chapter {
  /** Two digits: 01 … 04. */
  num: string;
  /** Element id on the homepage. */
  id: string;
  /** With its question mark (a space before it in French). */
  label: string;
  /** The chapter's frame photograph, for the menu thumbnail. Already escaped. */
  thumb: string;
  /** The chapter's one sentence (the desktop columns' sneak look). */
  line: string;
}

/** The homepage's four story chapters, shared by the chapter list, the menu and the desktop columns. */
export const getChapters = (): Chapter[] => {
  const p = getPhotos();
  const hero = apiHero();
  return [
    {
      num: '01',
      id: 'pourquoi',
      label: tr('Pourquoi ?', 'Why?'),
      thumb: hero ? escapeHtml(hero.photo.url) : webSrc(p[14].src, 1200),
      line: tr('L’idée commence à table.', 'The idea starts at the table.'),
    },
    {
      num: '02',
      id: 'qui',
      label: tr('Qui ?', 'Who?'),
      thumb: webSrc(p[0].src, 1200),
      line: tr('On s’assoit, on écoute, on fait naître le repas.', 'We sit down, we listen, we bring the meal to life.'),
    },
    {
      num: '03',
      id: 'quoi',
      label: tr('Quoi ?', 'What?'),
      thumb: webSrc(p[5].src, 1200),
      line: tr('Du premier geste jusqu’à l’assiette.', 'From the first gesture to the plate.'),
    },
    {
      num: '04',
      id: 'comment',
      label: tr('Comment ?', 'How?'),
      thumb: webSrc(p[6].src, 1200),
      line: tr('Rêver grand. Travailler juste. Recevoir vraiment.', 'Dream big. Work with care. Host with heart.'),
    },
  ];
};

/** In-page hash on the homepage; a real URL from the team page. */
export const chapterHref = (id: string) => (onTeamPage() ? `/#${id}` : `#${id}`);
