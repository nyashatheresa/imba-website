(function () {
  const STORAGE_KEY = 'imba-cms-v2';
  const CONTENT_KEY = 'imba_site_v2';

  function safeUrl(u) {
    if (typeof u !== 'string') return '';
    const t = u.trim();
    if (/^(https?:\/\/|assets\/|data:image\/(png|jpeg|jpg|webp);base64,)/i.test(t)) return t;
    return '';
  }

  function waLink(digits, msg) {
    const clean = String(digits || '263718611485').replace(/\D/g, '') || '263718611485';
    return 'https://wa.me/' + clean + '?text=' + encodeURIComponent(msg);
  }

  function deepMerge(base, over) {
    if (!over || typeof over !== 'object') return JSON.parse(JSON.stringify(base));
    const out = JSON.parse(JSON.stringify(base));
    for (const k of Object.keys(over)) {
      if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
        out[k] = deepMerge(out[k], over[k]);
      } else if (over[k] !== undefined) {
        out[k] = over[k];
      }
    }
    return out;
  }

  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async function loadContent() {
    let data = JSON.parse(JSON.stringify(window.IMBA_DEFAULTS));
    let isLocalPreview = false;

    const cfg = window.IMBA_SUPABASE_CONFIG || {};
    if (cfg.url && cfg.anonKey) {
      try {
        const res = await fetch(
          cfg.url.replace(/\/$/, '') + '/rest/v1/site_content?key=eq.' + CONTENT_KEY + '&select=value',
          { headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey } }
        );
        if (res.ok) {
          const rows = await res.json();
          if (rows && rows[0] && rows[0].value) {
            data = deepMerge(data, rows[0].value);
          }
        }
      } catch (e) {
        console.warn('IMBA CMS online read unavailable, using defaults.', e);
      }
    }

    try {
      const localRaw = localStorage.getItem(STORAGE_KEY);
      if (localRaw) {
        data = deepMerge(data, JSON.parse(localRaw));
        isLocalPreview = true;
      }
    } catch (e) {}

    return { data, isLocalPreview };
  }

  function renderChrome(c, isLocalPreview) {
    const previewSlot = document.getElementById('imba-preview-bar');
    if (previewSlot) {
      previewSlot.innerHTML = isLocalPreview
        ? '<div class="preview-bar"><span>Previewing local admin edits in this browser only.</span><a href="admin.html">Back to Admin</a><button type="button" id="discard-preview">Discard preview</button></div>'
        : '';
      const btn = document.getElementById('discard-preview');
      if (btn) btn.onclick = () => { localStorage.removeItem(STORAGE_KEY); location.reload(); };
    }

    const promoEl = document.getElementById('imba-promo');
    if (promoEl) {
      if (c.promo.enabled) {
        promoEl.hidden = false;
        promoEl.innerHTML = esc(c.promo.text) + ' <a href="' + esc(waLink(c.contact.whatsappDigits, 'Hello IMBA, I would like to book a free site visit within Harare.')) + '" target="_blank" rel="noopener">' + esc(c.promo.ctaLabel) + '</a>';
      } else {
        promoEl.hidden = true;
      }
    }

    const logo = safeUrl(c.contact.logoUrl) || 'assets/imba-symbol.jpg';
    document.querySelectorAll('.js-logo').forEach(img => { img.src = logo; });

    const d1 = c.contact.phone1.replace(/\D/g, '');
    const d2 = c.contact.phone2.replace(/\D/g, '');
    document.querySelectorAll('.js-phone1').forEach(a => { a.textContent = c.contact.phone1; a.href = 'tel:+' + d1; });
    document.querySelectorAll('.js-phone2').forEach(a => { a.textContent = c.contact.phone2; a.href = 'tel:+' + d2; });
    document.querySelectorAll('.js-email').forEach(a => { a.textContent = c.contact.email; a.href = 'mailto:' + c.contact.email; });
    document.querySelectorAll('.js-location').forEach(el => { el.textContent = 'Spaces That Inspire · ' + c.contact.location; });

    const wa = document.getElementById('wa');
    if (wa) wa.href = waLink(c.contact.whatsappDigits, 'Hello IMBA, I would like to enquire about a project.');
  }

  function startSlideshow(container, slides, isHome) {
    if (!container || !slides || !slides.length) return;
    container.querySelectorAll('.hero-slide,.page-slide').forEach(n => n.remove());
    const cls = isHome ? 'hero-slide' : 'page-slide';
    const els = slides.map((s, idx) => {
      const div = document.createElement('div');
      div.className = cls + (idx === 0 ? ' active' : '');
      const u = safeUrl(s.url);
      if (u) div.style.backgroundImage = 'url("' + u + '")';
      container.prepend(div);
      return div;
    });

    const dotsWrap = container.querySelector('.hero-dots');
    const captionEl = container.querySelector('.hero-caption');
    const counterEl = container.querySelector('.page-counter');
    let cur = 0;

    if (dotsWrap) {
      dotsWrap.innerHTML = '';
      slides.forEach((_, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', 'Show slide ' + (idx + 1));
        b.onclick = () => { show(idx); reset(); };
        dotsWrap.appendChild(b);
      });
    }

    function show(n) {
      cur = (n + els.length) % els.length;
      els.forEach((el, i) => el.classList.toggle('active', i === cur));
      if (dotsWrap) dotsWrap.querySelectorAll('button').forEach((b, i) => b.classList.toggle('active', i === cur));
      if (captionEl) captionEl.textContent = slides[cur]?.caption || '';
      if (counterEl) counterEl.textContent = String(cur + 1).padStart(2, '0') + ' / ' + String(els.length).padStart(2, '0');
    }

    let timer = null;
    function reset() {
      if (timer) clearInterval(timer);
      if (els.length > 1) timer = setInterval(() => show(cur + 1), 5800);
    }

    const prev = container.querySelector('#prev, .page-prev');
    const next = container.querySelector('#next, .page-next');
    if (prev) prev.onclick = () => { show(cur - 1); reset(); };
    if (next) next.onclick = () => { show(cur + 1); reset(); };
    show(0);
    reset();
  }

  function renderServices(target, c) {
    if (!target) return;
    target.innerHTML = c.servicesSection.items.map(s => (
      '<article class="service">' +
      '<img loading="lazy" src="' + esc(safeUrl(s.image)) + '" alt="' + esc(s.title) + '"/>' +
      '<div class="service-content">' +
      '<h3>' + esc(s.code) + ' / ' + esc(s.title) + '</h3>' +
      '<p>' + esc(s.description) + '</p>' +
      (s.price ? '<div class="price">' + esc(s.price) + '</div>' : '') +
      '</div></article>'
    )).join('');
  }

  function renderIndex(c) {
    const hero = document.getElementById('home');
    if (hero) {
      hero.querySelector('.js-hero-eyebrow').textContent = c.hero.eyebrow;
      hero.querySelector('.js-hero-title').textContent = c.hero.headline;
      hero.querySelector('.js-hero-sub').textContent = c.hero.subheadline;
      hero.querySelector('.js-hero-cta1').textContent = c.hero.primaryCta;
      hero.querySelector('.js-hero-cta2').textContent = c.hero.secondaryCta;
      startSlideshow(hero, c.hero.slides, true);
    }

    const trust = document.getElementById('imba-trust');
    if (trust) trust.textContent = c.trustStrip.join('   ·   ');

    const offer = document.getElementById('imba-offer');
    if (offer) {
      offer.hidden = !c.offer.enabled;
      if (c.offer.enabled) {
        offer.querySelector('.js-offer-eyebrow').textContent = c.offer.eyebrow;
        offer.querySelector('.js-offer-title').textContent = c.offer.title;
        offer.querySelector('.js-offer-desc').textContent = c.offer.description;
        offer.querySelector('.offer-grid').innerHTML = c.offer.packages.map(p => '<span>' + esc(p.label) + '</span>').join('');
        const cta = offer.querySelector('.js-offer-cta');
        cta.textContent = c.offer.ctaLabel;
        cta.href = waLink(c.contact.whatsappDigits, 'Hello IMBA, I would like to book a makeover site visit.');
      }
    }

    const story = document.getElementById('about');
    if (story) {
      story.querySelector('.js-story-img').src = safeUrl(c.story.image);
      story.querySelector('.js-story-eyebrow').textContent = c.story.eyebrow;
      story.querySelector('.js-story-title').textContent = c.story.headline;
      story.querySelector('.js-story-body').innerHTML =
        c.story.paragraphs.map(p => '<p>' + esc(p) + '</p>').join('') +
        '<p><strong>' + esc(c.story.promiseLabel) + '</strong> ' + esc(c.story.promiseText) + '</p>';
    }

    renderServices(document.getElementById('imba-services-grid'), c);

    const stylesGrid = document.getElementById('imba-home-styles');
    if (stylesGrid) {
      document.querySelector('.js-styles-eyebrow').textContent = c.signatureSection.eyebrow;
      document.querySelector('.js-styles-title').textContent = c.signatureSection.title;
      document.querySelector('.js-styles-sub').textContent = c.signatureSection.subtitle;
      const allLink = document.querySelector('.js-styles-all');
      if (allLink) allLink.textContent = 'Explore All ' + c.signatureSection.items.length + ' Styles →';
      const featured = c.signatureSection.items.filter(i => i.showOnHome);
      const list = featured.length ? featured : c.signatureSection.items.slice(0, 2);
      stylesGrid.className = 'home-styles-grid' + (list.length >= 3 ? ' cols-3' : '');
      stylesGrid.innerHTML = list.map(item => (
        '<a href="projects.html"><figure class="style-card">' +
        '<img loading="lazy" src="' + esc(safeUrl(item.image)) + '" alt="' + esc(item.title) + '"/>' +
        '<figcaption><span class="room">' + esc(item.room) + '</span><span class="title">' + esc(item.title) + '</span></figcaption>' +
        '</figure></a>'
      )).join('');
    }

    const quote = document.getElementById('imba-philosophy');
    if (quote) {
      quote.querySelector('.eyebrow').textContent = c.philosophy.eyebrow;
      quote.querySelector('blockquote').textContent = '“' + c.philosophy.quote + '”';
    }

    const steps = document.getElementById('imba-steps');
    if (steps) {
      steps.innerHTML = c.process.steps.map(st => (
        '<div class="step"><b>' + esc(st.number) + '</b><h3>' + esc(st.title) + '</h3><p>' + esc(st.description) + '</p></div>'
      )).join('');
    }

    const faq = document.getElementById('imba-faq-list');
    if (faq) {
      faq.innerHTML = c.faqs.items.map(f => (
        '<details><summary>' + esc(f.question) + '</summary><p>' + esc(f.answer) + '</p></details>'
      )).join('');
    }
  }

  function renderBanner(pageKey, c) {
    const hero = document.querySelector('.animated-page-hero');
    const b = c.banners[pageKey];
    if (!hero || !b) return;
    hero.querySelector('.eyebrow').textContent = b.eyebrow;
    hero.querySelector('h1').textContent = b.title;
    hero.querySelector('p').textContent = b.subtitle;
    startSlideshow(hero, b.slides, false);
  }

  function renderProjects(c) {
    renderBanner('projects', c);
    document.querySelector('.js-gal-eyebrow').textContent = c.signatureSection.galleryEyebrow;
    document.querySelector('.js-gal-title').textContent = c.signatureSection.galleryTitle;
    document.querySelector('.js-gal-sub').textContent = c.signatureSection.gallerySubtitle;
    document.querySelector('.js-gal-fineprint').textContent = c.signatureSection.fineprint;

    const grid = document.getElementById('imba-photo-grid');
    const box = document.getElementById('imba-lightbox');
    if (!grid) return;
    grid.innerHTML = c.signatureSection.items.map((item, i) => (
      '<figure data-idx="' + i + '">' +
      '<div class="frame"><img loading="lazy" src="' + esc(safeUrl(item.image)) + '" alt="' + esc(item.title) + '"/></div>' +
      '<figcaption><span class="room">' + esc(item.room) + '</span><span class="title">' + esc(item.title) + '</span></figcaption>' +
      '</figure>'
    )).join('');

    grid.querySelectorAll('figure').forEach(fig => {
      fig.onclick = () => {
        const item = c.signatureSection.items[Number(fig.dataset.idx)];
        if (!item || !box) return;
        box.querySelector('img').src = safeUrl(item.image);
        box.querySelector('img').alt = item.title;
        box.querySelector('.js-lb-room').textContent = item.room;
        box.querySelector('.js-lb-title').textContent = item.title;
        box.hidden = false;
      };
    });
    if (box) {
      box.querySelector('.lightbox-close').onclick = () => { box.hidden = true; };
      box.onclick = e => { if (e.target === box) box.hidden = true; };
    }
  }

  function renderAbout(c) {
    renderBanner('about', c);
    const img = document.querySelector('.js-story-img');
    if (img) img.src = safeUrl(c.story.image);
    const body = document.querySelector('.js-story-body');
    if (body) {
      body.innerHTML =
        c.story.paragraphs.map(p => '<p>' + esc(p) + '</p>').join('') +
        '<p><strong>' + esc(c.story.promiseLabel) + '</strong> ' + esc(c.story.promiseText) + '</p>';
    }
  }

  function renderContact(c) {
    renderBanner('contact', c);
    const d1 = c.contact.phone1.replace(/\D/g, '');
    const d2 = c.contact.phone2.replace(/\D/g, '');
    const links = document.getElementById('imba-contact-links');
    if (links) {
      links.innerHTML =
        '<a href="tel:+' + d1 + '">Call: ' + esc(c.contact.phone1) + '</a>' +
        '<a href="https://wa.me/' + d1 + '" target="_blank" rel="noopener">WhatsApp: ' + esc(c.contact.phone1) + ' ↗</a>' +
        '<a href="tel:+' + d2 + '">Call: ' + esc(c.contact.phone2) + '</a>' +
        '<a href="https://wa.me/' + d2 + '" target="_blank" rel="noopener">WhatsApp: ' + esc(c.contact.phone2) + ' ↗</a>' +
        '<a href="mailto:' + esc(c.contact.email) + '">' + esc(c.contact.email) + '</a>';
    }
    const socials = document.getElementById('imba-socials');
    if (socials) {
      socials.innerHTML =
        '<p><strong>' + esc(c.contact.location) + '</strong></p>' +
        '<p>Instagram / TikTok: ' + esc(c.contact.instagram) + '</p>' +
        '<p>Facebook: ' + esc(c.contact.facebook) + '</p>';
    }
    const sel = document.getElementById('contact-service-select');
    if (sel) {
      sel.innerHTML = '<option value="">Service needed</option>' +
        c.servicesSection.items.map(s => '<option>' + esc(s.title) + '</option>').join('');
    }
    const form = document.getElementById('contact-form');
    if (form) {
      form.onsubmit = e => {
        e.preventDefault();
        const fd = new FormData(form);
        const msg = 'Hello IMBA Design & Build, my name is ' + fd.get('name') + '. I am interested in ' + fd.get('service') + '. ' + fd.get('message');
        window.open(waLink(c.contact.whatsappDigits, msg), '_blank', 'noopener');
      };
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const { data, isLocalPreview } = await loadContent();
    renderChrome(data, isLocalPreview);
    const page = document.body.dataset.page;
    if (page === 'index') renderIndex(data);
    else if (page === 'about') renderAbout(data);
    else if (page === 'services') { renderBanner('services', data); renderServices(document.getElementById('imba-services-grid'), data); }
    else if (page === 'projects') renderProjects(data);
    else if (page === 'contact') renderContact(data);
  });
})();
