(async function () {
  const STORAGE_KEY = 'imba-cms-v2';
  const CONTENT_KEY = 'imba_site_v2';
  const $ = s => document.querySelector(s);
  const setStatus = msg => { $('#adm-status').textContent = msg; };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function deepMerge(base, over) {
    if (!over || typeof over !== 'object') return clone(base);
    const out = clone(base);
    for (const k of Object.keys(over)) {
      if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
        out[k] = deepMerge(out[k], over[k]);
      } else if (over[k] !== undefined) out[k] = over[k];
    }
    return out;
  }

  let state = clone(window.IMBA_DEFAULTS);
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) state = deepMerge(state, JSON.parse(saved));
  } catch (e) {}

  let activeTab = 'homepage';
  let sbClient = null;
  let sbAdmin = false;
  let authMode = 'signin';
  const approvedEmails = ['sales@imbadesignandbuild.co.zw', 'mpofunyasha2005@gmail.com'];
  const isApprovedEmail = email => approvedEmails.includes((email || '').trim().toLowerCase());
  $('#adm-auth-toggle').onclick = () => {
    authMode = authMode === 'signin' ? 'signup' : 'signin';
    const signup = authMode === 'signup';
    $('#adm-confirm-field').hidden = !signup;
    $('#adm-confirm-password').required = signup;
    $('#adm-password').minLength = signup ? 12 : 1;
    $('#adm-password').autocomplete = signup ? 'new-password' : 'current-password';
    $('#adm-password').value = '';
    $('#adm-confirm-password').value = '';
    $('#adm-login-submit').textContent = signup ? 'Create administrator account' : 'Sign In';
    $('#adm-auth-toggle').textContent = signup ? 'Already have an account? Sign in' : 'Create administrator account';
    setGateMsg('');
  };

  const cfg = window.IMBA_SUPABASE_CONFIG || {};
  const cloudConfigured = Boolean(cfg.url && cfg.anonKey);

  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onerror = () => reject(new Error('Could not read file'));
      r.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image'));
        img.onload = () => {
          const max = 1400;
          const scale = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.82));
        };
        img.src = r.result;
      };
      r.readAsDataURL(file);
    });
  }

  async function handleUpload(file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('Use JPG, PNG, or WebP images.');
    }
    if (file.size > 10 * 1024 * 1024) throw new Error('Image must be under 10 MB.');
    return compressImage(file);
  }

  function move(arr, from, to) {
    if (to < 0 || to >= arr.length) return;
    const [it] = arr.splice(from, 1);
    arr.splice(to, 0, it);
  }

  function field(label, value, onInput, multiline) {
    const wrap = document.createElement('div');
    wrap.className = 'adm-field';
    const lab = document.createElement('label');
    lab.textContent = label;
    const el = document.createElement(multiline ? 'textarea' : 'input');
    if (!multiline) el.type = 'text';
    el.value = value ?? '';
    el.oninput = () => onInput(el.value);
    wrap.append(lab, el);
    return wrap;
  }

  function imagePicker(label, value, onChange) {
    const wrap = document.createElement('div');
    wrap.className = 'adm-field';
    const lab = document.createElement('label');
    lab.textContent = label;
    const row = document.createElement('div');
    row.className = 'adm-img-row';
    const img = document.createElement('img');
    img.src = value || 'assets/imba-symbol.jpg';
    img.alt = label;

    const inputs = document.createElement('div');
    inputs.className = 'adm-img-inputs';

    const sel = document.createElement('select');
    sel.innerHTML = '<option value="">Pick from IMBA photo library…</option>' +
      (window.IMBA_LIBRARY || []).map(x => `<option value="${x.url}">${x.label}</option>`).join('');
    sel.value = (window.IMBA_LIBRARY || []).some(x => x.url === value) ? value : '';
    sel.onchange = () => { if (sel.value) { urlIn.value = sel.value; img.src = sel.value; onChange(sel.value); } };

    const urlIn = document.createElement('input');
    urlIn.type = 'text';
    urlIn.value = value || '';
    urlIn.placeholder = 'assets/... or https://...';
    urlIn.oninput = () => { img.src = urlIn.value || 'assets/imba-symbol.jpg'; onChange(urlIn.value); };

    const up = document.createElement('input');
    up.type = 'file';
    up.accept = 'image/jpeg,image/png,image/webp';
    up.onchange = async () => {
      const f = up.files?.[0];
      if (!f) return;
      setStatus('Processing ' + f.name + '…');
      try {
        const nextUrl = await handleUpload(f);
        urlIn.value = nextUrl;
        img.src = nextUrl;
        onChange(nextUrl);
        setStatus('Photo added. Click Save Local Preview or Download site-defaults.js to apply.');
      } catch (err) {
        setStatus('Upload failed: ' + err.message);
      }
    };

    inputs.append(sel, urlIn, up);
    row.append(img, inputs);
    wrap.append(lab, row);
    return wrap;
  }

  function renderSlidesCard(title, slides) {
    const card = document.createElement('section');
    card.className = 'adm-card';
    const head = document.createElement('div');
    head.className = 'adm-item-head';
    head.innerHTML = `<h2>${title} (${slides.length})</h2>`;
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'adm-btn ghost';
    add.textContent = '+ Add Slide';
    add.onclick = () => {
      slides.push({ id: 'slide-' + Date.now(), url: 'assets/forest-timber-media-lounge.jpg', caption: 'New Slide' });
      render();
    };
    head.append(add);
    card.append(head);

    const grid = document.createElement('div');
    grid.className = 'adm-grid';
    grid.style.marginTop = '12px';
    slides.forEach((s, idx) => {
      const box = document.createElement('div');
      box.className = 'adm-item';
      const top = document.createElement('div');
      top.className = 'adm-item-head';
      top.innerHTML = `<strong>Slide ${idx + 1}</strong>`;
      const ctrls = document.createElement('div');
      ctrls.className = 'adm-actions';
      const up = document.createElement('button'); up.type = 'button'; up.className = 'adm-btn ghost'; up.textContent = '↑'; up.disabled = idx === 0; up.onclick = () => { move(slides, idx, idx - 1); render(); };
      const dn = document.createElement('button'); dn.type = 'button'; dn.className = 'adm-btn ghost'; dn.textContent = '↓'; dn.disabled = idx === slides.length - 1; dn.onclick = () => { move(slides, idx, idx + 1); render(); };
      const del = document.createElement('button'); del.type = 'button'; del.className = 'adm-btn danger'; del.textContent = 'Remove'; del.disabled = slides.length <= 1; del.onclick = () => { slides.splice(idx, 1); render(); };
      ctrls.append(up, dn, del);
      top.append(ctrls);
      box.append(top, field('Caption', s.caption, v => { s.caption = v; }), imagePicker('Slide Photo', s.url, v => { s.url = v; }));
      grid.append(box);
    });
    card.append(grid);
    return card;
  }

  function render() {
    $('#adm-logo').src = state.contact.logoUrl || 'assets/imba-symbol.jpg';
    const tabs = [
      ['homepage', 'Homepage & Slideshow'],
      ['styles', `Signature Styles (${state.signatureSection.items.length})`],
      ['services', 'Services & Pricing'],
      ['story', 'Story & FAQs'],
      ['banners', 'Page Banners'],
      ['contact', 'Contacts & Branding']
    ];
    const tabBar = $('#adm-tabs');
    tabBar.innerHTML = '';
    tabs.forEach(([id, label]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.className = id === activeTab ? 'active' : '';
      b.onclick = () => { activeTab = id; render(); };
      tabBar.append(b);
    });

    const body = $('#adm-body');
    body.innerHTML = '';

    if (activeTab === 'homepage') {
      const promo = document.createElement('section');
      promo.className = 'adm-card';
      promo.innerHTML = '<h2>Top Promotion Bar</h2>';
      const pToggle = document.createElement('label'); pToggle.className = 'adm-check';
      pToggle.innerHTML = `<input type="checkbox" ${state.promo.enabled ? 'checked' : ''}/> Show promotion bar on all pages`;
      pToggle.querySelector('input').onchange = e => { state.promo.enabled = e.target.checked; };
      const pGrid = document.createElement('div'); pGrid.className = 'adm-grid'; pGrid.style.marginTop = '12px';
      pGrid.append(field('Banner Text', state.promo.text, v => { state.promo.text = v; }), field('Link Text', state.promo.ctaLabel, v => { state.promo.ctaLabel = v; }));
      promo.append(pToggle, pGrid);

      const heroCard = document.createElement('section');
      heroCard.className = 'adm-card';
      heroCard.innerHTML = '<h2>Homepage Hero Copy</h2>';
      const hGrid = document.createElement('div'); hGrid.className = 'adm-grid'; hGrid.style.marginTop = '12px';
      hGrid.append(
        field('Eyebrow', state.hero.eyebrow, v => { state.hero.eyebrow = v; }),
        field('Main Headline', state.hero.headline, v => { state.hero.headline = v; }),
        field('Subheadline', state.hero.subheadline, v => { state.hero.subheadline = v; }, true),
        field('Primary Button', state.hero.primaryCta, v => { state.hero.primaryCta = v; }),
        field('Secondary Button', state.hero.secondaryCta, v => { state.hero.secondaryCta = v; })
      );
      heroCard.append(hGrid);

      const offer = document.createElement('section');
      offer.className = 'adm-card';
      offer.innerHTML = '<h2>Seasonal / Launch Offer Band</h2>';
      const oToggle = document.createElement('label'); oToggle.className = 'adm-check';
      oToggle.innerHTML = `<input type="checkbox" ${state.offer.enabled ? 'checked' : ''}/> Show Offer section on Homepage`;
      oToggle.querySelector('input').onchange = e => { state.offer.enabled = e.target.checked; };
      const oGrid = document.createElement('div'); oGrid.className = 'adm-grid'; oGrid.style.marginTop = '12px';
      oGrid.append(
        field('Offer Eyebrow', state.offer.eyebrow, v => { state.offer.eyebrow = v; }),
        field('Offer Title', state.offer.title, v => { state.offer.title = v; }),
        field('Offer Description', state.offer.description, v => { state.offer.description = v; }, true),
        field('Package Chips (one per line)', state.offer.packages.map(p => p.label).join('\n'), v => {
          state.offer.packages = v.split('\n').filter(Boolean).map((label, i) => ({ id: 'pkg-' + i, label: label.trim() }));
        }, true)
      );
      offer.append(oToggle, oGrid);

      body.append(promo, heroCard, renderSlidesCard('Homepage Hero Slideshow', state.hero.slides), offer);
    }

    if (activeTab === 'styles') {
      const card = document.createElement('section');
      card.className = 'adm-card';
      const head = document.createElement('div'); head.className = 'adm-item-head';
      const homeCount = state.signatureSection.items.filter(i => i.showOnHome).length;
      head.innerHTML = `<div><h2>Signature Styles Gallery (${state.signatureSection.items.length} photos)</h2><p class="adm-help" style="margin:0">Tick “Feature on Homepage” to choose which photos show on the Homepage (${homeCount} featured).</p></div>`;
      const add = document.createElement('button'); add.type = 'button'; add.className = 'adm-btn'; add.textContent = '+ Add Style Photo';
      add.onclick = () => {
        state.signatureSection.items.push({ id: 'style-' + Date.now(), title: 'New Signature Space', room: 'Living Room', image: 'assets/sculpted-arch-kitchen.jpg', showOnHome: false });
        render();
      };
      head.append(add);
      card.append(head);

      const grid = document.createElement('div'); grid.className = 'adm-grid'; grid.style.marginTop = '16px';
      state.signatureSection.items.forEach((item, idx) => {
        const box = document.createElement('div'); box.className = 'adm-item';
        const top = document.createElement('div'); top.className = 'adm-item-head';
        const chk = document.createElement('label'); chk.className = 'adm-check';
        chk.innerHTML = `<input type="checkbox" ${item.showOnHome ? 'checked' : ''}/> Feature on Homepage`;
        chk.querySelector('input').onchange = e => { item.showOnHome = e.target.checked; render(); };

        const ctrls = document.createElement('div'); ctrls.className = 'adm-actions';
        const up = document.createElement('button'); up.type = 'button'; up.className = 'adm-btn ghost'; up.textContent = '↑'; up.disabled = idx === 0; up.onclick = () => { move(state.signatureSection.items, idx, idx - 1); render(); };
        const dn = document.createElement('button'); dn.type = 'button'; dn.className = 'adm-btn ghost'; dn.textContent = '↓'; dn.disabled = idx === state.signatureSection.items.length - 1; dn.onclick = () => { move(state.signatureSection.items, idx, idx + 1); render(); };
        const del = document.createElement('button'); del.type = 'button'; del.className = 'adm-btn danger'; del.textContent = 'Delete'; del.onclick = () => { state.signatureSection.items.splice(idx, 1); render(); };
        ctrls.append(up, dn, del);
        top.append(chk, ctrls);

        box.append(
          top,
          field('Style Title', item.title, v => { item.title = v; }),
          field('Room Category', item.room, v => { item.room = v; }),
          imagePicker('Photograph', item.image, v => { item.image = v; })
        );
        grid.append(box);
      });
      card.append(grid);
      body.append(card);
    }

    if (activeTab === 'services') {
      const card = document.createElement('section'); card.className = 'adm-card';
      const head = document.createElement('div'); head.className = 'adm-item-head';
      head.innerHTML = `<h2>Services &amp; Pricing (${state.servicesSection.items.length})</h2>`;
      const add = document.createElement('button'); add.type = 'button'; add.className = 'adm-btn ghost'; add.textContent = '+ Add Service';
      add.onclick = () => {
        state.servicesSection.items.push({ id: 'svc-' + Date.now(), code: String(state.servicesSection.items.length + 1).padStart(2, '0'), title: 'New Service', description: 'Describe this service.', price: 'Free quote after site visit', image: 'assets/sculpted-arch-kitchen.jpg' });
        render();
      };
      head.append(add); card.append(head);

      const grid = document.createElement('div'); grid.className = 'adm-grid'; grid.style.marginTop = '14px';
      state.servicesSection.items.forEach((svc, idx) => {
        const box = document.createElement('div'); box.className = 'adm-item';
        const top = document.createElement('div'); top.className = 'adm-item-head';
        top.innerHTML = `<strong>Service ${svc.code}</strong>`;
        const del = document.createElement('button'); del.type = 'button'; del.className = 'adm-btn danger'; del.textContent = 'Delete'; del.onclick = () => { state.servicesSection.items.splice(idx, 1); render(); };
        top.append(del);
        box.append(
          top,
          field('Number', svc.code, v => { svc.code = v; }),
          field('Service Title', svc.title, v => { svc.title = v; }),
          field('Description', svc.description, v => { svc.description = v; }, true),
          field('Price Caption', svc.price, v => { svc.price = v; }),
          imagePicker('Service Photo', svc.image, v => { svc.image = v; })
        );
        grid.append(box);
      });
      card.append(grid);
      body.append(card);
    }

    if (activeTab === 'story') {
      const st = document.createElement('section'); st.className = 'adm-card';
      st.innerHTML = '<h2>Our Story &amp; Philosophy</h2>';
      const sGrid = document.createElement('div'); sGrid.className = 'adm-grid'; sGrid.style.marginTop = '12px';
      sGrid.append(
        field('Story Headline', state.story.headline, v => { state.story.headline = v; }),
        field('Philosophy Quote', state.philosophy.quote, v => { state.philosophy.quote = v; }),
        field('Story Paragraphs (one per line)', state.story.paragraphs.join('\n'), v => { state.story.paragraphs = v.split('\n').filter(Boolean); }, true),
        field('Our Promise', state.story.promiseText, v => { state.story.promiseText = v; }, true)
      );
      st.append(sGrid, imagePicker('Our Story Featured Photo', state.story.image, v => { state.story.image = v; }));

      const fq = document.createElement('section'); fq.className = 'adm-card';
      const fHead = document.createElement('div'); fHead.className = 'adm-item-head';
      fHead.innerHTML = `<h2>Frequently Asked Questions (${state.faqs.items.length})</h2>`;
      const addF = document.createElement('button'); addF.type = 'button'; addF.className = 'adm-btn ghost'; addF.textContent = '+ Add FAQ';
      addF.onclick = () => { state.faqs.items.push({ id: 'faq-' + Date.now(), question: 'New question?', answer: 'Answer here.' }); render(); };
      fHead.append(addF); fq.append(fHead);
      const fList = document.createElement('div'); fList.style.cssText = 'display:grid;gap:12px;margin-top:12px';
      state.faqs.items.forEach((f, idx) => {
        const box = document.createElement('div'); box.className = 'adm-item';
        const top = document.createElement('div'); top.className = 'adm-item-head';
        top.innerHTML = `<strong>FAQ ${idx + 1}</strong>`;
        const del = document.createElement('button'); del.type = 'button'; del.className = 'adm-btn danger'; del.textContent = 'Delete'; del.onclick = () => { state.faqs.items.splice(idx, 1); render(); };
        top.append(del);
        box.append(top, field('Question', f.question, v => { f.question = v; }), field('Answer', f.answer, v => { f.answer = v; }, true));
        fList.append(box);
      });
      fq.append(fList);
      body.append(st, fq);
    }

    if (activeTab === 'banners') {
      [['about', 'About Page Banner'], ['services', 'Services Page Banner'], ['projects', 'Signature Styles Page Banner'], ['contact', 'Contact Page Banner']].forEach(([k, label]) => {
        body.append(renderSlidesCard(label + ' Slideshow', state.banners[k].slides));
      });
    }

    if (activeTab === 'contact') {
      const card = document.createElement('section'); card.className = 'adm-card';
      card.innerHTML = '<h2>Contact Details &amp; Brand Logo</h2>';
      const grid = document.createElement('div'); grid.className = 'adm-grid'; grid.style.marginTop = '12px';
      grid.append(
        field('Primary Phone', state.contact.phone1, v => { state.contact.phone1 = v; }),
        field('Secondary Phone', state.contact.phone2, v => { state.contact.phone2 = v; }),
        field('WhatsApp Number (digits only)', state.contact.whatsappDigits, v => { state.contact.whatsappDigits = v; }),
        field('Company Email', state.contact.email, v => { state.contact.email = v; }),
        field('Location', state.contact.location, v => { state.contact.location = v; }),
        field('Instagram Handle', state.contact.instagram, v => { state.contact.instagram = v; }),
        field('TikTok Handle', state.contact.tiktok, v => { state.contact.tiktok = v; }),
        field('Facebook Page', state.contact.facebook, v => { state.contact.facebook = v; })
      );
      card.append(grid, imagePicker('Brand Logo / Symbol', state.contact.logoUrl, v => { state.contact.logoUrl = v; $('#adm-logo').src = v; }));
      body.append(card);
    }
  }

  function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 15000);
  }

  $('#btn-preview').onclick = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      setStatus('Saved locally! Open index.html or projects.html in this browser to see your changes.');
    } catch (e) {
      setStatus('Could not save local preview (images may be too large for browser storage): ' + e.message);
    }
  };

  $('#btn-download-js').onclick = () => {
    const output =
      '// IMBA Design & Build — Generated by IMBA Admin Control Center\n' +
      'window.IMBA_LIBRARY = ' + JSON.stringify(window.IMBA_LIBRARY || [], null, 2) + ';\n' +
      'window.IMBA_DEFAULTS = ' + JSON.stringify(state, null, 2) + ';\n';
    downloadFile(output, 'site-defaults.js', 'application/javascript');
    setStatus('Downloaded site-defaults.js! Replace the site-defaults.js file in your IMBA-Website folder and re-upload to publish everywhere.');
  };

  $('#btn-export-json').onclick = () => {
    downloadFile(JSON.stringify(state, null, 2), 'imba-site-content.json', 'application/json');
    setStatus('Exported imba-site-content.json backup.');
  };

  $('#input-import-json').onchange = async e => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      state = deepMerge(window.IMBA_DEFAULTS, JSON.parse(await f.text()));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      render();
      setStatus('Imported backup JSON successfully.');
    } catch (err) {
      setStatus('Invalid JSON file: ' + err.message);
    }
  };

  $('#btn-reset').onclick = () => {
    if (!confirm('Reset all fields back to the built-in IMBA defaults?')) return;
    localStorage.removeItem(STORAGE_KEY);
    state = clone(window.IMBA_DEFAULTS);
    render();
    setStatus('Reset to built-in IMBA defaults.');
  };

  function setGateMsg(msg) {
    const el = $('#adm-gate-msg');
    el.textContent = msg || '';
    el.hidden = !msg;
  }

  function showGate(opts) {
    $('#adm-workspace').hidden = true;
    $('#adm-auth-gate').hidden = false;
    $('#adm-gate-logo').src = state.contact.logoUrl || 'assets/imba-symbol.jpg';
    $('#adm-gate-title').textContent = opts.title || 'Admin Sign-In';
    $('#adm-gate-note').textContent = opts.note || 'Sign in with an authorized IMBA administrator account to manage website content and media.';
    $('#adm-login-form').hidden = Boolean(opts.hideForm);
    $('#adm-gate-signout-row').hidden = !opts.showSignOut;
    $('#adm-local-unlock').hidden = !opts.showLocalUnlock;
    setGateMsg(opts.msg || '');
  }

  function unlockWorkspace(cloudAdmin) {
    $('#adm-auth-gate').hidden = true;
    $('#adm-workspace').hidden = false;
    $('#btn-publish').hidden = !cloudAdmin;
    $('#adm-logout').hidden = !cloudAdmin;
    render();
  }

  const isLocalDevice =
    window.location.protocol === 'file:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  // Gate editor tabs behind verified administrator sign-in
  if (cloudConfigured) {
    showGate({
      title: 'Admin Sign-In',
      note: 'Checking administrator session…',
      hideForm: true,
    });
    try {
      const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
      sbClient = createClient(cfg.url, cfg.anonKey);

      async function refreshCloud() {
        const { data: { user } } = await sbClient.auth.getUser();
        if (!user) {
          sbAdmin = false;
          showGate({
            title: 'Admin Sign-In',
            note: 'Sign in with an authorized IMBA administrator account to manage website content and media.',
            hideForm: false,
            showSignOut: false,
            showLocalUnlock: false,
          });
          return;
        }
        const { data: role, error: roleError } = await sbClient.from('user_roles').select('role').eq('user_id', user.id).eq('role', 'admin').maybeSingle();
        if (roleError || !role || !user.email_confirmed_at || !isApprovedEmail(user.email)) {
          sbAdmin = false;
          showGate({
            title: 'Administrator access required',
            note: 'Signed in as ' + user.email + '. This account does not have administrator permissions for the IMBA Control Center.',
            hideForm: true,
            showSignOut: true,
            showLocalUnlock: false,
          });
          return;
        }
        sbAdmin = true;
        const { data: row } = await sbClient.from('site_content').select('value').eq('key', CONTENT_KEY).maybeSingle();
        if (row?.value) state = deepMerge(window.IMBA_DEFAULTS, row.value);
        unlockWorkspace(true);
        setStatus('Connected to live backend as ' + user.email + '. Click Publish Live (Cloud) to update everyone.');
      }

      $('#adm-login-form').onsubmit = async e => {
        e.preventDefault();
        const email = $('#adm-email').value.trim();
        const password = $('#adm-password').value;
        if (!isApprovedEmail(email)) { setGateMsg('Use an approved IMBA administrator email address.'); return; }
        if (authMode === 'signup' && password.length < 12) { setGateMsg('Choose a password with at least 12 characters.'); return; }
        if (authMode === 'signup' && password !== $('#adm-confirm-password').value) { setGateMsg('Passwords do not match.'); return; }
        $('#adm-login-submit').disabled = true;
        $('#adm-auth-toggle').disabled = true;
        try {
          if (authMode === 'signup') {
            const { error } = await sbClient.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + '/admin.html' } });
            if (error) throw error;
            setGateMsg('Confirmation email sent. Verify your email, then sign in to activate administrator access.');
          } else {
            const { error } = await sbClient.auth.signInWithPassword({ email, password });
            if (error) throw error;
            await refreshCloud();
          }
        } catch (error) {
          setGateMsg('Authentication failed: ' + error.message);
        } finally {
          $('#adm-login-submit').disabled = false;
          $('#adm-auth-toggle').disabled = false;
        }
      };

      const doSignOut = async () => {
        localStorage.removeItem(STORAGE_KEY);
        await sbClient.auth.signOut();
        await refreshCloud();
        setGateMsg('Signed out.');
      };
      $('#adm-logout').onclick = doSignOut;
      $('#adm-gate-logout').onclick = doSignOut;

      $('#btn-publish').onclick = async () => {
        setStatus('Publishing live changes…');
        const { error } = await sbClient.from('site_content').upsert(
          { key: CONTENT_KEY, value: state, updated_at: new Date().toISOString() },
          { onConflict: 'key' }
        );
        if (error) { setStatus('Publish failed: ' + error.message); return; }
        localStorage.removeItem(STORAGE_KEY);
        setStatus('Published live! Refresh the public website to see your updates.');
      };

      await refreshCloud();
    } catch (e) {
      showGate({
        title: 'Admin Sign-In',
        note: 'Could not initialize cloud sign-in. Check your supabase-config.js settings.',
        hideForm: true,
        msg: e.message,
      });
    }
  } else if (isLocalDevice) {
    showGate({
      title: 'Admin Sign-In',
      note: 'Public visitors cannot access the editor on hosted websites without administrator sign-in.',
      hideForm: true,
      showLocalUnlock: true,
    });
    $('#btn-local-unlock').onclick = () => {
      unlockWorkspace(false);
      setStatus('Local offline mode active — click Download site-defaults.js when ready to update your static site.');
    };
  } else {
    showGate({
      title: 'Admin Sign-In',
      note: 'Administrator sign-in is required. Configure supabase-config.js (see SETUP-GUIDE.md) to enable secure online sign-in on this host.',
      hideForm: true,
    });
  }
})();
