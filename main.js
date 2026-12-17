import * as THREE from 'three';

const { gsap, ScrollTrigger, Lenis } = window;
gsap.registerPlugin(ScrollTrigger);

const isTouch = matchMedia('(hover: none), (pointer: coarse)').matches;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.getElementById('year').textContent = new Date().getFullYear();

/* =========================================================
   1. SMOOTH SCROLL (Lenis) + ScrollTrigger
   ========================================================= */
const lenis = new Lenis({ lerp: 0.085, smoothWheel: !reduceMotion });
lenis.stop();
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);

document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    e.preventDefault();
    document.body.classList.remove('menu-open');
    lenis.scrollTo(id === '#top' ? 0 : id, { duration: 1.6 });
  });
});
document.getElementById('burger').addEventListener('click', () => document.body.classList.toggle('menu-open'));

/* =========================================================
   2. THREE.JS SCENE — blob orgánico + partículas + anillos
   ========================================================= */
const canvas = document.getElementById('webgl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 0, 7);

const NOISE = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const blobUniforms = {
  uTime: { value: 0 },
  uDistort: { value: 0.35 },
  uFreq: { value: 1.2 },
  uMouse: { value: new THREE.Vector2() },
  uColA: { value: new THREE.Color('#0a4f9e') },
  uColB: { value: new THREE.Color('#0a6fd0') },
  uColC: { value: new THREE.Color('#3db2f5') },
  uReveal: { value: 0 },
  uSquash: { value: 0 },                     // contracción/expansión elástica
  uFlow: { value: 0 },                       // cuánto "fluye" (movimiento lento)
  uPoint: { value: new THREE.Vector3(99, 99, 0) }, // cursor en coordenadas del logo
};

/* ---------- Símbolo PersonalSoft en 3D ----------
   El logo (ondas que crecen hasta volverse círculo) convertido en un
   sólido de revolución: cuatro lóbulos unidos por una "cintura". */
const LOBES = [ // [centro, semiancho] en unidades del radio
  [0.076, 0.082], [0.563, 0.196], [1.31, 0.367], [2.816, 1.0],
];
const WAIST = 0.29;
function profileRadius(x) {
  let acc = 0;
  for (const [cx, rx] of LOBES) {
    const u = (x - cx) / rx;
    const r = u * u < 1 ? Math.sqrt(1 - u * u) : 0;
    acc += r ** 6;
  }
  if (x > LOBES[0][0] && x < LOBES[3][0]) acc += WAIST ** 6;
  return Math.pow(acc, 1 / 6);
}
const X0 = LOBES[0][0] - LOBES[0][1];
const X1 = LOBES[3][0] + LOBES[3][1];
// Silueta 2D exacta del logo → extrusión con bisel redondeado
const SAMPLES = isTouch ? 220 : 420;
const shape = new THREE.Shape();
for (let i = 0; i <= SAMPLES; i++) {
  const x = X0 + (X1 - X0) * (i / SAMPLES);
  const r = i === 0 || i === SAMPLES ? 0 : profileRadius(x);
  i ? shape.lineTo(x, r) : shape.moveTo(x, 0);
}
for (let i = SAMPLES - 1; i > 0; i--) {
  const x = X0 + (X1 - X0) * (i / SAMPLES);
  shape.lineTo(x, -profileRadius(x));
}
shape.closePath();
const LOGO_SCALE = 0.82;
const logoGeo = new THREE.ExtrudeGeometry(shape, {
  depth: 0.22, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.05, bevelSegments: 12, curveSegments: 4,
});
logoGeo.translate(-(X0 + X1) / 2, 0, -0.11);
logoGeo.scale(LOGO_SCALE, LOGO_SCALE, LOGO_SCALE);
logoGeo.computeVertexNormals();
const CIRCLE_OFFSET = (LOBES[3][0] - (X0 + X1) / 2) * LOGO_SCALE;

const blob = new THREE.Mesh(
  logoGeo,
  new THREE.ShaderMaterial({
    uniforms: blobUniforms,
    vertexShader: /* glsl */`
      uniform float uTime, uDistort, uFreq, uReveal, uSquash, uFlow;
      uniform vec3 uPoint;
      uniform vec2 uMouse;
      varying float vNoise; varying vec3 vNormal; varying vec3 vView; varying float vAxis;
      ${NOISE}
      void main(){
        vec3 p = position;
        float n = snoise(vec3(p.xy * uFreq, uTime * .25));
        // onda tipo "audio" que recorre el símbolo: de las ondas hacia el círculo
        float wave = sin(p.x * 3.2 - uTime * 2.4);
        // Fluido no newtoniano: lento = fluye y se deja hundir; rápido = se endurece
        float stiff = clamp(uSquash, 0., 1.);
        p.z += (n * .6 * (1. - stiff * .7) + wave * .4 * (.6 + uFlow)) * uDistort * 1.4;
        p.z += dot(p.xy, uMouse) * .06;
        float dd = distance(position.xy, uPoint.xy);
        float poke = exp(-dd * dd * 2.2) * uFlow;
        p.z += poke * .55;                                   // se abulta hacia la luz
        p.xy += (position.xy - uPoint.xy) * poke * .14;      // y se expande alrededor del cursor
        p.x *= 1. - uSquash * .22;                           // golpe rápido: se contrae…
        p.yz *= 1. + uSquash * .16;                          // …y conserva volumen (rebote)
        p *= uReveal;
        vNoise = n; vAxis = position.x;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColA, uColB, uColC; uniform float uTime;
      varying float vNoise; varying vec3 vNormal; varying vec3 vView; varying float vAxis;
      void main(){
        float fres = pow(1. - max(dot(vNormal, vView), 0.), 2.4);
        float g = smoothstep(-1.6, 1.6, vAxis);           // degradado a lo largo del logo
        vec3 col = mix(uColA, uColB, g);
        col = mix(col, uColC, smoothstep(.2, 1., vNoise) * .45);
        float light = max(dot(vNormal, normalize(vec3(-.4, .7, .6))), 0.);
        col *= .55 + light * .6;
        col += fres * vec3(.45, .75, 1.) * .9;
        gl_FragColor = vec4(col, 1.);
      }`,
  })
);

/* Anillos orbitando el círculo del logo */
const rings = new THREE.Group();
[1.25, 1.55].forEach((r, i) => {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(r, 0.005, 8, 220),
    new THREE.MeshBasicMaterial({ color: i ? 0x3db2f5 : 0xffffff, transparent: true, opacity: i ? 0.55 : 0.22 })
  );
  ring.rotation.x = Math.PI / 2.2 + i * 0.4;
  ring.rotation.y = i * 0.6;
  rings.add(ring);
});
const sat = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 16), new THREE.MeshBasicMaterial({ color: 0x6fd0ff }));
rings.add(sat);
rings.position.x = CIRCLE_OFFSET;

