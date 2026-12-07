/* The opening camera move: it starts close on the D of the logo and pulls back to the first screen.
   The script in <head> decides whether it plays (first open and refresh only) and marks <html>
   with .intro, which hides what has not arrived yet. This file runs once for each page load. */
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('intro')) return;
  clearTimeout(window.eldonIntroGuard);

  const logo = document.querySelector('svg.hero__logo');
  const film = document.querySelector('.film');
  const veil = document.querySelector('.intro-veil');
  const gsap = window.gsap;
  const reveal = () => {
    root.classList.remove('intro', 'intro-playing');
    history.scrollRestoration = 'auto';
  };
  if (!gsap || !logo || !veil) { reveal(); return; }
  gsap.set(logo, { opacity: 0 }); // the moving copy stands in for it until the end

  // the D, in the logo's own drawing units
  const D = { x: 971, y: 142, w: 351.5, h: 334 };
  const END = 3, CAMERA_FROM = 0.35, CAMERA_TO = 2.2, DRIFT = 0.025;

  // anyone who wants to get on with it is not kept waiting, even before the first move
  const inputs = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  let tl = null, impatient = false;
  const hurry = () => {
    impatient = true;
    tl?.timeScale(Math.max(tl.timeScale(), (END - tl.time()) / 0.3));
  };
  inputs.forEach(type => addEventListener(type, hurry, { passive: true }));

  // a moment, on a dark screen, for the skyline and the lettering to arrive
  const still = new Image();
  still.src = (film?.dataset.stills || 'assets/img/').replace(/\/?$/, '/') + 'city.webp';
  const ready = Promise.all([still.decode().catch(() => {}), document.fonts?.ready]);
  Promise.race([ready, new Promise(done => setTimeout(done, 600))]).then(play);

  function play() {
    // at once: the page's smooth scrolling would still be under way when the logo is measured
    scrollTo({ top: 0, behavior: 'instant' });
    const NS = 'http://www.w3.org/2000/svg';
    // A full-screen copy of the logo: the camera moves the drawing, so its edges stay sharp however close.
    const overlay = document.createElementNS(NS, 'svg');
    overlay.setAttribute('class', 'intro-logo');
    overlay.setAttribute('aria-hidden', 'true');
    const shape = document.createElementNS(NS, 'g');
    shape.append(...[...logo.children].map(n => n.cloneNode(true)));
    overlay.append(shape);
    document.body.append(overlay);

    const rect = logo.getBoundingClientRect();
    const screen = overlay.getBoundingClientRect();
    const unit = rect.width / logo.viewBox.baseVal.width; // screen pixels per drawing unit, at rest
    const centre = { x: screen.width / 2, y: screen.height / 2 };
    const rest = { x: rect.left + (D.x + D.w / 2) * unit, y: rect.top + (D.y + D.h / 2) * unit };
    // how close the camera starts: the whole D nearly fills the screen
    const close = Math.max(2, Math.min(screen.height * 0.95 / (D.h * unit), screen.width * 0.95 / (D.w * unit)));
    // the one point that stays still while zooming, so the D travels from mid-screen to its place in a straight line
    const pin = { x: (centre.x - close * rest.x) / (1 - close), y: (centre.y - close * rest.y) / (1 - close) };
    const glide = gsap.parseEase('power3.inOut');
    const clamp = v => Math.min(1, Math.max(0, v));

    const clock = { t: 0 };
    function aim() {
      // a slow drift from the first frame, and one long pull-back laid over it
      const t = Math.min(clock.t, CAMERA_TO);
      const z = DRIFT * t / CAMERA_TO + (1 - DRIFT) * glide(clamp((t - CAMERA_FROM) / (CAMERA_TO - CAMERA_FROM)));
      const s = Math.pow(close, 1 - z); // equal steps feel like equal distance
      const x = pin.x + s * (rect.left - pin.x);
      const y = pin.y + s * (rect.top - pin.y) - scrollY;
      shape.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${(s * unit).toFixed(5)})`);
    }

    // only what this screen shows: phones fold the menu away
    const shown = list => [...document.querySelectorAll(list)].filter(n => n.getClientRects().length);
    const bar = shown('.header'), brand = shown('.header > a');
    const menu = shown('.header .nav a, .header .theme-btn, .header .menu-btn');
    const tag = shown('.hero__tag'), text = shown('.hero__intro p'), button = shown('.hero__intro .pill');
    const marks = shown('.hero__foot > div'), progress = shown('.progress');
    const small = innerWidth < 768;
    const move = n => (small ? n * 0.7 : n);

    // both class changes happen before the next frame is drawn, so nothing flashes
    root.classList.add('intro-playing');
    root.classList.remove('intro');

    tl = gsap.timeline({ defaults: { ease: 'power2.out' }, onComplete: finish });
    tl.to(clock, { t: END, duration: END, ease: 'none', onUpdate: aim }, 0)
      .fromTo(veil, { opacity: 0.96 }, { opacity: 0, duration: 1.4, ease: 'power2.inOut' }, 0.5)
      .fromTo(film, { scale: 1.35 }, { scale: 1, duration: 2.05, ease: 'power3.inOut' }, CAMERA_FROM)
      .from(bar, { opacity: 0, duration: 0.5 }, 1.75)
      .from(brand, { opacity: 0, y: move(12), duration: 0.45 }, 1.8)
      .from(menu, { opacity: 0, y: move(12), duration: 0.38, stagger: { amount: 0.3 } }, 1.82)
      .from(tag, { opacity: 0, y: move(14), duration: 0.5 }, 2.0)
      .from(text, { opacity: 0, x: -move(22), y: move(8), duration: 0.55 }, 2.15)
      .from(button, { opacity: 0, y: move(14), duration: 0.45 }, 2.5)
      .from(marks, { opacity: 0, y: move(8), duration: 0.4, stagger: 0.07 }, 2.52)
      .from(progress, { opacity: 0, duration: 0.45 }, 2.55);
    aim();

    if (impatient) hurry();
    // after a refresh the browser may still put back the old position: until the page has settled,
    // a scroll nobody asked for is undone
    const toTop = () => scrollTo({ top: 0, behavior: 'instant' });
    let settling = true;
    const settle = () => setTimeout(() => { settling = false; }, 250);
    if (document.readyState === 'complete') settle(); else addEventListener('load', settle, { once: true });
    const scrolled = () => {
      if (scrollY > 2) { if (settling && !impatient) toTop(); else hurry(); }
      aim();
    };
    const resized = () => tl.progress(1); // the framing no longer fits a rotated or resized screen
    const width = innerWidth;
    const reshaped = () => { if (innerWidth !== width) resized(); }; // phone browser bars only change the height
    addEventListener('scroll', scrolled, { passive: true });
    addEventListener('resize', reshaped);

    function finish() {
      inputs.forEach(type => removeEventListener(type, hurry));
      removeEventListener('scroll', scrolled);
      removeEventListener('resize', reshaped);
      overlay.remove();
      gsap.set([film, veil, logo, ...bar, ...brand, ...menu, ...tag, ...text, ...button, ...marks, ...progress], { clearProps: 'all' });
      reveal();
      tl.kill();
    }
    window.eldonIntro = tl;
  }
})();
