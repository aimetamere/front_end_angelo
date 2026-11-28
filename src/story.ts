import { hasApi, submitForm } from './api';
import { type Chapter, getChapters } from './chapters';
import { holdCurrentLinks, renderFooter } from './footer';
import { mountRun, RUN_QUERY, snapRunToScroll } from './hscroll';
import { mountTitleColumns } from './title-columns';
import { lang, tr } from './i18n';
import { mountIndex, renderIndex } from './index-list';
import { scrollTopFor } from './scroll-target';
import { apiAlt, apiGallery, apiHero, apiImg, GALLERY_FALLBACK, getPhotos, img, type Photo } from './photos';

/** A chapter's opening line in the text: number, a brass rule, the label. */
const chapterHead = (label: string, num?: string) => `
  <h2 class="chapter-head">
    ${num ? `<span class="chapter-num">${num}</span><span class="chapter-rule" aria-hidden="true"></span>` : ''}
    <span class="chapter-label">${label}</span>
  </h2>
`;

// The caption is the photo's own alt, so it is hidden from screen readers (they read the alt).
const smallPlate = (photo: Photo) => `
  <figure class="plate plate--small" data-reveal="photo">
    ${img(photo, { sizes: '(min-width: 1024px) 22vw, 62vw', lazy: true })}
    <figcaption aria-hidden="true">${photo.alt}</figcaption>
  </figure>
`;

/**
 * A chapter's name as the horizontal heading opening its section (phones, tablets, reduced
 * motion). On the desktop run it is hidden: the fixed title columns carry the names there.
 */
const spine = ({ id, num, label }: Chapter) => `
  <a class="chapter-spine${id === 'qui' || id === 'quoi' ? ' chapter-spine--italic' : ''}" href="#${id}">
    <span class="chapter-spine-word">${label}</span>
    <span class="chapter-spine-tag">${num}<span class="index-square" aria-hidden="true"></span></span>
  </a>
`;

const line = (text: string) => `<p class="chapter-line" data-reveal="title">${text}</p>`;

/**
 * Menu and Contact, at the top of every section (the page has no other header). It belongs to its
 * section, not to the window: on the desktop run it slides in and out with its panel, below 1024px
 * it scrolls away with its section. On the form, Contact is the current page.
 */
const sectionTop = (current = false) => `
  <nav class="frame-top section-top" aria-label="${tr('Navigation de la section', 'Section navigation')}">
    <button class="frame-menu label-link" type="button" data-menu-open aria-controls="site-menu" aria-expanded="false">Menu</button>
    <a class="frame-contact label-link" href="#contact"${current ? ' aria-current="page"' : ''}>Contact</a>
  </nav>`;

/**
 * The first screen: the photograph full-bleed, the name À TABLE centred, the signature under it,
 * the catering line under that. Menu and Contact at the top (the page has no other header).
 * On the desktop run the four title columns stand to its right; below 1024px the chapter list
 * follows the name.
 */
const renderHero = (photo: string) => `
  <section class="run-panel hero" data-chapter="" style="--before: 0" aria-labelledby="hero-title">
    <div class="frame-picture">
      <figure class="frame-photo">${photo}</figure>
      ${sectionTop()}
      <div class="frame-name">
        <h1 class="frame-title" id="hero-title">À TABLE</h1>
        <img class="frame-signature" src="/signature.png" width="599" height="360" alt="${tr('Signature', 'Signature')}" decoding="async" loading="eager" />
        <p class="frame-tagline">${tr('Traiteur privé, à domicile ou pour les professionnels.', 'Private catering, at home or for professionals.')}</p>
      </div>
      <p class="frame-copy">© ${new Date().getFullYear()} À Table — By Angelo</p>
    </div>
    ${renderIndex()}
  </section>
`;

const sendIcons = {
  plane: `
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
      <path d="m21.854 2.147-10.94 10.939" />
    </svg>
  `,
  check: `
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  `,
};

const letterSpans = (text: string, offset = 0) =>
  [...text].map((char, i) => `<span style="--i: ${i + offset}">${char}</span>`).join('');

const field = (id: string, label: string, control: string) => `
  <div class="field">
    <div class="field-control">
      ${control}
      <span class="field-highlight" aria-hidden="true"></span>
      <span class="field-bar" aria-hidden="true"></span>
      <label for="${id}">${label}</label>
    </div>
    <p class="field-error" id="${id}-error" hidden></p>
  </div>
`;