const logo = new THREE.Group();
logo.add(blob, rings);
const hero = new THREE.Group();
hero.add(logo);
scene.add(hero);

/* Campo de partículas (datos) */
const COUNT = isTouch ? 1400 : 3200;
const pos = new Float32Array(COUNT * 3);
const seeds = new Float32Array(COUNT);
for (let i = 0; i < COUNT; i++) {
  const r = 4 + Math.random() * 14;
  const th = Math.random() * Math.PI * 2;
  const ph = Math.acos(2 * Math.random() - 1);
  pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
  pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
  pos[i * 3 + 2] = r * Math.cos(ph) - 4;
  seeds[i] = Math.random();
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
pGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
const pUniforms = { uTime: { value: 0 }, uPx: { value: renderer.getPixelRatio() }, uScroll: { value: 0 } };
const particles = new THREE.Points(pGeo, new THREE.ShaderMaterial({
  uniforms: pUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`
    uniform float uTime, uPx, uScroll; attribute float aSeed; varying float vA; varying float vS;
    void main(){
      vec3 p = position;
      p.y += sin(uTime*.4 + aSeed*20.) * .25;
      p.z += mod(uScroll * 6. + aSeed * 18., 18.) - 9.;
      vec4 mv = modelViewMatrix * vec4(p,1.);
      gl_PointSize = (1.5 + aSeed*2.5) * uPx * (8. / -mv.z);
      vA = smoothstep(-22., -3., mv.z) * (1. - smoothstep(-2., 0., mv.z)); vS = aSeed;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    varying float vA; varying float vS;
    void main(){
      float d = length(gl_PointCoord - .5);
      float a = smoothstep(.5, 0., d) * vA;
      vec3 c = mix(vec3(.55,.72,1.), vec3(.24,.7,.96), step(.8, vS));
      gl_FragColor = vec4(c, a*.9);
    }`,
}));
scene.add(particles);

/* ---------- Estados por sección (el blob "viaja" con el scroll) ---------- */
const PALETTES = [
  ['#0a4f9e', '#0a6fd0', '#3db2f5'],
  ['#06306b', '#0a5cb0', '#6fd0ff'],
  ['#0a5cb0', '#3db2f5', '#ffffff'],
  ['#073a7a', '#0a6fd0', '#3db2f5'],
  ['#0a6fd0', '#3db2f5', '#bfe8ff'],
  ['#0a4f9e', '#0a6fd0', '#3db2f5'],
];
// ry: giro del símbolo. Con ±π/2 se ve "de frente" y se vuelve un círculo (la "O" del logo)
const STATES = [
  { x: 1.75, y: 0.15, s: 1.0, d: 0.10, f: 1.1, ry: -0.45 },
  { x: -2.1, y: -0.3, s: 0.8, d: 0.16, f: 1.6, ry: 0.5 },
  { x: 0.9, y: 0.2, s: 0.9, d: 0.08, f: 0.9, ry: -0.6 },
  { x: 2.4, y: -0.5, s: 0.75, d: 0.2, f: 2.0, ry: -0.95 },
  { x: 2.7, y: -0.5, s: 0.7, d: 0.14, f: 1.3, ry: 0.25 },
  { x: 1.6, y: -0.8, s: 0.8, d: 0.12, f: 1.4, ry: -0.3 },
];
const state = { ...STATES[0] };
const mobileFactor = () => (innerWidth < 860 ? 0.12 : 1);

document.querySelectorAll('[data-scene]').forEach((sec) => {
  const i = +sec.dataset.scene;
  ScrollTrigger.create({
    trigger: sec,
    start: 'top 60%',
    end: 'bottom 40%',
    onToggle: (self) => { if (self.isActive) goToScene(i); },
  });
});
function goToScene(i) {
  const st = STATES[i];
  gsap.to(state, { ...st, duration: 1.8, ease: 'power3.inOut', overwrite: true });
  const [a, b, c] = PALETTES[i];
  [['uColA', a], ['uColB', b], ['uColC', c]].forEach(([k, hex]) => {
    const target = new THREE.Color(hex);
    gsap.to(blobUniforms[k].value, { r: target.r, g: target.g, b: target.b, duration: 1.6, ease: 'power2.inOut' });
  });
}

/* ---------- Mouse ---------- */
const mouse = { x: 0, y: 0, sx: 0, sy: 0, px: 0, py: 0 };
const fluid = { speed: 0, sq: 0, vel: 0, flow: 0 };
/* Táctil: arrastrar el dedo gira el logo (con inercia) y lo deforma como fluido.
   Los listeners son pasivos, así que el scroll vertical sigue funcionando. */
const drag = { active: false, lx: 0, ly: 0, ry: 0, rx: 0, vy: 0, vx: 0 };
addEventListener('touchstart', (e) => {
  const p = e.touches[0]; drag.active = true; drag.lx = p.clientX; drag.ly = p.clientY;
  mouse.x = (p.clientX / innerWidth) * 2 - 1; mouse.y = -(p.clientY / innerHeight) * 2 + 1;
  mouse.px = mouse.x; mouse.py = mouse.y;
}, { passive: true });
addEventListener('touchmove', (e) => {
  const p = e.touches[0];
  const dx = (p.clientX - drag.lx) / innerWidth, dy = (p.clientY - drag.ly) / innerHeight;
  drag.lx = p.clientX; drag.ly = p.clientY;
  drag.vy = dx * 4.5; drag.vx = dy * 2.5;
  mouse.x = (p.clientX / innerWidth) * 2 - 1; mouse.y = -(p.clientY / innerHeight) * 2 + 1;
}, { passive: true });
function lightAt(x, y) {
  spot.style.setProperty('--x', `${x}px`);
  spot.style.setProperty('--y', `${y}px`);
  ghosts.forEach((g) => {
    const r = g.getBoundingClientRect();
    g.style.setProperty('--gx', `${x - r.left}px`);
    g.style.setProperty('--gy', `${y - r.top}px`);
  });
}
// El dedo es el reflector en móvil
addEventListener('touchstart', (e) => { const p = e.touches[0]; lightAt(p.clientX, p.clientY); spot.classList.add('is-on'); }, { passive: true });
addEventListener('touchmove', (e) => { const p = e.touches[0]; lightAt(p.clientX, p.clientY); }, { passive: true });
addEventListener('touchend', () => { drag.active = false; mouse.x = 0; mouse.y = 0; spot.classList.remove('is-on'); }, { passive: true });
// Escritorio: mover el mouse hace lo mismo que el dedo (gira con inercia), sin necesidad de clic
let mLast = null;
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  if (mLast) {
    const dx = (e.clientX - mLast.x) / innerWidth, dy = (e.clientY - mLast.y) / innerHeight;
    drag.vy = dx * 4.5; drag.vx = dy * 2.5;
  }
  mLast = { x: e.clientX, y: e.clientY };
});
const ndc = new THREE.Vector3();
const spot = document.getElementById('spot');
const ghosts = document.querySelectorAll('.ghost');
addEventListener('pointermove', (e) => {
  ghosts.forEach((g) => {
    const r = g.getBoundingClientRect();
    g.style.setProperty('--gx', `${e.clientX - r.left}px`);
    g.style.setProperty('--gy', `${e.clientY - r.top}px`);
  });
  spot.style.setProperty('--x', `${e.clientX}px`);
  spot.style.setProperty('--y', `${e.clientY}px`);
});
function updateFluid() {
  // velocidad del cursor + del scroll
  const v = Math.hypot(mouse.x - mouse.px, mouse.y - mouse.py) + Math.abs(scrollVel) * 0.002;
  mouse.px = mouse.x; mouse.py = mouse.y;
  fluid.speed += (v - fluid.speed) * 0.2;
  const stiff = Math.min(fluid.speed * 22, 1);
  // resorte amortiguado: se contrae con el impulso y rebota expandiéndose
  fluid.vel = fluid.vel * 0.86 + (stiff - fluid.sq) * 0.09;
  fluid.sq += fluid.vel;
  // cursor proyectado al plano del logo
  ndc.set(mouse.x, mouse.y, 0.5).unproject(camera).sub(camera.position).normalize();
  const world = camera.position.clone().add(ndc.multiplyScalar(-camera.position.z / ndc.z));
  const local = logo.worldToLocal(world);
  const near = 1 - THREE.MathUtils.smoothstep(local.length(), 1.4, 3.2);
  fluid.flow += ((1 - stiff) * near - fluid.flow) * 0.035;   // viscoso: reacciona lento
  blobUniforms.uSquash.value = fluid.sq;
  blobUniforms.uFlow.value = fluid.flow;
  blobUniforms.uPoint.value.copy(local);
}
addEventListener('pointermove', (e) => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / innerHeight) * 2 + 1;
});

