import { loadContent, setContent } from './api';
import { mountFooter } from './footer';
import { mountHeader } from './header';
import { setLang, storedLang, storeLang, tr } from './i18n';
import { askLanguage, isQuickVisit, labelLoader, mountLoader, runGate } from './loader';

interface BootOptions {
  /** Insert the page's <main> into #app (and wire it). Runs once the language is known. */
  build: (app: HTMLElement) => void;
  /** Runs while the page is still hidden, right before the reveal. */
  beforeReveal?: () => void | Promise<void>;
  /** The footer after <main>. The homepage passes false: it ends on the form, which carries it. */
  footer?: boolean;
}

/**
 * Shared start-up for every page: loader, first-visit language question, page build in that
 * language, header and footer (unless the page carries its own), then the gate (fonts and the
 * eager images ready) and the reveal. Resolves once the overlay has gone and scrolling is free.
 */
export const bootPage = async (app: HTMLElement, { build, beforeReveal, footer = true }: BootOptions) => {
  // Asked for right away, so it loads while the loader plays and the visitor picks a language.
  const content = loadContent();
  // Language already known and a page of the site already shown in this tab (a move to the team
  // page and back, a language switch): no loader, only the short reveal.
  let lang = storedLang();
  const quick = Boolean(lang) && isQuickVisit();
  mountLoader(app, quick);

  // First visit: ask. Returning visitors get the language they chose before.
  if (!lang) {
    lang = await askLanguage(app);
    storeLang(lang);
  }
  setLang(lang);
  labelLoader(app, tr('Chargement de la page', 'Loading the page'));

  setContent(await content);

  build(app);
  mountHeader(app);
  if (footer) mountFooter(app);

  // The overlay stays the first child of #app, covering the header too.
  const overlay = app.querySelector('.page-loader');
  if (overlay) app.prepend(overlay);

  await runGate(app, beforeReveal, quick);
};
