import * as THREE from "three";

/* ============================================================
   Quiet, realistic solar system background.
   - Looks for real textures in assets/textures/ first.
   - If a file is missing, a procedural (seamless, spherical-noise)
     texture is generated at runtime, so nothing ever breaks.
   ============================================================ */

const TEX_DIR = "assets/textures/";
const SUN_POS = new THREE.Vector3(260, 40, 200);
const UP = new THREE.Vector3(0, 1, 0);

const BODIES = {
  earth: { pos: new THREE.Vector3(0, 0, 0), r: 1, elev: 0.16 },
  mars: { pos: new THREE.Vector3(60, 0, -30), r: 0.53, elev: 0.16 },
  saturn: { pos: new THREE.Vector3(-70, 5, -90), r: 5, elev: 0.36 },
};

// dist = camera distance in body radii-ish world units, sx = how far the body sits to the right
const VIEWS = {
  home: { body: "earth", dist: 9.5, sx: 0.2, sy: 0, msx: -0.12, msy: -0.02 },
  works: { body: "earth", dist: 4.5, sx: 0.2, sy: 0, msx: 0, msy: 0.2 },
  history: { body: "mars", dist: 2.6, sx: 0.2, sy: 0, msx: 0, msy: 0.2 },
  certifications: { body: "saturn", dist: 32, sx: 0.2, sy: 0, msx: 0, msy: 0.2 },
};

/* ---------------- noise ---------------- */
function h3(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v),
    l(l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v),
    w
  );
}
function fbm(x, y, z, oct) {
  let a = 0.5, s = 0, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x, y, z);
    n += a; a *= 0.5; x *= 2.03; y *= 2.03; z *= 2.03;
  }
  return s / n;
}
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const tick = () => new Promise((r) => setTimeout(r, 0));

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}

/* Run fn(p, lat, lon, out, idx...) over an equirectangular grid, yielding to the UI now and then. */
async function paintSphere(W, H, targets, fn) {
  const imgs = targets.map((c) => c.getContext("2d").createImageData(W, H));
  const p = [0, 0, 0];
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * Math.PI;
    const cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < W; x++) {
      const lon = ((x + 0.5) / W) * Math.PI * 2 - Math.PI;
      p[0] = cl * Math.cos(lon); p[1] = sl; p[2] = cl * Math.sin(lon);
      fn(p, lat, imgs, (y * W + x) * 4);
    }
    if (y % 24 === 23) await tick();
  }
  targets.forEach((c, i) => c.getContext("2d").putImageData(imgs[i], 0, 0));
}

