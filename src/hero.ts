import gsap from 'gsap';

export const say = (text: string) => dispatchEvent(new CustomEvent('say', { detail: text }));

/** The headline acts out what it says: products can be resized, websites get linted. */
export function startHero(calm: boolean) {
  const box = document.querySelector<HTMLElement>('.box')!, frame = box.querySelector<HTMLElement>('.frame')!;
  const size = box.querySelector<HTMLElement>('.size')!, grip = box.querySelector<HTMLButtonElement>('.grip')!;
  const scale = { x: 1, y: 1 };
  const draw = () => {
    box.style.setProperty('--sx', scale.x.toFixed(4));
    box.style.setProperty('--sy', scale.y.toFixed(4));
    size.textContent = `${Math.round(box.offsetWidth * scale.x)} × ${Math.round(box.offsetHeight * scale.y)}`;
  };
  const release = () => {
    box.classList.remove('held');
    if (scale.x * scale.y > 1.5) say('That\u2019s scope creep!');
    else if (scale.x * scale.y < 0.7) say('Nice MVP.');
    gsap.to(scale, { x: 1, y: 1, duration: calm ? 0 : 1.1, ease: 'elastic.out(1, .45)', onUpdate: draw, onComplete: draw });
  };
  let dragged = false;
  grip.addEventListener('pointerdown', (down) => {
    grip.setPointerCapture(down.pointerId);
    gsap.killTweensOf(scale);
    box.classList.add('held');
    dragged = false;
    const w = box.offsetWidth, h = box.offsetHeight, from = { ...scale };
    const move = (e: PointerEvent) => {
      dragged ||= Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 5;
      scale.x = gsap.utils.clamp(0.35, 1.9, from.x + (e.clientX - down.clientX) / w);
      scale.y = gsap.utils.clamp(0.45, 2.6, from.y + (e.clientY - down.clientY) / h);
      draw();
    };
    const end = () => { grip.removeEventListener('pointermove', move); grip.removeEventListener('lostpointercapture', end); release(); };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('lostpointercapture', end);
  });
  // A click or the keyboard shows the same trick without dragging.
  grip.addEventListener('click', () => {
    if (dragged) return;
    gsap.to(scale, { x: 1.35, y: 1.5, duration: calm ? 0 : 0.35, ease: 'power3.out', onUpdate: draw, onComplete: release });
  });
  new ResizeObserver(draw).observe(box);
  document.fonts.ready.then(draw);

  const lint = document.querySelector<HTMLButtonElement>('.lint')!, word = lint.querySelector<HTMLElement>('.word > span')!;
  const fixes = ['demos', 'mockups', 'side quests', 'websites'];
  let n = 0;
  lint.addEventListener('click', () => {
    const next = fixes[n++ % fixes.length];
    say(next === 'websites' ? 'Reverted.' : 'Refactored!');
    if (calm) return void (word.textContent = next);
    gsap.timeline().to(word, { yPercent: -115, duration: 0.2, ease: 'power2.in', onComplete: () => { word.textContent = next; } })
      .fromTo(word, { yPercent: 115 }, { yPercent: 0, duration: 0.45, ease: 'back.out(1.6)' });
  });
  return frame;
}
