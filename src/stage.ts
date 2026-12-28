import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;

/* ---------- Backdrop: an eclipse of light seen through ribbed glass ---------- */
const backdropFragment = /* glsl */ `
  uniform float uAspect, uTime, uGlow, uRibs;
  uniform vec2 uPointer, uCentre;
  uniform vec3 uTint;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }

  void main() {
    // Each rib is a small lens: it bends the light behind it and has a dark seam.
    float rib = fract(vUv.x * uRibs);
    vec2 uv = vUv;
    uv.x += (rib - 0.5) * 0.045;
    float seam = 0.8 + 0.2 * smoothstep(0.0, 0.35, rib) * smoothstep(1.0, 0.8, rib) + 0.08 * rib;

    vec2 p = (uv - uCentre) * vec2(uAspect, 1.0) + uPointer * 0.03;
    float t = uTime * 0.12;
    float wobble = noise(p * 1.7 + t) * 0.24 + noise(p * 3.1 - t) * 0.08;
    float d = length(p) + wobble - 0.14;
    float a = atan(p.y, p.x);
    float side = 0.5 + 0.5 * cos(a - 0.75 - sin(t) * 0.3);      // brightest at upper right
    float ring = exp(-pow(max(d - 0.56, 0.0) / 0.34, 2.0)) * smoothstep(0.34, 0.62, d);
    float light = ring * (0.18 + 1.0 * side * side);

    vec3 deep = vec3(0.17, 0.10, 0.52), lilac = vec3(0.66, 0.58, 0.98), pale = vec3(0.93, 0.90, 1.0), ember = vec3(0.95, 0.45, 0.30);
    vec3 glow = mix(deep, lilac, smoothstep(0.1, 0.65, light));
    glow = mix(glow, pale, smoothstep(0.7, 1.15, light));
    glow = mix(glow, ember, 0.55 * smoothstep(0.2, 0.9, 0.5 + 0.5 * cos(a + 2.5)) );
    vec3 col = vec3(0.063, 0.059, 0.078) + glow * light * seam * uGlow;

    // Between the glowing scenes: a deep coloured field, lit softly from above.
    float pool = exp(-pow(length((vUv - vec2(0.68, 0.62)) * vec2(uAspect * 0.7, 1.0)) / 0.72, 2.0));
    vec3 field = uTint * (0.42 + 0.78 * pool) * (0.94 + 0.12 * noise(vUv * vec2(uAspect, 1.0) * 220.0));
    col = mix(field, col, clamp(uGlow, 0.0, 1.0));
    col += (hash(vUv * 900.0 + fract(uTime)) - 0.5) * 0.018;

    gl_FragColor = vec4(pow(max(col, 0.0), vec3(2.2)), 1.0);
    #include <colorspace_fragment>
  }
`;

/* ---------- Panels: gently curved screens with rounded corners ---------- */
const panelVertex = /* glsl */ `
  uniform float uBend;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.z -= p.x * p.x * uBend;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const panelFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uSize;
  uniform float uAlpha, uShade;
  varying vec2 vUv;
  void main() {
    vec2 q = abs(vUv - 0.5) * uSize - uSize * 0.5 + 0.07;
    float edge = length(max(q, 0.0)) - 0.07;
    float mask = 1.0 - smoothstep(-fwidth(edge), fwidth(edge), edge);
    vec3 c = texture2D(uMap, vUv).rgb;
    c += 0.12 * dot(c, vec3(0.33)) * smoothstep(0.35, 0.0, abs(vUv.x + vUv.y * 0.35 - 0.95)) * (1.0 - uShade);
    gl_FragColor = vec4(c * (1.0 - uShade), mask * uAlpha);
    #include <colorspace_fragment>
  }
`;

type Panel = { src: string; w: number; h: number; at: [number, number, number]; yaw: number; shade: number };
const main = (src: string, w = 3.7, h = 2.31): Panel => ({ src, w, h, at: [0, 0, 0], yaw: -0.3, shade: 0.03 });
const PROJECTS: { tint: string; panels: Panel[] }[] = [
  { tint: '#17382c', panels: [main('geargo'), { src: 'geargo-3', w: 2.5, h: 1.56, at: [0.95, -1.55, 0.75], yaw: -0.42, shade: 0.12 }, { src: 'geargo-2', w: 2.7, h: 1.69, at: [0.95, 1.55, -1.6], yaw: -0.2, shade: 0.45 }] },
  { tint: '#4a2113', panels: [main('gearup'), { src: 'gearup-2', w: 2.5, h: 1.56, at: [0.95, -1.6, 0.75], yaw: -0.42, shade: 0 }] },
  { tint: '#12365c', panels: [main('spillrx-wide', 4.3, 1.386), { src: 'spillrx', w: 2.9, h: 1.05, at: [0.8, -1.2, 0.7], yaw: -0.42, shade: 0.06 }] },
  { tint: '#32207e', panels: [main('arena'), { src: 'arena-2', w: 2.6, h: 1.62, at: [0.95, -1.55, 0.75], yaw: -0.42, shade: 0.06 }] },
];

