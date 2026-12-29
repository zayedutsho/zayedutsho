import * as THREE from 'three';

// A ginger tabby in a black hoodie. Each part is a set of blobs melted together
// with a smooth minimum, meshed once, then given fur by drawing thin shells.
// The cat faces +x, stands on y = 0 and is about 1 unit tall.
type V = [number, number, number];
type Sdf = (x: number, y: number, z: number) => number;
type Paint = (x: number, y: number, z: number) => { color: string; fur: number };

const blob = (x: number, y: number, z: number, c: V, r: V) => (Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]) - 1) * Math.min(...r);
const rod = (x: number, y: number, z: number, a: V, b: V, r: number) => {
  const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)));
  return Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - r;
};
const melt = (k: number, ...ds: number[]) => ds.reduce((a, b) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; });

const GINGER = '#f59331', STRIPE = '#cf6416', CREAM = '#fff0d9', CLOTH = '#1b1b21';

/** Surface nets: one vertex per cell the surface crosses, joined into quads. */
function sculpt(sdf: Sdf, paint: Paint, lo: V, hi: V, s: number) {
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
  const count = pos.length / 3, normal = new Float32Array(pos.length), color = new Float32Array(pos.length), fur = new Float32Array(count), h = 0.004;
  const g = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const [x, y, z] = pos.slice(i * 3, i * 3 + 3);
    g.set(sdf(x + h, y, z) - sdf(x - h, y, z), sdf(x, y + h, z) - sdf(x, y - h, z), sdf(x, y, z + h) - sdf(x, y, z - h)).normalize().toArray(normal, i * 3);
    const p = paint(x, y, z);
    c.set(p.color).toArray(color, i * 3);
    fur[i] = p.fur;
  }
  return new THREE.BufferGeometry().setIndex(idx)
    .setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.BufferAttribute(normal, 3))
    .setAttribute('color', new THREE.BufferAttribute(color, 3)).setAttribute('aFur', new THREE.BufferAttribute(fur, 1));
}

/* ---- Shapes ---- */
const HEAD: Sdf = (x, y, z) => {
  const a = Math.abs(z);
  const skull = melt(0.1, blob(x, y, a, [0, 0, 0], [0.235, 0.205, 0.265]), blob(x, y, a, [0.05, -0.07, 0.12], [0.15, 0.115, 0.14]));
  const ear = Math.max(rod(x, y, a, [-0.02, 0.1, 0.15], [-0.03, 0.27, 0.2], 0.085 - Math.max(0, y - 0.1) * 0.36), Math.abs(x + 0.025) - 0.05);
  return melt(0.05, melt(0.05, skull, ear), blob(x, y, a, [0.2, -0.075, 0.042], [0.065, 0.05, 0.058]));
};
const headPaint: Paint = (x, y, z) => {
  const a = Math.abs(z);
  if (x > 0.12 && y < -0.02 && a < 0.13) return { color: CREAM, fur: 0.3 };
  const brow = y > 0.07 && y < 0.2 && x > 0.02 && a < 0.115 && Math.abs(((a + 0.02) % 0.058) - 0.02) < 0.014;
  const cheek = a > 0.18 && Math.abs(((y + 0.2) % 0.085) - 0.03) < 0.016 && y < 0.05;
  return { color: brow || cheek ? STRIPE : GINGER, fur: x > 0.13 ? 0.3 : y > 0.2 ? 0.45 : 1 };
};

const WALK: Sdf = (x, y, z) => melt(0.16,
  blob(x, y, z, [-0.08, 0.47, 0], [0.4, 0.185, 0.18]), blob(x, y, z, [0.2, 0.48, 0], [0.2, 0.2, 0.185]),
  blob(x, y, z, [-0.34, 0.45, 0], [0.17, 0.19, 0.18]), rod(x, y, z, [0.22, 0.55, 0], [0.36, 0.68, 0], 0.1));
const walkPaint: Paint = (x, y) => x > -0.24 ? { color: CLOTH, fur: 0 } : { color: y > 0.42 && Math.abs(((x + 1) % 0.09) - 0.045) < 0.017 ? STRIPE : GINGER, fur: 1 };

