import * as THREE from 'three';

// An AI robot cat: glossy orange armour, dark joints and a glass face that shows
// its mood in light. Each part is a set of shapes melted together and meshed once;
// panels, seams and lights are painted per pixel, so they stay crisp at any size.
// The cat faces +x, stands on y = 0 and is about 1 unit tall.
type V = [number, number, number];
type Sdf = (x: number, y: number, z: number) => number;

const blob = (x: number, y: number, z: number, c: V, r: V) => (Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]) - 1) * Math.min(...r);
const box = (x: number, y: number, z: number, h: V, r: number) => {
  const a = Math.abs(x) - h[0] + r, b = Math.abs(y) - h[1] + r, c = Math.abs(z) - h[2] + r;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r;
};
const rod = (x: number, y: number, z: number, a: V, b: V, r: number) => {
  const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)));
  return Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - r;
};
const melt = (k: number, ...ds: number[]) => ds.reduce((a, b) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; });


/** Surface nets: one vertex per cell the surface crosses, joined into quads. */
function sculpt(sdf: Sdf, lo: V, hi: V, s: number) {
  const n = lo.map((l, a) => Math.ceil((hi[a] - l) / s)) as V, Y = n[1] + 1, Z = n[2] + 1;
  const at = (i: number, j: number, k: number) => (i * Y + j) * Z + k;
  const val = new Float32Array((n[0] + 1) * Y * Z), id = new Int32Array(val.length).fill(-1);
  for (let i = 0; i <= n[0]; i++) for (let j = 0; j <= n[1]; j++) for (let k = 0; k <= n[2]; k++) val[at(i, j, k)] = sdf(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) {
    let c = 0, x = 0, y = 0, z = 0;
    for (let e = 0; e < 12; e++) {
      const axis = e >> 2, u = e & 1, v = (e >> 1) & 1;
      const a: V = axis === 0 ? [0, u, v] : axis === 1 ? [u, 0, v] : [u, v, 0], b: V = [...a];
      b[axis] = 1;
      const p = val[at(i + a[0], j + a[1], k + a[2])], q = val[at(i + b[0], j + b[1], k + b[2])];
      if (p < 0 === q < 0) continue;
      const t = p / (p - q);
      x += a[0] + (b[0] - a[0]) * t; y += a[1] + (b[1] - a[1]) * t; z += a[2] + (b[2] - a[2]) * t; c++;
    }
    if (c) { id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / c) * s, lo[1] + (j + y / c) * s, lo[2] + (k + z / c) * s); }
  }
  for (let i = 1; i < n[0]; i++) for (let j = 1; j < n[1]; j++) for (let k = 1; k < n[2]; k++) {
    const inside = val[at(i, j, k)] < 0;
    const quad = (a: number, b: number, c: number, d: number) => idx.push(...(inside ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
    if (inside !== val[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)]);
    if (inside !== val[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)]);
    if (inside !== val[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)]);
  }
  const count = pos.length / 3, normal = new Float32Array(pos.length), h = 0.004;
  const g = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const [x, y, z] = pos.slice(i * 3, i * 3 + 3);
    g.set(sdf(x + h, y, z) - sdf(x - h, y, z), sdf(x, y + h, z) - sdf(x, y - h, z), sdf(x, y, z + h) - sdf(x, y, z - h)).normalize().toArray(normal, i * 3);
  }
  return new THREE.BufferGeometry().setIndex(idx)
    .setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.BufferAttribute(normal, 3));
}

/* ---- Shapes ---- */
const HEAD: Sdf = (x, y, z) => {
  const a = Math.abs(z);
  const ear = Math.max(rod(x, y, a, [-0.03, 0.1, 0.15], [-0.04, 0.29, 0.2], 0.09 - Math.max(0, y - 0.1) * 0.4), Math.abs(x + 0.035) - 0.042);
  return melt(0.02, box(x, y, z, [0.215, 0.182, 0.262], 0.16), ear);
};
const WALK: Sdf = (x, y, z) => melt(0.025,
  blob(x, y, z, [0.19, 0.48, 0], [0.215, 0.2, 0.185]), blob(x, y, z, [-0.33, 0.46, 0], [0.195, 0.19, 0.178]),
  rod(x, y, z, [-0.33, 0.475, 0], [0.2, 0.485, 0], 0.122), rod(x, y, z, [0.22, 0.55, 0], [0.38, 0.71, 0], 0.078));
