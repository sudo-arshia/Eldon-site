/* Page interactions, ported from the design brief.
   WordPress supplies content through window.eldonData; without it the built-in copy is used. */
(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const data = window.eldonData || {};

  const TABS = data.tabs || [
    ['Craft', 'Every joint, finish and detail is held to a master craftsman’s standard. We build slowly where it matters, so our work looks as good in thirty years as it does on handover.'],
    ['Integrity', 'Fixed programmes, transparent costs and one accountable team from first drawing to final inspection. From historic restorations to contemporary developments, every promise is delivered.'],
    ['Legacy', 'Since 1997 we have shaped some of London’s most considered buildings, and we design each one to be loved and used by the generations that follow.'],
  ];
  const SERVICES = data.services || [
    { t: 'Construction', p: 'New build construction for residential, commercial and mixed-use developments, delivered to programme and budget.', pts: ['Ground-up new build', 'Mixed-use schemes', 'Design and build', 'Structural frames'], d: 'M10 36V8h14v28M24 16h8v20M4 36h32M15 14h4M15 20h4M15 26h4' },
    { t: 'Refurbishment', p: 'Transforming existing spaces with precision, from full interior strip-outs to discreet, high-end upgrades.', pts: ['Full interior fit-out', 'Basement conversions', 'Retrofit and upgrades', 'Occupied refits'], d: 'M8 32L28 12M32 8l-4 4 4 4 4-4M12 8l20 24' },
    { t: 'Development', p: 'Land acquisition, planning and development advisory from first concept through to completion.', pts: ['Site appraisal', 'Planning strategy', 'Joint ventures', 'Project delivery'], d: 'M6 36V18l14-10 14 10v18M14 36V24h12v12M4 36h32' },
    { t: 'Heritage', p: 'Specialists in sensitive restoration and conservation of listed and period buildings.', pts: ['Listed buildings', 'Facade restoration', 'Traditional trades', 'Conservation advice'], d: 'M20 36V18M20 24C10 24 8 14 8 8c10 0 12 6 12 16zM20 20c8 0 12-6 12-12-8 0-12 4-12 12z' },
  ];
  const PROJECTS = data.projects || [
    { n: 'Belgravia Residence', t: 'Private Residence', cat: 'Residential', y: '2024', pos: '12% 72%', size: '330%', d: 'A complete reimagining of a Grade II stucco townhouse, with a glazed rear extension and a lower-ground spa.', v: '£28M', s: '14,200 sq ft' },
    { n: 'Hampstead Modern', t: 'New Build', cat: 'Residential', y: '2023', pos: '88% 62%', size: '300%', d: 'A zero-carbon family home in brick and glass, set into a sloping garden with views over the Heath.', v: '£14M', s: '9,800 sq ft' },
    { n: 'Marylebone Apartments', t: 'Residential Development', cat: 'Commercial', y: '2024', pos: '52% 88%', size: '270%', d: 'Forty-two apartments behind a restored Edwardian facade, with a landscaped courtyard and residents’ lounge.', v: '£96M', s: '68,000 sq ft' },
    { n: 'Thames Quay Offices', t: 'Commercial Fit-out', cat: 'Commercial', y: '2022', pos: '30% 45%', size: '290%', d: 'Eight floors of workspace on the river, delivered in a live building without a single day of lost tenancy.', v: '£42M', s: '120,000 sq ft' },
    { n: 'St. Ann’s Hall', t: 'Heritage Restoration', cat: 'Heritage', y: '2021', pos: '72% 92%', size: '340%', d: 'Careful conservation of a Victorian civic hall, restoring original plasterwork, timber and stained glass.', v: '£9M', s: '22,500 sq ft' },
    { n: 'The Foundry', t: 'Heritage Conversion', cat: 'Heritage', y: '2023', pos: '5% 50%', size: '310%', d: 'A former iron foundry turned into studios and galleries, keeping its cast-iron frame and brickwork intact.', v: '£21M', s: '31,000 sq ft' },
  ];
  const CONTACT = data.email || 'hello@eldonconstruction.co.uk';

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };

  // A row of toggle buttons; returns a function that selects one by index.
  function chips(host, labels, onPick) {
    if (!host) return () => {}; // not every WordPress page has every section
    const buttons = labels.map((label, i) => {
      const b = el('button', '', label);
      b.type = 'button';
      b.addEventListener('click', () => pick(i));
      host.appendChild(b);
      return b;
    });
    function pick(i) {
      buttons.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
      onPick(i);
    }
    pick(0);
    return pick;
  }

  const scrollToId = id => $('#' + id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });

  // About tabs
  if (TABS.length) chips($('#tabs'), TABS.map(t => t[0]), i => { $('#tab-text').textContent = TABS[i][1]; });

  // Enquiry type
  const TYPES = SERVICES.length ? SERVICES.map(s => s.t) : ['General'];
  let type = TYPES[0];
  const pickType = chips($('#types'), TYPES, i => { type = TYPES[i]; });

  // Services
  if ($('#svc-list')) {
    let service = 0;
    const svcButtons = SERVICES.map((s, i) => {
      const b = el('button');
      b.type = 'button';
      b.append(el('small', '', '0' + (i + 1)), el('span', '', s.t), el('i', '', '→'));
      ['click', 'mouseenter', 'focus'].forEach(ev => b.addEventListener(ev, () => pickService(i)));
      $('#svc-list').appendChild(b);
      return b;
    });
    function pickService(i) {
      service = i;
      const s = SERVICES[i];
      if (!s) return;
      svcButtons.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
      $('#svc-icon').setAttribute('d', s.d);
      $('#svc-title').textContent = s.t;
      $('#svc-text').textContent = s.p;
      $('#svc-points').replaceChildren(...s.pts.map(p => el('li', '', p)));
    }
    pickService(0);
    $('#svc-enquire').addEventListener('click', () => { pickType(service); scrollToId('cta'); });
  }

  // Projects and detail dialog
  if ($('#grid') && $('#modal')) {
    const modal = $('#modal');
    let open = null;
    // A project has its own photograph, or a crop of the shared sample sheet.
    const crop = (node, p) => {
      node.style.backgroundImage = p.img ? `url("${encodeURI(p.img)}")` : '';
      node.style.backgroundPosition = p.pos || 'center';
      node.style.backgroundSize = p.size || 'cover';
    };
    const FILTERS = ['All', ...new Set(PROJECTS.map(p => p.cat).filter(Boolean))];
    const cards = PROJECTS.map(p => {
      const b = el('button', 'card');
      b.type = 'button';
      const img = el('div', 'card__img'); crop(img, p);
      const text = el('div', 'card__text');
      text.append(el('b', '', p.n), el('span', '', p.t));
      b.append(img, el('div', 'card__shade'), el('div', 'card__year', p.y), text, el('span', 'card__arrow', '↗'));
      b.addEventListener('click', () => {
        open = p;
        const values = { ...p, meta: [p.t, p.y].filter(Boolean).join(' · ') };
        modal.querySelectorAll('[data-m]').forEach(n => {
          n.textContent = values[n.dataset.m] || '';
          if (n.parentElement.parentElement.classList.contains('modal__facts')) n.parentElement.hidden = !values[n.dataset.m];
        });
        crop(modal.querySelector('.modal__img'), p);
        modal.showModal();
      });
      return b;
    });
    chips($('#filters'), FILTERS, i => {
      $('#grid').replaceChildren(...cards.filter((_, k) => i === 0 || PROJECTS[k].cat === FILTERS[i]));
    });
    modal.querySelector('.modal__close').addEventListener('click', () => modal.close());
    modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });
    $('#modal-enquire').addEventListener('click', () => {
      pickType(Math.max(0, TYPES.indexOf(open.cat === 'Heritage' ? 'Heritage' : 'Construction')));
      modal.close();
      scrollToId('cta');
    });
  }

  // Enquiry form. WordPress sends it from the server; the static copy opens the visitor's email app.
  if ($('#form')) {
    const form = $('#form');
    const note = form.querySelector('.form__note');
    form.addEventListener('input', () => { note.textContent = ''; });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const fields = Object.fromEntries(new FormData(form));
      const name = fields.name.trim(), email = fields.email.trim(), msg = fields.msg;
      if (!name) { note.textContent = 'Please enter your name.'; return; }
      if (!/^\S+@\S+\.\S+$/.test(email)) { note.textContent = 'Please enter a valid email address.'; return; }
      if (!data.endpoint) {
        const subject = encodeURIComponent(`${type} enquiry from ${name}`);
        const body = encodeURIComponent(`${msg}\n\n${name}\n${email}`);
        location.href = `mailto:${CONTACT}?subject=${subject}&body=${body}`;
        note.textContent = `Your email app should open with the message ready to send. If it doesn’t, write to ${CONTACT}.`;
        return;
      }
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      note.textContent = 'Sending…';
      try {
        const r = await fetch(data.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': data.nonce },
          body: JSON.stringify({ name, email, message: msg, type, website: fields.website || '' }),
        });
        const reply = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(reply.message || '');
        form.reset();
        note.textContent = reply.message || 'Thank you. We have your enquiry.';
      } catch (err) {
        note.textContent = err.message || `The message could not be sent. Please write to ${CONTACT}.`;
      } finally {
        button.disabled = false;
      }
    });
  }

  // Light and dark
  const root = document.documentElement, themeBtn = $('.theme-btn');
  const saved = () => { try { return localStorage.getItem('eldon-theme'); } catch (e) { return null; } };
  const setTheme = dark => {
    root.classList.toggle('dark', dark);
    themeBtn?.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  };
  setTheme(root.classList.contains('dark'));
  themeBtn?.addEventListener('click', () => {
    const dark = !root.classList.contains('dark');
    setTheme(dark);
    try { localStorage.setItem('eldon-theme', dark ? 'dark' : 'light'); } catch (e) {}
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => { if (!saved()) setTheme(e.matches); });

  // Header, top fade, active link and progress bar
  const header = $('.header'), nav = $('.nav'), menu = $('.menu-btn'), bar = $('.progress div');
  const closeMenu = () => { nav?.classList.remove('is-open'); menu?.setAttribute('aria-expanded', false); };
  menu?.addEventListener('click', () => menu.setAttribute('aria-expanded', nav.classList.toggle('is-open')));
  nav?.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
  const glass = $('.top-glass');
  // Whatever crosses into the top 15% of the screen dissolves towards the edge.
  const fading = $$('.hero__below > *, .block .panel, .footer');
  function fadeTop() {
    const line = innerHeight * 0.15, edge = innerHeight * 0.025;
    const tops = fading.map(n => n.getBoundingClientRect().top); // read everything before changing anything
    fading.forEach((n, i) => {
      const top = tops[i];
      const active = top < line && scrollY > 0;
      n.classList.toggle('is-fading', active);
      if (!active) return;
      n.style.setProperty('--fade-from', (edge - top) + 'px');
      n.style.setProperty('--fade-mid', ((edge + line) / 2 - top) + 'px');
      n.style.setProperty('--fade-to', (line - top) + 'px');
    });
  }
  let last = scrollY;
  function onScroll() {
    const y = scrollY;
    if (Math.abs(y - last) > 2) {
      if (y > last) closeMenu();
      last = y;
    }
    header.classList.toggle('is-solid', y > 40);
    glass?.classList.toggle('is-on', y > 40);
    fadeTop();
    if (bar) bar.style.height = (y / Math.max(1, document.documentElement.scrollHeight - innerHeight) * 100) + '%';
    let active = '';
    ['about', 'services', 'projects', 'cta'].forEach(id => {
      const section = $('#' + id + ' .reveal');
      if (section && section.getBoundingClientRect().top < innerHeight * 0.55) active = id;
    });
    $$('.nav .nav__link').forEach(a => a.classList.toggle('is-active', !!active && a.hash === '#' + active));
  }
  // however often scroll fires, do the work once per drawn frame
  let queued = false;
  const queueScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; onScroll(); });
  };
  addEventListener('scroll', queueScroll, { passive: true });
  addEventListener('resize', queueScroll);
  // panels move while they reveal, and change height when filtered
  document.addEventListener('transitionend', fadeTop);
  $('#filters')?.addEventListener('click', fadeTop);
  onScroll();

  // The big logo drifts out of focus as the first screen scrolls away, and sharpens on the way back.
  // It replaces the top fade for this one element.
  const brand = $('.hero__brand');
  if (brand && !reduce) {
    const goal = () => Math.min(1, Math.max(0, scrollY / (innerHeight * 0.4)));
    let shown = goal(), running = false;
    const paint = () => {
      const t = 1 - shown;
      brand.style.opacity = shown ? t : '';
      brand.style.transform = shown ? `translateY(${-24 * shown}px) scale(${0.96 + 0.04 * t})` : '';
      brand.style.filter = shown ? `blur(${10 * shown}px)` : '';
    };
    const step = () => {
      const g = goal();
      shown += (g - shown) * 0.18; // ease towards the scroll position
      if (Math.abs(g - shown) < 0.002) shown = g;
      paint();
      running = shown !== g;
      if (running) requestAnimationFrame(step);
    };
    const wake = () => { if (!running) { running = true; requestAnimationFrame(step); } };
    paint();
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', wake);
  }

  // Reveal on scroll, and count the figures up once
  if (reduce || !('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('js');
  const reveal = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    e.target.querySelectorAll('[data-count]').forEach(countUp);
    reveal.unobserve(e.target);
  }), { threshold: 0.12 });
  $$('.reveal').forEach(n => reveal.observe(n));

  function countUp(n) {
    const { count, prefix = '', suffix = '', dp = 0 } = n.dataset;
    const t0 = performance.now();
    (function step(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / 2200));
      n.textContent = prefix + (count * (1 - Math.pow(1 - k, 3))).toFixed(dp) + suffix;
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
})();