const SIT: Sdf = (x, y, z) => {
  const a = Math.abs(z);
  const body = melt(0.1,
    blob(x, y, z, [-0.07, 0.25, 0], [0.24, 0.24, 0.22]), blob(x, y, z, [-0.01, 0.47, 0], [0.165, 0.22, 0.185]),
    blob(x, y, a, [-0.02, 0.15, 0.2], [0.19, 0.15, 0.09]), blob(x, y, a, [0.12, 0.04, 0.24], [0.11, 0.04, 0.055]));
  // Arms stay distinct from the body, with a cuff above each paw.
  const arm = Math.min(rod(x, y, a, [0.07, 0.5, 0.12], [0.165, 0.13, 0.082], 0.066), rod(x, y, a, [0.166, 0.128, 0.082], [0.17, 0.108, 0.082], 0.074));
  return melt(0.03, body, melt(0.03, arm, blob(x, y, a, [0.205, 0.045, 0.085], [0.092, 0.048, 0.066])));
};
const sitPaint: Paint = (x, y, z) => {
  const a = Math.abs(z), sleeve = x > 0.075 && a < 0.165 && y > 0.09;
  if (sleeve && y < 0.165 && y > 0.135) return { color: CREAM, fur: 0 };
  if (sleeve || (y > 0.215 && !(a > 0.2 && y < 0.24))) return { color: CLOTH, fur: 0 };
  if (y < 0.095 && x > 0.12) return { color: CREAM, fur: 0.45 };
  return { color: Math.abs(((x + 1) % 0.1) - 0.05) < 0.018 && a > 0.1 ? STRIPE : GINGER, fur: 0.9 };
};

const LEG: Sdf = (x, y, z) => melt(0.05, rod(x, y, z, [0, 0, 0], [0.005, -0.3, 0], 0.062), blob(x, y, z, [0.03, -0.325, 0], [0.085, 0.045, 0.065]));
const legPaint = (front: boolean): Paint => (_, y) => y < -0.275 ? { color: CREAM, fur: 0.45 } : front ? { color: CLOTH, fur: 0 } : { color: GINGER, fur: 0.7 };
const TAIL: Sdf = (x, y, z) => rod(x, y, z, [0, 0, 0], [0, 0.62, 0], 0.052);
const tailPaint: Paint = (_, y) => ({ color: y > 0.54 ? STRIPE : y % 0.13 < 0.045 ? STRIPE : GINGER, fur: 1 });

type Shapes = Record<'head' | 'walk' | 'sit' | 'front' | 'hind' | 'tail', THREE.BufferGeometry>;
type Recipe = [Sdf, Paint, V, V, number];
const recipes: Record<keyof Shapes, Recipe> = {
  head: [HEAD, headPaint, [-0.32, -0.28, -0.36], [0.34, 0.38, 0.36], 0.0135],
  walk: [WALK, walkPaint, [-0.6, 0.2, -0.26], [0.5, 0.82, 0.26], 0.018],
  sit: [SIT, sitPaint, [-0.38, -0.04, -0.34], [0.34, 0.76, 0.34], 0.0155],
  front: [LEG, legPaint(true), [-0.12, -0.41, -0.12], [0.16, 0.1, 0.12], 0.018],
  hind: [LEG, legPaint(false), [-0.12, -0.41, -0.12], [0.16, 0.1, 0.12], 0.018],
  tail: [TAIL, tailPaint, [-0.09, -0.09, -0.09], [0.09, 0.72, 0.09], 0.018],
};
const adult = {} as Shapes, small = {} as Shapes;

/** Sculpts every part, pausing after each so the loading screen keeps moving. */
export async function sculptCats(step: (share: number) => void) {
  const jobs = [adult, small].flatMap((set) => (Object.keys(recipes) as (keyof Shapes)[]).map((name) => ({ set, name })));
  for (const [i, { set, name }] of jobs.entries()) {
    const [sdf, paint, lo, hi, size] = recipes[name];
    set[name] = sculpt(sdf, paint, lo, hi, set === adult ? size : size * 1.9);
    step((i + 1) / jobs.length);
    await new Promise((next) => setTimeout(next, 0));
  }
}