const SIT: Sdf = (x, y, z) => {
  const a = Math.abs(z);
  const body = melt(0.03,
    blob(x, y, z, [-0.07, 0.24, 0], [0.235, 0.235, 0.215]), blob(x, y, z, [-0.01, 0.49, 0], [0.17, 0.19, 0.185]), rod(x, y, z, [-0.01, 0.5, 0], [0.03, 0.74, 0], 0.08),
    blob(x, y, a, [-0.02, 0.15, 0.2], [0.18, 0.145, 0.085]), blob(x, y, a, [0.12, 0.04, 0.24], [0.11, 0.04, 0.055]));
  const arm = Math.min(rod(x, y, a, [0.07, 0.5, 0.125], [0.12, 0.3, 0.1], 0.054), rod(x, y, a, [0.135, 0.25, 0.09], [0.17, 0.11, 0.084], 0.068));
  return melt(0.02, body, melt(0.02, arm, blob(x, y, a, [0.205, 0.045, 0.087], [0.096, 0.05, 0.07])));
};
const LEG: Sdf = (x, y, z) => melt(0.02, rod(x, y, z, [0, 0, 0], [0, -0.16, 0], 0.05), rod(x, y, z, [0, -0.2, 0], [0.005, -0.3, 0], 0.066), blob(x, y, z, [0.032, -0.325, 0], [0.09, 0.046, 0.07]));
// The tail is a string of segments, with a light at the tip.
const TAIL: Sdf = (x, y, z) => rod(x, y, z, [0, 0, 0], [0, 0.62, 0], 0.052 - 0.014 * Math.max(0, Math.cos((y / 0.09) * Math.PI * 2)) ** 3);

type Shapes = Record<'head' | 'walk' | 'sit' | 'leg' | 'tail', THREE.BufferGeometry>;
type Recipe = [Sdf, V, V, number];
const recipes: Record<keyof Shapes, Recipe> = {
  head: [HEAD, [-0.3, -0.26, -0.34], [0.3, 0.4, 0.34], 0.0125],
  walk: [WALK, [-0.6, 0.2, -0.26], [0.52, 0.86, 0.26], 0.015],
  sit: [SIT, [-0.38, -0.04, -0.34], [0.36, 0.88, 0.34], 0.0135],
  leg: [LEG, [-0.12, -0.41, -0.12], [0.16, 0.1, 0.12], 0.013],
  tail: [TAIL, [-0.09, -0.09, -0.09], [0.09, 0.72, 0.09], 0.0105],
};
const adult = {} as Shapes, small = {} as Shapes;

/** Sculpts every part, pausing after each so the loading screen keeps moving. */
export async function sculptCats(step: (share: number) => void) {
  const jobs = [adult, small].flatMap((set) => (Object.keys(recipes) as (keyof Shapes)[]).map((name) => ({ set, name })));
  for (const [i, { set, name }] of jobs.entries()) {
    const [sdf, lo, hi, size] = recipes[name];
    set[name] = sculpt(sdf, lo, hi, set === adult ? size : size * 1.7);
    step((i + 1) / jobs.length);
    await new Promise((next) => setTimeout(next, 0));
  }
}

/* ---- Paint: runs per pixel, in the part's own coordinates ---- */
const tools = `
  const vec3 ORANGE = vec3(.93, .145, .004), WHITE = vec3(.72, .74, .78), DARK = vec3(.022, .024, .032);
  float aa;
  float fill(float d) { return 1. - smoothstep(-aa, aa, d); }
  float rbox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
  float zed(vec2 p, float s) { p /= s; return (min(min(seg(p, vec2(-.6, .7), vec2(.6, .7)), seg(p, vec2(.6, .7), vec2(-.6, -.7))), seg(p, vec2(-.6, -.7), vec2(.6, -.7))) - .19) * s; }
  void coat(vec3 c, float r, float m, float k) { base = mix(base, c, k); rough = mix(rough, r, k); metal = mix(metal, m, k); }
  void joint(float k) { coat(DARK, .42, .7, k); }
  void seam(float d) { coat(DARK, .6, 0., fill(abs(d) - .0028)); }`;
