/* Scroll-driven background film.
   The film is a sequence of still images drawn on a canvas, so scrolling never
   waits for a video decoder and behaves the same on desktop, phone and tablet.
   Each website section is pinned to a moment in the film; scrolling between
   sections plays the footage in between.

   Two layers of images (built by tools/build-frames.sh):
     preview  1 per second, small, loaded up front: there is always a picture that moves
     sharp   12 per second, loaded around the current position and released behind it */
(() => {
  const host = document.querySelector('.film');
  if (!host) return;
  const base = (host.dataset.base || 'assets/film/').replace(/\/?$/, '/');
  const stills = (host.dataset.stills || 'assets/img/').replace(/\/?$/, '/');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;

  const DURATION = 89; // seconds of film
  const FPS = 12;      // sharp frames per second
  const COUNT = DURATION * FPS;
  // section id -> second of the film showing when that section reaches mid-screen
  const CUES = [['about', 5.9], ['services', 22.6], ['projects', 36.5], ['cta', 59]];
  // scene stills: shown before the first frame arrives, and instead of the film for reduced motion
  const SCENES = [['city', 0], ['wharf', 5.9], ['bridge', 22.6], ['night', 36.5],
    ['gardens', 53.5], ['river', 59], ['tower', 73], ['wembley', 78.5]];

  const still = new Image();
  still.alt = '';
  still.className = 'film__still is-on';
  host.appendChild(still);
  let stillName = '';
  function showStill(t) {
    let name = SCENES[0][0];
    SCENES.forEach(([n, from]) => { if (t >= from - 0.01) name = n; });
    if (name !== stillName) { stillName = name; still.src = `${stills}${name}.webp`; }
  }

  const canvas = document.createElement('canvas');
  host.appendChild(canvas);
  const ctx = canvas.getContext('2d', { alpha: false });

  // A stable viewport height: unlike innerHeight it does not change while a
  // phone's browser bars slide in and out during a swipe.
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100lvh;visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);
  const viewHeight = () => probe.offsetHeight || innerHeight;

  /* ---- scroll position -> film time ---- */
  let anchors = [[0, 0], [1, DURATION]], target = 0;

  function measure() {
    const vh = viewHeight();
    const max = Math.max(1, document.documentElement.scrollHeight - vh);
    anchors = [[0, 0]];
    CUES.forEach(([id, t]) => {
      const el = document.getElementById(id);
      if (!el) return;
      const y = el.getBoundingClientRect().top + scrollY - vh * 0.5;
      anchors.push([Math.min(max, Math.max(anchors[anchors.length - 1][0] + 1, y)), t]);
    });
    anchors.push([Math.max(max, anchors[anchors.length - 1][0] + 1), DURATION]);
    read();
  }

  function read() {
    let i = 1;
    while (i < anchors.length - 1 && scrollY > anchors[i][0]) i++;
    const [y0, t0] = anchors[i - 1], [y1, t1] = anchors[i];
    const k = Math.min(1, Math.max(0, (scrollY - y0) / (y1 - y0)));
    target = t0 + (t1 - t0) * k;
  }

  /* ---- which image set suits this screen ---- */
  let set = null, generation = 0;
  const sharp = new Map();   // frame index -> ImageBitmap
  const preview = new Map(); // second -> ImageBitmap
  const pending = new Map(); // key -> AbortController
  const failed = new Map();  // key -> time after which to retry
  let rest = 0;              // after a failure, pause briefly instead of hammering a struggling server

  function pickSet() {
    const w = innerWidth, h = viewHeight();
    if (h > w) return { dir: 'p', small: 'sp', w: 608, h: 1080, keep: touch ? 28 : 36 };
    if (touch || w * Math.min(devicePixelRatio, 2) <= 1350) return { dir: 'm', small: 's', w: 1280, h: 720, keep: touch ? 24 : 40 };
    return { dir: 'l', small: 's', w: 1920, h: 1080, keep: 30 };
  }

  function useSet() {
    const next = pickSet();
    if (set && next.dir === set.dir) return;
    const previewChanged = !set || next.small !== set.small;
    set = next;
    generation++;
    pending.forEach(c => c.abort());
    pending.clear();
    failed.clear();
    sharp.forEach(b => b.close());
    sharp.clear();
    if (previewChanged) { preview.forEach(b => b.close()); preview.clear(); }
    drawnKey = '';
  }

  /* ---- loading ---- */
  const decode = blob => {
    if ('createImageBitmap' in window) return createImageBitmap(blob);
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => { img.close = () => URL.revokeObjectURL(img.src); resolve(img); };
      img.onerror = reject;
      img.src = URL.createObjectURL(blob);
    });
  };

  function request(isSharp, n) {
    const key = (isSharp ? 'f' : 's') + n;
    const store = isSharp ? sharp : preview;
    if (store.has(n) || pending.has(key) || (failed.get(key) || 0) > performance.now()) return false;
    const control = new AbortController(), gen = generation;
    pending.set(key, control);
    fetch(`${base}${isSharp ? set.dir : set.small}/${String(n).padStart(4, '0')}.webp`, { signal: control.signal })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })
      .then(decode)
      .then(bitmap => {
        if (gen !== generation) { bitmap.close(); return; }
        store.set(n, bitmap);
        if (isSharp) release();
      })
      .catch(e => {
        if (gen !== generation || e.name === 'AbortError') return;
        failed.set(key, performance.now() + 5000);
        rest = performance.now() + 700;
      })
      .finally(() => { if (pending.get(key) === control) pending.delete(key); if (gen === generation) pump(); });
    return true;
  }

  // Preview order: every 8th second first, then fill the gaps.
  const previewOrder = [];
  [8, 4, 2, 1].forEach(step => {
    for (let n = 0; n < DURATION; n += step) if (!previewOrder.includes(n)) previewOrder.push(n);
  });

  let current = 0, heading = 1, speed = 0; // film seconds, direction, seconds of film per second

  // Frames worth having right now, most urgent first.
  function wanted() {
    const here = Math.round(current * FPS), there = Math.round(target * FPS);
    const list = [];
    const add = n => { if (n >= 0 && n < COUNT && !list.includes(n)) list.push(n); };
    add(here); add(here + heading); add(there);
    // racing past: frames along the way would arrive too late, so prepare the destination
    if (speed > 10) {
      for (let k = 1; k <= 4; k++) { add(there + k); add(there - k); }
      return list;
    }
    // when moving fast, fetch every 2nd or 4th frame so loading keeps ahead
    const stride = speed > 6 ? 4 : speed > 2 ? 2 : 1;
    const ahead = Math.floor(set.keep * 0.6), behind = Math.floor(set.keep * 0.2);
    for (let k = 1; k <= ahead && list.length < ahead; k++) add(Math.round(here / stride) * stride + k * stride * heading);
    for (let k = 1; k <= behind; k++) add(here - k * heading);
    for (let k = -3; k <= 3; k++) add(there + k);
    return list.slice(0, set.keep - 2);
  }

  let queue = [];
  function pump() {
    if (reduce || !set || performance.now() < rest) return;
    const MAX = 6;
    // the preview goes first, but always leaves room for the frame on screen
    const near = Math.round(current);
    if (pending.size < MAX && near < DURATION) request(false, near);
    const previewDone = preview.size >= DURATION;
    let sharpSlots = previewDone ? MAX : 2;
    for (const n of queue) {
      if (pending.size >= MAX || sharpSlots <= 0) break;
      if (request(true, n) || pending.has('f' + n)) sharpSlots--;
    }
    if (!previewDone) {
      for (const n of previewOrder) {
        if (pending.size >= MAX) break;
        request(false, n);
      }
    }
  }

  // Decoded frames take a lot of memory: let go of those furthest from view.
  function release() {
    if (sharp.size <= set.keep) return;
    const keep = new Set(queue);
    [...sharp.keys()]
      .sort((a, b) => (keep.has(a) - keep.has(b)) || Math.abs(b - current * FPS) - Math.abs(a - current * FPS))
      .slice(0, sharp.size - set.keep)
      .forEach(n => { sharp.get(n).close(); sharp.delete(n); });
  }

  function schedule() {
    queue = wanted();
    const keep = new Set(queue);
    // drop downloads left far behind (frames are small, so near misses are allowed to finish)
    pending.forEach((control, key) => {
      if (key[0] !== 'f') return;
      const n = +key.slice(1);
      if (!keep.has(n) && Math.abs(n - current * FPS) > FPS * 5) { control.abort(); pending.delete(key); }
    });
    release();
    pump();
  }

  /* ---- drawing ---- */
  let drawnKey = '', drawn = 'none';

  function size() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || viewHeight();
    const cover = Math.max(w / set.w, h / set.h);               // css pixels per frame pixel
    const ratio = Math.min(devicePixelRatio || 1, Math.max(1, 1 / cover)); // no more pixels than the frames hold
    const cw = Math.round(w * ratio), ch = Math.round(h * ratio);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; drawnKey = ''; }
  }

  function paint(bitmap, alpha) {
    const s = Math.max(canvas.width / bitmap.width, canvas.height / bitmap.height);
    const w = bitmap.width * s, h = bitmap.height * s;
    ctx.globalAlpha = alpha;
    ctx.drawImage(bitmap, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  }

  // Nearest loaded item within `reach` of n.
  function nearest(map, n, reach) {
    for (let d = 0; d <= reach; d++) {
      if (map.has(n - d)) return n - d;
      if (map.has(n + d)) return n + d;
    }
    return null;
  }

  function draw() {
    const f = Math.min(COUNT - 1, current * FPS);
    const i = Math.floor(f), mix = f - i;
    let layers = null, kind = '';
    // sharp: the exact pair, or a close neighbour (closer is required when moving slowly)
    if (sharp.has(i) && sharp.has(i + 1)) { layers = [['f', i, 1], ['f', i + 1, mix]]; kind = 'sharp'; }
    else {
      const n = nearest(sharp, Math.round(f), speed > 2 ? 4 : 2);
      if (n !== null) { layers = [['f', n, 1]]; kind = 'sharp'; }
    }
    if (!layers) {
      const s = Math.min(DURATION - 1, current), a = Math.floor(s);
      if (preview.has(a) && preview.has(a + 1)) layers = [['s', a, 1], ['s', a + 1, s - a]];
      else {
        const n = nearest(preview, Math.round(s), DURATION);
        if (n !== null) layers = [['s', n, 1]];
      }
      kind = 'preview';
    }
    if (!layers) { showStill(current); return; }
    const key = layers.map(([t, n, a]) => t + n + ':' + a.toFixed(2)).join();
    if (key === drawnKey) return;
    drawnKey = key;
    drawn = kind;
    layers.forEach(([t, n, a]) => { if (a > 0.01) paint((t === 'f' ? sharp : preview).get(n), a); });
    canvas.classList.add('is-on');
  }

  let lastTick = 0, lastScroll = 0, lastPlan = '';
  function tick(now) {
    const dt = Math.min(100, now - (lastTick || now - 16.7));
    lastTick = now;
    // once scrolling stops, settle on a whole frame so the picture is not a blend
    const goal = now - lastScroll > 180 ? Math.min(COUNT - 1, Math.round(target * FPS)) / FPS : target;
    const before = current;
    current += (goal - current) * (1 - Math.pow(0.82, dt / 16.7));
    if (Math.abs(goal - current) < 0.002) current = goal;
    const moved = current - before;
    if (Math.abs(moved) > 0.001) heading = Math.sign(moved);
    speed += (Math.abs(moved) / Math.max(dt, 1) * 1000 - speed) * 0.2;
    const plan = `${Math.round(current * FPS)}/${Math.round(target * FPS)}/${heading}/${generation}`;
    if (plan !== lastPlan) { lastPlan = plan; schedule(); }
    size();
    draw();
    requestAnimationFrame(tick);
  }

  /* ---- start ---- */
  let width = 0, height = 0;
  function resize() {
    const w = innerWidth, h = viewHeight();
    if (w === width && h === height) return; // browser bars moving: nothing to redo
    width = w; height = h;
    if (!reduce) useSet();
    measure();
  }

  if (reduce) {
    canvas.remove();
    const update = () => { read(); showStill(target); };
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', () => { resize(); update(); });
    new ResizeObserver(() => { measure(); update(); }).observe(document.body);
    resize(); update();
    return;
  }

  addEventListener('scroll', () => { lastScroll = performance.now(); read(); }, { passive: true });
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 250));
  new ResizeObserver(measure).observe(document.body);
  resize();
  current = target; // opening mid-page starts at that point in the film
  showStill(current);
  pump();
  setInterval(pump, 1000); // retries after a failed download
  requestAnimationFrame(tick);

  window.__film = { stats: () => ({ set: set.dir, second: +current.toFixed(2), target: +target.toFixed(2), sharp: sharp.size, preview: preview.size, pending: pending.size, failed: failed.size, drawn }) };
})();