/* ---- Fur ---- */
function furry(geometry: THREE.BufferGeometry, shells: number, bend?: { value: THREE.Vector2 }) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.55 });
  material.onBeforeCompile = (s) => {
    s.uniforms.uBend = bend ?? { value: new THREE.Vector2() };
    s.vertexShader = `attribute float aFur; uniform vec2 uBend; varying float vH, vFur; varying vec3 vP;
      vec2 curl(float y) { float k = uBend.x + 1e-3; float a = uBend.y + k * y; return vec2(cos(uBend.y) - cos(a), sin(a) - sin(uBend.y)) / k; }
      ${s.vertexShader}`.replace('#include <begin_vertex>', `
      vH = float(gl_InstanceID) / ${(shells - 1).toFixed(1)}; vFur = aFur; vP = position;
      vec3 transformed = position + (normal + vec3(0.0, -0.35, 0.0) * vH) * vH * aFur * 0.034;
      ${bend ? 'float py = max(position.y, 0.0), ang = uBend.y + uBend.x * py; vec2 mid = curl(py); float off = transformed.x; transformed = vec3(-mid.x + off * cos(ang), mid.y + off * sin(ang) + min(position.y, 0.0), transformed.z);' : ''}`);
    s.fragmentShader = `varying float vH, vFur; varying vec3 vP;
      float strand(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      ${s.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
      if (vH > 0.0) {
        if (vFur < 0.08) discard;
        vec3 q = vP * 112.0; float n = strand(floor(q));
        if (n < vH || length(fract(q) - 0.5) > 0.78 * (1.0 - vH * 0.75)) discard;
      }
      diffuseColor.rgb *= mix(1.0, 0.72 + 0.42 * vH, step(0.08, vFur));`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= step(0.08, vFur);');
  };
  material.customProgramCacheKey = () => `fur-${shells}-${!!bend}`;
  const mesh = new THREE.InstancedMesh(geometry, material, shells);
  for (let i = 0; i < shells; i++) mesh.setMatrixAt(i, new THREE.Matrix4());
  mesh.frustumCulled = false;
  return mesh;
}

/** A sunglasses lens: flat on top, rounded below. */
const lens = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.085, 0.05).lineTo(0.08, 0.05).quadraticCurveTo(0.096, 0.05, 0.092, 0.03).quadraticCurveTo(0.082, -0.058, 0.01, -0.06).quadraticCurveTo(-0.07, -0.06, -0.088, 0.02).quadraticCurveTo(-0.096, 0.05, -0.085, 0.05);
  return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 4, curveSegments: 14 });
})();
const TEAL = new THREE.Color('#18c3c9');
const lid = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.35);
const smile = new THREE.TorusGeometry(0.024, 0.0045, 8, 16, Math.PI);

/** A cone that curls backwards towards its tip. */
const spike = (() => {
  const g = new THREE.ConeGeometry(1, 1, 12, 8).translate(0, 0.5, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - p.getY(i) ** 2 * 0.9);
  g.computeVertexNormals();
  return g;
})();

const ball = new THREE.SphereGeometry(1, 28, 20);
const thread = new THREE.CylinderGeometry(0.004, 0.0015, 1, 5);
const gloss = (color: string, roughness = 0.15) => new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: 0.8 });
const part = (material: THREE.Material, at: V, r: V, geometry: THREE.BufferGeometry = ball) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...at);
  m.scale.set(...r);
  return m;
};

export type Pose = { x: number; y: number; size: number; yaw: number; sit: boolean; stride: number; time: number; lookX: number; lookY: number; jump: number; peck: number; swish: number; bliss?: number; greet?: boolean; power?: number; lift?: number };

export class Cat {
  root = new THREE.Group();
  private hop = new THREE.Group();
  private up = new THREE.Group();        // walking
  private down = new THREE.Group();      // sitting
  private head = new THREE.Group();
  private shades = new THREE.Group();
  private legs: THREE.Group[] = [];
  private eyes: THREE.Object3D[] = [];
  private bend = { value: new THREE.Vector2(2, 0.6) };
  private tail: THREE.Object3D;
  private sitting: boolean | null = null;
  private changed = -9;
  private worn: boolean | null = null;
  private greeting = true;
  private drop = 0;
  private iris = gloss('#86b82c', 0.1);
  private hair = new THREE.Group();
  private furs: THREE.MeshStandardMaterial[] = [];
  phase = 0;

