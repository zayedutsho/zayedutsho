import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
export type Walk = { x: number };

export function startMotion(calm: boolean) {
  const walk: Walk = { x: 0 };
  if (calm) return { walk, pause() {}, resume() {}, refresh() {} };

  const root = document.documentElement;
  const section = document.querySelector<HTMLElement>('.walkway')!, strip = document.querySelector<HTMLElement>('.strip')!;
  const lenis = new Lenis({ lerp: 0.1, gestureOrientation: 'both' });
  gsap.ticker.lagSmoothing(0);

  // Vertical scroll becomes a walk: the section is as tall as the strip is long.
  let length = 0;
  const measure = () => {
    const on = root.classList.contains('walk');
    length = on ? strip.scrollWidth - innerWidth : 0;
    section.style.height = on ? `${length + innerHeight}px` : '';
    ScrollTrigger.refresh();
  };
  const place = () => {
    if (!length) return;
    walk.x = Math.min(length, Math.max(0, -section.getBoundingClientRect().top));
    strip.style.transform = `translate3d(${-walk.x}px, 0, 0)`;
  };
  gsap.ticker.add((time) => { lenis.raf(time * 1000); place(); });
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

  gsap.from('.hello .hi, .hello h1, .hello .how', { y: 34, opacity: 0, duration: 0.9, stagger: 0.09, ease: 'power3.out' });
  gsap.utils.toArray<HTMLElement>('.about > h2, .story > *, .jobs li, .skills h2, .skills dl div, .now, .contact > *').forEach((el) =>
    gsap.from(el, { y: 40, opacity: 0, duration: 0.9, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: el, start: 'top 92%', once: true } }));
  gsap.fromTo('.about > h2 img', { width: '.84em' }, { width: '1.55em', ease: 'none', scrollTrigger: { trigger: '.about > h2', start: 'top 85%', end: 'top 35%', scrub: true } });

  return { walk, pause: () => lenis.stop(), resume: () => lenis.start(), refresh: () => { strip.style.transform = ''; measure(); } };
}