/* Click en el blob → "pulso" */
addEventListener('pointerdown', () => {
  gsap.fromTo(blobUniforms.uDistort, { value: state.d + 0.35 }, { value: state.d, duration: 1.4, ease: 'elastic.out(1, .35)' });
});

/* ---------- Loop ---------- */
const clock = new THREE.Clock();
let scrollVel = 0;
lenis.on('scroll', ({ velocity }) => { scrollVel = velocity; });

function tick() {
  updateFluid();
  const t = clock.getElapsedTime();
  mouse.sx += (mouse.x - mouse.sx) * 0.05;
  mouse.sy += (mouse.y - mouse.sy) * 0.05;

  blobUniforms.uTime.value = t;
  blobUniforms.uMouse.value.set(mouse.sx, mouse.sy);
  blobUniforms.uDistort.value += ((state.d + Math.min(Math.abs(scrollVel) * 0.006, 0.18)) - blobUniforms.uDistort.value) * 0.06;
  blobUniforms.uFreq.value += (state.f - blobUniforms.uFreq.value) * 0.05;
  pUniforms.uTime.value = t;
  pUniforms.uScroll.value = scrollY / innerHeight * 0.15;

  const mf = mobileFactor();
  const mobile = innerWidth < 860;
  // inercia del arrastre táctil
  drag.ry += drag.vy; drag.rx += drag.vx;
  drag.vy *= 0.93; drag.vx *= 0.93;
  if (!drag.active) drag.rx *= 0.96; // vuelve suave a su inclinación
  if (mobile) {
    // móvil: el logo queda fijo en el centro de la pantalla
    hero.position.x = 0;
    hero.position.y = -0.6 + Math.sin(t * 0.8) * 0.05;  // centro visual de la pantalla
    hero.scale.setScalar(0.62);
  } else {
    hero.position.x = state.x * mf + mouse.sx * 0.25;
    hero.position.y = state.y + mouse.sy * 0.2 + Math.sin(t * 0.8) * 0.05;
    hero.scale.setScalar(state.s);
  }
  logo.rotation.y = state.ry + Math.sin(t * 0.35) * 0.18 + mouse.sx * 0.45 + drag.ry;
  logo.rotation.x = mouse.sy * -0.35 + Math.sin(t * 0.25) * 0.06 + drag.rx;
  rings.rotation.z = t * 0.12;
  rings.rotation.x = mouse.sy * 0.3;
  sat.position.set(Math.cos(t * 0.9) * 1.55, Math.sin(t * 0.9) * 0.45, Math.sin(t * 0.9) * 0.9);

  camera.position.x += (mouse.sx * 0.4 - camera.position.x) * 0.04;
  camera.position.y += (mouse.sy * 0.3 - camera.position.y) * 0.04;
  camera.lookAt(0, 0, 0);
  particles.rotation.y = t * 0.01 + mouse.sx * 0.08;

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

/* =========================================================
   3. CURSOR personalizado + botones magnéticos + tilt
   ========================================================= */
if (!isTouch) {
  const cursor = document.getElementById('cursor');
  const dot = document.getElementById('cursorDot');
  const label = document.getElementById('cursorLabel');
  const cx = gsap.quickTo(cursor, 'x', { duration: 0.5, ease: 'power3' });
  const cy = gsap.quickTo(cursor, 'y', { duration: 0.5, ease: 'power3' });
  const dx = gsap.quickTo(dot, 'x', { duration: 0.1 });
  const dy = gsap.quickTo(dot, 'y', { duration: 0.1 });
  addEventListener('pointermove', (e) => { cx(e.clientX); cy(e.clientY); dx(e.clientX); dy(e.clientY); });

  document.querySelectorAll('[data-cursor]').forEach((el) => {
    el.addEventListener('pointerenter', () => { label.textContent = el.dataset.cursor; cursor.classList.add('is-active'); });
    el.addEventListener('pointerleave', () => cursor.classList.remove('is-active'));
  });

  document.querySelectorAll('.magnetic').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, .4)' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, .4)' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * 0.35);
      yTo((e.clientY - (r.top + r.height / 2)) * 0.35);
    });
    el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });

  document.querySelectorAll('.tilt').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      card.style.setProperty('--mx', `${px * 100}%`);
      card.style.setProperty('--my', `${py * 100}%`);
      gsap.to(card, { rotateY: (px - 0.5) * 14, rotateX: (0.5 - py) * 14, transformPerspective: 900, duration: 0.5, ease: 'power2.out' });
    });
    card.addEventListener('pointerleave', () => gsap.to(card, { rotateX: 0, rotateY: 0, duration: 0.8, ease: 'elastic.out(1, .5)' }));
  });
}