const renderForm = (head: string) => `
  <section class="run-panel chapter chapter--contact contact" id="contact" data-chapter="" style="--before: 4" aria-labelledby="contact-title">
    ${sectionTop(true)}
    ${head}
    <div class="contact-card" data-reveal="text">
    <h2 class="chapter-title" id="contact-title">${tr('Racontez-nous', 'Tell us about it')}</h2>
    <p class="contact-intro">
      ${tr(
        'Dites-nous ce que vous avez en tête. Nous vous rappelons pour confirmer que ce que vous avez demandé est exactement ce que nous ferons.',
        'Tell us what you have in mind. We call you back to confirm that what you asked for is exactly what we will do.',
      )}
    </p>

    <form class="contact-form" novalidate>
      ${field('contact-name', tr('Nom', 'Name'), `<input id="contact-name" name="name" type="text" autocomplete="name" placeholder=" " required aria-describedby="contact-name-error" />`)}
      ${field('contact-phone', tr('Téléphone', 'Phone'), `<input id="contact-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder=" " required aria-describedby="contact-phone-error" />`)}
      ${field('contact-email', 'Email', `<input id="contact-email" name="email" type="email" autocomplete="email" placeholder=" " required aria-describedby="contact-email-error" />`)}
      ${field(
        'contact-occasion',
        'Occasion',
        `<select id="contact-occasion" name="occasion" required aria-describedby="contact-occasion-error">
          <option value="" disabled selected hidden></option>
          <option value="dejeuner">${tr('Déjeuner', 'Lunch')}</option>
          <option value="diner">${tr('Dîner', 'Dinner')}</option>
          <option value="privatisation">${tr('Privatisation', 'Private hire')}</option>
          <option value="traiteur">${tr('Service traiteur', 'Catering')}</option>
          <option value="autre">${tr('Autre', 'Other')}</option>
        </select>`,
      )}
      ${field('contact-guests', tr('Nombre de convives', 'Number of guests'), `<input id="contact-guests" name="guests" type="number" min="1" step="1" inputmode="numeric" placeholder=" " required aria-describedby="contact-guests-error" />`)}
      ${field('contact-message', 'Message', `<textarea id="contact-message" name="message" rows="4" placeholder=" " aria-describedby="contact-message-hint"></textarea>`)}
      <p class="field-hint" id="contact-message-hint">${tr('Facultatif : date souhaitée, allergies, contraintes…', 'Optional: preferred date, allergies, constraints…')}</p>

      <div class="field field--check">
        <label class="field-checkbox">
          <input id="contact-callback" name="callback" type="checkbox" required aria-describedby="contact-callback-error" />
          <span>${tr('Je souhaite être rappelé pour confirmer ma demande.', 'I would like a call back to confirm my request.')}</span>
        </label>
        <p class="field-error" id="contact-callback-error" hidden></p>
      </div>

      <!-- Honeypot: invisible to people, tempting to bots. -->
      <input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0" />

      <p class="field-error contact-submit-error" role="alert" hidden></p>

      <button class="send-button" type="submit">
        <span class="send-state send-state--default">
          <span class="send-icon">${sendIcons.plane}</span>
          <span class="send-label">${letterSpans(tr('Envoyer', 'Send'))}</span>
        </span>
        <span class="send-state send-state--sent" aria-hidden="true">
          <span class="send-icon">${sendIcons.check}</span>
          <span class="send-label">${letterSpans(tr('Envoyé', 'Sent'), tr(5, 3))}</span>
        </span>
      </button>
    </form>

    <div class="contact-confirm" hidden>
      <h3 class="contact-confirm-title" tabindex="-1">${tr('C’est envoyé.', 'It’s sent.')}</h3>
      <p>${tr('Nous vous appellerons au numéro que vous nous avez donné.', 'We will call you at the number you gave us.')}</p>
      <p>
        ${tr(
          'Cet appel sert à reprendre votre demande avec vous — date, nombre de convives, occasion, contraintes — et à nous mettre d’accord avant toute réservation.',
          'This call is to go over your request with you — date, number of guests, occasion, constraints — and agree on it before anything is booked.',
        )}
      </p>
      <dl class="contact-confirm-details">
        <div>
          <dt>${tr('Nom', 'Name')}</dt>
          <dd data-confirm="name"></dd>
        </div>
        <div>
          <dt>${tr('Téléphone', 'Phone')}</dt>
          <dd data-confirm="phone"></dd>
        </div>
      </dl>
      <button class="contact-edit" type="button">${tr('Corriger', 'Edit')}</button>
    </div>
    </div>
    ${renderFooter('site-footer contact-footer')}
  </section>
