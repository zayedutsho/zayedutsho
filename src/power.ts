import * as THREE from 'three';

// A fan's homage to the shows of my childhood: seven star balls, a golden
// power-up and an energy wave. One world unit is one CSS pixel.
const { clamp, smoothstep, lerp } = THREE.MathUtils;
const CHARGE = 1.8, HOLD = 13, GATHER = 0.95, WAVE = 1.25;

const noise = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }`;
const quad = (body: string) => {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    uniforms: { t: { value: 0 }, k: { value: 0 }, ratio: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform float t, k, ratio; ${noise} void main() { ${body}
    #include <colorspace_fragment>
    }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.visible = false;
  mesh.frustumCulled = false;
  return { mesh, u: material.uniforms };
};

const flame = `
  vec2 p = vec2((vUv.x - .5) * 2., vUv.y);
  float n = fbm(vec2(p.x * 3.2, p.y * 3.4 - t * 3.6)), tongues = fbm(vec2(p.x * 7. + 9., p.y * 2.2 - t * 5.));
  float half_ = (.34 + .42 * sin(min(p.y * 2.3 + .35, 3.14159))) * (1. - smoothstep(.45, 1., p.y) * .85) * (.35 + .65 * smoothstep(0., .24, p.y));
  float d = half_ * (.72 + n * .62) + (tongues - .5) * .26 * p.y - abs(p.x);
  float a = smoothstep(0., .07, d) * smoothstep(1., .82, p.y + (n - .5) * .35) * smoothstep(0., .05, p.y);
  vec3 c = mix(vec3(1., .33, .02), vec3(1., .74, .03), smoothstep(.02, .15, d));
  c = mix(c, vec3(1., .95, .5), smoothstep(.13, .42, d));
  gl_FragColor = vec4(c, a * k * mix(.95, .62, smoothstep(.1, .5, d)));`;
const wave = `
  float along = vUv.x * ratio, v = abs(vUv.y - .5) * 2.;
  float edge = .62 + .2 * fbm(vec2(along * 2.2 - t * 16., vUv.y * 2.)) + .06 * sin(along * 5. - t * 40.);
  edge *= smoothstep(0., .35, along + .12);
  float d = edge - v;
  vec3 c = mix(vec3(.02, .28, .95), vec3(.2, .78, 1.), smoothstep(0., .22, d));
  c = mix(c, vec3(1.), smoothstep(.2, .42, d));
  gl_FragColor = vec4(c, smoothstep(0., .1, d) * k);`;
const orb = `
  vec2 p = (vUv - .5) * 2.; float r = length(p), a = atan(p.y, p.x);
  float ray = .7 + .3 * fbm(vec2(a * 2.4, r * 3. - t * 5.));
  float d = ray - r;
  vec3 c = mix(vec3(.02, .3, .95), vec3(.25, .8, 1.), smoothstep(.05, .3, d));
  c = mix(c, vec3(1.), smoothstep(.28, .5, d));
  gl_FragColor = vec4(c, smoothstep(0., .22, d) * k);`;

const starShape = (() => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.42 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  return new THREE.ShapeGeometry(s);
})();

export type Scene = { t: number; dt: number; x: number; ground: number; size: number; dir: number; W: number; H: number };

export function createPower(world: THREE.Scene) {
  const aura = quad(flame), beam = quad(wave), ball = quad(orb);
  aura.mesh.material.depthTest = true; // the cat stands in front of its flames
  beam.mesh.renderOrder = 5;
  ball.mesh.renderOrder = 6;

  const rocks = Array.from({ length: 16 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: i % 2 ? '#8b7a68' : '#b3a28d', roughness: 1, flatShading: true }));
    m.userData = { at: ((i * 0.618) % 1) * 2 - 1, off: (i * 0.377) % 1, r: 0.018 + ((i * 0.271) % 1) * 0.03 };
    m.visible = false;
    return m;
  });

  // Seven glassy balls, marked with one to seven stars.
  const glass = new THREE.MeshPhysicalMaterial({ color: '#ff8a12', emissive: '#ff6a00', emissiveIntensity: 0.28, roughness: 0.06, clearcoat: 1, envMapIntensity: 1.1 });
  const red = new THREE.MeshBasicMaterial({ color: '#c81e10' });
  const balls = Array.from({ length: 7 }, (_, i) => {
    const g = new THREE.Group(), stars = i + 1;
    g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), glass));
    for (let s = 0; s < stars; s++) {
      const m = new THREE.Mesh(starShape, red), a = (s / Math.max(1, stars === 7 ? 6 : stars)) * Math.PI * 2 + Math.PI / 2, d = stars === 1 || s === 6 ? 0 : 0.46;
      m.position.set(Math.cos(a) * d, Math.sin(a) * d, 1.1);
      m.scale.setScalar(stars === 1 ? 0.42 : 0.23);
      g.add(m);
    }
    g.visible = false;
    return { g, got: false, gone: 0, last: Infinity };
  });
  world.add(aura.mesh, beam.mesh, ball.mesh, ...rocks, ...balls.map((b) => b.g));

  const dusk = Object.assign(document.createElement('div'), { id: 'dusk' });
  document.body.append(dusk);
  const main = document.querySelector<HTMLElement>('main')!;

  let start = -99, waveAt = -99, fired = false, level = 0, wish = false, clock = 0, told = false;
  const state = { level: 0, charging: false, lift: 0, waveDir: 0, shaking: 0 };

  return {
    state,
    get active() { return clock - start < CHARGE + HOLD; },
    get ready() { return clock - start > CHARGE && clock - start < CHARGE + HOLD; },
    /** Starts the transformation. */
    start(withBalls = false) {
      if (!withBalls && clock - start < CHARGE + HOLD) return;
      start = clock; fired = false; wish = withBalls; told = false;
    },
    fire() { if (clock - waveAt > GATHER + WAVE + 0.3) { waveAt = clock; fired = true; if (clock - start > CHARGE + HOLD - 3) start = clock - CHARGE - HOLD + 3; } },

    /** Places star balls along the walk, and returns how many are held when one is picked up. */
    collect(s: Scene, walked: number, length: number, home: number, calmEnough: boolean) {
      let count = 0;
      balls.forEach((b, i) => {
        const r = s.W <= 760 ? 14 : 19, first = s.W * 0.58; // by then the cat has reached its walking spot
        const sx = home + first + ((length * 0.94 - first) * i) / 6 - walked;
        const near = Math.abs(sx - s.x) < s.size * 0.5 || (b.last - s.x) * (sx - s.x) < 0; // or passed since the last frame
        b.last = sx;
        if (!b.got && near && calmEnough && walked > 40) { b.got = true; b.gone = 0; count = balls.filter((o) => o.got).length; }
        if (b.got) b.gone = Math.min(1, b.gone + s.dt / 0.55);
        const orbit = wish && clock - start < CHARGE + 0.7 ? smoothstep(clock - start, 0, 0.4) * (1 - smoothstep(clock - start, CHARGE + 0.2, CHARGE + 0.7)) : 0;
        if (orbit > 0) {
          const a = (i / 7) * Math.PI * 2 + s.t * 3.4;
          b.g.position.set(s.x + Math.cos(a) * s.size * 0.85, -s.ground + s.size * (0.62 + Math.sin(a) * 0.16), Math.sin(a) * -s.size * 0.9);
          b.g.scale.setScalar(r * orbit * 1.15);
        } else {
          b.g.position.set(lerp(sx, s.x, b.gone), -s.ground + s.size * 0.3 + Math.sin(s.t * 2.4 + i) * 5 + Math.sin(b.gone * Math.PI) * s.size * 0.7 + b.gone * s.size * 0.4, s.size);
          b.g.scale.setScalar(r * (1 - b.gone ** 3));
        }
        b.g.rotation.set(0, Math.sin(s.t * 1.3 + i) * 0.35, Math.sin(s.t * 1.1 + i) * 0.2);
        b.g.visible = orbit > 0 || (b.gone < 1 && sx > -60 && sx < s.W + 60);
      });
      return count;
    },
    hideBalls() { balls.forEach((b) => (b.g.visible = false)); },

    update(s: Scene, say: (text: string, seconds?: number) => void) {
      clock += s.dt;
      const age = clock - start, on = age < CHARGE + HOLD;
      state.charging = age < CHARGE;
      if (state.charging) say(`Power level: ${Math.round(9001 * clamp(age / (CHARGE - 0.25), 0, 1) ** 3).toLocaleString('en')}`, 0.3);
      else if (on && !told) { told = true; say('Super cat! Click me.', 2.6); }
      // Everyone gets to see the wave, even if they never click.
      if (on && !fired && age > CHARGE + HOLD - 6) { waveAt = clock; fired = true; }
      const goal = on ? (state.charging ? smoothstep(age, 0.35, CHARGE) : 1) : 0;
      const was = level;
      level += (goal - level) * (1 - Math.exp(-s.dt * (on ? 9 : 4)));
      if (!on && was > 0.4 && level <= 0.4) say(wish ? 'I wished for more RAM.' : 'Phew.', 2.2);

      const w = clock - waveAt, gather = w < GATHER ? smoothstep(w, 0, GATHER) : 0, blast = w >= GATHER && w < GATHER + WAVE ? 1 - smoothstep(w, GATHER + WAVE - 0.3, GATHER + WAVE) : 0;
      const busy = w < GATHER + WAVE;
      if (busy && !state.waveDir) { state.waveDir = s.x > s.W * 0.5 ? -1 : 1; }
      if (!busy) state.waveDir = 0;
      if (w < GATHER) say(`Ka${'-me'.slice(0, w > 0.3 ? 3 : 0)}${w > 0.6 ? '-ha' : ''}...`, 0.3);
      else if (w - s.dt < GATHER) { say('Kameha-MEOW!', 1.7); dispatchEvent(new CustomEvent('wave', { detail: state.waveDir })); }

      state.level = level;
      state.lift = level * (state.charging ? 0.25 : 1) * (0.09 + Math.sin(s.t * 2.6) * 0.03);
      state.shaking = Math.max(state.charging ? smoothstep(age, 0.4, CHARGE) * 0.6 : 0, blast);
      const cy = -s.ground + s.size * state.lift;

      aura.mesh.visible = level > 0.02;
      const puff = state.charging ? 1.15 : 1;
      aura.mesh.position.set(s.x, cy + s.size * 1.12 * puff - s.size * 0.22, -s.size * 1.5);
      aura.mesh.scale.set(s.size * 2.1 * puff, s.size * 2.24 * puff, 1);
      aura.u.t.value = s.t; aura.u.k.value = level;

      const mx = s.x + (state.waveDir || s.dir) * s.size * 0.68, my = cy + s.size * 0.68;
      ball.mesh.visible = gather > 0 || blast > 0;
      ball.mesh.position.set(mx, my, s.size * 1.6);
      ball.mesh.scale.setScalar(s.size * (gather ? 0.15 + gather * 0.55 : 0.95) * (1 + Math.sin(s.t * 50) * 0.04));
      ball.u.t.value = s.t; ball.u.k.value = gather ? 1 : blast;
      beam.mesh.visible = blast > 0;
      if (blast) {
        const reach = (state.waveDir > 0 ? s.W - mx : mx) + 80, length = reach * smoothstep(w, GATHER, GATHER + 0.22), tall = s.size * 0.72 * (0.6 + 0.4 * blast);
        beam.mesh.position.set(mx + (state.waveDir * length) / 2, my, s.size * 1.5);
        beam.mesh.rotation.z = state.waveDir > 0 ? 0 : Math.PI;
        beam.mesh.scale.set(Math.max(1, length), tall, 1);
        beam.u.t.value = s.t; beam.u.k.value = blast; beam.u.ratio.value = length / tall;
      }

      rocks.forEach((m) => {
        const { at, off, r } = m.userData, up = (s.t * 0.55 + off) % 1;
        m.visible = level > 0.05;
        m.position.set(s.x + at * s.size * 0.95, -s.ground + up * s.size * 1.15, at > 0 ? s.size : -s.size);
        m.scale.setScalar(s.size * r * level * Math.sin(up * Math.PI));
        m.rotation.set(s.t * 2 + off * 9, s.t + off * 5, 0);
      });

      const dark = Math.max(state.charging ? smoothstep(age, 0, 0.7) * 0.86 : on ? 0.86 * (1 - smoothstep(age, CHARGE, CHARGE + 0.7)) : 0, gather * 0.8, blast * 0.8);
      dusk.style.opacity = dark.toFixed(3);
      if (dark > 0) dusk.style.background = `radial-gradient(circle at ${Math.round(s.x)}px ${Math.round(-my)}px, rgb(66 26 120 / .82), #0d0726 ${Math.round(s.size * 2.6)}px)`;
      const q = state.shaking * 4;
      main.style.translate = q > 0.05 ? `${((Math.sin(s.t * 71) * q) | 0)}px ${((Math.sin(s.t * 57 + 1) * q) | 0)}px` : '';
    },
    rest() { level = 0; dusk.style.opacity = '0'; main.style.translate = ''; start = waveAt = -99; state.level = state.lift = state.waveDir = 0; },
  };
}
