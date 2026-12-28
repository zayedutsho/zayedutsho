import * as THREE from 'three';
import { portrait, seeded, solids, voxelise, type Shape } from './shapes';

const clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;

/** Resting pose per shape: yaw, pitch, roll, scale. */
const POSE: Record<string, [number, number, number, number]> = {
  portrait: [-0.3, 0.02, 0, 1.12],
  bike: [0.42, 0.12, 0, 0.9],
  database: [0.3, 0.42, 0, 1.1],
  capsule: [0.35, 0.1, 0, 1.05],
  trophy: [-0.45, 0.2, 0, 1.12],
  atom: [0.3, 0.25, 0, 1.0],
  stairs: [-0.6, 0.32, 0, 0.98],
  rocket: [0.4, 0.1, -0.35, 1.08],
  plane: [2.6, 0.45, 0.2, 0.96],
};

const vertexShader = /* glsl */ `
  attribute vec4 aFrom, aTo;
  attribute vec3 cFrom, cTo;
  attribute vec4 aRand;
  uniform float uT, uIntro, uHover, uShock, uStretchA, uStretchB;
  uniform vec3 uPointer, uShockAt;
  varying vec3 vColor, vNormal2;
  varying vec2 vUv2;

  mat3 turn(vec3 a, float r) {
    float c = cos(r), s = sin(r), o = 1.0 - c;
    return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s,
                o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s,
                o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c);
  }

  void main() {
    // Each cube leaves and lands at its own moment.
    float t = smoothstep(0.0, 1.0, clamp(uT * 1.6 - aRand.w * 0.6, 0.0, 1.0));
    float air = sin(t * 3.14159265);
    vec3 dir = normalize(aRand.xyz - 0.5 + 1e-4);

    vec3 p = mix(aFrom.xyz, aTo.xyz, t);
    p.xz = mat2(cos(air * 1.3), sin(air * 1.3), -sin(air * 1.3), cos(air * 1.3)) * p.xz;
    p += dir * air * (0.5 + 1.3 * aRand.w);

    float far = 1.0 - smoothstep(0.0, 1.0, clamp(uIntro * 1.7 - aRand.w * 0.7, 0.0, 1.0));
    p += dir * far * 7.0 + vec3(0.0, far * 2.0, 0.0);

    // Cubes under the pointer rise toward the viewer.
    float d = distance(p.xy, uPointer.xy);
    float lift = exp(-d * d * 7.0) * uHover * (1.0 - air);
    p.z += lift * (0.35 + 0.35 * aRand.x);
    p.xy += normalize(p.xy - uPointer.xy + 1e-4) * lift * 0.07;

    float wave = distance(p.xy, uShockAt.xy) - uShock * 3.4;
    float hit = exp(-wave * wave * 14.0) * max(0.0, 1.0 - uShock) * step(0.001, uShock);
    p += (dir * 0.35 + vec3(0.0, 0.0, 0.55)) * hit;

    float loose = clamp(air + far + hit * 0.5, 0.0, 1.0);
    // Cubes that are spare in one shape still show while they fly.
    float size = max(mix(aFrom.w, aTo.w, t), 0.0);
    vec3 box = position * size;
    box.z *= mix(mix(uStretchA, uStretchB, t), 1.0, loose);
    mat3 spin = turn(normalize(aRand.zxy + 0.1), loose * 5.0 * (aRand.y + 0.3));

    vColor = mix(cFrom, cTo, t);
    vNormal2 = normalize(mat3(modelMatrix) * spin * normal);
    vUv2 = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p + spin * box, 1.0);
  }
`;

// Lit like the portrait photo: warm light from the left, blue from the right.
const fragmentShader = /* glsl */ `
  varying vec3 vColor, vNormal2;
  varying vec2 vUv2;
  void main() {
    vec3 n = normalize(vNormal2);
    float key = max(dot(n, normalize(vec3(-0.45, 0.6, 0.75))), 0.0);
    float rim = max(dot(n, normalize(vec3(0.95, 0.1, 0.15))), 0.0);
    vec3 light = vec3(0.52, 0.52, 0.56) + vec3(0.66, 0.62, 0.58) * key + vec3(0.08, 0.14, 0.34) * rim;
    vec2 e = min(vUv2, 1.0 - vUv2);
    float edge = 1.0 - smoothstep(0.0, 0.09, min(e.x, e.y));
    gl_FragColor = vec4(min(vColor * light + edge * 0.05, 1.0), 1.0);
  }
`;

