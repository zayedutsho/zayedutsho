import gsap from 'gsap';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Cat, sculptCats } from './cat';
import { createPower } from './power';
import type { Walk } from './motion';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const FRONT = -Math.PI / 2;
const panelsOf = () => [...document.querySelectorAll<HTMLElement>('.walk article')];
export type Toy = 'bug' | 'coffee' | 'shades' | 'star';

export async function createStage(canvas: HTMLCanvasElement, walk: Walk, progress: (share: number) => void) {
  await sculptCats(progress);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const world = new THREE.Scene();
  world.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const sun = new THREE.DirectionalLight('#fff6e0', 2.1);
  sun.position.set(-0.5, 1, 0.9);
  world.add(sun, new THREE.HemisphereLight('#ffffff', '#ffd9a0', 1.1));

  // One world unit is one CSS pixel, so the cat can stand on page elements.
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -3000, 3000);
  // The canvas only covers what the cat can reach, and is moved along with the ground.
  let W = 0, H = 0, tall = 0, quality = 1;
  const resize = () => {
    W = document.documentElement.clientWidth; H = innerHeight;
    tall = Math.ceil(H * (W <= 760 ? 0.68 : 0.77)) + 50;
    renderer.setPixelRatio(Math.min(devicePixelRatio, W <= 760 ? 2 : 1.5) * quality);
    renderer.setSize(W, tall, false);
    canvas.style.height = `${tall}px`;
    camera.right = W;
  };
  addEventListener('resize', () => { if (W !== document.documentElement.clientWidth || Math.abs(innerHeight - H) > 90 || W > 760) resize(); });
  resize();

  const cat = new Cat();
  const kittens = panelsOf().map((_, i) => ({ cat: new Cat(true, ['#3dff8b', '#ff7a5c', '#4db5ff', '#c08bff'][i % 4]), x: 0, pop: 0, yaw: -0.4 }));
  // One more kitten sits on the headline and rides along when the word is stretched.
  const percher = new Cat(true), seatEl = document.querySelector<HTMLElement>('.frame')!, notEl = document.querySelector<HTMLElement>('.not')!, titleEl = document.querySelector<HTMLElement>('.hello h1')!;
  let perched = 0, perchHop = -9;
  world.add(cat.root, percher.root, ...kittens.map((k) => k.cat.root));

  const strip = document.querySelector<HTMLElement>('.walkway')!, pond = document.querySelector<HTMLElement>('.pond')!, ledge = document.querySelector<HTMLElement>('.skills')!;
  const toys = document.querySelector<HTMLElement>('.toys')!, bubble = document.querySelector<HTMLElement>('#bubble')!;
  const panels = panelsOf();

  const power = createPower(world);
  const mouse = { x: innerWidth * 0.4, y: innerHeight * 0.4 };
  addEventListener('pointermove', (e) => {
    const on = here && !document.querySelector('dialog[open]') && Math.abs(e.clientX - x) < size * 0.4 && e.clientY < ground && e.clientY > ground - size * 1.1;
    if (on && !e.buttons) rub = Math.min(2.2, rub + Math.hypot(e.clientX - mouse.x, e.clientY - mouse.y) / size * 0.8);
    if (on !== over) { over = on; document.documentElement.classList.toggle('petting', on); }
    mouse.x = e.clientX; mouse.y = e.clientY;
  }, { passive: true });

  let x = -200, yaw = -0.4, stride = 0, lookX = 0, lookY = 0, dir = 1, size = 200, ground = 0, lastWalk = 0, slow = 0;
  let jumpAt = -9, spin = 0, peckAt = -9, buzz = 0, talkUntil = 0, bugs = 0, here = false;
  type Prey = { kind: Toy; el: HTMLElement; x: number; ready: boolean };
  let prey = null as Prey | null, still = 0, lastSpot = '', rub = 0, bliss = 0, heartAt = 0, over = false, hinted = false;
  const now = () => performance.now() / 1000;
  const say = (text: string, seconds = 2.2) => { if (bubble.textContent !== text) bubble.textContent = text; bubble.classList.add('on'); talkUntil = now() + seconds; };
  const surge = () => (power.ready ? power.fire() : power.start());

  const got = (kind: Toy) => {
    if (kind === 'bug') { peckAt = now(); bugs++; say(bugs === 1 ? 'Bug fixed!' : `${bugs} bugs fixed!`); }
    if (kind === 'coffee') { buzz = 1; spin = 1; jumpAt = now(); say('Overclocked!'); }
    if (kind === 'star') surge();
    if (kind === 'shades') { jumpAt = now(); say(cat.wear(lastSpot !== 'walk' || walk.x > W * 0.25) ? 'Ready for code review.' : 'Back to work.'); }
  };

  addEventListener('say', (e) => { if (here) { jumpAt = now(); say((e as CustomEvent<string>).detail, 2.6); } });
  addEventListener('wave', () => { perchHop = now(); });

  addEventListener('click', (e) => {
    if (!here || (e.target as Element).closest('a, button, input, textarea, label, dialog')) return;
    if (Math.abs(e.clientX - x) < size * 0.45 && e.clientY < ground && e.clientY > ground - size * 1.1) { if (power.active) surge(); else { jumpAt = now(); say('Beep. Meow!'); } }
  });

  // Prepare every effect now, so the first power-up does not stutter.
  await renderer.compileAsync(world, camera);
  let ready = () => {};
  const drawn = new Promise<void>((done) => (ready = done));
  // Draw everything once while the loading screen is up, so nothing is uploaded mid-walk.
  const hidden: THREE.Object3D[] = [];
  world.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  camera.bottom = -tall;
  camera.updateProjectionMatrix();
  renderer.render(world, camera);
  hidden.forEach((o) => (o.visible = false));

  // Runs right after the page has moved, on the same clock, so the two never drift apart.
  const clock = () => Number(document.timeline.currentTime ?? performance.now());
  let then = clock(), slowFrames = 0, lean = 0, pace_ = 0;
  gsap.ticker.add(() => {
    const ms = clock(), gap = ms - then, dt = Math.min(0.05, gap / 1000), t = ms / 1000;
    if (dt <= 0) return;
    then = ms;
    // On a slower machine, trade a little sharpness for steady motion.
    if (gap < 200 && here) slowFrames = Math.max(0, slowFrames + (gap > 21 ? 1 : -0.5));
    if (slowFrames > 30 && quality > 0.6) { slowFrames = -60; quality *= 0.8; resize(); }
    const r = strip.getBoundingClientRect(), atEnd = pond.getBoundingClientRect().top < H + 40;
    const p = (atEnd ? pond : ledge).getBoundingClientRect();
    const onStrip = r.bottom > 0, onPond = !onStrip && p.top < H + 40 && p.top > 72;
    here = onStrip || onPond;
    const spot = onStrip ? 'walk' : !onPond ? '' : atEnd ? 'pond' : 'ledge', wasHere = spot === lastSpot;
    lastSpot = spot;
    toys.classList.toggle('away', !here || (spot === 'ledge' && p.top < H * 0.45));
    canvas.style.visibility = here ? 'visible' : 'hidden';
    if (!here) { bubble.classList.remove('on'); prey?.el.remove(); prey = null; power.rest(); ready(); return; }

    const phone = W <= 760, floor = H * (phone ? 0.68 : 0.77);
    const out = smoothstep(walk.x, 0, W * 0.5);
    const big = phone ? clamp((H * 0.68 - 388) / 1.08, 100, W * 0.74) : Math.min(H * 0.52, W * 0.34), little = phone ? 104 : clamp(H * 0.2, 120, 210);
    size = onStrip ? lerp(big, little, out) * (1 - power.state.level * (1 - out) * (phone ? 0.2 : 0.3)) : little * 1.1;
    ground = onStrip ? floor + Math.min(0, r.bottom - H) + size * 0.045 : p.top + 4;
    const home = onStrip ? lerp(W * (phone ? 0.6 : 0.7), W * (phone ? 0.36 : 0.3), out) : W * (W <= 900 ? 0.72 : 0.56);
    if (!wasHere) { x = onStrip ? (walk.x > W ? home : W + size) : -size; lastWalk = walk.x; }
    // The cat waits in the wings until the loading screen opens.
    if (onStrip && walk.x < W * 0.2 && document.documentElement.classList.contains('loading')) x = W + size;

    // Walking speed comes from the scroll, or from chasing a toy.
    const scrolled = (walk.x - lastWalk) / Math.max(dt, 0.001);
    lastWalk = walk.x;
    slow += (scrolled - slow) * (1 - Math.exp(-dt * 9));
    const before = x, goal = prey?.ready ? prey.x - dir * size * 0.55 : home;
    const pace = size * (prey ? 2.8 : 5) * (1 + buzz * 1.5) * dt;
    x += clamp((goal - x) * (1 - Math.exp(-dt * 7)), -pace, pace);
    const own = (x - before) / Math.max(dt, 0.001), speed = slow + own * (Math.abs(own) > size * 0.1 ? 1 : 0);
    if (Math.abs(speed) > size * 0.18) dir = Math.sign(speed);
    const { level, lift, waveDir, charging } = power.state;
    if (waveDir) dir = waveDir;
    const moving = smoothstep(Math.abs(speed), size * 0.05, size * 0.7);
    stride += (moving - stride) * (1 - Math.exp(-dt * 10));
    // Steps match the ground speed, up to a brisk trot.
    pace_ += (Math.min(Math.abs(speed) / size, 2.7) - pace_) * (1 - Math.exp(-dt * 12));
    cat.phase += pace_ * dt * 7.4;
    lean += (clamp((own + scrolled - speed) / size, -4, 4) * 0.035 * dir - lean) * (1 - Math.exp(-dt * 6));
    // Left alone for a moment, a cat sits down.
    still = Math.abs(speed) > size * 0.12 || prey ? 0 : still + dt;

    if (prey?.ready && Math.abs(goal - x) < size * 0.12) { prey.el.remove(); got(prey.kind); prey = null; }

    const resting = onStrip && !waveDir ? (1 - out) * (1 - stride) : 0;
    const sit = !prey && level < 0.05 && !charging && now() - peckAt > 0.6 && (onStrip ? resting > 0.72 || still > 2.4 : still > 0.35);
    const side = dir > 0 ? -0.42 : -Math.PI + 0.42;
    yaw += (lerp(side, FRONT - (phone ? 0.25 : 0.42), resting) - yaw) * (1 - Math.exp(-dt * 7));
    if (spin > 0) spin = Math.max(0, spin - dt / 0.9);
    buzz = Math.max(0, buzz - dt / 6);
    const watch = prey ? { x: prey.x, y: ground } : mouse;
    lookX += (clamp((watch.x - x) / W, -0.6, 0.6) * (resting > 0.3 ? 1.3 : 0.25 * dir) - lookX) * (1 - Math.exp(-dt * 6));
    lookY += (clamp((ground - size * 0.8 - watch.y) / H, -0.4, 0.4) * 0.7 - lookY) * (1 - Math.exp(-dt * 6));
    const hop = clamp((now() - jumpAt) / 0.55, 0, 1), jump = 4 * hop * (1 - hop) * 0.6;
    const bite = clamp((now() - peckAt) / 0.5, 0, 1), peck = Math.sin(bite * Math.PI);
    power.update({ t, dt, x, ground, size, dir, W, H }, say);
    const legs = stride * (1 - level * 0.75), hover = level * 0.3, tremble = charging ? Math.sin(t * 83) * size * 0.008 : 0;
    cat.pose({ x: x + tremble - waveDir * size * 0.05, y: -ground, size, yaw: yaw - (spin > 0 ? spin * spin * Math.PI * 4 : 0), sit: sit && spin === 0 && hop === 1, stride: legs, time: t, lookX, lookY, jump: Math.max(jump, hover), peck, lean, power: level, lift, swish: Math.max(buzz, prey ? 0.8 : 0), bliss, greet: resting > 0.5 });

    // Rubbing the cat with the cursor makes it purr.
    rub = Math.max(0, rub - dt * 1.1);
    bliss += ((rub > 1 ? 1 : 0) - bliss) * (1 - Math.exp(-dt * 8));
    if (rub > 1 && t > heartAt) {
      heartAt = t + 0.28;
      if (now() > talkUntil) say('Purrrr. Charging.');
      const heart = document.createElement('div'), hx = x + (Math.random() - 0.5) * size * 0.7, hy = ground - size * 0.85;
      heart.className = 'heart';
      heart.innerHTML = '<svg viewBox="0 0 24 22"><path d="M12 21C5 15 1 11.5 1 7a6 6 0 0 1 11-3.4A6 6 0 0 1 23 7c0 4.5-4 8-11 14z" fill="#e8432d"/></svg>';
      document.body.append(heart);
      heart.animate([{ transform: `translate(${hx}px, ${hy}px) scale(.3)`, opacity: 1 }, { transform: `translate(${hx + (Math.random() - 0.5) * 80}px, ${hy - size * 0.5 - 40}px) scale(1.1)`, opacity: 0 }], { duration: 1300, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => heart.remove();
    }

    // One kitten joins the line for every project the cat has passed.
    const passed = onPond ? kittens.length : panels.filter((a) => a.getBoundingClientRect().left + a.offsetWidth * 0.5 < home).length;
    kittens.forEach((k, i) => {
      const s = size * (onPond ? 0.5 : 0.44), lead = i ? kittens[i - 1].x : x;
      const gap = (i ? s : size * 0.82) * (onPond || sit ? 0.88 : 1.12);
      k.pop += ((i < passed ? 1 : 0) - k.pop) * (1 - Math.exp(-dt * 7));
      const to = lead - dir * gap;
      if (k.pop < 0.02 || !wasHere) k.x = to; else k.x += (to - k.x) * (1 - Math.exp(-dt * 8));
      k.cat.root.visible = k.pop > 0.02;
      if (!k.cat.root.visible) return;
      k.yaw += ((dir > 0 ? -0.42 : -Math.PI + 0.42) - (sit ? 0.45 * dir : 0) - k.yaw) * (1 - Math.exp(-dt * (6 - i)));
      k.cat.phase = cat.phase * 1.7 + i * 1.3;
      k.cat.pose({ x: k.x, y: -ground, size: s * k.pop, yaw: k.yaw, sit, stride, power: level, lift: lift * 0.5, time: t + i * 0.83, lookX: Math.sin(t * 0.7 + i * 2) * 0.25, lookY: 0.12, jump: jump * 0.5 + Math.sin(clamp(k.pop, 0, 1) * Math.PI) * 0.35, peck: 0, swish: 0.4 });
    });

    const title = titleEl.getBoundingClientRect(), up = onStrip && title.right > 0 && title.bottom > 0;
    percher.root.visible = up;
    if (up) {
      const opened = !document.documentElement.classList.contains('loading');
      perched = opened ? Math.min(3, perched + dt) : 0;
      const pop = smoothstep(perched, 1.6, 2.1), frame = seatEl.getBoundingClientRect(), not = notEl.getBoundingClientRect(), beside = not.left > frame.left && Math.abs(not.top - frame.top) < frame.height / 2, seat = beside ? not : frame, s = phone ? 46 : clamp(W * 0.052, 58, 92);
      const leap = clamp((now() - perchHop) / 0.6, 0, 1), px = seat.right - s * 0.55, py = seat.top + s * (beside ? 0.26 : 0.05);
      percher.root.visible = pop > 0.02;
      if (pop > 0.02) percher.pose({ x: px, y: -py, size: s * pop, yaw: FRONT + 0.3, sit: true, stride: 0, power: level, lift: 0, time: t + 2.1, lookX: clamp((mouse.x - px) / W, -0.6, 0.6) * 1.3, lookY: clamp((py - mouse.y) / H, -0.4, 0.4) * 0.7, jump: Math.sin(pop * Math.PI) * 0.5 + 4 * leap * (1 - leap) * 0.9, peck: 0, swish: 0.5 });
    }

    if (onStrip && walk.length) {
      const count = power.collect({ t, dt, x, ground, size, dir, W, H }, walk.x, walk.length, W * (phone ? 0.36 : 0.3), Math.abs(slow) < 5500 && !prey);
      if (count === 7) { say('All seven! Time to wish.', 1.2); setTimeout(() => power.start(true), 900); }
      else if (count) { jumpAt = now(); say(`Star ball ${count} of 7`); }
    } else power.hideBalls();

    if (!(W <= 760 && H < 720) && !hinted && resting > 0.9 && t > 6) { hinted = true; if (now() > talkUntil && !rub) say('Psst, pet me to charge me.'); }
    if (now() > talkUntil) bubble.classList.remove('on');
    else {
      const w = bubble.offsetWidth;
      bubble.style.transform = `translate(${clamp(x - w / 2, 10, W - w - 10)}px, ${Math.max(126, ground - size * (1.13 + jump * 0.55 + level * 0.6)) - 44}px)`;
    }
    const shift = Math.round(ground + 46 - tall);
    canvas.style.transform = `translateY(${shift}px)`;
    camera.top = -shift; camera.bottom = -shift - tall;
    camera.updateProjectionMatrix();
    renderer.render(world, camera);
    ready();
  });
  canvas.addEventListener('webglcontextlost', () => dispatchEvent(new Event('stage-lost')));

  return {
    /** Settles once the first frame is on screen. */
    drawn,
    /** A toy was let go: it falls to the ground and the cat goes to get it. */
    drop(kind: Toy, el: HTMLElement, fromX: number, fromY: number) {
      if (!here) return el.remove();
      prey?.el.remove();
      const item: Prey = (prey = { kind, el, x: clamp(fromX, 40, W - 40), ready: false });
      const fall = el.animate([{ transform: `translate(${fromX}px, ${fromY}px)` }, { transform: `translate(${item.x}px, ${ground - 20}px) rotate(200deg)` }], { duration: 480, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' });
      fall.onfinish = () => (item.ready = true);
    },
    /** The cat adds its own remark. */
    quip(text: string) { if (here) { jumpAt = now(); say(text); } },
    /** Powers up, or fires if already powered. */
    surge: () => { if (here) surge(); },
    nearCat: () => ({ x: x + dir * size * 0.9, y: ground - size }),
  };
}