/* ---------------- procedural textures ---------------- */
async function genEarth() {
  const W = 1536, H = 768;
  const day = canvas(W, H), night = canvas(W, H), spec = canvas(W, H);
  const SEA = 0.545;
  await paintSphere(W, H, [day, night, spec], (p, lat, [D, N, S], i) => {
    const [x, y, z] = p;
    const alat = Math.abs(lat);
    let e = fbm(x * 1.6 + 3.1, y * 1.6 + 1.7, z * 1.6 + 9.2, 5) * 0.86 + fbm(x * 7, y * 7, z * 7, 3) * 0.14;
    e += smooth(1.25, 1.5, -lat) * 0.2; // polar continent in the south
    const detail = fbm(x * 18, y * 18, z * 18, 3);
    let r, g, b, ocean = 0, lights = 0;
    if (e < SEA) {
      const t = clamp01((SEA - e) / 0.13);
      r = mix(44, 5, Math.pow(t, 0.6)); g = mix(104, 26, Math.pow(t, 0.6)); b = mix(148, 58, Math.pow(t, 0.6));
      ocean = 1;
    } else {
      const lh = clamp01((e - SEA) / 0.22);
      const m = fbm(x * 3.3 + 7, y * 3.3 + 2, z * 3.3 + 4, 4);
      const arid = smooth(0.52, 0.4, m) * smooth(1.05, 0.55, alat);
      const forest = smooth(0.5, 0.64, m) * smooth(1.2, 0.5, alat);
      // base: grass -> forest / desert
      r = mix(98, 48, forest); g = mix(118, 74, forest); b = mix(66, 46, forest);
      r = mix(r, 184, arid); g = mix(g, 156, arid); b = mix(b, 108, arid);
      // mountains
      const rock = smooth(0.5, 0.85, lh);
      r = mix(r, 118, rock); g = mix(g, 108, rock); b = mix(b, 98, rock);
      // snow
      const snow = smooth(1.0, 1.28, alat + (detail - 0.5) * 0.3) + smooth(0.82, 1, lh) * 0.8;
      const s = clamp01(snow);
      r = mix(r, 238, s); g = mix(g, 241, s); b = mix(b, 244, s);
      const k = 0.82 + detail * 0.36;
      r *= k; g *= k; b *= k;
      // city lights
      const dens = fbm(x * 4.2 + 11, y * 4.2, z * 4.2 + 5, 3);
      const spots = fbm(x * 15, y * 15, z * 15, 3);
      lights = smooth(0.52, 0.66, dens) * smooth(0.56, 0.7, spots) * smooth(1.15, 0.8, alat) * (1 - s);
    }
    // polar sea ice
    if (ocean) {
      const ice = smooth(1.25, 1.42, alat + (detail - 0.5) * 0.25);
      r = mix(r, 232, ice); g = mix(g, 238, ice); b = mix(b, 242, ice);
      ocean *= 1 - ice;
    }
    D.data[i] = r; D.data[i + 1] = g; D.data[i + 2] = b; D.data[i + 3] = 255;
    N.data[i] = 255 * lights * 0.95; N.data[i + 1] = 214 * lights * 0.8; N.data[i + 2] = 150 * lights * 0.55; N.data[i + 3] = 255;
    const sv = ocean ? 255 : 18;
    S.data[i] = S.data[i + 1] = S.data[i + 2] = sv; S.data[i + 3] = 255;
  });
  return { day, night, spec };
}

async function genClouds() {
  const W = 1024, H = 512;
  const c = canvas(W, H);
  await paintSphere(W, H, [c], (p, lat, [C], i) => {
    const [x, y, z] = p;
    const wx = fbm(x * 1.4 + 20, y * 1.4, z * 1.4, 3) - 0.5;
    const n = fbm(x * 2.6 + wx * 1.6, y * 3.4 + wx, z * 2.6 + wx * 1.6, 5);
    const a = smooth(0.46, 0.67, n) * (0.75 + 0.25 * smooth(0.0, 0.7, Math.abs(Math.sin(lat * 3 + 0.4))));
    C.data[i] = C.data[i + 1] = C.data[i + 2] = 255;
    C.data[i + 3] = a * 235;
  });
  return c;
}

async function genMars() {
  const W = 1024, H = 512;
  const c = canvas(W, H);
  await paintSphere(W, H, [c], (p, lat, [C], i) => {
    const [x, y, z] = p;
    const a = fbm(x * 2.1 + 5, y * 2.1, z * 2.1 + 8, 5);
    const b = fbm(x * 9, y * 9, z * 9, 4);
    const t = smooth(0.4, 0.62, a);
    let r = mix(88, 190, t), g = mix(52, 108, t), bl = mix(38, 70, t);
    const dust = smooth(0.58, 0.75, fbm(x * 4 + 2, y * 4, z * 4, 3));
    r = mix(r, 205, dust * 0.5); g = mix(g, 142, dust * 0.5); bl = mix(bl, 98, dust * 0.5);
    const k = 0.78 + b * 0.44;
    r *= k; g *= k; bl *= k;
    const cap = smooth(1.38, 1.5, Math.abs(lat) + (b - 0.5) * 0.12);
    r = mix(r, 236, cap); g = mix(g, 232, cap); bl = mix(bl, 228, cap);
    C.data[i] = r; C.data[i + 1] = g; C.data[i + 2] = bl; C.data[i + 3] = 255;
  });
  return c;
}