const paints = {
  head: `
    float front = step(.06, p.x), v = rbox(vec2(p.z, p.y + .004), vec2(.208, .132), .105);
    coat(WHITE, .22, 0., fill(p.y + .118)); seam(p.y + .118);
    float stripe = min(rbox(vec2(p.z, p.x - .03), vec2(.011, .12), .01), rbox(vec2(abs(p.z) - .05, p.x - .05), vec2(.009, .075), .009));
    joint(fill(stripe) * step(.13, p.y));
    float ear = rbox(vec2(abs(p.z) - .188 - (p.y - .2) * .22, p.y - .215), vec2(.021 - (p.y - .2) * .1, .05), .012);
    joint(fill(ear - .012) * step(0., p.x) * step(.15, p.y));
    glow += tint * fill(ear) * step(0., p.x) * step(.15, p.y) * .75;
    joint(fill(v - .017) * front);
    float face = fill(v) * front;
    coat(vec3(.004, .005, .009), .07, 0., face);
    vec2 q = vec2(p.z, p.y) - uLook;
    vec2 e = vec2(abs(q.x) - .096, q.y - .012);
    float open = max(uMood.x, .09);
    float eye = rbox(e, vec2(.031, .052 * open), min(.03, .05 * open));
    float arc = max(abs(length(e - vec2(0., -.022)) - .036) - .0095, -e.y - .016);
    float smile = max(abs(length(vec2(abs(q.x) - .021, q.y + .06)) - .02) - .0058, q.y + .06);
    float lit = max(mix(fill(eye), fill(arc), step(.5, uMood.y)), fill(smile));
    lit += .16 * exp(-max(min(mix(eye, arc, step(.5, uMood.y)), smile), 0.) * 60.);
    // Pixel sunglasses slide down over the eyes.
    vec2 g = floor(vec2(p.z, p.y - (1. - uMood.z) * .2) / .0125) + .5; float gx = abs(abs(g.x) - 7.5);
    float specs = max(step(abs(g.x), 14.6) * step(2., g.y) * step(g.y, 4.), step(gx, 5.6 - max(0., -g.y - 2.)) * step(-5., g.y) * step(g.y, 3.));
    float shine = step(abs(mod(g.x + 7.5, 15.) - 7.5 + g.y + 1.5), 1.1) * step(-3., g.y) * step(g.y, 1.);
    lit = mix(lit, mix(lit * step(q.y, -.03), 1. - shine * .9, specs), step(.02, uMood.z));
    float fine = smoothstep(.0045, .002, aa);
    lit *= 1. - fine * .22 * step(.5, fract(p.y * 95.));
    glow += tint * lit * face * 1.25;`,
  walk: `
    float r = length(vec2(p.y - .48, p.z)), side = p.x * sign(p.z);
    coat(WHITE, .22, 0., fill(p.y - .37)); seam(p.y - .37);
    float slash = abs(mod(p.x + p.y * .35, .07) - .035) - .0095;
    joint(fill(slash) * step(p.x, -.24) * step(.5, p.y));
    float disc = length(vec2(p.x - .17, p.y - .5)) - .072;
    coat(WHITE, .22, 0., fill(disc) * step(.08, abs(p.z))); joint(fill(abs(disc - .004) - .004) * step(.08, abs(p.z)));
    joint(fill(zed(vec2((p.x - .17) * sign(p.z), p.y - .5), .04)) * step(.08, abs(p.z)));
    float waist = fill(r - .128) * step(-.25, p.x) * step(p.x, .12);
    joint(waist); base *= 1. - waist * .6 * step(.5, fract(p.x * 32.));
    glow += tint * fill(abs(p.x + .066) - .007) * waist;
    joint(fill(dot(vec2(.36, .63) - p.xy, vec2(.7071)) - .012) * step(.2, p.x));`,
  sit: `
    float a = abs(p.z), arm = step(.075, p.x) * step(a, .19) * step(p.y, .36);
    joint(fill(abs(p.y - .325) - .022) * step(a, .2) * (1. - arm)); 
    float bib = rbox(vec2(p.z, p.y - .5), vec2(.098, .115), .07);
    coat(WHITE, .22, 0., fill(bib) * step(.04, p.x)); joint(fill(abs(bib) - .004) * step(.04, p.x));
    vec2 c = vec2(-p.z, p.y - .5); float core = length(c) - .056, on = step(.08, p.x) * step(.42, p.y);
    joint(fill(core - .009) * on);
    glow += tint * on * (fill(abs(core + .004) - .0055) + fill(zed(c, .028)) + .13 * fill(core));
    float hip = length(vec2(p.x + .03, p.y - .16)) - .062;
    coat(WHITE, .22, 0., fill(hip) * step(.21, a)); joint(fill(abs(hip) - .006) * step(.21, a));
    glow += tint * fill(length(vec2(p.x + .03, p.y - .16)) - .017) * step(.21, a);
    joint(fill(abs(p.y - .315) - .03) * arm);
    glow += tint * fill(abs(p.y - .118) - .006) * arm * step(.022, a);
    coat(WHITE, .22, 0., fill(p.y - .098) * step(.1, p.x)); seam((p.y - .098) + step(p.x, .1));
    joint(fill(abs(abs(abs(p.z) - .087) - .02) - .003) * step(.26, p.x) * step(p.y, .07));
    joint(fill(.665 - p.y));`,
  leg: `
    joint(fill(-.135 - p.y));
    coat(WHITE, .22, 0., fill(p.y + .285)); seam(p.y + .285);
    glow += tint * fill(abs(p.y + .262) - .006);
    joint(fill(abs(abs(p.z) - .02) - .003) * step(.085, p.x) * step(p.y, -.3));`,
  tail: `
    float k = abs(fract(p.y / .09 + .5) - .5) * .09;
    coat(WHITE, .22, 0., step(.405, p.y) * step(p.y, .585));
    joint(fill(k - .0125));
    glow += tint * fill(.585 - p.y) * 1.1;`,
};