  constructor(private kitten = false) {
    const g = kitten ? small : adult, n = kitten ? 9 : 18;
    const cloth = new THREE.MeshStandardMaterial({ color: CLOTH, roughness: 0.95 }), black = gloss('#0b0b0b', 0.08), pink = gloss('#ef8f8f', 0.5), white = new THREE.MeshBasicMaterial({ color: '#fff' });

    // Head
    this.head.add(furry(g.head, n));
    this.head.add(part(pink, [0.262, -0.038, 0], [0.018, 0.015, 0.024]));
    for (const z of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(0.212, 0.022, z * 0.112);
      eye.rotation.y = -z * 0.42;
      if (kitten) eye.add(part(black, [0, 0, 0], [0.026, 0.05, 0.042]));
      else {
        // Green eyes under relaxed lids: this cat has seen production go down before.
        const cap = part(new THREE.MeshStandardMaterial({ color: '#e07f22', roughness: 0.9 }), [0.002, 0.002, 0], [0.034, 0.058, 0.053], lid);
        cap.rotation.x = z * 0.09;
        eye.add(part(this.iris, [0, 0, 0], [0.028, 0.052, 0.047]), part(black, [0.011, -0.006, 0], [0.02, 0.039, 0.027]), cap);
      }
      this.eyes.push(eye);
      this.head.add(eye, part(white, [0.243, 0.034, z * 0.104 + 0.008], [0.006, 0.01, 0.009]));
      const lip = part(new THREE.MeshStandardMaterial({ color: '#5a2c1c', roughness: 0.8 }), [0.268, -0.066 + (z > 0 && !kitten ? 0.006 : 0), z * 0.024], [1, 1, 1], smile);
      lip.rotation.set(0, Math.PI / 2, Math.PI + (z > 0 && !kitten ? 0.3 : 0));
      this.head.add(lip);
      const ear = part(new THREE.MeshStandardMaterial({ color: '#f3a08e', roughness: 1 }), [0.02, 0.215, z * 0.186], [0.012, 0.058, 0.032]);
      ear.rotation.x = z * 0.28;
      this.head.add(ear);
      for (const k of [-1, 0, 1]) {
        const w = part(white, [0.2, -0.06 + k * 0.022, z * 0.2], [1, 0.2, 1], thread);
        w.rotation.set(z * (Math.PI / 2 + k * 0.16), 0, 0);
        this.head.add(w);
      }
      const arm = part(black, [0.127, 0.045, z * 0.238], [0.135, 0.011, 0.009]);
      arm.rotation.y = z * 0.34;
      const glass = part(black, [0.262, 0.026, z * 0.1], [z, 1, 1], lens);
      glass.rotation.y = Math.PI / 2 - z * 0.24;
      this.shades.add(glass, arm);
    }
    this.shades.add(part(black, [0.262, 0.045, 0], [0.012, 0.011, 0.04]));
    this.head.add(this.shades);

    // A gold chain with a tag, worn over the hoodie.
    const gold = new THREE.MeshStandardMaterial({ color: '#ffc531', metalness: 1, roughness: 0.22, envMapIntensity: 1.6 });
    const chain = () => {
      const c = new THREE.Group(), n = 34, link = new THREE.TorusGeometry(0.0145, 0.0052, 6, 12);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, front = Math.max(0, Math.cos(a));
        const m = part(gold, [Math.cos(a) * 0.205, -0.075 - front ** 2 * 0.1, Math.sin(a) * 0.185], [1.25, 1, 1], link);
        m.rotation.set(i % 2 ? 1.2 : 0.2, -a + Math.PI / 2, 0);
        c.add(m);
      }
      const tag = part(gold, [0.218, -0.222, 0], [1, 1, 1], new THREE.CylinderGeometry(0.036, 0.036, 0.012, 32));
      tag.rotation.z = Math.PI / 2 - 0.12;
      const mark = new THREE.MeshStandardMaterial({ color: '#7a4d00', roughness: 0.6 });
      for (const [y, tilt] of [[0.013, 0], [0, 0.85], [-0.013, 0]]) { const b = part(mark, [0.226, -0.222 + y, 0], [0.004, 0.0035, 0.015]); b.rotation.x = tilt; c.add(b); }
      c.add(tag);
      return c;
    };

