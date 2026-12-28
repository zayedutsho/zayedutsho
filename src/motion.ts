import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export function startMotion(calm: boolean) {
  if (calm) return { pause() {}, resume() {}, refresh() {} };

  const lenis = new Lenis({ lerp: 0.1, anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  const $ = gsap.utils.toArray<HTMLElement>;
  const scrub = (trigger: string, start = 'top bottom', end = 'bottom top') => ({ trigger, start, end, scrub: true });

  // Opening
  gsap.from('h1 .line > span', { yPercent: 115, rotate: 3, transformOrigin: '0 100%', duration: 1.3, stagger: 0.1, ease: 'expo.out' });
  gsap.from('.intro p, .intro .actions', { y: 26, opacity: 0, duration: 1, delay: 0.45, stagger: 0.1, ease: 'power3.out' });
  gsap.from('.frame', { yPercent: 8, opacity: 0, duration: 1.4, ease: 'expo.out' });
  gsap.from('figcaption', { y: 30, opacity: 0, duration: 1, delay: 0.35, ease: 'power3.out' });

  // Hero parallax: photo, copy and closing sheets leave at different speeds.
  gsap.to('.frame img', { yPercent: -10, ease: 'none', scrollTrigger: scrub('.hero', 'top top') });
  gsap.to('.intro', { y: -110, ease: 'none', scrollTrigger: scrub('.hero', 'top top') });
  gsap.from('.sheets i', { scaleX: 0.72, ease: 'none', stagger: 0.05, scrollTrigger: scrub('.hero', 'top top', 'bottom 30%') });

  // The portrait turns slightly toward the pointer.
  if (matchMedia('(hover: hover)').matches) {
    const rx = gsap.quickTo('.frame', 'rotationX', { duration: 0.9 }), ry = gsap.quickTo('.frame', 'rotationY', { duration: 0.9 });
    addEventListener('pointermove', (e) => { ry((e.clientX / innerWidth - 0.5) * 9); rx((0.5 - e.clientY / innerHeight) * 7); }, { passive: true });
  }

  // The statement lights up word by word as it is read.
  const statement = document.querySelector<HTMLElement>('.statement')!;
  const words: HTMLElement[] = [];
  [...statement.childNodes].forEach((node) => {
    const holder = node instanceof HTMLElement ? node : document.createElement('span');
    const parts = node.textContent!.split(/(\s+)/).map((w) => {
      if (!w.trim()) return document.createTextNode(w);
      const s = Object.assign(document.createElement('span'), { textContent: w });
      words.push(s);
      return s;
    });
    holder.replaceChildren(...parts);
    if (holder !== node) node.replaceWith(holder);
  });
  gsap.from(words, { opacity: 0.16, stagger: 0.1, ease: 'none', scrollTrigger: scrub('.statement', 'top 82%', 'bottom 48%') });

  $('.facts div, .skills h2, .skills dl div, .experience h2, .experience li, .process h2, .pitch > *, #form').forEach((el) =>
    gsap.from(el, { y: 44, opacity: 0, duration: 1.1, ease: 'expo.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: el, start: 'top 90%', once: true } }));

  // Process cards are dealt from a deck in depth and settle flat.
  gsap.matchMedia().add('(min-width: 1001px)', () => {
    $('.process li').forEach((card, i) => gsap.from(card, {
      y: 190 + i * 70, z: -520 + i * 60, rotationY: 34 - i * 17, rotationX: 24, rotationZ: (i - 2) * 5, ease: 'power2.out',
      scrollTrigger: { trigger: '.process ol', start: 'top bottom', end: 'top 28%', scrub: 0.6 },
    }));
  });

  document.fonts.ready.then(() => ScrollTrigger.refresh());
  return { pause: () => lenis.stop(), resume: () => lenis.start(), refresh: () => ScrollTrigger.refresh() };
}
