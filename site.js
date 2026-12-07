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
    const makeCard = p => {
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
    };
    const cards = PROJECTS.map(makeCard);
    const grid = $('#grid');
    let animate = false, pick = null;
    // back to every project, without a transition of its own
    const showAll = () => { animate = false; pick(0); };
    const box = reduce ? null : projectShow($('#projects'), cards, grid, showAll);
    pick = chips($('#filters'), FILTERS, i => {
      const list = cards.filter((_, k) => i === 0 || PROJECTS[k].cat === FILTERS[i]);
      if (box && animate) box.swap(list);
      else grid.replaceChildren(...list);
      animate = true;
    });
    box?.start();
    modal.querySelector('.modal__close').addEventListener('click', () => modal.close());
    modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });
    $('#modal-enquire').addEventListener('click', () => {
      pickType(Math.max(0, TYPES.indexOf(open.cat === 'Heritage' ? 'Heritage' : 'Construction')));
      modal.close();
      scrollToId('cta');
    });
  }

  // Featured projects, on one pinned screen: as the visitor scrolls, the project tiles fly in from
  // the distance around the heading, then those same tiles come together into one box, where they
  // can be filtered by category. With reduced motion there is only the box.
  function projectShow(section, cards, grid, showAll) {
    const panel = section?.querySelector('.panel');
    const head = panel?.querySelector('.projects__head');
    const heading = head?.firstElementChild;
    if (!heading || !cards.length) return null;
    const filters = head.querySelector('.chips');

    const clamp = v => Math.min(1, Math.max(0, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const smooth = t => t * t * (3 - 2 * t);
    const make = cls => { const n = document.createElement('div'); n.className = cls; return n; };

    const fly = make('fly'), stage = make('fly__stage'), title = heading.cloneNode(true), back = make('box__bg');
    title.className = 'fly__title';
    title.setAttribute('aria-hidden', 'true'); // the box carries the real heading
    fly.style.height = 300 + Math.min(cards.length, 12) * 8 + 'vh';
    panel.classList.remove('reveal', 'is-in');
    panel.classList.add('box');
    panel.prepend(back);
    stage.append(title, panel);
    fly.append(stage);
    section.append(fly);
    section.classList.add('block--tunnel');

    const total = cards.length, half = Math.ceil(total / 2);
    let size, shown = 0, running = false, turn = 0;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    // 0 as the section reaches mid-screen, 1 as it lets go
    const goal = () => clamp((size.h * 0.5 - fly.getBoundingClientRect().top) / (fly.offsetHeight - size.h * 0.5));

    // choose columns and tile height so that every project fits the box on one screen
    function measure() {
      const w = stage.clientWidth, h = stage.clientHeight, small = w < 768;
      const top = Math.max(0, $('.header')?.getBoundingClientRect().bottom || 0);
      const css = getComputedStyle(panel), gridCss = getComputedStyle(grid);
      const pad = parseFloat(css.paddingTop) + parseFloat(css.paddingBottom) + 2;
      const gap = parseFloat(gridCss.rowGap) || 0;
      const headH = head.offsetHeight + parseFloat(getComputedStyle(head).marginBottom);
      const room = (h - top - 12 - pad - headH) * (h < 500 ? 1 : 0.8), width = grid.clientWidth;
      let best = null;
      for (let cols = 1; cols <= total; cols++) {
        const rows = Math.ceil(total / cols);
        const cw = (width - (cols - 1) * gap) / cols;
        const ch = Math.min((room - (rows - 1) * gap) / rows, cw * 1.25, 320);
        const score = Math.min(cw, ch * 1.35);
        if (!best || score > best.score) best = { cols, rows, cw, ch, score };
      }
      const tile = Math.floor(Math.max(64, best.ch));
      grid.style.gridTemplateColumns = `repeat(${best.cols}, minmax(0, 1fr))`;
      grid.style.setProperty('--tile-h', tile + 'px');
      grid.classList.toggle('is-compact', best.cw < 190 || tile < 140);
      grid.classList.toggle('is-tiny', tile < 100);
      // the top of the box stays put when a category leaves fewer tiles
      const full = pad + headH + best.rows * tile + (best.rows - 1) * gap;
      panel.style.top = Math.round(top + Math.max(6, (h - top - full) / 2)) + 'px';
      title.style.top = Math.round(top + (h - top) / 2) + 'px';
      size = { w, h, small, top, titleHalf: title.offsetHeight / 2 };
    }

    function paint() {
      const { w, h, small, top, titleHalf } = size;
      const middle = top + (h - top) / 2;
      const list = [...grid.children], n = list.length, upper = Math.ceil(n / 2);
      // read every slot before moving any tile
      const slots = list.map(c => ({
        w: c.offsetWidth, h: c.offsetHeight,
        x: panel.offsetLeft + panel.clientLeft + grid.offsetLeft + c.offsetLeft + c.offsetWidth / 2,
        y: panel.offsetTop + panel.clientTop + grid.offsetTop + c.offsetTop + c.offsetHeight / 2,
      }));
      list.forEach((card, i) => {
        const slot = slots[i], above = i < upper;
        const row = above ? upper : n - upper, k = above ? i : i - upper;
        const rank = (above ? k * 2 : k * 2 + 1) / Math.max(1, total - 1); // above and below take turns
        const come = clamp((shown - 0.02 - rank * 0.28) / 0.18);
        const join = smooth(clamp((shown - 0.52 - rank * 0.12) / 0.18));
        if (join === 1) {
          card.style.transform = card.style.opacity = card.style.zIndex = card.style.pointerEvents = '';
          card.classList.remove('is-flying');
          return;
        }
        // where it hovers: one loose row above the heading, one below
        const room = (h - top) / 2 - titleHalf - 20;
        const wide = w * (small ? 0.98 : 0.9) / Math.max(row, 1);
        const scale = Math.min(wide * (small ? 0.92 : 0.74) / slot.w, Math.max(60, room) * 0.94 / slot.h, 1);
        const hx = w / 2 + ((k + 0.5) / row - 0.5) * w * (small ? 0.98 : 0.9);
        const arc = row > 2 && k > 0 && k < row - 1 ? 8 : -8; // the outer tiles sit a little closer in
        const hy = middle + (above ? -1 : 1) * (titleHalf + 11 + slot.h * scale / 2 + Math.max(0, room - slot.h * scale) * 0.4 + arc);
        const tilt = (i % 2 ? -1 : 1) * (3 + (i % 4) * 1.5);
        // in from far away, towards its hovering place
        const near = 1200 / (1200 + 1700 * Math.pow(1 - come, 3));
        const drift = (1 - join) * come;
        const fx = w / 2 + (hx - w / 2) * near - pointer.x * 26 * drift;
        const fy = middle + (hy - middle) * near - pointer.y * 22 * drift;
        const x = lerp(fx, slot.x, join) - slot.x;
        const y = lerp(fy, slot.y, join) - slot.y;
        const opacity = clamp(come * 2.2);
        card.classList.add('is-flying');
        card.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${lerp(scale * near, 1, join).toFixed(4)}) rotate(${(tilt * (1 - join) * (2 - come)).toFixed(2)}deg)`;
        card.style.opacity = opacity.toFixed(3);
        card.style.zIndex = Math.round(near * 100);
        card.style.pointerEvents = opacity > 0.4 ? 'auto' : 'none';
      });

      // the heading holds the centre until the box takes over
      const leave = clamp((shown - 0.5) / 0.1);
      title.style.opacity = (Math.min(1, 0.25 + shown * 5) * (1 - leave)).toFixed(3);
      title.style.transform = `scale(${(lerp(0.8, 1, clamp(shown / 0.45)) + leave * 0.12).toFixed(3)})`;
      const rise = smooth(clamp((shown - 0.5) / 0.18));
      back.style.opacity = rise.toFixed(3);
      back.style.transform = rise < 1 ? `translateY(${((1 - rise) * 70).toFixed(1)}px) scale(${(0.94 + 0.06 * rise).toFixed(4)})` : '';
      filters.style.opacity = clamp((shown - 0.74) / 0.1).toFixed(3);
      filters.style.pointerEvents = shown > 0.8 ? '' : 'none';
    }

    // once the box has come apart again, every project takes part in the flight
    function restore() {
      if (shown >= 0.5 || grid.children.length === total) return;
      turn++;
      const had = new Set(grid.children);
      cards.forEach(c => c.getAnimations().forEach(a => a.cancel()));
      grid.style.minHeight = '';
      showAll();
      cards.filter(c => !had.has(c)).forEach(c => c.animate([{ opacity: 0, offset: 0 }], { duration: 400 }));
    }

    function step() {
      const g = goal();
      shown += (g - shown) * 0.12; // glide after the scroll position
      pointer.x += (pointer.tx - pointer.x) * 0.08;
      pointer.y += (pointer.ty - pointer.y) * 0.08;
      running = Math.abs(g - shown) > 0.0005 || Math.abs(pointer.tx - pointer.x) + Math.abs(pointer.ty - pointer.y) > 0.004;
      if (!running) shown = g;
      restore();
      paint();
      if (running) requestAnimationFrame(step);
    }
    const wake = () => { if (!running) { running = true; requestAnimationFrame(step); } };

    // a change of category: the old set fades away, the new one fades in tile by tile
    async function swap(list) {
      const mine = ++turn;
      const old = [...grid.children];
      old.forEach(c => c.getAnimations().forEach(a => a.cancel()));
      const from = grid.offsetHeight;
      grid.style.minHeight = from + 'px';
      await Promise.all(old.map((c, i) => c.animate([{ opacity: 1 }, { opacity: 0, scale: 0.92, translate: '0 14px' }],
        { duration: 240, delay: i * 25, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {})));
      if (mine !== turn) return; // another category was picked meanwhile
      old.forEach(c => c.getAnimations().forEach(a => a.cancel()));
      grid.replaceChildren(...list);
      grid.style.minHeight = '';
      const to = grid.offsetHeight;
      if (to !== from) grid.animate([{ height: from + 'px' }, { height: to + 'px' }], { duration: 450, easing: 'cubic-bezier(.22,.61,.36,1)' });
      list.forEach((c, i) => c.animate([{ opacity: 0, scale: 0.92, translate: '0 22px' }, { opacity: 1, scale: 1, translate: '0 0' }],
        { duration: 520, delay: 80 + i * 70, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'backwards' }));
      paint();
    }

    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', () => { measure(); wake(); });
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      stage.addEventListener('pointermove', e => {
        pointer.tx = (e.clientX / innerWidth - 0.5) * 2;
        pointer.ty = (e.clientY / innerHeight - 0.5) * 2;
        wake();
      }, { passive: true });
    }
    // keyboard users: moving into the box scrolls on to where it is assembled
    panel.addEventListener('focusin', e => {
      if (!e.target.matches(':focus-visible') || goal() >= 0.84) return;
      const start = fly.getBoundingClientRect().top + scrollY - size.h * 0.5;
      scrollTo({ top: start + (fly.offsetHeight - size.h * 0.5) * 0.9 });
    });

    return {
      swap,
      start() {
        measure(); shown = goal(); paint();
        document.fonts?.ready.then(() => { measure(); paint(); });
      },
    };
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

  // Header, top fade, active link and progress bar
  const header = $('.header'), nav = $('.nav'), menu = $('.menu-btn'), bar = $('.progress div');
  const closeMenu = () => { nav?.classList.remove('is-open'); menu?.setAttribute('aria-expanded', false); };
  menu?.addEventListener('click', () => menu.setAttribute('aria-expanded', nav.classList.toggle('is-open')));
  nav?.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
  const glass = $('.top-glass');
  // Whatever crosses into the top 10% of the screen dissolves towards the edge.
  const fading = $$('.hero__below > *, .block .panel, .footer');
  function fadeTop() {
    const line = Math.max(innerHeight * 0.1, 72);
    // read everything before changing anything
    const tops = fading.map(n => n.getBoundingClientRect().top);
    // the pinned project box rests inside the fade zone, so its fade starts only as it leaves
    const rests = fading.map(n => (n.classList.contains('box') ? Math.min(line, n.offsetTop - 1) : line));
    fading.forEach((n, i) => {
      const top = tops[i], line = rests[i], edge = line / 6;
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
      const section = $('#' + id + ' .fly') || $('#' + id + ' .reveal');
      if (section && section.getBoundingClientRect().top < innerHeight * 0.55) active = id;
    });
    $$('.nav .nav__link').forEach(a => a.classList.toggle('is-active', a.hash === '#' + (active || 'top')));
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