async function genSaturn() {
  const W = 1024, H = 512;
  const c = canvas(W, H);
  const n1 = (v) => vnoise(v, 3.3, 1.1);
  await paintSphere(W, H, [c], (p, lat, [C], i) => {
    const [x, y, z] = p;
    const turb = (fbm(x * 6, y * 2, z * 6, 3) - 0.5) * 0.06;
    const l = lat + turb;
    const k = clamp01(0.5 * n1(l * 11) + 0.3 * n1(l * 26 + 7) + 0.2 * n1(l * 58 + 3) + (fbm(x * 12, y * 12, z * 12, 2) - 0.5) * 0.08);
    const t = smooth(0.25, 0.75, k);
    let r = mix(176, 232, t), g = mix(146, 212, t), b = mix(104, 168, t);
    const polar = smooth(1.0, 1.5, Math.abs(lat));
    r = mix(r, 150, polar * 0.5); g = mix(g, 136, polar * 0.5); b = mix(b, 118, polar * 0.5);
    C.data[i] = r; C.data[i + 1] = g; C.data[i + 2] = b; C.data[i + 3] = 255;
  });
  return c;
}

function genRing(inner, outer) {
  const W = 1024, H = 4;
  const c = canvas(W, H);
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(W, H);
  for (let x = 0; x < W; x++) {
    const r = inner + (x / (W - 1)) * (outer - inner);
    let a;
    if (r < 1.24) a = 0.04;
    else if (r < 1.53) a = mix(0.1, 0.3, smooth(1.24, 1.53, r));
    else if (r < 1.95) a = mix(0.7, 0.92, smooth(1.53, 1.75, r));
    else if (r < 2.03) a = 0.03; // Cassini division
    else if (r < 2.27) a = r > 2.2 && r < 2.215 ? 0.08 : 0.58;
    else a = 0;
    const edge = smooth(0, 0.01, (r - inner) / (outer - inner)) * smooth(0, 0.01, (outer - r) / (outer - inner));
    const rip = 0.7 + 0.3 * vnoise(r * 140, 1, 1) + 0.1 * vnoise(r * 420, 2, 2) - 0.1;
    a = clamp01(a * rip * edge);
    const tone = 0.82 + 0.18 * vnoise(r * 60, 5, 5);
    for (let y = 0; y < H; y++) {
      const i = (y * W + x) * 4;
      img.data[i] = 214 * tone; img.data[i + 1] = 200 * tone; img.data[i + 2] = 172 * tone; img.data[i + 3] = a * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

async function genSun() {
  const W = 512, H = 256;
  const c = canvas(W, H);
  await paintSphere(W, H, [c], (p, lat, [C], i) => {
    const [x, y, z] = p;
    const g = fbm(x * 9, y * 9, z * 9, 4);
    const t = smooth(0.35, 0.65, g);
    C.data[i] = 255; C.data[i + 1] = mix(196, 240, t); C.data[i + 2] = mix(120, 200, t); C.data[i + 3] = 255;
  });
  return c;
}

function radialGlow() {
  const c = canvas(256, 256);
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, "rgba(255,244,225,1)");
  grd.addColorStop(0.18, "rgba(255,236,205,.55)");
  grd.addColorStop(0.5, "rgba(255,220,170,.12)");
  grd.addColorStop(1, "rgba(255,220,170,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  return c;
}

/* ---------------- shaders ---------------- */
const earthVS = /* glsl */ `
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){
  vUv = uv;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const earthFS = /* glsl */ `
uniform sampler2D dayMap; uniform sampler2D nightMap; uniform sampler2D specMap; uniform vec3 sunPos; uniform float dayGain;
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){
  vec3 N = normalize(vN);
  vec3 L = normalize(sunPos - vP);
  vec3 V = normalize(cameraPosition - vP);
  float ndl = dot(N, L);
  float diff = max(ndl, 0.0);
  float dayMix = smoothstep(-0.1, 0.22, ndl);
  vec3 dayC = pow(texture2D(dayMap, vUv).rgb, vec3(0.8)) * dayGain;
  dayC = mix(vec3(dot(dayC, vec3(0.299, 0.587, 0.114))), dayC, 1.45);
  vec3 nightC = texture2D(nightMap, vUv).rgb;
  float sp = texture2D(specMap, vUv).r;
  vec3 col = dayC * (diff * 1.12 + 0.006);
  vec3 H = normalize(L + V);
  col += vec3(0.9, 0.95, 1.0) * pow(max(dot(N, H), 0.0), 70.0) * sp * 0.5 * step(0.0, ndl);
  col += nightC * (1.0 - dayMix) * 0.9;
  col += dayC * 0.035 * (1.0 - dayMix);
  // soft warm-blue terminator
  float tw = smoothstep(0.0, 0.12, ndl) * (1.0 - smoothstep(0.12, 0.3, ndl));
  col += vec3(0.05, 0.03, 0.02) * tw * dayC;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;
const atmoVS = /* glsl */ `
varying vec3 vN; varying vec3 vP;
void main(){
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const atmoFS = /* glsl */ `
uniform vec3 sunPos; uniform float outer;
varying vec3 vN; varying vec3 vP;
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vP);
  vec3 L = normalize(sunPos - vP);
  float ndv = dot(N, V);
  float lit = smoothstep(-0.3, 0.5, dot(N, L));
  float a;
  if (outer < 0.5) a = pow(1.0 - clamp(ndv, 0.0, 1.0), 3.0) * 1.0;
  else a = pow(smoothstep(0.0, 0.5, clamp(-ndv, 0.0, 1.0)), 2.2) * 0.75;
  vec3 col = vec3(0.22, 0.5, 1.0);
  gl_FragColor = vec4(col, a * lit);
}`;

/* ---------------- helpers ---------------- */
function tryTexture(name, srgb = true) {
  return new Promise((resolve) => {
    new THREE.TextureLoader().load(
      TEX_DIR + name,
      (t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; resolve(t); },
      undefined,
      () => resolve(null)
    );
  });
}
function canvasTex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function prep(t, aniso) {
  if (t) { t.anisotropy = aniso; t.needsUpdate = true; }
  return t;
}

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* ============================================================ */
export async function createSpace(canvasEl) {
  const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const aniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 3000);

  const sunLight = new THREE.PointLight(0xffffff, 3.3, 0, 0);
  sunLight.position.copy(SUN_POS);
  scene.add(sunLight);
  scene.add(new THREE.AmbientLight(0xffffff, 0.06));

  /* stars: sparse, dim, tiny */
  {
    const N = 2600;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      pos.set([s * Math.cos(th) * 1400, u * 1400, s * Math.sin(th) * 1400], i * 3);
      const b = 0.12 + Math.pow(Math.random(), 4) * 0.7;
      col.set([b, b, b * 1.02], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, sizeAttenuation: false, vertexColors: true, depthWrite: false })));
  }

  const spinners = [];

  /* ---- Earth ---- */
  async function buildEarth() {
    const [ld, ln] = await Promise.all([tryTexture("earth_day.jpg"), tryTexture("earth_night.jpg")]);
    const [lc, ls] = await Promise.all([tryTexture("earth_clouds.jpg", false), tryTexture("earth_specular.jpg", false)]);
    let dayT, nightT, specT;
    const realDay = !!ld;
    if (ld) {
      // Real daytime map. Without a night map, the night side is simply dark (no city lights).
      const flat = (v) => { const c = canvas(2, 2); const x = c.getContext("2d"); x.fillStyle = v; x.fillRect(0, 0, 2, 2); return canvasTex(c, false); };
      // Downscale the 5400x2700 source (GPU memory / max-texture-size safety, esp. on phones).
      const maxW = window.innerWidth < 720 ? 2048 : 4096;
      const src = ld.image;
      if (src.width > maxW) {
        const c = canvas(maxW, Math.round((maxW * src.height) / src.width));
        const x = c.getContext("2d");
        x.imageSmoothingQuality = "high";
        x.drawImage(src, 0, 0, c.width, c.height);
        dayT = canvasTex(c);
      } else dayT = ld;
      nightT = ln || flat("#000");
      specT = ls || flat("#444");
    } else {
      const t = await genEarth();
      dayT = canvasTex(t.day); nightT = canvasTex(t.night); specT = canvasTex(t.spec, false);
    }
    [dayT, nightT, specT].forEach((t) => prep(t, aniso));

    const group = new THREE.Group();
    group.position.copy(BODIES.earth.pos);
    const tilt = new THREE.Group();
    tilt.rotation.z = THREE.MathUtils.degToRad(23.4);
    group.add(tilt);

    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(1, 128, 96),
      new THREE.ShaderMaterial({
        vertexShader: earthVS, fragmentShader: earthFS,
        uniforms: { dayMap: { value: dayT }, nightMap: { value: nightT }, specMap: { value: specT }, sunPos: { value: SUN_POS }, dayGain: { value: realDay ? 2.9 : 1.1 } },
      })
    );
    tilt.add(earth);
    spinners.push({ obj: earth, speed: 0.022 });

    const cloudMat = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, metalness: 0 });
    if (lc) { cloudMat.alphaMap = prep(lc, aniso); cloudMat.color.set(0xffffff); }
    else cloudMat.map = prep(canvasTex(await genClouds()), aniso);
    const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.01, 96, 72), cloudMat);
    tilt.add(clouds);
    spinners.push({ obj: clouds, speed: 0.027 });

    const mk = (radius, outer, side) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 96, 72),
        new THREE.ShaderMaterial({
          vertexShader: atmoVS, fragmentShader: atmoFS, transparent: true, depthWrite: false,
          blending: THREE.AdditiveBlending, side,
          uniforms: { sunPos: { value: SUN_POS }, outer: { value: outer } },
        })
      );
      return m;
    };
    group.add(mk(1.022, 0, THREE.FrontSide));
    group.add(mk(1.11, 1, THREE.BackSide));
    scene.add(group);
  }

  /* ---- Mars ---- */
  async function buildMars() {
    let t = await tryTexture("mars.jpg");
    if (t) {
      const img = t.image, c = canvas(img.width, img.height), x = c.getContext("2d");
      x.filter = "saturate(1.25) contrast(1.1) brightness(1.3)";
      x.drawImage(img, 0, 0);
      t = canvasTex(c);
    } else t = canvasTex(await genMars());
    prep(t, aniso);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(BODIES.mars.r, 96, 72),
      new THREE.MeshStandardMaterial({ map: t, roughness: 1, metalness: 0 })
    );
    mesh.position.copy(BODIES.mars.pos);
    mesh.rotation.z = THREE.MathUtils.degToRad(25);
    const spin = new THREE.Group();
    spin.position.copy(BODIES.mars.pos);
    mesh.position.set(0, 0, 0);
    spin.rotation.z = THREE.MathUtils.degToRad(25);
    spin.add(mesh);
    scene.add(spin);
    spinners.push({ obj: mesh, speed: 0.02 });
  }

  /* ---- Saturn ---- */
  async function buildSaturn() {
    const R = BODIES.saturn.r;
    let t = await tryTexture("saturn.jpg");
    if (t) {
      // NASA's generated map is very saturated; tone it down toward a calm, natural look.
      const img = t.image, c = canvas(img.width, img.height), x = c.getContext("2d");
      x.filter = "saturate(0.95) contrast(1.08) brightness(1.02)";
      x.drawImage(img, 0, 0);
      t = canvasTex(c);
    } else t = canvasTex(await genSaturn());
    prep(t, aniso);
    let rt = await tryTexture("saturn_ring.png");
    if (!rt) rt = canvasTex(genRing(1.2, 2.3));
    prep(rt, aniso);

    const group = new THREE.Group();
    group.position.copy(BODIES.saturn.pos);
    group.rotation.z = THREE.MathUtils.degToRad(-26.7);
    group.rotation.x = THREE.MathUtils.degToRad(-6);

    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(R, 128, 96),
      new THREE.MeshStandardMaterial({ map: t, roughness: 1, metalness: 0 })
    );
    planet.scale.y = 0.915;
    group.add(planet);
    spinners.push({ obj: planet, speed: 0.03 });

    const inner = R * 1.2, outer = R * 2.3;
    const rg = new THREE.RingGeometry(inner, outer, 192, 1);
    const pos = rg.attributes.position, uv = rg.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const rr = Math.hypot(pos.getX(i), pos.getY(i));
      uv.setXY(i, (rr - inner) / (outer - inner), 0.5);
    }
    const ring = new THREE.Mesh(
      rg,
      new THREE.MeshStandardMaterial({ map: rt, emissiveMap: rt, emissive: 0xffffff, emissiveIntensity: 0.28, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 1, metalness: 0 })
    );
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);
    scene.add(group);
  }

  /* ---- Moon (shown beside Mars on the History view) ---- */
  let moon = null;
  function placeMoon() {
    if (!moon) return;
    const tg = targetFor("history");
    const hw = Math.tan(THREE.MathUtils.degToRad(19)) * aspect * tg.d;
    const off = THREE.MathUtils.clamp(hw * (0.62 - 2 * tg.sx), 0.35, 0.95);
    const v = viewDir("mars");
    const right = new THREE.Vector3().crossVectors(UP, v).normalize();
    moon.position.copy(BODIES.mars.pos).addScaledVector(right, off).addScaledVector(UP, 0.6).addScaledVector(v, -0.6);
  }
  async function buildMoon() {
    const t = await tryTexture("moon.jpg");
    if (!t) return;
    prep(t, aniso);
    const r = 0.27;
    const bump = await tryTexture("moon_bump.jpg", false); // optional elevation map
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(r, 96, 72),
      new THREE.MeshStandardMaterial({ map: t, bumpMap: prep(bump, aniso) || null, bumpScale: 4, roughness: 1, metalness: 0 })
    );
    // Place it up-right of Mars as seen from the History camera.
    const v = viewDir("mars");
    const right = new THREE.Vector3().crossVectors(UP, v).normalize();
    moon = m; placeMoon();
    m.rotation.y = Math.PI * 0.9;
    scene.add(m);
  }

  /* ---- Sun ---- */
  async function buildSun() {
    const r = 14;
    let t = await tryTexture("sun.jpg");
    if (!t) t = canvasTex(await genSun());
    const sun = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 48), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
    sun.position.copy(SUN_POS);
    scene.add(sun);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: canvasTex(radialGlow()), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 })
    );
    glow.scale.setScalar(r * 7);
    glow.position.copy(SUN_POS);
    scene.add(glow);
  }

  // Earth first (Home), the rest in the background
  const builds = buildEarth().then(() => Promise.all([buildMars(), buildMoon(), buildSaturn(), buildSun()]));
  builds.catch((e) => console.warn("texture build failed", e));

  /* ---------------- camera state ---------------- */
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const state = { c: new THREE.Vector3(), d: 9, dir: new THREE.Vector3(0, 0, 1), sx: 0.2, sy: 0 };
  let from = null, to = null, t = 1, dur = 3, travel = 0;
  let page = "home";
  let viewOnly = false, voAmt = 0;
  let userYaw = 0, userPitch = 0, userZoomLog = 0, autoYaw = 0;
  let velYaw = 0, velPitch = 0;
  let W = 1, H = 1, aspect = 1;

  const isMobile = () => W < 720;
  const distMul = () => Math.max(1, 0.95 / aspect);

  function viewDir(bodyKey) {
    const b = BODIES[bodyKey];
    const d = SUN_POS.clone().sub(b.pos).normalize();
    d.applyAxisAngle(UP, THREE.MathUtils.degToRad(-20));
    d.y += b.elev;
    return d.normalize();
  }
  function targetFor(pg) {
    const v = VIEWS[pg] || VIEWS.home;
    const b = BODIES[v.body];
    const mobile = isMobile();
    return {
      c: b.pos.clone(), d: v.dist * distMul(), dir: viewDir(v.body),
      sx: mobile ? v.msx : v.sx, sy: mobile ? v.msy : v.sy, minD: b.r * 1.35,
    };
  }
  function goTo(pg, instant = false) {
    page = pg;
    const tg = targetFor(pg);
    if (instant || !from) {
      Object.assign(state, { c: tg.c.clone(), d: tg.d, dir: tg.dir.clone(), sx: tg.sx, sy: tg.sy });
      to = tg; t = 1; from = { ...state, c: state.c.clone(), dir: state.dir.clone() };
      if (instant) return;
    }
    from = { c: state.c.clone(), d: state.d, dir: state.dir.clone(), sx: state.sx, sy: state.sy };
    to = tg; t = 0;
    travel = from.c.distanceTo(tg.c);
    dur = reduce ? 0.01 : Math.min(4.2, 2.2 + travel * 0.02);
    if (!viewOnly) { /* orbit offsets ease back in the frame loop */ }
    else { userYaw = userPitch = userZoomLog = 0; }
  }
  function setViewOnly(v) { viewOnly = v; }

  /* ---------------- interaction (View Only) ---------------- */
  const pointers = new Map();
  let pinch0 = 0;
  canvasEl.addEventListener("pointerdown", (e) => {
    if (!viewOnly) return;
    canvasEl.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  canvasEl.addEventListener("pointermove", (e) => {
    if (!viewOnly || !pointers.has(e.pointerId)) return;
    const p = pointers.get(e.pointerId);
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pointers.size === 1) {
      velYaw = -dx * 0.0052; velPitch = dy * 0.0052;
      userYaw += velYaw; userPitch = THREE.MathUtils.clamp(userPitch + velPitch, -1.2, 1.2);
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch0) userZoomLog -= Math.log(dist / pinch0);
      pinch0 = dist;
    }
  });
  const up = (e) => { pointers.delete(e.pointerId); pinch0 = 0; };
  canvasEl.addEventListener("pointerup", up);
  canvasEl.addEventListener("pointercancel", up);
  canvasEl.addEventListener("wheel", (e) => {
    if (!viewOnly) return;
    e.preventDefault();
    userZoomLog += e.deltaY * 0.0011;
  }, { passive: false });

  /* ---------------- resize ---------------- */
  function resize() {
    W = window.innerWidth; H = window.innerHeight; aspect = W / H;
    renderer.setSize(W, H, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    placeMoon();
    if (t >= 1) goTo(page, true);
    else { to = targetFor(page); }
  }
  addEventListener("resize", resize);
  resize();
  goTo("home", true);

  /* ---------------- loop ---------------- */
  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3(), axis = new THREE.Vector3();
  let first = true;

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.1);

    if (t < 1) {
      t = Math.min(1, t + dt / dur);
      const k = easeInOut(t);
      state.c.lerpVectors(from.c, to.c, k);
      state.d = Math.exp(mix(Math.log(from.d), Math.log(to.d), k)) + Math.sin(Math.PI * k) * Math.min(travel * 0.35, 55);
      state.dir.lerpVectors(from.dir, to.dir, k).normalize();
      state.sx = mix(from.sx, to.sx, k); state.sy = mix(from.sy, to.sy, k);
    }

    // View Only blend (centre the body) + orbit offsets relax when not in View Only
    voAmt += ((viewOnly ? 1 : 0) - voAmt) * (1 - Math.exp(-dt * 3.2));
    if (!viewOnly) {
      const r = 1 - Math.exp(-dt * 2.6);
      userYaw -= userYaw * r; userPitch -= userPitch * r; userZoomLog -= userZoomLog * r;
    } else if (!pointers.size) {
      velYaw *= Math.exp(-dt * 3.5); userYaw += velYaw * dt * 60 * 0.4;
    }
    autoYaw += dt * 0.006;

    // camera placement
    const target = to || state;
    const minD = (target.minD || 1.3);
    const zoom = Math.exp(THREE.MathUtils.clamp(userZoomLog, -1.2, 1.4));
    tmp.copy(state.dir).applyAxisAngle(UP, userYaw + autoYaw);
    axis.crossVectors(UP, tmp).normalize();
    tmp.applyAxisAngle(axis, -userPitch).normalize();
    const dist = Math.max(minD, state.d * zoom);
    camera.position.copy(state.c).addScaledVector(tmp, dist);
    camera.lookAt(state.c);

    // shift body off-centre so the text stays readable
    const sx = state.sx * (1 - voAmt), sy = state.sy * (1 - voAmt);
    if (Math.abs(sx) > 1e-4 || Math.abs(sy) > 1e-4) camera.setViewOffset(W, H, -sx * W, sy * H, W, H);
    else camera.clearViewOffset();

    for (const s of spinners) s.obj.rotation.y += dt * s.speed;

    renderer.render(scene, camera);
    if (first) { first = false; canvasEl.classList.add("ready"); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return { goTo, setViewOnly, ready: builds };
}
