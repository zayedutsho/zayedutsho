import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { say } from './hero';

gsap.registerPlugin(ScrollTrigger);
export type Walk = { x: number; length: number };

export function startMotion(calm: boolean) {
  const walk: Walk = { x: 0, length: 0 };
  if (calm) return { walk, pause() {}, resume() {}, refresh() {}, enter() {}, tour() {} };

  const root = document.documentElement;
  const section = document.querySelector<HTMLElement>('.walkway')!, strip = document.querySelector<HTMLElement>('.strip')!;
  const lenis = new Lenis({ lerp: 0.1, gestureOrientation: 'both' });
  gsap.ticker.lagSmoothing(0);

  const panels = [...strip.querySelectorAll<HTMLElement>('.panel')], ground = document.querySelector<HTMLElement>('.ground')!;
  const trail = [...document.querySelectorAll<HTMLElement>('.trail a')];
  // The floor takes on a new colour for each project: hello, four projects, goodbye.
  const floor = gsap.utils.interpolate(['#0a6a63', '#0a6a63', '#93301b', '#1b4fa0', '#5b2cb3', '#0a6a63']);
  const { clamp } = gsap.utils;

  // Vertical scroll becomes a walk: the section is as tall as the strip is long.
  let length = 0, top = 0;
  const cards = panels.map((panel) => ({ panel, card: panel.parentElement!, left: 0, imgs: [...panel.querySelectorAll('img')], fold: -1, k: 9, mx: 0, my: 0, tx: 0, ty: 0 }));
  const measure = () => {
    const on = root.classList.contains('walk');
    length = on ? strip.scrollWidth - innerWidth : 0;
    walk.length = length;
    section.style.height = on ? `${length + innerHeight}px` : '';
    top = section.offsetTop;
    cards.forEach((c) => { c.left = c.card.offsetLeft; c.k = 9; if (!on) { c.panel.style.transform = ''; c.imgs.forEach((i) => (i.style.translate = '')); } });
    ScrollTrigger.refresh();
  };
  const place = () => {
    if (!length) return;
    // Lenis knows the position between pixels; the browser only reports whole ones.
    const at = Math.abs(lenis.animatedScroll - scrollY) < 2 ? lenis.animatedScroll : scrollY;
    walk.x = clamp(0, length, at - top);
    strip.style.transform = `translate3d(${-walk.x}px, 0, 0)`;
  };
  // Posters unfold from the floor like a pop-up book, their layers sliding apart.
  let active = -2, shade = '';
  const dress = (dt: number) => {
    if (!length) return;
    let along = 0, now = -1;
    const ease = 1 - Math.exp(-dt * 9);
    cards.forEach((c, i) => {
      const k = (c.left - walk.x - innerWidth * 0.16) / innerWidth;
      const near = clamp(0, 1, 1.4 - k / 0.25);
      along += near;
      if (near > 0.5) now = i;
      if (Math.abs(k) > 1.3) return;
      const mx = c.mx + (c.tx - c.mx) * ease, my = c.my + (c.ty - c.my) * ease;
      if (Math.abs(k - c.k) + Math.abs(mx - c.mx) + Math.abs(my - c.my) < 1e-4) return;
      c.k = k; c.mx = mx; c.my = my;
      const slide = clamp(-1, 1, k), open = clamp(0, 1, (k - 0.36) / 0.42), fold = open * open * (3 - 2 * open);
      if (fold !== c.fold) { c.fold = fold; c.panel.style.transform = fold ? `perspective(1500px) rotateX(${(fold * 82).toFixed(2)}deg)` : 'none'; }
      c.imgs.forEach((img, n) => {
        const [far, tilt] = n === c.imgs.length - 1 ? [26, -9] : [90, 14];
        img.style.translate = `${(slide * far + mx * tilt).toFixed(2)}px ${(my * tilt).toFixed(2)}px`;
      });
    });
    const left = length - walk.x < innerWidth * 0.35 ? 1 - (length - walk.x) / (innerWidth * 0.35) : 0;
    const next = floor((along + left) / 5);
    if (next !== shade) ground.style.background = shade = next;
    if (now !== active) {
      active = now;
      trail.forEach((a, i) => {
        a.classList.toggle('past', i < active);
        if (i === active) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    }
  };
  cards.forEach((c) => {
    c.panel.addEventListener('pointermove', (e) => {
      const r = c.card.getBoundingClientRect();
      c.tx = clamp(-1, 1, ((e.clientX - r.left) / r.width) * 2 - 1);
      c.ty = clamp(-1, 1, (e.clientY / innerHeight) * 2 - 1);
    });
    c.panel.addEventListener('pointerleave', () => { c.tx = c.ty = 0; });
  });
  gsap.ticker.add((time, delta) => { lenis.raf(time * 1000); place(); dress(Math.min(delta, 50) / 1000); });
  lenis.on('scroll', ScrollTrigger.update);
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width || innerWidth > 760) { width = innerWidth; measure(); } });
  measure();
  document.fonts.ready.then(measure);

  const along = (el: HTMLElement) => section.offsetTop + Math.min(length, Math.max(0, el.offsetLeft - innerWidth * (innerWidth > 760 ? 0.09 : 0.1)));
  const visit = (to: HTMLElement) => lenis.scrollTo(length && strip.contains(to) ? along(to) : to, { duration: 1.6 });
  // Arriving on a link to one section walks straight over; a reload stays where it was.
  const arrive = () => {
    const to = document.getElementById(location.hash.slice(1));
    if (to && (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming)?.type === 'navigate') visit(to);
  };
  document.addEventListener('click', (e) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    const to = link && document.querySelector<HTMLElement>(link.hash);
    if (!to) return;
    e.preventDefault();
    visit(to);
    if (link.classList.contains('skip')) { to.tabIndex = -1; to.focus({ preventScroll: true }); }
  });
  // Tabbing to a project that is off to the side walks over to it.
  strip.querySelectorAll<HTMLElement>('.slide').forEach((slide) => slide.addEventListener('focusin', () => {
    const r = slide.getBoundingClientRect();
    if (length && (r.left < 0 || r.right > innerWidth + 40)) lenis.scrollTo(along(slide), { duration: 0.9 });
  }));

  // The headline waits for the loading screen to open.
  const intro = gsap.timeline({ paused: true, delay: 0.25 });
  intro.from('.word > span', { yPercent: 115, rotate: 5, duration: 0.9, stagger: 0.07, ease: 'power4.out' }, 0);
  intro.from('.hello .hi, .hello .role, .hello .cta', { y: 24, opacity: 0, duration: 0.8, stagger: 0.25, ease: 'power3.out', clearProps: 'transform,opacity' }, 0);
  intro.from('.frame', { scaleX: 0, scaleY: 0.1, transformOrigin: '0 0', duration: 0.6, ease: 'power3.inOut' }, 0.85);
  intro.from('.grip', { scale: 0, duration: 0.5, ease: 'back.out(3)' }, 1.35);

  // The tour walks the cat past every project; any input hands control back.
  const stop = document.querySelector<HTMLButtonElement>('#stop')!;
  const lines: Record<string, string> = { work: 'GearGo rents out outdoor gear.', gearup: 'The real code behind GearGo.', spillrx: 'Honest talk, no real names.', arena: 'Here, standings update live.' };
  let trip = 0;
  const halt = () => { if (!root.classList.contains('touring')) return; trip++; root.classList.remove('touring'); lenis.scrollTo(scrollY, { immediate: true }); };
  const tour = async () => {
    const id = ++trip, off = () => id !== trip;
    const go = (to: number | HTMLElement, duration: number) => new Promise<void>((done) => lenis.scrollTo(to, { duration, easing: (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2), onComplete: () => done() }));
    const wait = (s: number) => new Promise((done) => setTimeout(done, s * 1000));
    root.classList.add('touring');
    stop.focus({ preventScroll: true });
    for (const slide of strip.querySelectorAll<HTMLElement>('article')) {
      await go(along(slide), 3.2);
      if (off()) return;
      say(lines[slide.id]);
      await wait(2.4);
      if (off()) return;
    }
    await go(section.offsetTop + length, 3);
    if (off()) return;
    await wait(7);
    if (off()) return;
    await go(document.querySelector<HTMLElement>('#about')!, 2);
    if (!off()) halt();
  };
  stop.addEventListener('click', halt);
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((type) => addEventListener(type, (e) => {
    if ((e as KeyboardEvent).key !== 'Tab' && !stop.contains(e.target as Node)) halt();
  }, { passive: true }));
  gsap.ticker.add(() => { if (length && root.classList.contains('touring')) stop.style.setProperty('--p', (walk.x / length).toFixed(4)); });
  // The energy wave blows the headline apart, and it settles back.
  addEventListener('wave', (e) => {
    if (walk.x > innerWidth * 0.4) return;
    const push = (e as CustomEvent<number>).detail;
    gsap.timeline().to('.word', { x: () => push * gsap.utils.random(120, 460), y: () => gsap.utils.random(-220, 160), rotate: () => gsap.utils.random(-50, 50), duration: 0.7, ease: 'power3.out', stagger: { each: 0.03, from: push < 0 ? 'end' : 'start' } })
      .to('.word', { x: 0, y: 0, rotate: 0, duration: 1.1, ease: 'elastic.out(1, .6)', stagger: 0.04 }, '+=0.35');
  });
  gsap.fromTo('.me img', { yPercent: 7 }, { yPercent: -1, ease: 'none', scrollTrigger: { trigger: '.me', start: 'top bottom', end: 'bottom 60%', scrub: true } });
  gsap.utils.toArray<HTMLElement>('.about > h2:first-child, .story > *, .jobs > li, .sub, .help li, .questions, .skills h2, .contact > *').forEach((el) =>
    gsap.from(el, { y: 40, opacity: 0, duration: 0.9, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: el, start: 'top 92%', once: true } }));
  gsap.fromTo('.about > h2:first-child img', { width: '.84em' }, { width: '1.55em', ease: 'none', scrollTrigger: { trigger: '.about > h2:first-child', start: 'top 85%', end: 'top 35%', scrub: true } });

  return { walk, tour, pause: () => lenis.stop(), resume: () => lenis.start(), enter: () => { intro.play(); arrive(); }, refresh: () => { strip.style.transform = ''; measure(); } };
}
