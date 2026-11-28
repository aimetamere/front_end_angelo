import './style.css';
import { bootPage } from './boot';
import { snapRunToScroll, wantsRun } from './hscroll';
import { scrollTopFor } from './scroll-target';
import { initSmoothScroll } from './smooth-scroll';
import { renderStory, mountStory } from './story';

// Arriving from another page at /#contact (or a chapter): the page is built after load, so the
// browser's own hash jump happened on an empty document. Jump to the target before the reveal.
const jumpToHash = () => {
  const id = decodeURIComponent(window.location.hash.slice(1));
  const target = id ? document.getElementById(id) : null;
  if (!target) return;
  window.scrollTo({ top: scrollTopFor(target), behavior: 'instant' });
  snapRunToScroll();
};

const app = document.querySelector<HTMLDivElement>('#app');
if (app) {
  wantsRun();
  bootPage(app, {
    build: (root) => {
      root.insertAdjacentHTML('beforeend', `<main>${renderStory()}</main>`);
      mountStory(root);
    },
    beforeReveal: jumpToHash,
    // The page ends on the contact form, which carries the footer (story.ts).
    footer: false,
  }).then(() => {
    initSmoothScroll();
  });
}