export function createStage(canvas: HTMLCanvasElement, photo: HTMLImageElement, calm: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  const small = matchMedia('(max-width: 820px)');
  const N = small.matches || (navigator.hardwareConcurrency ?? 8) < 4 ? 5000 : 9000;

  const scenes = [...document.querySelectorAll<HTMLElement>('.scene')].map((el) => ({
    el, copy: el.querySelector<HTMLElement>('.copy')!, name: el.dataset.shape!, side: el.dataset.side === 'left' ? 1 : -1,
  }));

  const built = new Map<string, Shape>();
  const shape = (i: number) => {
    const name = scenes[i].name;
    if (!built.has(name)) built.set(name, name === 'portrait' ? portrait(photo, N) : voxelise(solids[name], N, i * 101 + 3));
    return built.get(name)!;
  };

  const box = new THREE.BoxGeometry(1, 1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = box.index;
  for (const k of ['position', 'normal', 'uv']) geo.setAttribute(k, box.getAttribute(k));
  geo.instanceCount = N;
  const attr = (name: string, size: number) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(N * size), size);
    if (name !== 'aRand') a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, a);
    return a;
  };
  const aFrom = attr('aFrom', 4), aTo = attr('aTo', 4), cFrom = attr('cFrom', 3), cTo = attr('cTo', 3), aRand = attr('aRand', 4);
  const rand = seeded(42);
  for (let i = 0; i < N * 4; i++) aRand.array[i] = rand();

  const u = {
    uT: { value: 0 }, uIntro: { value: calm ? 1 : 0 }, uHover: { value: 0 }, uShock: { value: 0 },
    uStretchA: { value: 1 }, uStretchB: { value: 1 }, uPointer: { value: new THREE.Vector3(9, 9, 0) }, uShockAt: { value: new THREE.Vector3() },
  };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: u }));
  mesh.frustumCulled = false;
  const world = new THREE.Scene();
  world.add(mesh);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.z = 9;
  const viewH = 2 * 9 * Math.tan((15 * Math.PI) / 180);
  let W = 0, H = 0;
  const resize = () => {
    W = innerWidth; H = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, small.matches ? 1.75 : 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    dirty = true;
  };

  let current = -1, dirty = true;
  const load = (i: number) => {
    if (i === current) return;
    current = i;
    const a = shape(i), b = shape(Math.min(i + 1, scenes.length - 1));
    (aFrom.array as Float32Array).set(a.pos); (aTo.array as Float32Array).set(b.pos);
    (cFrom.array as Float32Array).set(a.col); (cTo.array as Float32Array).set(b.col);
    for (const x of [aFrom, aTo, cFrom, cTo]) x.needsUpdate = true;
    u.uStretchA.value = a.depth; u.uStretchB.value = b.depth;
  };

  /** Where the sculpture for scene i wants to be right now. */
  const place = (i: number) => {
    const { el, copy, name, side } = scenes[i];
    const r = el.getBoundingClientRect();
    const [yaw, pitch, roll, s] = POSE[name];
    const viewW = viewH * (W / H);
    const local = clamp((H / 2 - r.top) / r.height, 0, 1) - 0.5;
    let x = side * viewW * 0.235, y = 0, scale = s * Math.min(1, (viewW * 0.47) / 3.3);
    if (small.matches) {
      // On phones the sculpture rides above its copy and scrolls away with it.
      const cy = Math.min(copy.getBoundingClientRect().top - H * 0.23, H * 0.33);
      x = 0; y = (0.5 - cy / H) * viewH;
      scale = s * Math.min((viewW * 0.86) / 3.3, (viewH * 0.4) / 3.5);
    }
    return { x, y, scale, yaw: yaw + (calm ? 0 : local * 0.9), pitch, roll };
  };

  const pointer = { x: 0, y: 0, tx: 0, ty: 0, hover: 0, on: false };
  const ray = new THREE.Raycaster(), facing = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hitAt = new THREE.Vector3();
  const local = (x: number, y: number) => {
    ray.setFromCamera(new THREE.Vector2(x, y), camera);
    ray.ray.intersectPlane(facing, hitAt);
    return mesh.worldToLocal(hitAt);
  };
  if (!calm) {
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      pointer.tx = (e.clientX / W) * 2 - 1; pointer.ty = 1 - (e.clientY / H) * 2; pointer.on = true;
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => (pointer.on = false));
    addEventListener('click', (e) => {
      if ((e.target as Element).closest('a, button, input, textarea, label, dialog')) return;
      u.uShockAt.value.copy(local((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2));
      u.uShock.value = 0.001;
    });
  }
  addEventListener('resize', resize);
  addEventListener('scroll', () => (dirty = true), { passive: true });
  resize();

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (calm && !dirty) return;
    dirty = false;

    let i = 0, t = 0;
    for (let k = 1; k < scenes.length; k++) {
      const v = smooth(1 - scenes[k].el.getBoundingClientRect().top / H, 0.08, 0.92);
      if (v > 0) { i = k - 1; t = v; }
    }
    if (calm) t = Math.round(t);
    if (t === 1 && i < scenes.length - 2) { i++; t = 0; }
    load(i);
    u.uT.value = t;

    const a = place(i), b = place(Math.min(i + 1, scenes.length - 1)), time = calm ? 0 : now / 1000;
    const ease = 1 - Math.exp(-dt * 6);
    pointer.x += (pointer.tx - pointer.x) * ease;
    pointer.y += (pointer.ty - pointer.y) * ease;
    pointer.hover += ((pointer.on ? 1 : 0) - pointer.hover) * ease;

    mesh.position.set(mix(a.x, b.x, t), mix(a.y, b.y, t) + Math.sin(time * 0.9) * 0.04, 0);
    mesh.scale.setScalar(mix(a.scale, b.scale, t));
    mesh.rotation.set(mix(a.pitch, b.pitch, t) - pointer.y * 0.14, mix(a.yaw, b.yaw, t) + pointer.x * 0.26 + Math.sin(time * 0.5) * 0.09, mix(a.roll, b.roll, t));
    mesh.updateMatrixWorld();

    u.uHover.value = pointer.hover;
    if (pointer.on) u.uPointer.value.copy(local(pointer.x, pointer.y));
    if (u.uIntro.value < 1) u.uIntro.value = Math.min(1, u.uIntro.value + dt / 2.2);
    if (u.uShock.value > 0) u.uShock.value = u.uShock.value >= 1 ? 0 : u.uShock.value + dt / 1.1;
    renderer.render(world, camera);
  };
  renderer.setAnimationLoop(frame);

  // Build later sculptures between frames, so scrolling never waits for one.
  let next = 1;
  const prepare = () => { if (next < scenes.length) { shape(next++); setTimeout(prepare, 30); } };
  setTimeout(prepare, calm ? 200 : 2400);

  canvas.addEventListener('webglcontextlost', () => document.documentElement.classList.add('no3d'));
}