`;


// The three gallery columns, as figures: the API's column when it has photos, otherwise
// the built-in picks for that column.
const renderGallery = (p: Photo[]) => {
  const sizes = '(min-width: 1024px) 20vw, 33vw';
  const fromApi = apiGallery();
  const column = (name: keyof typeof GALLERY_FALLBACK) => {
    const items = fromApi.filter((item) => item.column === name);
    if (items.length) {
      return items.map((item) => `<figure>${apiImg(item.image!, apiAlt(item.alt), { sizes, lazy: true })}</figure>`).join('');
    }
    return GALLERY_FALLBACK[name].map((n) => `<figure>${img(p[n], { sizes, lazy: true })}</figure>`).join('');
  };
  return { left: column('left'), middle: column('middle'), right: column('right') };
};

export const renderStory = () => {
  const p = getPhotos();
  const [why, who, what, how] = getChapters();
  const apiPhoto = apiHero();
  const heroOptions = { sizes: '100vw', priority: true };
  const hero = apiPhoto ? apiImg(apiPhoto.photo, apiPhoto.alt, heroOptions) : img(p[14], heroOptions);
  const gallery = renderGallery(p);

  return `
    <div class="book">
      <div class="run">
        <div class="run-track">
          ${renderHero(hero)}

          <section class="run-panel chapter-page" id="${why.id}" data-chapter="${why.id}" style="--before: 0">
            ${sectionTop()}
            ${spine(why)}
            <div class="chapter chapter-main chapter--why">
            <div class="why-text">
              ${chapterHead(why.label, why.num)}
              <p class="chapter-title" data-reveal="title">${tr('Contactez-nous', 'Contact us')}</p>
              <p class="chapter-body" data-reveal="text">${tr(
                'Prenez votre temps et défilez. Plus bas, un formulaire de contact vous attend : racontez-nous votre événement, et nous vous accompagnons.',
                'Take your time and scroll. Further down, a contact form is waiting: tell us about your event, and we will be with you through it.',
              )}</p>
              <p class="chapter-body" data-reveal="text">${tr(
                'Si vous savez déjà ce que vous voulez, appuyez sur Contact et faites-nous part de vos attentes.',
                'If you already know what you want, press Contact and tell us what you expect.',
              )}</p>
              <p class="chapter-body" data-reveal="text">${tr('L’idée commence à table.', 'The idea starts at the table.')}</p>
            </div>
            <figure class="why-photo" data-reveal="photo">${img(p[0], { sizes: '(min-width: 1024px) 32vw, 100vw' })}</figure>
            </div>
          </section>

          <section class="run-panel chapter-page" id="${who.id}" data-chapter="${who.id}" style="--before: 1">
            ${sectionTop()}
            ${spine(who)}
            <div class="chapter chapter-main chapter--who">
            <div class="chapter-content chapter-content--page">
              <figure class="page-photo" data-reveal="photo">${img(p[2], { sizes: '(min-width: 768px) 45vw, 100vw' })}</figure>
              <div class="page-text">
                <h2 class="page-title" data-reveal="title">${tr('On s’assoit, on écoute, on fait naître le repas.', 'We sit down, we listen, we bring the meal to life.')}</h2>
                <a class="page-link" href="/team.html">${tr('L’équipe', 'The team')}</a>
              </div>
            </div>
            </div>
          </section>

          <section class="run-panel chapter-page" id="${what.id}" data-chapter="${what.id}" style="--before: 2">
            ${sectionTop()}
            ${spine(what)}
            <div class="chapter chapter-main chapter--what">
            <div class="what-text">
              ${chapterHead(what.label, what.num)}
              ${line(tr('Du premier geste jusqu’à l’assiette.', 'From the first gesture to the plate.'))}
            </div>
            <div class="gallery" aria-label="${tr('Galerie', 'Gallery')}">
              <div class="gallery-column">
                ${gallery.left}
              </div>
              <div class="gallery-column gallery-column--sticky">
                ${gallery.middle}
              </div>
              <div class="gallery-column">
                ${gallery.right}
              </div>
            </div>
            </div>
          </section>

          <section class="run-panel chapter-page" id="${how.id}" data-chapter="${how.id}" style="--before: 3">
            ${sectionTop()}
            ${spine(how)}
            <div class="chapter chapter-main chapter--how">
            <div class="how-text">
              ${chapterHead(how.label, how.num)}
              ${line(tr('Rêver grand. Travailler juste. Recevoir vraiment.', 'Dream big. Work with care. Host with heart.'))}
            </div>
            <div class="plate-row">
              ${[7, 10, 13].map((n) => smallPlate(p[n])).join('')}
            </div>
            </div>
          </section>

          ${renderForm(chapterHead('Contact'))}
        </div>
      </div>
    </div>
  `;
};

/** The chapter list under the name (phones) marks the section in view. */
const trackChapters = (root: HTMLElement) => {
  if (!('IntersectionObserver' in window)) return;
  const mark = (id: string) => {
    root.querySelectorAll<HTMLAnchorElement>('[data-index-row]').forEach((row) => {
      if (row.dataset.indexRow === id) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
    });
  };
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) mark((entry.target as HTMLElement).dataset.chapter ?? '');
      });
    },
    // A small box at the centre of the screen: works down the page and across the panels.
    { rootMargin: '-49% -49% -49% -49%' },
  );
  root.querySelectorAll('[data-chapter]').forEach((section) => observer.observe(section));
};

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const errorFor = (control: Control): string | null => {
  const { validity } = control;
  const value = control.value.trim();

  switch (control.name) {
    case 'name':
      return value ? null : tr('Indiquez votre nom.', 'Please enter your name.');
    case 'phone': {
      if (!value) return tr('Indiquez un numéro où vous rappeler.', 'Please enter a number we can call you back on.');
      const digits = value.replace(/\D/g, '').length;
      return /^\+?[\d\s.()-]+$/.test(value) && digits >= 9 && digits <= 15
        ? null
        : tr('Ce numéro ne semble pas valide.', 'This number doesn’t look valid.');
    }
    case 'email':
      if (!value) return tr('Indiquez votre email.', 'Please enter your email.');
      return validity.typeMismatch
        ? tr('Cette adresse email ne semble pas valide.', 'This email address doesn’t look valid.')
        : null;
    case 'occasion':
      return value ? null : tr('Choisissez une occasion.', 'Please choose an occasion.');
    case 'guests':
      if (validity.badInput) return tr('Indiquez un nombre.', 'Please enter a number.');
      if (!value) return tr('Indiquez le nombre de convives.', 'Please enter the number of guests.');
      if (validity.rangeUnderflow) return tr('Il faut au moins un convive.', 'At least one guest, please.');
      return validity.stepMismatch ? tr('Indiquez un nombre entier.', 'Please enter a whole number.') : null;
    case 'callback':
      return (control as HTMLInputElement).checked
        ? null
        : tr('Cochez cette case pour que nous puissions vous rappeler.', 'Tick this box so we can call you back.');
    default:
      return null;
  }
};


/**
 * One reveal per element, once: titles rise and unmask, paragraphs fade up, large photos wipe
 * in. The hidden state only exists under html.has-reveals, so with reduced motion (or no
 * IntersectionObserver) everything is simply there.
 */
const setupReveals = (root: HTMLElement, reducedMotion: boolean) => {
  if (reducedMotion || !('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('has-reveals');
  // The mask goes on an inner span: an element clipped to nothing never reports an intersection.
  root.querySelectorAll<HTMLElement>('[data-reveal="title"]').forEach((el) => {
    el.innerHTML = `<span class="reveal-mask">${el.innerHTML}</span>`;
  });
  const all = [...root.querySelectorAll<HTMLElement>('[data-reveal]')];
  const show = (el: HTMLElement) => el.classList.add('is-visible');

  // Desktop run: a panel reveals its elements together once it is 60% on screen (the observer
  // works against the viewport, so it follows the translated track), 70ms apart, never again.
  if (document.documentElement.classList.contains('run-on')) {
    const panels = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.intersectionRatio < 0.6) return;
          entry.target.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el, index) => {
            el.style.setProperty('--reveal-delay', `${index * 70}ms`);
            show(el);
          });
          panels.unobserve(entry.target);
        });
      },
      { threshold: 0.6 },
    );
    root.querySelectorAll('.run-panel').forEach((panel) => panels.observe(panel));
    // If the layout leaves the run (a narrower window), nothing stays hidden.
    window.matchMedia(RUN_QUERY).addEventListener('change', () => all.forEach(show), { once: true });
    return;
  }

  // Down the page: each element on its own.
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        show(entry.target as HTMLElement);
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
  );
  all.forEach((el) => observer.observe(el));
};

const setupForm = (root: HTMLElement, reducedMotion: () => boolean) => {
  const form = root.querySelector<HTMLFormElement>('.contact-form')!;
  const button = form.querySelector<HTMLButtonElement>('.send-button')!;
  const confirm = root.querySelector<HTMLElement>('.contact-confirm')!;
  const confirmTitle = confirm.querySelector<HTMLElement>('.contact-confirm-title')!;
  const editButton = confirm.querySelector<HTMLButtonElement>('.contact-edit')!;
  const controls = [...form.querySelectorAll<Control>('input, select, textarea')].filter((c) => c.name !== 'website');
  const submitError = form.querySelector<HTMLElement>('.contact-submit-error')!;
  let sending = false;

  const clearError = (control: Control) => {
    control.removeAttribute('aria-invalid');
    const error = form.querySelector<HTMLElement>(`#${control.id}-error`);
    if (error) {
      error.hidden = true;
      error.textContent = '';
    }
  };

  controls.forEach((control) => {
    const clear = () => clearError(control);
    control.addEventListener('input', clear);
    control.addEventListener('change', clear);
  });

  /* Swaps are cross-fades (--dur): what leaves fades out, what arrives fades in (style.css,
     .fade-in). With reduced motion the swap is immediate. */
  const fadeIn = (el: HTMLElement) => {
    el.classList.remove('fade-in');
    void el.offsetWidth; // restart the animation
    el.classList.add('fade-in');
  };
  const fadeOut = (el: HTMLElement) =>
    new Promise<void>((resolve) => {
      if (reducedMotion()) return resolve();
      el.classList.add('fade-out');
      window.setTimeout(resolve, 300);
    });
  const swap = async (from: HTMLElement, to: HTMLElement) => {
    await fadeOut(from);
    from.hidden = true;
    from.classList.remove('fade-out');
    to.hidden = false;
    fadeIn(to);
  };

  const showSubmitError = (message: string) => {
    submitError.textContent = message;
    submitError.hidden = false;
    fadeIn(submitError);
  };

  const resetButton = () => {
    sending = false;
    button.classList.remove('is-sent');
    button.removeAttribute('aria-disabled');
  };

  const showConfirmation = () => {
    const data = new FormData(form);
    confirm.querySelector('[data-confirm="name"]')!.textContent = String(data.get('name')).trim();
    confirm.querySelector('[data-confirm="phone"]')!.textContent = String(data.get('phone')).trim();
    swap(form, confirm).then(() => confirmTitle.focus({ preventScroll: true }));
  };

  /** Server-side refusals, shown on the fields they name (the first one gets the focus). */
  const showFieldErrors = (fields: Record<string, string>) => {
    let first: Control | null = null;
    for (const key of Object.keys(fields)) {
      const control = controls.find((c) => c.name === key);
      const error = form.querySelector<HTMLElement>(`#contact-${key}-error`);
      if (!control || !error) continue;
      error.textContent = errorFor(control) ?? tr('Vérifiez ce champ.', 'Please check this field.');
      error.hidden = false;
      fadeIn(error);
      control.setAttribute('aria-invalid', 'true');
      first ??= control;
    }
    if (first) first.focus();
    else showSubmitError(tr('Vérifiez les champs du formulaire.', 'Please check the form fields.'));
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending) return;

    controls.forEach(clearError);
    submitError.hidden = true;
    button.classList.remove('is-sent');

    for (const control of controls) {
      const message = errorFor(control);
      if (!message) continue;
      const error = form.querySelector<HTMLElement>(`#${control.id}-error`)!;
      error.textContent = message;
      error.hidden = false;
      control.setAttribute('aria-invalid', 'true');
      control.focus();
      return;
    }

    sending = true;
    button.classList.add('is-sent');
    button.setAttribute('aria-disabled', 'true');

    const delay = reducedMotion() ? 0 : 1800;

    // No backend: the animation alone, then the confirmation.
    if (!hasApi) {
      window.setTimeout(showConfirmation, delay);
      return;
    }

    // The visitor sees the plane fly for at least its animation time, even if the API is quick.
    const data = new FormData(form);
    const value = (key: string) => String(data.get(key) ?? '').trim();
    // Catering goes to its own board in the dashboard ("Devis traiteur").
    const [result] = await Promise.all([
      submitForm(value('occasion') === 'traiteur' ? 'catering_request' : 'event_request', {
        name: value('name'),
        phone: value('phone'),
        email: value('email'),
        occasion: value('occasion'),
        guests: Number(value('guests')),
        message: value('message'),
        callback: (form.elements.namedItem('callback') as HTMLInputElement).checked,
        lang: lang(),
        website: value('website'),
      }),
      new Promise((resolve) => window.setTimeout(resolve, delay)),
    ]);

    if (result.ok) {
      showConfirmation();
      return;
    }
    resetButton();
    if (result.status === 422 && result.fields) showFieldErrors(result.fields);
    else if (result.status === 429) {
      showSubmitError(tr('Trop de demandes envoyées. Réessayez dans quelques minutes.', 'Too many requests sent. Please try again in a few minutes.'));
    } else {
      showSubmitError(tr('L’envoi a échoué. Réessayez dans un instant.', 'Sending failed. Please try again in a moment.'));
    }
  });

  editButton.addEventListener('click', () => {
    sending = false;
    button.classList.remove('is-sent');
    button.removeAttribute('aria-disabled');
    swap(confirm, form).then(() => controls[0].focus({ preventScroll: true }));
  });
};


