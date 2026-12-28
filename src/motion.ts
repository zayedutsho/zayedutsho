import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export function startMotion(calm: boolean) {
  if (calm) return { pause() {}, resume() {}, refresh() {} };

  const lenis = new Lenis({ lerp: 0.11, anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // Depth sandwich: the giant word drifts behind the cubes, the copy in front.
  gsap.set('.ghost', { translate: 'none' });
  gsap.utils.toArray<HTMLElement>('.scene').forEach((scene, i) => {
    gsap.fromTo(scene.querySelector('.ghost'),
      { xPercent: i % 2 ? -42 : -58, yPercent: -50, y: '-12vh' },
      { xPercent: i % 2 ? -58 : -42, yPercent: -50, y: '70vh', ease: 'none', scrollTrigger: { trigger: scene, start: i ? 'top bottom' : 'top top', end: 'bottom top', scrub: true } });
    if (!i) return;
    gsap.from(scene.querySelector('.copy')!.children, {
      y: 56, opacity: 0, duration: 0.9, stagger: 0.07, ease: 'power3.out', clearProps: 'transform,opacity',
      scrollTrigger: { trigger: innerWidth > 820 ? scene : scene.querySelector('.copy'), start: innerWidth > 820 ? 'top 50%' : 'top 88%', once: true },
    });
  });

  headline();
  // Section heights change when the web fonts arrive.
  document.fonts.ready.then(() => ScrollTrigger.refresh());
  return { pause: () => lenis.stop(), resume: () => lenis.start(), refresh: () => ScrollTrigger.refresh() };
}

/** The headline's letters stretch open near the pointer, using the font's width axis. */
function headline() {
  const h1 = document.querySelector('h1')!;
  h1.setAttribute('aria-label', h1.textContent!.replace(/\s+/g, ' ').trim());
  const letters = [...h1.querySelectorAll<HTMLElement>('.line')].flatMap((line) => {
    const spans = [...line.textContent!].map((c) => Object.assign(document.createElement('span'), { textContent: c }));
    line.replaceChildren(...spans);
    line.setAttribute('aria-hidden', 'true');
    return spans;
  });
  const REST = 112;
  gsap.from(letters, { fontStretch: '50%', duration: 1.1, stagger: 0.022, ease: 'elastic.out(1, .6)', clearProps: 'fontStretch' });
  if (!matchMedia('(hover: hover) and (min-width: 821px)').matches) return;

  const width = letters.map(() => REST);
  let mouse: { x: number; y: number } | null = null, running = false;
  const tick = () => {
    const boxes = letters.map((l) => l.getBoundingClientRect());
    let moving = false;
    letters.forEach((l, i) => {
      const b = boxes[i];
      const d = mouse ? Math.hypot(mouse.x - b.x - b.width / 2, (mouse.y - b.y - b.height / 2) * 1.3) : 1e4;
      const target = REST + 38 * Math.exp(-((d / 110) ** 2));
      width[i] += (target - width[i]) * 0.16;
      if (Math.abs(target - width[i]) > 0.3) moving = true;
      l.style.fontStretch = `${width[i].toFixed(1)}%`;
    });
    if (!moving) { gsap.ticker.remove(tick); running = false; }
  };
  const wake = () => { if (!running) { running = true; gsap.ticker.add(tick); } };
  h1.addEventListener('pointermove', (e) => { mouse = { x: e.clientX, y: e.clientY }; wake(); });
  h1.addEventListener('pointerleave', () => { mouse = null; wake(); });
}