type Moods = { tint: { value: THREE.Color }; mood: { value: THREE.Vector3 }; look: { value: THREE.Vector2 }; bend: { value: THREE.Vector2 } };
function shell(geometry: THREE.BufferGeometry, name: keyof typeof paints, u: Moods) {
  const material = new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.62 }), bent = name === 'tail';
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTint: u.tint, uMood: u.mood, uLook: u.look, uBend: u.bend });
    s.vertexShader = `uniform vec2 uBend; varying vec3 vP;
      vec2 curl(float y) { float k = uBend.x + 1e-3; float a = uBend.y + k * y; return vec2(cos(uBend.y) - cos(a), sin(a) - sin(uBend.y)) / k; }
      ${s.vertexShader}`.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vP = position; ${bent ? 'float py = max(position.y, 0.0), ang = uBend.y + uBend.x * py; objectNormal.xy = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * objectNormal.xy;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      ${bent ? 'vec2 mid = curl(py); transformed = vec3(-mid.x + position.x * cos(ang), mid.y + position.x * sin(ang) + min(position.y, 0.0), position.z);' : ''}`);
    s.fragmentShader = `uniform vec3 uTint, uMood; uniform vec2 uLook; varying vec3 vP;
      vec3 base, glow; float rough, metal; ${tools}
      ${s.fragmentShader}`.replace('#include <color_fragment>', `
      vec3 p = vP, tint = uTint; aa = max(length(fwidth(vP)) * .6, 1e-4);
      base = ORANGE; glow = vec3(0.); rough = .24; metal = .12; ${paints[name]}
      float litUp = clamp(max(glow.r, max(glow.g, glow.b)), 0., 1.); // lights sit on dark lenses, so they keep their colour
      base *= 1. - litUp; metal *= 1. - litUp;
      diffuseColor.rgb = base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glow;');
  };
  material.customProgramCacheKey = () => `robot-${name}`;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** A cone that curls backwards towards its tip. */
const spike = (() => {
  const g = new THREE.ConeGeometry(1, 1, 12, 8).translate(0, 0.5, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - p.getY(i) ** 2 * 0.9);
  g.computeVertexNormals();
  return g;
})();

const ball = new THREE.SphereGeometry(1, 28, 20);
const disc = new THREE.CylinderGeometry(1, 1, 1, 40).rotateX(Math.PI / 2);
const ring = new THREE.TorusGeometry(1, 0.13, 10, 40);
const thread = new THREE.CylinderGeometry(0.0035, 0.002, 1, 5);
const part = (material: THREE.Material, at: V, r: V, geometry: THREE.BufferGeometry = ball) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...at);
  m.scale.set(...r);
  return m;
};
const GOLD = new THREE.Color('#ffc414');

export type Pose = { x: number; y: number; size: number; yaw: number; sit: boolean; stride: number; time: number; lookX: number; lookY: number; jump: number; peck: number; swish: number; lean?: number; bliss?: number; greet?: boolean; power?: number; lift?: number };

export class Cat {
  root = new THREE.Group();
  private hop = new THREE.Group();
  private up = new THREE.Group();        // walking
  private down = new THREE.Group();      // sitting
  private head = new THREE.Group();
  private legs: THREE.Group[] = [];
  private u: Moods = { tint: { value: new THREE.Color() }, mood: { value: new THREE.Vector3(1, 0, 0) }, look: { value: new THREE.Vector2() }, bend: { value: new THREE.Vector2(2, 0.6) } };
  private lamp = new THREE.MeshBasicMaterial();
  private light: THREE.Color;
  private tail: THREE.Object3D;
  private seated = -1;                   // 0 standing, 1 sitting
  private torso = new THREE.Group();
  private last = 0;
  private worn: boolean | null = null;
  private drop = 0;
  private hair = new THREE.Group();
  phase = 0;

  constructor(private kitten = false, light = '#2ff5dc') {
    const g = kitten ? small : adult, u = this.u;
    this.light = new THREE.Color(light);
    const dark = new THREE.MeshStandardMaterial({ color: '#23252d', roughness: 0.4, metalness: 0.75 });

    this.head.add(shell(g.head, 'head', u));
    for (const z of [-1, 1]) {
      // Speakers on the sides, and whiskers that double as antennas.
      this.head.add(part(dark, [-0.03, -0.012, z * 0.262], [0.078, 0.078, 0.036], disc), part(this.lamp, [-0.03, -0.012, z * 0.281], [0.05, 0.05, 0.05], ring));
      for (const k of [-1, 1]) {
        const w = part(dark, [0.165, -0.085 + k * 0.016, z * 0.29], [1, 0.17, 1], thread);
        w.rotation.set(z * (Math.PI / 2 + k * 0.14), 0, 0);
        this.head.add(w);
      }
    }
    const neck = (at: V, tilt: number) => {
      const n = new THREE.Group();
      [[0, 0.112, dark], [0.03, 0.098, this.lamp], [0.058, 0.106, dark]].forEach(([y, r, m]) => {
        const t = part(m as THREE.Material, [0, y as number, 0], [r as number, r as number, m === dark ? 0.17 : 0.08], ring);
        t.rotation.x = Math.PI / 2;
        n.add(t);
      });
      n.position.set(...at);
      n.rotation.z = tilt;
      return n;
    };
    this.up.add(this.torso);
    this.torso.add(shell(g.walk, 'walk', u), neck([0.33, 0.645, 0], -0.6));
    this.down.add(shell(g.sit, 'sit', u), neck([0.02, 0.655, 0], -0.08));

    for (const x of [0.2, -0.33]) for (const z of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(x, 0.365, z * 0.115);
      leg.add(shell(g.leg, 'leg', u), part(dark, [0, 0, z * 0.052], [0.062, 0.062, 0.05], disc), part(this.lamp, [0, 0, z * 0.077], [0.03, 0.03, 0.035], ring));
      this.legs.push(leg);
      this.torso.add(leg);
    }
    this.tail = shell(g.tail, 'tail', u);
    this.hop.add(this.up, this.down, this.head, this.tail);
    this.root.add(this.hop);
    if (kitten) this.head.scale.setScalar(1.22);

    // Golden hair for the powered-up form, swept up and back.
    const blond = new THREE.MeshStandardMaterial({ color: '#ffdc2e', emissive: '#ffab00', emissiveIntensity: 0.42, roughness: 0.55 });
    const spikes: [number, number, number, number, number, number, number][] = [
      [0.05, 0.13, 0, 0, 0.12, 0.5, 0.1], [0, 0.13, 0.08, 0.3, 0.3, 0.44, 0.095], [-0.06, 0.12, 0.12, 0.55, 0.55, 0.4, 0.095],
      [-0.1, 0.1, 0, 0, 0.75, 0.46, 0.11], [0.09, 0.14, 0.09, 0.5, -0.12, 0.32, 0.07], [-0.12, 0.04, 0.13, 0.75, 1.05, 0.34, 0.09], [0.15, 0.15, 0.035, 0.35, -1.5, 0.17, 0.04],
    ];
    for (const [x, y, z, rx, rz, l, r] of spikes) for (const side of z ? [1, -1] : [1]) {
      const m = part(blond, [x, y, z * side], [r, l, r], spike);
      m.rotation.set(rx * side, 0, rz);
      this.hair.add(m);
    }
    this.head.add(this.hair);
  }

  /** The pixel sunglasses are on, except while the cat greets visitors, until someone decides otherwise. */
  wear(on: boolean) { return (this.worn = !(this.worn ?? on)); }

  pose(p: Pose) {
    const dt = Math.min(0.05, Math.max(0, p.time - this.last)), ease = (rate: number) => 1 - Math.exp(-dt * rate);
    this.last = p.time;
    const to = p.sit ? 1 : 0;
    this.seated = this.seated < 0 ? to : this.seated + Math.sign(to - this.seated) * Math.min(Math.abs(to - this.seated), dt / 0.42);
    // Sitting down is one movement: the hips sink while the chest comes up.
    const q = THREE.MathUtils.smootherstep(this.seated, 0, 1), fold = Math.min(1, q / 0.62), done = q >= 0.62, rise = done ? (q - 0.62) / 0.38 : 0;
    const dip = Math.sin(rise * Math.PI) * 0.045, breath = Math.sin(p.time * 2.1) * 0.008, stride = p.stride * (1 - q);
    this.up.visible = !done;
    this.down.visible = done;
    const pitch = fold * 0.6, c = Math.cos(pitch), n = Math.sin(pitch), drop = fold * 0.27;
    this.torso.rotation.z = pitch;
    this.torso.position.set(-0.3 + 0.3 * c + 0.4 * n, 0.4 + 0.3 * n - 0.4 * c - drop, 0);

    this.root.position.set(p.x, p.y, 0);
    this.root.scale.setScalar(p.size);
    this.root.rotation.y = p.yaw;
    const sy = 1 - dip + breath + p.jump * 0.08;
    this.hop.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
    const power = p.power ?? 0;
    this.hair.visible = power > 0.03;
    this.hair.scale.set(1, Math.max(0.01, power) * (1 + Math.sin(p.time * 21) * 0.025), 1);
    this.u.tint.value.copy(this.light).lerp(GOLD, power);
    this.lamp.color.copy(this.u.tint.value);
    this.hop.position.y = (p.lift ?? 0) + p.jump * 0.6 + (0.5 - 0.5 * Math.cos(this.phase * 2)) * 0.02 * stride;
    this.hop.rotation.set(Math.sin(this.phase) * 0.025 * stride, 0, (1 - q) * (p.jump * 0.25 - p.peck * 0.16) - (p.lean ?? 0));

    // Diagonal pairs move together. A paw stays planted while it carries weight, then lifts and swings.
    this.legs.forEach((leg, i) => {
      const a = (((this.phase / (Math.PI * 2) + (i === 0 || i === 3 ? 0 : 0.5)) % 1) + 1) % 1, planted = 0.6, air = Math.max(0, (a - planted) / (1 - planted));
      const swing = a < planted ? 1 - (2 * a) / planted : -Math.cos(air * Math.PI);
      leg.rotation.z = swing * 0.58 * stride + (i < 2 ? 0.7 : -0.7) * p.jump - pitch + (i < 2 ? 0 : Math.acos(1 - drop / 0.365));
      leg.position.y = 0.365 + Math.sin(air * Math.PI) * 0.07 * stride;
    });
    // The head travels with the chest, then settles into place.
    const hx = 0.41 + p.peck * 0.06, hy = 0.785 + Math.cos(this.phase * 2 + 0.6) * 0.008 * stride - p.peck * 0.3;
    const rx = -0.3 + (hx + 0.3) * c - (hy - 0.4) * n, ry = 0.4 + (hx + 0.3) * n + (hy - 0.4) * c - drop;
    this.head.position.set(rx + (0.05 - rx) * rise, ry + (0.835 + breath - ry) * rise, 0);
    const joy = p.bliss ?? 0;
    this.head.rotation.set(joy * Math.sin(p.time * 5) * 0.12, p.lookX, p.lookY - p.peck * 0.5 + joy * 0.16, 'YZX');

    this.drop += ((this.worn ?? !p.greet ? 1 : 0) - this.drop) * ease(8);
    const sway = Math.sin(p.time * (1.6 + p.swish * 5)) * (0.35 + p.swish * 0.5);
    const mix = THREE.MathUtils.lerp;
    this.tail.position.set(mix(-0.47, -0.2, q), mix(0.52, 0.09, q), mix(0, -0.12, q));
    this.tail.rotation.set(mix(sway * 0.35, -1.05, q), 0, 0);
    this.u.bend.value.set(mix(-2.6 + sway * 1.3, 1.6 + sway * 1.6, q), mix(1.0, -0.1 + sway * 0.25, q));
    const blink = p.time % 4.1 < 0.12 ? 0.09 : 1;
    this.u.mood.value.set(blink, joy > 0.4 ? 1 : 0, this.kitten || power > 0.15 ? 0 : this.drop);
    this.u.look.value.set(-p.lookX * 0.045, p.lookY * 0.05);
  }
}
