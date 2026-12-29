import Matter from 'matter-js';
import gsap from 'gsap';

// Where a skill was used. Only projects that really use it are listed.
const used: Record<string, string[]> = {
  React: ['work', 'arena'], 'Next.js': ['work', 'spillrx'], TypeScript: ['work', 'gearup', 'spillrx'], 'Tailwind CSS': ['work', 'spillrx', 'arena'], 'Framer Motion': ['work'],
  'Node.js': ['gearup'], Express: ['gearup'], 'REST APIs': ['gearup', 'spillrx'], authentication: ['work', 'gearup', 'spillrx'], Prisma: ['gearup'], PostgreSQL: ['gearup', 'spillrx'], Supabase: ['spillrx'],
};
const names: Record<string, string> = { work: 'GearGo', gearup: 'GearUp', spillrx: 'SpillRx', arena: 'Contest Arena' };
const { Bodies, Body, Composite, Engine } = Matter;

type Chip = { el: HTMLButtonElement; body: Matter.Body; w: number; h: number; group: number };

/** Turns the skills list into a pile of chips to grab, throw, sort and click. */
export function startSkills() {
  const section = document.querySelector<HTMLElement>('.skills')!, list = section.querySelector('dl')!, now = section.querySelector('.now')!;
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

  const bar = make('div', 'sorts'), note = make('p', 'note', 'Grab a skill and throw it. Click one to see where I used it.'), pit = make('div', 'pit');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Sort skills');
  note.setAttribute('role', 'status');
  pit.setAttribute('role', 'group');
  pit.setAttribute('aria-label', 'Skills');

  const engine = Engine.create({ enableSleeping: false });
  engine.gravity.y = 1.15;
  const chips: Chip[] = [];
  let W = 0, H = 0, walls: Matter.Body[] = [], started = false, visible = false, picked: Chip | null = null;

  const groups = [...list.children].map((d) => ({ name: d.querySelector('dt')!.textContent!, skills: d.querySelector('dd')!.textContent!.split(', ') }));
  groups.forEach((g, group) => g.skills.forEach((skill) => {
    const el = make('button', `chip g${group}`, skill[0].toUpperCase() + skill.slice(1));
    el.type = 'button';
    el.dataset.skill = skill;
    pit.append(el);
    chips.push({ el, body: null!, w: 0, h: 0, group });
  }));

  const hop = (c: Chip, power: number) => {
    Body.setVelocity(c.body, { x: (Math.random() - 0.5) * 9, y: -power * (0.75 + Math.random() * 0.5) });
    Body.setAngularVelocity(c.body, (Math.random() - 0.5) * 0.25);
  };
  const sort = (group: number, button: HTMLElement) => {
    bar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    chips.forEach((c) => { c.el.classList.toggle('dim', group >= 0 && c.group !== group); if (started && (group < 0 || c.group === group)) hop(c, 15); });
    note.textContent = group < 0 ? 'Everything I work with.' : `${groups[group].name}: ${groups[group].skills.length} skills.`;
  };
  ['All', ...groups.map((g) => g.name)].forEach((name, i) => {
    const b = make('button', 'sort', name);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(i === 0));
    b.addEventListener('click', () => sort(i - 1, b));
    bar.append(b);
  });
  const shake = make('button', 'sort shake', 'Shake it');
  shake.type = 'button';
  shake.addEventListener('click', () => { if (started) chips.forEach((c) => hop(c, 22)); });
  bar.append(shake);

  const pick = (c: Chip) => {
    picked?.el.classList.remove('picked');
    picked = c;
    c.el.classList.add('picked');
    hop(c, 11);
    const skill = c.el.textContent!, where = used[c.el.dataset.skill!];
    if (!where) return void (note.textContent = `${skill} is part of my ${groups[c.group].name.toLowerCase()} toolkit. Ask me about it.`);
    note.replaceChildren(`I used ${skill} in `);
    where.forEach((id, i) => {
      const a = make('a', '', names[id]);
      a.href = `#${id}`;
      note.append(!i ? '' : i === where.length - 1 ? ' and ' : ', ', a);
    });
    note.append('.');
  };

  chips.forEach((c) => {
    let moved = 0;
    c.el.addEventListener('pointerdown', (down) => {
      if (down.button) return;
      moved = 0;
      c.el.setPointerCapture(down.pointerId);
      const box = pit.getBoundingClientRect();
      const grab = { x: down.clientX - box.left - c.body.position.x, y: down.clientY - box.top - c.body.position.y }, at = { x: down.clientX, y: down.clientY };
      const pull = () => {
        const r = pit.getBoundingClientRect();
        const vx = at.x - r.left - grab.x - c.body.position.x, vy = at.y - r.top - grab.y - c.body.position.y;
        const fit = Math.min(1, 45 / (Math.hypot(vx, vy) * 0.35 || 1));
        if (moved > 5) Body.setVelocity(c.body, { x: vx * 0.35 * fit, y: vy * 0.35 * fit });
      };
      const move = (e: PointerEvent) => { moved = Math.max(moved, Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY)); at.x = e.clientX; at.y = e.clientY; };
      const end = () => {
        gsap.ticker.remove(pull);
        c.el.classList.remove('held');
        for (const type of ['pointerup', 'pointercancel'] as const) c.el.removeEventListener(type, end);
        c.el.removeEventListener('pointermove', move);
      };
      c.el.classList.add('held');
      gsap.ticker.add(pull);
      c.el.addEventListener('pointermove', move);
      for (const type of ['pointerup', 'pointercancel'] as const) c.el.addEventListener(type, end);
    });
    c.el.addEventListener('click', () => { if (moved <= 5) pick(c); moved = 0; });
  });

  const build = () => {
    const w = pit.clientWidth, h = pit.clientHeight;
    if (!w || (w === W && h === H)) return;
    const first = !W;
    W = w; H = h;
    Composite.remove(engine.world, walls);
    walls = [Bodies.rectangle(W / 2, H + 100, W * 3, 200, { isStatic: true, friction: 0.8 }), Bodies.rectangle(-100, H / 2, 200, H * 6, { isStatic: true }), Bodies.rectangle(W + 100, H / 2, 200, H * 6, { isStatic: true })];
    Composite.add(engine.world, walls);
    chips.forEach((c, i) => {
      const nw = c.el.offsetWidth, nh = c.el.offsetHeight;
      const x = nw / 2 + ((i * 0.618) % 1) * (W - nw), y = first ? -60 - i * 46 : Math.min(c.body.position.y, H - nh);
      if (c.body) Composite.remove(engine.world, c.body);
      c.w = nw; c.h = nh;
      c.body = Bodies.rectangle(x, y, nw, nh, { chamfer: { radius: nh / 2 - 1 }, restitution: 0.42, friction: 0.35, frictionAir: 0.012, density: 0.001, angle: first ? (Math.random() - 0.5) * 0.9 : c.body.angle });
      Composite.add(engine.world, c.body);
    });
    draw();
  };
  const draw = () => chips.forEach(({ el, body, w, h }) => (el.style.transform = `translate(${body.position.x - w / 2}px, ${body.position.y - h / 2}px) rotate(${body.angle}rad)`));

  let owed = 0;
  gsap.ticker.add((_, delta) => {
    if (!visible || !started) return;
    for (owed = Math.min(owed + delta, 50); owed >= 1000 / 60 - 0.5; owed -= 1000 / 60) {
      Engine.update(engine, 1000 / 60);
      // Anything flung out of the pit drops back in.
      chips.forEach(({ body }) => { if (body.position.y > H + 80 || body.position.x < -80 || body.position.x > W + 80 || body.position.y < -2600) { Body.setPosition(body, { x: W / 2, y: -60 }); Body.setVelocity(body, { x: 0, y: 0 }); } });
    }
    draw();
  });

  section.classList.add('play');
  list.before(bar, note);
  now.before(pit);
  const ready = () => { build(); new ResizeObserver(build).observe(pit); };
  document.fonts.ready.then(ready);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (e.intersectionRatio > 0.25) started = true; }, { threshold: [0, 0.3] }).observe(pit);
}