    // Hood and drawstrings, which also hide the seam at the neck.
    const hood = (at: V, tilt: number) => {
      const h = new THREE.Group();
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.062, 14, 36), cloth);
      collar.rotation.x = Math.PI / 2;
      h.add(collar, part(cloth, [-0.14, -0.02, 0], [0.12, 0.09, 0.15]));
      for (const z of [-1, 1]) { const s = part(white, [0.19, -0.085, z * 0.05], [1.6, 0.13, 1.6], thread); s.rotation.z = 0.12; h.add(s); }
      if (!kitten) h.add(chain());
      h.position.set(...at);
      h.rotation.z = tilt;
      return h;
    };
    this.up.add(furry(g.walk, n), hood([0.31, 0.64, 0], -0.5));
    this.down.add(furry(g.sit, n), hood([0.02, 0.655, 0], -0.08));

    for (const [x, front] of [[0.21, true], [-0.32, false]] as const) for (const z of [-0.105, 0.105]) {
      const leg = new THREE.Group();
      leg.position.set(x, 0.365, z);
      leg.add(furry(front ? g.front : g.hind, Math.round(n * 0.7)));
      this.legs.push(leg);
      this.up.add(leg);
    }
    this.tail = furry(g.tail, n, this.bend);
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
    this.root.traverse((o) => { if (o instanceof THREE.InstancedMesh) { const m = o.material as THREE.MeshStandardMaterial; m.emissive.set('#ff9a00'); m.emissiveIntensity = 0; this.furs.push(m); } });
  }

  /** Sunglasses are on, except while the cat greets visitors, until someone decides otherwise. */
  wear() { return (this.worn = !(this.worn ?? !this.greeting)); }

  pose(p: Pose) {
    if (this.sitting !== p.sit) { this.changed = this.sitting === null ? -9 : p.time; this.sitting = p.sit; }
    const settle = Math.min(1, Math.max(0, (p.time - this.changed) / 0.32)), dip = Math.sin(settle * Math.PI) * 0.16;
    const step = Math.sin(this.phase), breath = Math.sin(p.time * 2.1) * 0.008;
    this.up.visible = !p.sit;
    this.down.visible = p.sit;

    this.root.position.set(p.x, p.y, 0);
    this.root.scale.setScalar(p.size);
    this.root.rotation.y = p.yaw;
    const sy = 1 - dip + breath + p.jump * 0.08;
    this.hop.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
    const power = p.power ?? 0;
    this.hair.visible = power > 0.03;
    this.hair.scale.set(1, Math.max(0.01, power) * (1 + Math.sin(p.time * 21) * 0.025), 1);
    this.iris.color.set('#86b82c').lerp(TEAL, power);
    this.furs.forEach((m) => (m.emissiveIntensity = power * 0.16));
    this.shades.visible = power < 0.15 && !this.kitten;
    this.hop.position.y = (p.lift ?? 0) + p.jump * 0.6 + (p.sit ? 0 : Math.abs(step) * 0.022 * p.stride);
    this.hop.rotation.set(0, 0, p.sit ? 0 : p.jump * 0.25 - p.peck * 0.16);

    // Diagonal pairs move together, as in a real walk.
    this.legs.forEach((leg, i) => {
      const a = this.phase + (i === 0 || i === 3 ? 0 : Math.PI);
      leg.rotation.z = Math.sin(a) * 0.55 * p.stride + (i < 2 ? 0.7 : -0.7) * p.jump;
      leg.position.y = 0.365 + Math.max(0, Math.cos(a)) * 0.045 * p.stride;
    });
    if (p.sit) this.head.position.set(0.05, 0.835 + breath, 0);
    else this.head.position.set(0.41 + p.peck * 0.06, 0.785 + Math.cos(this.phase * 2) * 0.008 * p.stride - p.peck * 0.3, 0);
    const joy = p.bliss ?? 0;
    this.head.rotation.set(joy * Math.sin(p.time * 5) * 0.12, p.lookX, p.lookY - p.peck * 0.5 + joy * 0.16, 'YZX');

    this.greeting = !!p.greet;
    this.drop += ((this.worn ?? !p.greet ? 1 : 0) - this.drop) * 0.13;
    this.shades.position.set(-0.034 * (1 - this.drop), 0.026 * (1 - this.drop), 0);
    this.shades.rotation.z = 0.52 * (1 - this.drop);

    const sway = Math.sin(p.time * (1.6 + p.swish * 5)) * (0.35 + p.swish * 0.5);
    if (p.sit) { this.tail.position.set(-0.2, 0.09, -0.12); this.tail.rotation.set(-1.05, 0, 0); this.bend.value.set(1.6 + sway * 1.6, -0.1 + sway * 0.25); }
    else { this.tail.position.set(-0.47, 0.52, 0); this.tail.rotation.set(sway * 0.35, 0, 0); this.bend.value.set(-2.6 + sway * 1.3, 1.0); }
    const shut = p.time % 4.1 < 0.12 ? 0.1 : 1 - (p.bliss ?? 0) * 0.86;
    this.eyes.forEach((e) => { e.userData.h ??= e.scale.y; e.scale.y = e.userData.h * shut; });
  }
}
