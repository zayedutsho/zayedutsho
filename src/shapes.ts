// Every sculpture on the page is the same set of cubes in a new arrangement.
// A shape is described as "which material is at this point?" and then voxelised.

export type Shape = { pos: Float32Array; col: Float32Array; depth: number };
type V = [number, number, number];
type Solid = { box: V; at: (x: number, y: number, z: number) => string | null };

const EMBER = '#ff6b3d', COBALT = '#2447e8', NIGHT = '#141f5c', SUN = '#ffc23d', WHITE = '#ffffff', INK = '#2a1420', SKY = '#8fb0ff';

const rgb = (h: string): V => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as V;
const len = Math.hypot;

/** Small seeded generator, so the sculptures are identical on every visit. */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function segment(x: number, y: number, z: number, a: V, b: V) {
  const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)));
  return len(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t);
}
const ring = (x: number, y: number, z: number, R: number) => len(len(x, y) - R, z);

const bike: Solid = {
  box: [2, 1.25, 0.42],
  at(x, y, z) {
    const back: V = [-1.12, -0.45, 0], front: V = [1.12, -0.45, 0], crank: V = [-0.12, -0.5, 0], seat: V = [-0.42, 0.52, 0], head: V = [0.72, 0.6, 0];
    for (const w of [back, front]) {
      const X = x - w[0], Y = y - w[1];
      if (ring(X, Y, z, 0.68) < 0.085) return INK;
      if (len(X, Y) < 0.11 && Math.abs(z) < 0.12) return SUN;
      if (Math.abs(z) < 0.04 && len(X, Y) < 0.65 && [0, 1, 2, 3].some((k) => Math.abs(X * Math.sin(k * 0.785 + 0.2) - Y * Math.cos(k * 0.785 + 0.2)) < 0.028)) return WHITE;
    }
    const tube = (a: V, b: V, r = 0.062) => segment(x, y, z, a, b) < r;
    if (tube(crank, seat) || tube(seat, head) || tube(crank, head) || tube(back, crank) || tube(back, seat, 0.05)) return COBALT;
    if (tube(head, front, 0.055) || tube(head, [0.66, 0.86, 0], 0.05)) return WHITE;
    if (tube([0.7, 0.88, -0.36], [0.7, 0.88, 0.36], 0.055)) return INK;
    if (tube(seat, [-0.48, 0.7, 0], 0.045)) return WHITE;
    if (tube([-0.7, 0.76, 0], [-0.28, 0.76, 0], 0.085)) return INK;
    if (ring(x - crank[0], y - crank[1], z - 0.06, 0.17) < 0.05) return SUN;
    return null;
  },
};

const database: Solid = {
  box: [1.15, 1.35, 1.15],
  at(x, y, z) {
    const r = len(x, z);
    if (r > 1.1) return null;
    const level = Math.floor((y + 1.32) / 0.9);
    const h = y + 1.32 - level * 0.9;
    if (level < 0 || level > 2 || h > 0.72) return null;
    if (h > 0.3 && h < 0.44 && r > 0.98) return [SUN, EMBER, WHITE][level];
    return h > 0.62 && r < 0.9 ? SKY : COBALT;
  },
};

const capsule: Solid = {
  box: [1.6, 1.6, 0.75],
  at(x, y, z) {
    const a = (x + y) * Math.SQRT1_2, b = (y - x) * Math.SQRT1_2;
    const r = 0.66, k = Math.max(0, Math.abs(a) - 0.95);
    if (len(b, z, k) > (a > 0 ? r : r - 0.05)) return null;
    return a > 0 ? EMBER : WHITE;
  },
};

const trophy: Solid = {
  box: [1.45, 1.5, 0.95],
  at(x, y, z) {
    const r = len(x, z);
    if (y < -1.1) return Math.abs(x) < 0.72 && Math.abs(z) < 0.72 && y > -1.45 ? NIGHT : null;
    if (y < -0.95) return r < 0.55 ? COBALT : null;
    if (y < -0.35) return r < 0.13 + 0.3 * ((-0.35 - y) / 0.6) ** 3 ? COBALT : null;
    const cup = 0.86 * Math.sqrt(Math.max(0, (y + 0.42) / 1.6));
    if (y < 1.22 && r < cup && !(y > 0.9 && r < cup - 0.14)) return y > 1.05 ? WHITE : Math.abs(y - 0.55) < 0.1 ? EMBER : COBALT;
    if (ring(Math.abs(x) - 0.86, (y - 0.55) * 0.85, z, 0.38) < 0.075 && Math.abs(x) > 0.7) return NIGHT;
    return null;
  },
};

