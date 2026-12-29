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
  let length = 0;
  const measure = () => {
    const on = root.classList.contains('walk');
    length = on ? strip.scrollWidth - innerWidth : 0;
    walk.length = length;
    section.style.height = on ? `${length + innerHeight}px` : '';
    ScrollTrigger.refresh();
  };
  const place = () => {
    if (!length) return;
    walk.x = Math.min(length, Math.max(0, -section.getBoundingClientRect().top));
    strip.style.transform = `translate3d(${-walk.x}px, 0, 0)`;
  };
  // Posters unfold from the floor like a pop-up book, their layers sliding apart.
  const dress = () => {
    if (!length) return;
    let along = 0, active = -1;
    panels.forEach((panel, i) => {
      const card = panel.parentElement!, k = (card.offsetLeft - walk.x - innerWidth * 0.16) / innerWidth;
      const near = clamp(0, 1, 1.4 - k / 0.25);
      along += near;
      if (near > 0.5) active = i;
      if (Math.abs(k) > 1.3) return;
      panel.style.setProperty('--k', clamp(-1, 1, k).toFixed(4));
      panel.style.setProperty('--fold', (clamp(0, 1, (k - 0.42) / 0.36) ** 1.5).toFixed(4));
    });
    const left = length - walk.x < innerWidth * 0.35 ? 1 - (length - walk.x) / (innerWidth * 0.35) : 0;
    ground.style.background = floor((along + left) / 5);
    trail.forEach((a, i) => {
      a.classList.toggle('past', i < active);
      if (i === active) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  };
  panels.forEach((panel) => {
    panel.addEventListener('pointermove', (e) => {
      const r = panel.getBoundingClientRect();
      panel.style.setProperty('--mx', String(((e.clientX - r.left) / r.width) * 2 - 1));
      panel.style.setProperty('--my', String(((e.clientY - r.top) / r.height) * 2 - 1));
    });
    panel.addEventListener('pointerleave', () => { panel.style.removeProperty('--mx'); panel.style.removeProperty('--my'); });
  });
  gsap.ticker.add((time) => { lenis.raf(time * 1000); place(); dress(); });
  lenis.on('scroll', ScrollTrigger.update);
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width || innerWidth > 760) { width = innerWidth; measure(); } });
  measure();
  document.fonts.ready.then(measure);

  const along = (el: HTMLElement) => section.offsetTop + Math.min(length, Math.max(0, el.offsetLeft - innerWidth * (innerWidth > 760 ? 0.09 : 0.1)));
  document.addEventListener('click', (e) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    const to = link && document.querySelector<HTMLElement>(link.hash);
    if (!to) return;
    e.preventDefault();
    lenis.scrollTo(length && strip.contains(to) ? along(to) : to, { duration: 1.6 });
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
  gsap.ticker.add(() => { if (length) stop.style.setProperty('--p', (walk.x / length).toFixed(4)); });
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

  return { walk, tour, pause: () => lenis.stop(), resume: () => lenis.start(), enter: () => { intro.play(); }, refresh: () => { strip.style.transform = ''; measure(); } };
}
