/** Fills the loading screen as real work finishes, then bursts it open. */
export function startLoader(calm: boolean, tasks: Promise<unknown>[], sculpted: () => number): Promise<void> {
  const root = document.documentElement, loader = document.querySelector<HTMLElement>('#loader')!;
  const balls = [...loader.querySelectorAll<SVGElement>('.orbit svg')], level = loader.querySelector('.level')!;
  const LONGEST = 12000, SHORTEST = calm ? 0 : 1300, began = performance.now();
  let done = 0, shown = 0;
  tasks.forEach((t) => t.catch(() => {}).then(() => done++));

  return new Promise((resolve) => {
    let over = false, last = began;
    const finish = () => {
      if (over) return;
      over = true;
      root.classList.remove('loading');
      loader.classList.add('leaving');
      setTimeout(() => loader.remove(), calm ? 0 : 800);
      resolve();
    };
    // Never trap a visitor behind the loading screen.
    setTimeout(finish, LONGEST);
    const tick = (now: number) => {
      if (over) return;
      const goal = Math.min((done / tasks.length + sculpted()) / 2, SHORTEST ? (now - began) / SHORTEST : 1);
      shown += (goal - shown) * (1 - Math.exp(-(now - last) / 110));
      last = now;
      if (goal === 1 && shown > 0.985) shown = 1;
      balls.forEach((b, i) => b.classList.toggle('lit', shown >= (i + 1) / 7 - 0.005));
      loader.style.setProperty('--p', shown.toFixed(3));
      level.textContent = Math.round(9001 * shown).toLocaleString('en');
      if (shown === 1) return void setTimeout(finish, calm ? 0 : 260);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