/* =========================================================
   4. ANIMACIONES DE TEXTO Y SCROLL
   ========================================================= */
// split words / chars
document.querySelectorAll('.split-words').forEach((el) => {
  el.innerHTML = el.textContent.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(' ');
});
document.querySelectorAll('.split-chars').forEach((el) => {
  el.innerHTML = el.textContent.trim().split(/\s+/)
    .map((w) => `<span class="wd">${[...w].map((c) => `<span class="c">${c}</span>`).join('')}</span>`).join(' ');
});

function initScrollAnimations() {
  // Títulos con líneas enmascaradas (fuera del hero)
  document.querySelectorAll('.big-title, .contact__title').forEach((title) => {
    gsap.from(title.querySelectorAll('.word'), {
      yPercent: 110, rotate: 4, duration: 1.2, stagger: 0.1, ease: 'power4.out',
      scrollTrigger: { trigger: title, start: 'top 85%' },
    });
  });

  // Manifiesto: palabras se iluminan con el scroll
  document.querySelectorAll('.manifesto__text').forEach((el) => gsap.to(el.querySelectorAll('.w'), {
    opacity: 1, stagger: 0.05, ease: 'none',
    scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true },
  }));
  gsap.from('.pillar', { y: 60, opacity: 0, stagger: 0.12, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.gc__pillars', start: 'top 85%' } });
  gsap.from('.gc__motto', { yPercent: 40, opacity: 0, duration: 1.2, ease: 'power4.out', scrollTrigger: { trigger: '.gc__outro', start: 'top 85%' } });

  // Contadores
  document.querySelectorAll('[data-count]').forEach((el) => {
    const obj = { v: 'plain' in el.dataset ? 1900 : 0 };
    gsap.to(obj, {
      v: +el.dataset.count, duration: 2.2, ease: 'power3.out',
      onUpdate: () => { el.textContent = 'plain' in el.dataset ? Math.round(obj.v) : Math.round(obj.v).toLocaleString('es-CO'); },
      scrollTrigger: { trigger: el, start: 'top 90%' },
    });
  });

  // Marquee infinito, acelera con el scroll
  const track = document.getElementById('marquee');
  const loop = gsap.to(track, { xPercent: -50, duration: 28, ease: 'none', repeat: -1 });
  lenis.on('scroll', ({ velocity }) => {
    gsap.to(loop, { timeScale: 1 + Math.min(Math.abs(velocity) * 0.25, 5) * Math.sign(velocity || 1), duration: 0.3, overwrite: true });
  });

  // Servicios: scroll horizontal fijado
  const sTrack = document.getElementById('servicesTrack');
  const distance = () => sTrack.scrollWidth - innerWidth;
  gsap.to(sTrack, {
    x: () => -distance(), ease: 'none',
    scrollTrigger: { trigger: '.services', pin: '.services__pin', start: 'top top', end: () => `+=${distance()}`, scrub: 1, invalidateOnRefresh: true },
  });
  gsap.from('.card', {
    y: 120, opacity: 0, rotate: 3, stagger: 0.08, duration: 1.2, ease: 'power3.out',
    scrollTrigger: { trigger: '.services', start: 'top 70%' },
  });

  // Proceso: línea de progreso
  document.querySelectorAll('.step').forEach((step, i) => {
    gsap.fromTo(step, { '--p': 0 }, { '--p': 1, ease: 'none', scrollTrigger: { trigger: '.steps', start: `top ${80 - i * 8}%`, end: `top ${45 - i * 8}%`, scrub: true } });
    gsap.from(step.children, { y: 40, opacity: 0, stagger: 0.08, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: step, start: 'top 85%' } });
  });

  // Talento: letras en ola
  gsap.from('.clients-panel', { y: 80, opacity: 0, duration: 1.2, ease: 'power3.out', stagger: 0.1,
    scrollTrigger: { trigger: '.clients-panel', start: 'top 85%' } });
  gsap.from('.gc__title', { yPercent: 30, opacity: 0, duration: 1.3, ease: 'power4.out', scrollTrigger: { trigger: '.gc__title', start: 'top 85%' } });
  gsap.from('.talent__title .c', {
    yPercent: 120, opacity: 0, rotateX: -90, stagger: 0.035, duration: 1, ease: 'back.out(1.6)',
    scrollTrigger: { trigger: '.talent__title', start: 'top 80%' },
  });
  gsap.from(['.talent__lead', '.talent .btn'], { y: 40, opacity: 0, stagger: 0.15, duration: 1, scrollTrigger: { trigger: '.talent__lead', start: 'top 90%' } });

  // Orb de contacto
  gsap.from('.contact__orb', { scale: 0, rotate: -90, duration: 1.4, ease: 'elastic.out(1, .5)', scrollTrigger: { trigger: '.contact__orb', start: 'top 95%' } });

  // Hero se desvanece al salir
  gsap.to('.hero__title', { yPercent: -25, opacity: 0.15, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  // Logo footer
  gsap.from('.footer__logo', { yPercent: 60, opacity: 0, duration: 1.4, ease: 'power4.out', scrollTrigger: { trigger: '.footer', start: 'top 85%' } });

  ScrollTrigger.refresh();
}

/* =========================================================
   5. PRELOADER → INTRO
   ========================================================= */
const num = document.getElementById('loaderNum');
const bar = document.getElementById('loaderBar');
const counter = { v: 0 };
gsap.set('.hero__title .word', { yPercent: 110 });
gsap.set('.reveal-line > span', { yPercent: 110 });

const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
gsap.timeline()
  .to(counter, {
    v: 100, duration: reduceMotion ? 0.3 : 2.2, ease: 'power2.inOut',
    onUpdate: () => { num.textContent = Math.round(counter.v); bar.style.width = `${counter.v}%`; },
  })
  .add(() => fontsReady)
  .to('#loader', { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, '+=0.1')
  .to(blobUniforms.uReveal, { value: 1, duration: 1.8, ease: 'elastic.out(1, .55)' }, '-=0.6')
  .to('.hero__title .word', { yPercent: 0, duration: 1.3, stagger: 0.12, ease: 'power4.out' }, '-=1.6')
  .to('.reveal-line > span', { yPercent: 0, duration: 1, stagger: 0.1, ease: 'power3.out' }, '-=1')
  .from('.nav > *', { y: -30, opacity: 0, stagger: 0.08, duration: 0.8, ease: 'power3.out' }, '-=1')
  .add(() => {
    document.body.classList.remove('is-loading');
    document.getElementById('loader').style.display = 'none';
    lenis.start();
    initScrollAnimations();
  }, '-=0.6');
