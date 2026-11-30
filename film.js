/* Scroll-scrubbed background film.
   The eight clips are consecutive slices of one video. Each website section is
   pinned to a moment in that video; scrolling between sections plays the footage
   in between. Clips load as blobs (always seekable) only when scroll gets near. */
(() => {
  const host = document.querySelector('.film');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FPS = 30;
  // Phones get the lighter 720p files (-m); everything else gets 1080p.
  const suffix = matchMedia('(max-width: 860px), (hover: none) and (pointer: coarse)').matches ? '-m' : '';
  // [file, first frame, end frame] in the source film
  const CLIPS = [
    ['city', 0, 177], ['wharf', 177, 678], ['bridge', 678, 1095], ['night', 1095, 1605],
    ['gardens', 1605, 1770], ['river', 1770, 2190], ['tower', 2190, 2355], ['wembley', 2355, 2670],
  ].map(([name, a, b]) => ({ name, start: a / FPS, end: b / FPS, video: null, loading: false, ready: false }));
  const END = CLIPS[CLIPS.length - 1].end;
  // section id -> second of the film showing when that section reaches mid-screen
  const CUES = [['about', 5.9], ['services', 22.6], ['projects', 36.5], ['cta', 59]];

  CLIPS.forEach(c => {
    c.img = new Image();
    c.img.alt = '';
    c.img.src = `assets/img/${c.name}.webp`;
    host.appendChild(c.img);
  });

  let anchors = [], target = 0, current = null, shown = null;

  function measure() {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    anchors = [[0, 0]];
    CUES.forEach(([id, t]) => {
      const el = document.getElementById(id);
      const y = el.getBoundingClientRect().top + scrollY - innerHeight * 0.5;
      anchors.push([Math.min(max, Math.max(anchors[anchors.length - 1][0] + 1, y)), t]);
    });
    anchors.push([Math.max(max, anchors[anchors.length - 1][0] + 1), END]);
    read();
  }

  function read() {
    let i = 1;
    while (i < anchors.length - 1 && scrollY > anchors[i][0]) i++;
    const [y0, t0] = anchors[i - 1], [y1, t1] = anchors[i];
    const k = Math.min(1, Math.max(0, (scrollY - y0) / (y1 - y0)));
    target = t0 + (t1 - t0) * k;
  }

  const indexAt = t => Math.max(0, CLIPS.findIndex(c => t < c.end));

  function load(c) {
    if (reduce || c.loading) return;
    c.loading = true;
    fetch(`assets/vid/${c.name}${suffix}.mp4`)
      .then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })
      .then(blob => {
        const v = document.createElement('video');
        v.muted = true; v.playsInline = true; v.preload = 'auto';
        v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
        v.addEventListener('loadeddata', () => { c.ready = true; prime(v); }, { once: true });
        v.src = URL.createObjectURL(blob);
        c.video = v;
        host.appendChild(v);
      })
      // wait before allowing a retry, so a failing file is not requested every frame
      .catch(() => setTimeout(() => { c.loading = false; }, 4000));
  }

  // iOS only paints a muted video that has been played once.
  function prime(v) {
    const p = v.play();
    if (p) p.then(() => v.pause()).catch(() => {});
  }
  addEventListener('touchstart', () => CLIPS.forEach(c => c.video && prime(c.video)), { once: true, passive: true });

  function show(el) {
    if (el === shown) return;
    if (shown) shown.classList.remove('is-on');
    el.classList.add('is-on');
    shown = el;
  }

  function tick() {
    current = current === null || reduce ? target : current + (target - current) * 0.16;
    const i = indexAt(Math.min(current, END - 0.001));
    const c = CLIPS[i];
    [i, i + 1, i - 1].forEach(n => CLIPS[n] && load(CLIPS[n]));
    if (c.ready) {
      const v = c.video;
      const t = Math.min(v.duration - 0.02, Math.max(0, current - c.start));
      const off = Math.abs(v.currentTime - t);
      if (!v.seeking && off > 0.016) v.currentTime = t;
      // keep the previous picture up until this clip has landed near the right frame
      if (!v.seeking && off < 0.5) show(v);
      else if (!shown) show(c.img);
    } else {
      show(c.img);
    }
    requestAnimationFrame(tick);
  }

  addEventListener('scroll', read, { passive: true });
  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(document.body);
  measure();
  requestAnimationFrame(tick);
})();