/**
 * Photos decode before their panel is reached: when a panel comes into view, the next panel's
 * lazy photos are asked for at once and decoded, so they are ready when it slides (or scrolls) in.
 * The hero and the first two chapters load eagerly with the page.
 */
const decodeAhead = (root: HTMLElement) => {
  const panels = [...root.querySelectorAll<HTMLElement>('.run-panel')];
  if (!('IntersectionObserver' in window)) return;
  const prepare = (panel?: HTMLElement) => {
    panel?.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((image) => {
      image.loading = 'eager';
      image.decode?.().catch(() => undefined);
    });
  };
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const index = panels.indexOf(entry.target as HTMLElement);
      prepare(panels[index]);
      prepare(panels[index + 1]);
      observer.unobserve(entry.target);
    });
  });
  panels.forEach((panel) => observer.observe(panel));
};

/**
 * Desktop run: the form is the run's last panel.
 * - Focus arriving in it (tabbing from the last chapter, an error moving focus to a field) first
 *   brings the run to the form panel, so a focused field is never off screen.
 * - If the window is shorter than the form, the panel scrolls by itself: Lenis lets go of it
 *   (data-lenis-prevent) and the run stays still. Only while it actually overflows, so a wheel
 *   on a form that fits still drives the run.
 */
const fitContactPanel = (root: HTMLElement, query: MediaQueryList) => {
  const panel = root.querySelector<HTMLElement>('#contact');
  if (!panel) return;

  panel.addEventListener('focusin', () => {
    if (!query.matches) return;
    const top = scrollTopFor(panel);
    if (Math.abs(window.scrollY - top) < 2) return;
    window.scrollTo({ top, behavior: 'instant' });
    snapRunToScroll();
  });

  const check = () => {
    const overflowing = query.matches && panel.scrollHeight > panel.clientHeight + 1;
    panel.toggleAttribute('data-lenis-prevent', overflowing);
  };
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(check);
    observer.observe(panel);
    panel.querySelectorAll('.contact-card').forEach((card) => observer.observe(card));
  }
  // The card's reveal nudge (a transform) can overflow it for a moment and no resize follows,
  // so a wheel re-checks first; this listener runs before Lenis reads the attribute on window.
  panel.addEventListener('wheel', check, { passive: true });
  query.addEventListener('change', check);
  check();
};

export const mountStory = (root: HTMLElement) => {
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  setupReveals(root, motionQuery.matches);
  decodeAhead(root);
  setupForm(root, () => motionQuery.matches);
  holdCurrentLinks(root);
  trackChapters(root);
  mountIndex(root);
  mountRun(root, mountTitleColumns());
  const runQuery = window.matchMedia(RUN_QUERY);
  fitContactPanel(root, runQuery);
};