const atom: Solid = {
  box: [1.7, 1.7, 1.7],
  at(x, y, z) {
    if (len(x, y, z) < 0.36) return EMBER;
    for (let i = 0; i < 3; i++) {
      const t = (i * Math.PI) / 3, c = Math.cos(t), s = Math.sin(t);
      const a = x * c + y * s, b = (y * c - x * s) * 2.5;
      const R = 1.55, e = t * 2 + 0.6;
      if (len(a - R * Math.cos(e), (b - R * Math.sin(e)) / 2.5, z - 0.35 * Math.sin(e)) < 0.17) return [SUN, NIGHT, EMBER][i];
      if (len((len(a, b) - R) * (0.45 + 0.55 * Math.abs(a / R)), z - 0.35 * (b / R)) < 0.062) return COBALT;
    }
    return null;
  },
};

const stairs: Solid = {
  box: [1.5, 1.55, 0.72],
  at(x, y, z) {
    const step = Math.floor((x + 1.35) / 0.9);
    if (step >= 0 && step <= 2 && Math.abs(z) < 0.68) {
      const top = -0.85 + step * 0.62;
      if (y < top && y > -1.4) return y > top - 0.12 ? WHITE : [COBALT, NIGHT, COBALT][step];
    }
    if (Math.abs(x - 0.75) < 0.05 && Math.abs(z) < 0.05 && y > 0.3 && y < 1.5) return WHITE;
    if (x > 0.79 && x < 1.42 && Math.abs(z - 0.08 * Math.sin(x * 9)) < 0.05 && y < 1.48 && y > 1) return SUN;
    return null;
  },
};

const rocket: Solid = {
  box: [1.05, 1.75, 1.05],
  at(x, y, z) {
    const r = len(x, z);
    const fin = Math.min(Math.abs(x), Math.abs(z)), out = Math.max(Math.abs(x), Math.abs(z));
    if (r > 0.4 && fin < 0.06 && out < 1 && y < -0.05 - (out - 0.4) * 0.9 && y > -0.95 - (out - 0.4) * 0.35) return EMBER;
    if (y > -0.8) {
      const body = 0.5 * Math.sqrt(Math.max(0, 1 - Math.max(0, (y - 0.1) / 1.55) ** 2)) * (y < 0.1 ? 1 - 0.12 * ((0.1 - y) / 0.9) ** 2 : 1);
      if (r < body) return y > 0.95 ? EMBER : len(x, y - 0.42) < 0.21 && z > 0 ? (len(x, y - 0.42) < 0.13 ? COBALT : SUN) : WHITE;
    } else if (y > -0.95) return r < 0.32 ? SKY : null;
    else if (r < 0.3 * (1 - (-0.95 - y) / 0.75)) return r < 0.12 ? SUN : EMBER;
    return null;
  },
};

/** Paper plane: two wings and a keel, folded along the x axis, nose at +x. */
const plane: Solid = {
  box: [1.6, 0.75, 1.15],
  at(x, y, z) {
    const u = (1.55 - x) / 3;
    if (u < 0 || u > 1) return null;
    const w = 1.08 * u, a = Math.abs(z);
    if (a < w && Math.abs(y - 0.25 - a * 0.28) < 0.045) return z > 0 ? WHITE : '#dfe6ff';
    if (y < 0.27 && y > 0.25 - 0.72 * u && a < 0.045 + 0.1 * Math.max(0, y)) return EMBER;
    return null;
  },
};

function cells(s: Solid, step: number) {
  const out: { p: V; c: V }[] = [];
  const [nx, ny, nz] = s.box.map((b) => Math.ceil(b / step));
  // Sampled once into a grid with an empty border, so neighbour checks are cheap.
  const Y = 2 * ny + 2, Z = 2 * nz + 2;
  const grid: (string | null)[] = new Array((2 * nx + 2) * Y * Z).fill(null);
  const at = (i: number, j: number, k: number) => grid[((i + nx + 1) * Y + j + ny + 1) * Z + k + nz + 1];
  for (let i = -nx; i < nx; i++) for (let j = -ny; j < ny; j++) for (let k = -nz; k < nz; k++)
    grid[((i + nx + 1) * Y + j + ny + 1) * Z + k + nz + 1] = s.at((i + 0.5) * step, (j + 0.5) * step, (k + 0.5) * step);
  for (let i = -nx; i < nx; i++) for (let j = -ny; j < ny; j++) for (let k = -nz; k < nz; k++) {
    const m = at(i, j, k);
    // Buried cubes can never be seen, so they are better spent on resolution.
    if (m && !(at(i - 1, j, k) && at(i + 1, j, k) && at(i, j - 1, k) && at(i, j + 1, k) && at(i, j, k - 1) && at(i, j, k + 1)))
      out.push({ p: [(i + 0.5) * step, (j + 0.5) * step, (k + 0.5) * step], c: rgb(m) });
  }
  return out;
}

