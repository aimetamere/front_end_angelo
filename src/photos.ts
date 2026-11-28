import { escapeHtml, getContent, type ImageValue } from './api';
import { tr } from './i18n';

export interface Photo {
  src: string;
  width: number;
  height: number;
  alt: string;
}

// Lightroom exports in public/photos (intrinsic sizes keep layout stable). A function so the
// alt text is picked in the visitor's language at render time.
export const getPhotos = (): Photo[] => [
  { src: '/photos/_DSC2660.jpg', width: 4672, height: 3115, alt: tr('Plateau de verrines de tartare garnies de fleurs comestibles, dressé par À Table', 'Tray of tartare verrines garnished with edible flowers, served by À Table') },
  { src: '/photos/_DSC2664.jpg', width: 4672, height: 7008, alt: tr('Main du chef déposant une garniture sur un plateau de bouchées de tartare', 'The chef’s hand placing a garnish on a tray of tartare bites') },
  { src: '/photos/_DSC2693.jpg', width: 7008, height: 4672, alt: tr('Rangées de mini-sandwichs garnis, alignés sur la table d’À Table', 'Rows of filled mini sandwiches lined up on À Table’s table') },
  { src: '/photos/_DSC2761.jpg', width: 7008, height: 4672, alt: tr('Mini-sandwichs et petits feuilletés dorés disposés en rangs serrés', 'Mini sandwiches and golden puff pastries laid out in tight rows') },
  { src: '/photos/_DSC2813.jpg', width: 6520, height: 4347, alt: tr('Assiette ronde de légumes farcis disposés en couronne sur un lit de salade', 'Round plate of stuffed vegetables arranged in a ring on a bed of salad') },
  { src: '/photos/_DSC2816.jpg', width: 6588, height: 4392, alt: tr('Plat rond en porcelaine bleue et blanche garni de mini-pains et de bouchées salées', 'Round blue-and-white china platter of mini rolls and savoury bites') },
  { src: '/photos/_DSC2908.jpg', width: 4672, height: 4672, alt: tr('Plateau rond de petits fours sur porcelaine bleue et blanche', 'Round platter of petits fours on blue-and-white china') },
  { src: '/photos/_DSC2912.jpg', width: 6240, height: 4160, alt: tr('Petits fours disposés en couronne sur un plat en porcelaine bleue et blanche', 'Petits fours arranged in a ring on a blue-and-white china platter') },
  { src: '/photos/_DSC2940.jpg', width: 6595, height: 4397, alt: tr('Plateau de petits fours alignés sur une nappe blanche : choux, tartelettes et bouchées aux framboises', 'Tray of petits fours lined up on a white cloth: choux, tartlets and raspberry bites') },
  { src: '/photos/_DSC2973.jpg', width: 6548, height: 4365, alt: tr('Rangées de choux dorés au craquelin', 'Rows of golden craquelin choux') },
  { src: '/photos/_DSC2980.jpg', width: 6862, height: 4575, alt: tr('Bouchées au chocolat surmontées d’une noisette, alignées en rangs', 'Chocolate bites topped with a hazelnut, lined up in rows') },
  { src: '/photos/_DSC2986.jpg', width: 7008, height: 4672, alt: tr('Carrés aux framboises et à la meringue, vus du dessus', 'Raspberry and meringue squares, seen from above') },
  { src: '/photos/_DSC2990.jpg', width: 6618, height: 4412, alt: tr('Tartelettes au chocolat parsemées d’éclats de meringue', 'Chocolate tartlets scattered with meringue shards') },
  { src: '/photos/_DSC3030.jpg', width: 4672, height: 7008, alt: tr('Présentoir de petits fours lors d’une réception, invités en arrière-plan', 'Petits fours stand at a reception, guests in the background') },
  { src: '/photos/_DSC3034.jpg', width: 7008, height: 4672, alt: tr('Plateaux de petits fours posés sur une table, vus du dessus', 'Trays of petits fours on a table, seen from above') },
];

// Web copies made by scripts/make-web-photos.sh (long edge 1200 / 2400px). The originals in
// public/photos/ are 30+ megapixels; decoding those while scrolling stalls frames for seconds.
const WEB_SIZES = [1200, 2400];
export const webSrc = (src: string, longEdge: number) =>
  src.replace('/photos/', '/photos/web/').replace(/\.jpg$/, `-${longEdge}.jpg`);

export interface ImgOptions {
  /** CSS width of the slot, for the browser to pick a file. */
  sizes: string;
  /** Fetch first: the first photos the visitor meets. */
  priority?: boolean;
  /** Further down the visit: loaded lazily, decoded ahead when the panel before it is in view. */
  lazy?: boolean;
}

// Every photo loads up front: the page loader holds until all of them are decoded (loader.ts),
// so nothing pops in or decodes mid-scroll.
export const img = ({ src, width, height, alt }: Photo, { sizes, priority = false, lazy = false }: ImgOptions) => {
  const srcset = WEB_SIZES.map(
    (edge) => `${webSrc(src, edge)} ${Math.round((width * edge) / Math.max(width, height))}w`,
  ).join(', ');
  return `<img src="${webSrc(src, 1200)}" srcset="${srcset}" sizes="${sizes}" width="${width}" height="${height}" alt="${alt}" decoding="async" loading="${lazy ? 'lazy' : 'eager'}"${priority ? ' fetchpriority="high"' : ''} />`;
};

// A photo from the API: its own url and variants instead of the site's web copies.
export const apiImg = (image: ImageValue, alt: string, { sizes, priority = false, lazy = false }: ImgOptions) => {
  const srcset = (image.variants ?? []).map((v) => `${escapeHtml(v.url)} ${v.width}w`).join(', ');
  const size = image.width && image.height ? ` width="${image.width}" height="${image.height}"` : '';
  return `<img src="${escapeHtml(image.url)}"${srcset ? ` srcset="${srcset}" sizes="${sizes}"` : ''}${size} alt="${escapeHtml(alt)}" decoding="async" loading="${lazy ? 'lazy' : 'eager'}"${priority ? ' fetchpriority="high"' : ''} />`;
};

export const apiAlt = (alt?: { fr?: string; en?: string }) => tr(alt?.fr ?? '', alt?.en || alt?.fr || '');

/** The API hero, when it has a photo. */
export const apiHero = () => {
  const hero = getContent()?.settings?.hero;
  return hero?.photo?.url ? { photo: hero.photo, alt: apiAlt(hero.alt) } : null;
};

/** API gallery items that have an image. */
export const apiGallery = () => getContent()?.collections?.gallery?.filter((item) => item.image?.url) ?? [];

/** Built-in gallery fallback, per column (indexes into getPhotos()). */
export const GALLERY_FALLBACK = { left: [1, 3, 4, 8, 11], middle: [12, 0, 5], right: [2, 9, 6, 10, 13] } as const;
