import { renderLangToggle, renderWordmark } from './header';
import { tr } from './i18n';
import { getLinks, renderLink } from './links';

/**
 * The footer: wordmark, the links, the language switch, the legal lines and the copyright.
 * The team page mounts it after its <main>; the homepage ends on the contact form and carries it
 * as a compact strip at the bottom of that panel (story.ts, `contact-footer`).
 */
export const renderFooter = (className = 'site-footer') => `
  <footer class="${className}">
    <div class="site-footer-inner">
      ${renderWordmark('site-footer-logo')}
      <nav aria-label="${tr('Liens du pied de page', 'Footer links')}">
        <ul class="site-footer-links">
          ${getLinks()
            .map((link) => `<li>${renderLink(link)}</li>`)
            .join('')}
        </ul>
      </nav>
      ${renderLangToggle()}
    </div>
    <div class="site-footer-base">
      <ul class="site-footer-legal" aria-label="${tr('Informations légales', 'Legal information')}">
        <li>${tr('Mentions légales', 'Legal notice')} <span class="site-footer-legal-status">(${tr('en construction', 'under construction')})</span></li>
        <li>${tr('Protection des données (nLPD)', 'Data protection (Swiss FADP)')} <span class="site-footer-legal-status">(${tr('en construction', 'under construction')})</span></li>
      </ul>
      <p class="site-footer-copy">© ${new Date().getFullYear()} À Table — By Angelo</p>
    </div>
  </footer>
`;

/** The link to the page you are on stays put. */
export const holdCurrentLinks = (root: ParentNode) => {
  root.querySelectorAll<HTMLAnchorElement>('footer a[aria-current="page"]').forEach((link) => {
    link.addEventListener('click', (event) => event.preventDefault());
  });
};

export const mountFooter = (root: HTMLElement) => {
  root.insertAdjacentHTML('beforeend', renderFooter());
  holdCurrentLinks(root);
};
