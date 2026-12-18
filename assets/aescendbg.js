/* 🔱 Aescend rank background for the dashboard (7,500+ XP). Real 3D (three.js): an astronaut on the neon grid,
   the camera glides in from far away and spirals twice around them, then they launch into space past glowing
   pink, cyan and gold nebulae and shimmering planets. The intro plays after sign-in; tap or press a key to skip.
   Preview: /dashboard/?bg=aescend&intro */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/environments/RoomEnvironment.js';
if (window.AX_RANKBG === 'aescend') {

{
const host = document.createElement('div'); host.className = 'rk-cv'; host.setAttribute('aria-hidden', 'true'); document.body.prepend(host);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x12062a, 0.018);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const cam = new THREE.PerspectiveCamera(40, 1, 0.05, 2000);
const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

/* ---------- sky, stars, aurora, planet ---------- */
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { lift: { value: 0 } },
  vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec3 p; uniform float lift;
    void main(){ float h = p.y;
      vec3 horizon = mix(vec3(.85,.16,.55), vec3(.18,.05,.35), lift);
      vec3 mid = vec3(.10,.03,.24), top = vec3(.01,.0,.04);
      vec3 c = h < 0. ? mix(horizon, vec3(.03,.01,.07), clamp(-h*3.,0.,1.)) : mix(horizon, mix(mid, top, clamp(h*1.4,0.,1.)), clamp(h*4.,0.,1.));
      gl_FragColor = vec4(c,1.); }`
}));
scene.add(sky);

const starGeo = new THREE.BufferGeometry(), N = 2600, sp = new Float32Array(N * 3), sc = new Float32Array(N * 3);
const PAL = [new THREE.Color('#FF45B5'), new THREE.Color('#F3C969'), new THREE.Color('#A78BFA'), new THREE.Color('#00E5FF'), new THREE.Color('#ffffff')];
for (let i = 0; i < N; i++) {
  const r = 300 + Math.random() * 500, th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 1.9 - .9);
  sp[i * 3] = r * Math.sin(ph) * Math.cos(th); sp[i * 3 + 1] = r * Math.cos(ph) + 60; sp[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  const c = PAL[i % 5]; sc[i * 3] = c.r; sc[i * 3 + 1] = c.g; sc[i * 3 + 2] = c.b;
}
starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); starGeo.setAttribute('color', new THREE.BufferAttribute(sc, 3));
scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 1.6, vertexColors: true, fog: false, transparent: true, opacity: .9 })));

const auroraTex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 512, 0); ['#FF45B5', '#F3C969', '#A78BFA', '#00E5FF', '#FF45B5'].forEach((col, i) => gr.addColorStop(i / 4, col));
  g.fillStyle = gr; g.fillRect(0, 0, 512, 64);
  const v = g.createLinearGradient(0, 0, 0, 64); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = v; g.fillRect(0, 0, 512, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
const auroras = [];
for (let i = 0; i < 3; i++) {
  const geo = new THREE.PlaneGeometry(260, 34, 64, 1);
  const pos = geo.attributes.position; for (let j = 0; j < pos.count; j++) pos.setZ(j, Math.sin(pos.getX(j) * .03 + i) * 18);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: auroraTex, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  m.position.set(0, 70 + i * 26, -60 - i * 20); m.rotation.x = -0.35; scene.add(m); auroras.push(m);
}
const planet = new THREE.Mesh(new THREE.SphereGeometry(26, 48, 32), new THREE.MeshStandardMaterial({ color: 0x8b6cf0, emissive: 0x2a1050, roughness: .6, metalness: .1, fog: false }));
planet.position.set(70, 150, -170); scene.add(planet);
const ring = new THREE.Mesh(new THREE.RingGeometry(36, 52, 96), new THREE.MeshBasicMaterial({ color: 0xF3C969, side: THREE.DoubleSide, transparent: true, opacity: .55, fog: false }));
ring.position.copy(planet.position); ring.rotation.set(1.25, .3, .2); scene.add(ring);

/* ---------- nebula: pink, cyan and gold clouds that glow and breathe ---------- */
const nebTex = (cols, seed) => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  let sd = seed; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 140; i++) {          // soft billowing lobes
    const ang = r() * Math.PI * 2, d = Math.pow(r(), .7) * 190, x = 256 + Math.cos(ang) * d, y = 256 + Math.sin(ang) * d * .7;
    const rad = 30 + r() * 110 * (1 - d / 260), col = cols[Math.floor(r() * cols.length)];
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, col + '30'); gr.addColorStop(.5, col + '12'); gr.addColorStop(1, col + '00');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 260; i++) {          // bright knots and dust
    const x = 256 + (r() - .5) * 380, y = 256 + (r() - .5) * 280, rad = 1 + r() * 4;
    g.fillStyle = `rgba(255,255,255,${.15 + r() * .5})`; g.beginPath(); g.arc(x, y, rad * .4, 0, Math.PI * 2); g.fill();
  }
  const fade = g.createRadialGradient(256, 256, 120, 256, 256, 256);   // feather the edges
  fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const NEB = [
  { cols: ['#FF45B5', '#ff7ad1', '#F3C969'], pos: [-160, 160, -420], size: 520, seed: 7 },
  { cols: ['#00E5FF', '#5ad8ff', '#A78BFA'], pos: [140, 220, -460], size: 560, seed: 19 },
  { cols: ['#F3C969', '#FF45B5', '#00E5FF'], pos: [0, 330, -380], size: 640, seed: 31 },
  { cols: ['#FF45B5', '#00E5FF', '#F3C969'], pos: [-320, 260, -120], size: 600, seed: 43 },
  { cols: ['#00E5FF', '#F3C969', '#FF45B5'], pos: [300, 290, 60], size: 560, seed: 57 },
];
const nebulae = NEB.map((d, i) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: nebTex(d.cols, d.seed), transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sp.position.set(...d.pos); sp.scale.setScalar(d.size); scene.add(sp);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex0(), color: new THREE.Color(d.cols[0]), transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  core.position.copy(sp.position); core.scale.setScalar(d.size * .45); scene.add(core);
  return { sp, core, ph: i * 1.3, size: d.size };
});
function glowTex0() { if (glowTex0.t) return glowTex0.t; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return (glowTex0.t = new THREE.CanvasTexture(c)); }

/* ---------- more planets that shimmer: glowing halos and twinkling light ---------- */
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const PLANETS = [
  { pos: [-120, 110, -220], r: 16, col: 0xFF45B5, em: 0x5a0a38, ring: 0x00E5FF },
  { pos: [-40, 210, -260], r: 9, col: 0x00E5FF, em: 0x063848 },
  { pos: [150, 80, -120], r: 11, col: 0xF3C969, em: 0x4a3205, ring: 0xFF45B5 },
  { pos: [-180, 180, -60], r: 20, col: 0x36d1b0, em: 0x063a30 },
  { pos: [40, 260, -140], r: 6, col: 0xffffff, em: 0x404060 },
  { pos: [210, 200, -40], r: 14, col: 0xA78BFA, em: 0x2a1050, ring: 0xF3C969 },
  { pos: [-90, 300, 80], r: 10, col: 0xFF7a59, em: 0x4a1508 },
  { pos: [120, 320, 120], r: 18, col: 0x5b8cff, em: 0x0b1a4a, ring: 0x00E5FF },
];
const shimmer = PLANETS.map((d, i) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(d.r, 40, 28), new THREE.MeshStandardMaterial({ color: d.col, emissive: d.em, emissiveIntensity: 1, roughness: .5, metalness: .2, fog: false }));
  m.position.set(...d.pos); scene.add(m);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: d.col, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.scale.setScalar(d.r * 4.2); halo.position.copy(m.position); scene.add(halo);
  if (d.ring) { const rg = new THREE.Mesh(new THREE.RingGeometry(d.r * 1.4, d.r * 2, 80), new THREE.MeshBasicMaterial({ color: d.ring, side: THREE.DoubleSide, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })); rg.position.copy(m.position); rg.rotation.set(1.1 + i * .2, i * .4, .3); scene.add(rg); }
  return { m, halo, d, ph: i * 1.7 };
});
// twinkling sparkles scattered across the sky
const sparkles = Array.from({ length: 70 }, (_, i) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: PAL[i % 4], transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const r = 250 + Math.random() * 250, th = Math.random() * Math.PI * 2, y = 20 + Math.random() * 320;
  sp.position.set(Math.cos(th) * r, y, Math.sin(th) * r); sp.scale.setScalar(4 + Math.random() * 6); scene.add(sp);
  return { sp, ph: Math.random() * 6, sp2: .8 + Math.random() * 2 };
});

/* ---------- neon grid floor ---------- */
const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x0b0418, roughness: .35, metalness: .6 }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);
const grid = new THREE.GridHelper(400, 160, 0xff8fd6, 0xFF45B5); grid.material.transparent = true; grid.material.opacity = 1; grid.material.blending = THREE.AdditiveBlending; grid.position.y = .012; scene.add(grid);
// glowing grid: a blurred neon line texture laid over the floor so every line blooms
const glowGridTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.strokeStyle = '#FF45B5'; g.shadowColor = '#FF45B5';
  for (const [w, b, a] of [[14, 18, .35], [6, 10, .6], [2, 4, 1]]) { g.lineWidth = w; g.shadowBlur = b; g.globalAlpha = a; g.strokeRect(0, 0, 128, 128); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(160, 160); t.anisotropy = 8; return t; })();
const gridGlow = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ map: glowGridTex, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }));
gridGlow.rotation.x = -Math.PI / 2; gridGlow.position.y = .015; scene.add(gridGlow);
// a pool of light on the floor around the launch pad
const floorGlowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,120,210,.9)'); r.addColorStop(.35, 'rgba(255,69,181,.35)'); r.addColorStop(.7, 'rgba(0,229,255,.12)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ map: floorGlowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.y = .02; scene.add(floorGlow);
const pad = new THREE.Mesh(new THREE.RingGeometry(.7, .82, 64), new THREE.MeshBasicMaterial({ color: 0x00E5FF, side: THREE.DoubleSide }));
pad.rotation.x = -Math.PI / 2; pad.position.y = .02; scene.add(pad);

/* ---------- lights ---------- */
scene.add(new THREE.HemisphereLight(0xc9b8ff, 0x1a0630, .7));
const key = new THREE.DirectionalLight(0xffe2b0, 2.2); key.position.set(3, 6, 4); scene.add(key);
const rimP = new THREE.PointLight(0xFF45B5, 14, 10, 1.6); rimP.position.set(-2, 2.2, -2); scene.add(rimP);
const rimC = new THREE.PointLight(0x00E5FF, 12, 10, 1.6); rimC.position.set(2.2, 1.5, -1.8); scene.add(rimC);

/* ---------- the astronaut: realistic proportions, layered suit, glossy helmet, gold visor ---------- */
const suit = new THREE.MeshStandardMaterial({ color: 0xe9ebf0, roughness: .78, metalness: 0 });
const suit2 = new THREE.MeshStandardMaterial({ color: 0xcfd3dc, roughness: .7 });
const dark = new THREE.MeshStandardMaterial({ color: 0x2a2d36, roughness: .55, metalness: .3 });
const metal = new THREE.MeshStandardMaterial({ color: 0xb8bcc8, roughness: .3, metalness: .9 });
const pinkE = new THREE.MeshStandardMaterial({ color: 0xFF45B5, emissive: 0xFF45B5, emissiveIntensity: 1.6 });
const cyanE = new THREE.MeshStandardMaterial({ color: 0x00E5FF, emissive: 0x00E5FF, emissiveIntensity: 1.6 });
const helmetM = new THREE.MeshPhysicalMaterial({ color: 0xf4f5f8, roughness: .18, clearcoat: 1, clearcoatRoughness: .05 });
const visorM = new THREE.MeshPhysicalMaterial({ color: 0xffc56a, metalness: 1, roughness: .06, clearcoat: 1, iridescence: .8, iridescenceIOR: 1.6 });
const caps = (r, len, m) => { const g = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 8, 20), m); return g; };

const astro = new THREE.Group(); scene.add(astro);
const body = new THREE.Group(); astro.add(body);
// torso + soft suit layers
const torso = caps(.245, .44, suit); torso.position.y = 1.2; torso.scale.set(1, 1, .78); body.add(torso);
const belt = new THREE.Mesh(new THREE.TorusGeometry(.25, .045, 12, 40), suit2); belt.rotation.x = Math.PI / 2; belt.position.y = .97; belt.scale.set(1, .8, 1); body.add(belt);
const chest = new THREE.Mesh(new THREE.BoxGeometry(.34, .2, .08, 2, 2, 1), suit2); chest.position.set(0, 1.28, .2); body.add(chest);
const s1 = new THREE.Mesh(new THREE.BoxGeometry(.26, .025, .02), pinkE); s1.position.set(0, 1.31, .245); body.add(s1);
const s2 = new THREE.Mesh(new THREE.BoxGeometry(.26, .018, .02), cyanE); s2.position.set(0, 1.27, .245); body.add(s2);
const dial = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .03, 20), metal); dial.rotation.x = Math.PI / 2; dial.position.set(.1, 1.22, .25); body.add(dial);
// neck ring + helmet + visor
const collar = new THREE.Mesh(new THREE.TorusGeometry(.15, .04, 14, 40), metal); collar.rotation.x = Math.PI / 2; collar.position.y = 1.5; body.add(collar);
const head = new THREE.Group(); head.position.y = 1.66; body.add(head);
head.add(new THREE.Mesh(new THREE.SphereGeometry(.2, 40, 30), helmetM));
const visor = new THREE.Mesh(new THREE.SphereGeometry(.205, 40, 30, Math.PI * .12, Math.PI * .76, Math.PI * .28, Math.PI * .38), visorM); visor.rotation.y = 0; head.add(visor);
const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .04, 16), cyanE); lamp.rotation.z = Math.PI / 2; lamp.position.set(.19, .07, -.04); head.add(lamp);
// backpack + thrusters
const pack = new THREE.Mesh(new THREE.BoxGeometry(.46, .56, .2, 2, 2, 2), suit2); pack.position.set(0, 1.22, -.27); body.add(pack);
const packTop = new THREE.Mesh(new THREE.BoxGeometry(.4, .05, .18), dark); packTop.position.set(0, 1.52, -.27); body.add(packTop);
const nozzles = [-.13, .13].map(x => { const n = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, .12, 20), metal); n.position.set(x, .9, -.3); body.add(n); return n; });
const flameMat = new THREE.MeshBasicMaterial({ color: 0x9ef3ff, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false });
const flameMat2 = new THREE.MeshBasicMaterial({ color: 0xFF45B5, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false });
const flames = nozzles.map(n => { const f = new THREE.Group(); const a = new THREE.Mesh(new THREE.ConeGeometry(.06, .6, 16, 1, true), flameMat); a.rotation.x = Math.PI; a.position.y = -.3; const b = new THREE.Mesh(new THREE.ConeGeometry(.1, 1.1, 16, 1, true), flameMat2); b.rotation.x = Math.PI; b.position.y = -.55; f.add(a, b); f.position.set(n.position.x, .84, n.position.z); body.add(f); f.scale.setScalar(0); return f; });
const jetLight = new THREE.PointLight(0x00E5FF, 0, 6, 1.5); jetLight.position.set(0, .5, -.3); body.add(jetLight);
// limbs: pivot groups so the pose can bend like a person
const limb = (parent, x, y, upLen, loLen, r, glove) => {
  const sh = new THREE.Group(); sh.position.set(x, y, 0); parent.add(sh);
  const up = caps(r, upLen, suit); up.position.y = -upLen / 2 - r * .3; sh.add(up);
  const j = new THREE.Group(); j.position.y = -upLen - r * .4; sh.add(j);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.02, r * .22, 10, 28), suit2); ring.rotation.x = Math.PI / 2; j.add(ring);
  const lo = caps(r * .92, loLen, suit); lo.position.y = -loLen / 2 - r * .2; j.add(lo);
  const end = new THREE.Mesh(glove ? new THREE.SphereGeometry(r * .95, 20, 14) : new THREE.BoxGeometry(r * 2.3, r * 1.3, r * 3.4), dark);
  end.position.set(0, -loLen - r * .7, glove ? 0 : r * .5); j.add(end);
  return { sh, j };
};
const armL = limb(body, -.36, 1.4, .3, .27, .085, true), armR = limb(body, .36, 1.4, .3, .27, .085, true);
const legL = limb(body, -.13, .93, .38, .36, .11, false), legR = limb(body, .13, .93, .38, .36, .11, false);
astro.traverse(o => { if (o.isMesh) o.castShadow = false; });

// pose: 0 = relaxed stance, 1 = launch (arms back, chin up, legs tucked)
const pose = (p, t, crouch = 0) => {
  const br = Math.sin(t * 2.2) * .012;
  torso.scale.y = 1 + br; body.position.y = -crouch * .12;
  armL.sh.rotation.set(-.05 + p * .5, 0, -.18 - p * .35); armL.j.rotation.x = -.35 - p * .2;
  armR.sh.rotation.set(-.05 + p * .5, 0, .18 + p * .35); armR.j.rotation.x = -.35 - p * .2;
  legL.sh.rotation.set(-crouch * .5 + p * .35, 0, -.03); legL.j.rotation.x = crouch * .9 + p * .6;
  legR.sh.rotation.set(-crouch * .5 + p * .15, 0, .03); legR.j.rotation.x = crouch * .9 + p * .35;
  head.rotation.x = -p * .35 + Math.sin(t * .7) * .03; head.rotation.y = Math.sin(t * .5) * .08 * (1 - p);
  body.rotation.x = p * .12;
};

/* ---------- timeline helpers ---------- */
const sm = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const eIn = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * u; };
const lerp = (a, b, u) => a + (b - a) * u;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const flashEl = document.createElement('div'); flashEl.className = 'rk-flash'; document.body.append(flashEl);
const look = new THREE.Vector3();
const orbit = (ang, r, h) => V(Math.sin(ang) * r, h, Math.cos(ang) * r);
const launchY = (t, L) => t < L ? 0 : 3 * (t - L) ** 2 + 1.5 * (t - L);

// Each take returns the camera, astronaut state and effects for time t (seconds).
const TAKES = {
  b: { name: 'B · Spiral Rise', title: 10.6, note: 'starts far out, sweeps in and spirals twice from the boots up to the helmet, ends up close, then a whip zoom-out as the astronaut blasts off', run(t) {
    // 0–2.6s: glide in from far away; 2.6–8.4s: two spiralling laps that tighten and climb; 8.4–9s: hold close on the helmet; 9.1s: launch
    const L = 9.1, y = launchY(t, L);
    const fly = sm(0, 2.6, t), sp = sm(2.6, 8.4, t);
    const ang = -1.2 + fly * 1.2 + sp * Math.PI * 4;
    const rad = sp > 0 ? lerp(7, 1.5, sp) : lerp(46, 7, fly);
    const hgt = sp > 0 ? lerp(.35, 1.75, sp) : lerp(16, .35, fly);
    let p = orbit(ang, rad, hgt), tgt = V(0, sp > 0 ? lerp(.5, 1.66, sp) : lerp(1.1, .5, fly), 0), fov = sp > 0 ? lerp(34, 30, sp) : lerp(28, 34, fly);
    if (t >= L) { const w = sm(L, L + .45, t); p = p.lerp(V(0, 2.6, 7.5), w); tgt = V(0, lerp(1.6, 1.4 + y * .7, sm(L, L + 3, t)), 0); fov = lerp(30, 78, w); }
    return { p, tgt, fov, y, pose: sm(8.2, L, t), crouch: sm(8.4, L - .1, t) * (1 - sm(L, L + .3, t)), jet: sm(L - .25, L + .1, t),
      flash: Math.max(1 - Math.abs(t - L) * 6, 0), cine: t > 2.6, lift: sm(L, L + 4, t) };
  } },
};

const take = TAKES.b, D = take.title + 1.4;   // intro length (s); the panels slide in at the end
const root = document.documentElement, intro = root.classList.contains('hd-intro');
let t0 = performance.now(), skipped = !intro, done = false;
const tag = document.createElement('div'); tag.className = 'hd-tag'; tag.setAttribute('aria-hidden', 'true');
tag.innerHTML = '<b>Set. Close. Ascend.</b><span>🔱 Aescend</span>';
const reveal = () => { if (done) return; done = true; dispatchEvent(new Event('ax-intro-done')); root.classList.add('hd-in');
  setTimeout(() => { root.classList.remove('hd-intro', 'hd-in'); tag.remove(); }, 1600); };
if (intro) {
  document.body.append(tag);
  setTimeout(() => tag.classList.add('on'), take.title * 1000);
  setTimeout(() => { tag.classList.remove('on'); tag.classList.add('gone'); }, (D - .6) * 1000);
  setTimeout(reveal, D * 1000);
  const skip = () => { if (done) return; skipped = true; tag.remove(); reveal(); };
  addEventListener('pointerdown', skip, { once: true }); addEventListener('keydown', skip, { once: true });
}
let paused = false;
document.addEventListener('visibilitychange', () => { paused = document.hidden; if (!paused) loop(); });
const clock = new THREE.Clock();
const loop = () => {
  if (paused) return;
  const t = skipped ? 99 : (performance.now() - t0) / 1000, el = clock.getElapsedTime();
  const s = take.run(Math.min(t, 16));
  if (t > 12.5) {   // after lift-off: hold in space, slowly panning across the nebula
    const k = sm(12.5, 15, t);
    s.p = V(0, 2.6, 7.5); s.fov = lerp(s.fov, 62, k);
    s.tgt = s.tgt.clone().lerp(V(Math.sin(el * .05) * 60, 110 + Math.sin(el * .07) * 20, -200), k);
    s.y = Math.max(s.y, 400); s.jet = 0; s.flash = 0;
  }
  astro.position.y = s.y;
  pose(s.pose, el, s.crouch);
  const fl = s.jet * (1 + Math.sin(el * 60) * .12);
  flames.forEach(f => f.scale.set(fl, fl * (1 + s.lift * 1.5), fl));
  jetLight.intensity = s.jet * 18;
  pad.material.opacity = 1; pad.material.color.setHSL((el * .1) % 1, 1, .6);
  { const pulse = .85 + .15 * Math.sin(el * 2.4), fade = 1 - s.lift * .85;
    grid.material.opacity = fade; gridGlow.material.opacity = .9 * pulse * fade; floorGlow.material.opacity = (.8 + .2 * Math.sin(el * 3)) * fade; }
  sky.material.uniforms.lift.value = s.lift;
  auroras.forEach((a, i) => { a.material.map.offset.x = el * (.02 + i * .01); });
  nebulae.forEach(o => { const k = .5 + .5 * Math.sin(el * .9 + o.ph); o.sp.material.opacity = .55 + .4 * k; o.sp.material.rotation = el * .015 + o.ph; o.core.material.opacity = .12 + .25 * k; o.sp.scale.setScalar(o.size * (1 + .04 * k)); });
  shimmer.forEach(o => { const k = .5 + .5 * Math.sin(el * 1.6 + o.ph); o.halo.material.opacity = .3 + .45 * k; o.halo.scale.setScalar(o.d.r * (3.8 + k * 1.2)); o.m.material.emissiveIntensity = .7 + k * .9; o.m.rotation.y = el * .05; });
  sparkles.forEach(o => { const k = Math.max(0, Math.sin(el * o.sp2 + o.ph)); o.sp.material.opacity = k ** 6; });
  cam.position.copy(s.p); cam.fov = s.fov; cam.updateProjectionMatrix(); look.copy(s.tgt); cam.lookAt(look);
  flashEl.style.opacity = Math.min(1, s.flash) * (intro && !skipped ? 1 : 0);
  renderer.render(scene, cam);
  requestAnimationFrame(loop);
};
loop();
}

}