/** Give every cube a job. Spare cubes share a cell at size zero and wait. */
function assign(list: { p: V; c: V }[], n: number, size: number, depth: number, seed: number): Shape {
  const rand = seeded(seed);
  // Loosely sorted by height: neighbours travel together, but not in lockstep.
  const order = (count: number, key: (i: number) => number) =>
    Array.from({ length: count }, (_, i) => [key(i) + rand() * 0.9, i]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
  const jobs = Array.from({ length: n }, (_, i) => (i < list.length ? { ...list[i], s: size } : { ...list[Math.floor(rand() * list.length)], s: 0 }));
  const pos = new Float32Array(n * 4), col = new Float32Array(n * 3);
  order(n, (i) => jobs[i].p[1]).forEach((j, i) => {
    pos.set([...jobs[j].p, jobs[j].s], i * 4);
    col.set(jobs[j].c, i * 3);
  });
  return { pos, col, depth };
}

export function voxelise(s: Solid, n: number, seed: number): Shape {
  // Find the finest grid that the cubes can still fill.
  let lo = 0.03, hi = 0.3, best = cells(s, hi), step = hi;
  for (let i = 0; i < 9; i++) {
    const mid = (lo + hi) / 2, list = cells(s, mid);
    if (list.length <= n) { hi = step = mid; best = list; } else lo = mid;
  }
  return assign(best, n, step * 0.9, 1, seed);
}

// Outline of the person in portrait.webp, as fractions of its width and height.
const OUTLINE = [0, 1448, 0, 1330, 50, 1190, 110, 1060, 180, 975, 290, 930, 350, 890, 370, 840, 440, 795, 435, 770, 400, 690, 370, 650, 352, 590, 350, 535, 336, 470, 332, 380, 345, 310, 390, 250, 440, 212, 520, 193, 620, 198, 700, 225, 765, 280, 812, 330, 830, 410, 826, 480, 812, 540, 808, 600, 788, 660, 762, 672, 742, 740, 730, 770, 850, 785, 885, 830, 925, 915, 1010, 970, 1060, 1040, 1072, 1130, 1060, 1240, 1030, 1350, 1025, 1448];

export function portrait(img: HTMLImageElement, n: number): Shape {
  const read = (cols: number) => {
    const rows = Math.round((cols * 1448) / 1086);
    const c = document.createElement('canvas');
    c.width = cols; c.height = rows;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.beginPath();
    for (let i = 0; i < OUTLINE.length; i += 2) g.lineTo((OUTLINE[i] / 1086) * cols, (OUTLINE[i + 1] / 1448) * rows);
    g.clip();
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, cols, rows);
    const d = g.getImageData(0, 0, cols, rows).data, list: { p: V; c: V }[] = [], step = 2.75 / cols;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4;
      if (d[i + 3] < 128) continue;
      const u = x / cols, v = y / rows;
      const col = [0, 1, 2].map((k) => Math.min(1, (d[i + k] / 255) ** 0.78 * 1.12)) as V;
      const light = col[0] * 0.3 + col[1] * 0.6 + col[2] * 0.1;
      const head = Math.sqrt(Math.max(0, 1 - ((u - 0.535) / 0.24) ** 2 - ((v - 0.37) / 0.27) ** 2));
      const nose = Math.exp(-(((u - 0.53) / 0.035) ** 2) - ((v - 0.42) / 0.05) ** 2);
      const chest = 0.35 * Math.sqrt(Math.max(0, 1 - ((u - 0.5) / 0.55) ** 2)) * Math.min(1, Math.max(0, (v - 0.52) / 0.2));
      const z = Math.max(head * 0.62, chest) + nose * 0.13 + light * 0.12;
      list.push({ p: [(x + 0.5 - cols / 2) * step, (rows / 2 - y - 0.5) * step + 0.1, Math.round((z - 0.3) / (step / 2)) * (step / 2)], c: col });
    }
    return { list, step };
  };
  let cols = 60;
  while (read(cols + 2).list.length <= n) cols += 2;
  const { list, step } = read(cols);
  return assign(list, n, step * 0.92, 5, 7);
}

export const solids: Record<string, Solid> = { bike, database, capsule, trophy, atom, stairs, rocket, plane };