export async function createStage(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const small = matchMedia('(max-width: 820px)');
  const world = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
  camera.position.z = 9;
  const viewH = 2 * 9 * Math.tan((16 * Math.PI) / 180);

  const bg = {
    uAspect: { value: 1 }, uTime: { value: 0 }, uGlow: { value: 1 }, uRibs: { value: 60 },
    uPointer: { value: new THREE.Vector2() }, uCentre: { value: new THREE.Vector2(0.7, 0.5) }, uTint: { value: new THREE.Vector3() },
  };
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: bg, fragmentShader: backdropFragment, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
  }));
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -10;
  world.add(backdrop);

  /* A glass ball drifting across a lilac one. */
  const pmrem = new THREE.PMREMGenerator(renderer);
  world.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const orbs = new THREE.Group();
  const lilacBall = new THREE.Mesh(new THREE.SphereGeometry(0.42, 48, 48), new THREE.MeshPhysicalMaterial({ color: '#9b84f7', roughness: 0.32, clearcoat: 0.6, envMapIntensity: 0.9 }));
  const glassBall = new THREE.Mesh(new THREE.SphereGeometry(0.46, 64, 64), new THREE.MeshPhysicalMaterial({ transmission: 1, thickness: 0.9, ior: 1.32, roughness: 0.06, envMapIntensity: 0.8, attenuationColor: '#d9d0ff', attenuationDistance: 3 }));
  orbs.add(lilacBall, glassBall);
  world.add(orbs);

  /* Gallery */
  const loader = new THREE.TextureLoader();
  const gallery = PROJECTS.map(({ tint, panels }) => {
    const group = new THREE.Group();
    const items = panels.map((p, k) => {
      const u = { uMap: { value: null as THREE.Texture | null }, uSize: { value: new THREE.Vector2(p.w, p.h) }, uAlpha: { value: 0 }, uShade: { value: p.shade }, uBend: { value: 0.035 } };
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h, 32, 1), new THREE.ShaderMaterial({ uniforms: u, vertexShader: panelVertex, fragmentShader: panelFragment, transparent: true }));
      mesh.position.set(...p.at);
      mesh.rotation.y = p.yaw;
      group.add(mesh);
      return { mesh, u, p, k };
    });
    group.visible = false;
    world.add(group);
    const c = new THREE.Color(tint).convertLinearToSRGB();
    return { group, items, tint: new THREE.Vector3(c.r, c.g, c.b) };
  });
  const loadPanels = () => gallery.forEach(({ items }) => items.forEach(({ u, p }) => {
    loader.load(`/work/${p.src}.jpg`, (map) => {
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      u.uMap.value = map;
      renderer.initTexture(map);
    });
  }));

  /* Dust, so speed and depth can be felt between projects. */
  const COUNT = 260, spots = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) spots.set([(Math.random() - 0.5) * 16, (Math.random() - 0.5) * 9, Math.random() * 24 - 16], i * 3);
  const dustGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(spots, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#d8d0ff', size: 0.035, transparent: true, opacity: 0.7, depthWrite: false }));
  world.add(dust);

  const hero = document.querySelector<HTMLElement>('#home')!, work = document.querySelector<HTMLElement>('#work')!, contact = document.querySelector<HTMLElement>('#contact')!;
  const firstLine = document.querySelector<HTMLElement>('h1 .line > span')!;
  const articles = [...work.querySelectorAll<HTMLElement>('article')];
  const last = articles.length - 1;

  let W = 0, H = 0;
  const resize = () => {
    W = canvas.clientWidth; H = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, small.matches ? 1.5 : 1.75));
    renderer.setSize(W, H, false);
    camera.aspect = bg.uAspect.value = W / H;
    camera.updateProjectionMatrix();
    bg.uRibs.value = Math.max(22, W / 24);
  };
  addEventListener('resize', resize);
  resize();

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    mouse.tx = (e.clientX / W) * 2 - 1; mouse.ty = 1 - (e.clientY / H) * 2;
  }, { passive: true });

  // Tabbing into a project that is out of view brings it forward.
  articles.forEach((a, i) => a.addEventListener('focusin', () => {
    if (Math.abs(i - g) > 0.4) scrollTo({ top: work.offsetTop + (work.offsetHeight - H) * (i / last), behavior: 'smooth' });
  }));

  let g = 0, then = performance.now(), firstWork = true;
  const seen = (r: DOMRect) => r.top < H && r.bottom > 0;

  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, (now - then) / 1000), time = now / 1000;
    then = now;
    const hr = hero.getBoundingClientRect(), wr = work.getBoundingClientRect(), cr = contact.getBoundingClientRect();
    if (firstWork && wr.top < H * 3) { firstWork = false; loadPanels(); }
    const inHero = seen(hr), inWork = seen(wr), inContact = seen(cr);
    if (!inHero && !inWork && !inContact) return;       // covered by a solid section

    const ease = 1 - Math.exp(-dt * 5);
    mouse.x += (mouse.tx - mouse.x) * ease;
    mouse.y += (mouse.ty - mouse.y) * ease;
    bg.uTime.value = time;
    bg.uPointer.value.set(mouse.x, mouse.y);
    bg.uGlow.value = inWork ? 0 : 1;
    if (inContact) bg.uCentre.value.set(small.matches ? 0.5 : 0.3, 0.42);
    else bg.uCentre.value.set(small.matches ? 0.5 : 0.68, 0.5 - hr.top / H * 0.5);

    orbs.visible = inHero;
    if (inHero) {
      // They hang in the space the short first line of the headline leaves open.
      const r = firstLine.getBoundingClientRect(), viewW = viewH * (W / H), s = small.matches ? 0.42 : clamp(W / 1500, 0.65, 1.15);
      const px = small.matches ? W - 58 : r.right + 245 * s, py = r.top + r.height * 0.3;
      orbs.position.set((px / W - 0.5) * viewW + mouse.x * 0.12, (0.5 - py / H) * viewH + mouse.y * 0.1, 0);
      orbs.scale.setScalar(s);
      lilacBall.position.set(Math.sin(time * 0.5) * 0.1, -0.34 + Math.cos(time * 0.6) * 0.06, -0.35);
      glassBall.position.set(Math.sin(time * 0.4 + 2) * 0.16 - mouse.x * 0.1, 0.16 + Math.sin(time * 0.7) * 0.07, 0.5);
    }

    dust.visible = inWork;
    if (inWork) {
      const raw = clamp(-wr.top / (wr.height - H), 0, 1) * last, base = Math.min(Math.floor(raw), last - 1);
      const target = base + smoothstep(raw - base, 0.22, 0.78);
      g += (target - g) * (1 - Math.exp(-dt * 9));
      const viewW = viewH * (W / H), phone = small.matches;
      const from = gallery[Math.floor(g)], to = gallery[Math.min(Math.floor(g) + 1, last)];
      bg.uTint.value.lerpVectors(from.tint, to.tint, g - Math.floor(g));
      dust.position.z = (g * 7 + time * 0.12) % 8;
      dust.rotation.z = mouse.x * 0.02;

      gallery.forEach(({ group, items }, i) => {
        const off = i - g;
        group.visible = Math.abs(off) < 0.98;
        if (!group.visible) return;
        // Ahead: waiting in the distance. Behind: swept past the camera.
        const past = Math.max(0, -off), ahead = Math.max(0, off);
        const s = phone ? Math.min((viewW * 0.8) / 3.7, (viewH * 0.3) / 2.6) : Math.min(1.12, (viewW * 0.5) / 4.4);
        group.scale.setScalar(s);
        group.position.set(
          (phone ? -viewW * 0.04 : viewW * 0.17) + past * viewW * 0.9 + ahead * viewW * 0.06,
          (phone ? viewH * 0.17 : viewH * 0.04) - ahead * 0.4 + past * 0.5 + Math.sin(time * 0.6 + i) * 0.04,
          -ahead * 11 + past * 3.4,
        );
        group.rotation.set(-mouse.y * 0.06, mouse.x * 0.1 - past * 0.7 + ahead * 0.35, 0);
        const alpha = (1 - smoothstep(past, 0.35, 0.85)) * (1 - smoothstep(ahead, 0.45, 0.95));
        items.forEach(({ mesh, u, p, k }) => {
          u.uAlpha.value = u.uMap.value ? alpha : 0;
          mesh.position.set(p.at[0] * (phone ? 0.75 : 1) + mouse.x * 0.05 * k, p.at[1] + mouse.y * 0.05 * k + Math.sin(time * 0.7 + k * 2) * 0.05 * k, p.at[2] + ahead * k * 1.5);
        });
      });
      articles.forEach((a, i) => {
        const off = i - g, show = 1 - smoothstep(Math.abs(off), 0.12, 0.42);
        a.style.opacity = show.toFixed(3);
        a.style.transform = `translateY(${lerp(0, 60 * Math.sign(off), Math.min(1, Math.abs(off) * 2)).toFixed(1)}px)`;
        a.style.pointerEvents = show > 0.6 ? 'auto' : 'none';
      });
    } else gallery.forEach(({ group }) => (group.visible = false));

    renderer.render(world, camera);
  });
  canvas.addEventListener('webglcontextlost', () => dispatchEvent(new Event('stage-lost')));
}
