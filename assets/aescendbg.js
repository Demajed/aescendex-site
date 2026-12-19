/* 🔱 Aescend rank background for the dashboard (7,500+ XP). Real 3D (three.js): an astronaut on the neon grid,
   the camera glides in from far away and spirals twice around them, then they launch into space past glowing
   pink, cyan and gold nebulae and shimmering planets. The intro plays after sign-in; tap or press a key to skip.
   Preview: /dashboard/?bg=aescend&intro — add &take=1, 2 or 3 for the traffic intro demos (Street Level, Chase Cam, Sky Dive), or &take=4, 5 or 6 for Chase Cam in a city (Neon Metropolis, Chrome Skyline, Midnight Rain). */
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
  uniforms: { lift: { value: 0 }, hz: { value: new THREE.Vector3(.85, .16, .55) }, md: { value: new THREE.Vector3(.10, .03, .24) }, tp: { value: new THREE.Vector3(.01, 0, .04) } },
  vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec3 p; uniform float lift; uniform vec3 hz, md, tp;
    void main(){ float h = p.y;
      vec3 horizon = mix(hz, vec3(.18,.05,.35), lift);
      vec3 mid = mix(md, vec3(.10,.03,.24), lift), top = mix(tp, vec3(.01,.0,.04), lift);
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


/* ---------- traffic for the demo takes: neon cars, motorcycles, planes and spaceships with light trails ---------- */
const trailTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 16; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.75, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 16);
  const v = g.createLinearGradient(0, 0, 0, 16); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = v; g.fillRect(0, 0, 256, 16); return new THREE.CanvasTexture(c); })();
const trail = (grp, col, len, w, y, z = 0, op = 1) => { const m = new THREE.MeshBasicMaterial({ map: trailTex, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const rx of [0, Math.PI / 2]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(len, w), m); q.position.set(-len / 2, y, z); q.rotation.x = rx; grp.add(q); } };
const glowAt = (grp, col, size, x, y, z) => { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); g.scale.setScalar(size); g.position.set(x, y, z); grp.add(g); return g; };
const vBody = new THREE.MeshStandardMaterial({ color: 0x15101f, metalness: .85, roughness: .22 });
const vGlass = new THREE.MeshStandardMaterial({ color: 0x241a40, metalness: .9, roughness: .08, emissive: 0x1c0b34 });
const vTire = new THREE.MeshStandardMaterial({ color: 0x0a0a0f, roughness: .8 });
const vHull = new THREE.MeshStandardMaterial({ color: 0xd9dce6, metalness: .7, roughness: .3 });
const basic = col => new THREE.MeshBasicMaterial({ color: col });
const MAKE = {
  car(col) { const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.1, .42, .98), vBody); b.position.y = .4; g.add(b);
    const c = new THREE.Mesh(new THREE.BoxGeometry(1.0, .32, .84), vGlass); c.position.set(-.15, .76, 0); g.add(c);
    const st = new THREE.Mesh(new THREE.BoxGeometry(2.14, .05, 1.0), basic(col)); st.position.y = .3; g.add(st);
    for (const z of [-.33, .33]) { const h = new THREE.Mesh(new THREE.BoxGeometry(.04, .08, .22), basic(0xffffff)); h.position.set(1.06, .45, z); g.add(h);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(.04, .07, .26), basic(0xFF2D7A)); tl.position.set(-1.06, .48, z); g.add(tl); }
    for (const x of [-.68, .68]) for (const z of [-.47, .47]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .14, 16), vTire); w.rotation.x = Math.PI / 2; w.position.set(x, .2, z); g.add(w); }
    const ug = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.8), new THREE.MeshBasicMaterial({ map: glowTex, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); ug.rotation.x = -Math.PI / 2; ug.position.y = .03; g.add(ug);
    glowAt(g, 0xffffff, 1.4, 1.2, .45, 0);
    trail(g, col, 16, .5, .42); return g; },
  bike(col) { const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.25, .24, .18), vBody); b.position.y = .55; b.rotation.z = .06; g.add(b);
    const st = new THREE.Mesh(new THREE.BoxGeometry(1.27, .04, .2), basic(col)); st.position.y = .47; g.add(st);
    for (const x of [-.56, .56]) { const w = new THREE.Mesh(new THREE.TorusGeometry(.28, .07, 10, 24), vTire); w.position.set(x, .32, 0); g.add(w);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.2, .015, 6, 24), basic(col)); rim.position.set(x, .32, 0); g.add(rim); }
    const rider = new THREE.Mesh(new THREE.CapsuleGeometry(.14, .34, 6, 12), vBody); rider.position.set(-.08, .9, 0); rider.rotation.z = -1.0; g.add(rider);
    const hel = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 12), vGlass); hel.position.set(.2, 1.08, 0); g.add(hel);
    glowAt(g, 0xffffff, 1.1, .7, .62, 0);
    trail(g, col, 22, .35, .58); return g; },
  plane(col) { const g = new THREE.Group();
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(.42, 6, 8, 16), vHull); f.rotation.z = Math.PI / 2; g.add(f);
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.9, .1, 10), vHull); w.position.x = .3; g.add(w);
    const tf = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, .08), vHull); tf.position.set(-3.1, .7, 0); g.add(tf);
    const ts = new THREE.Mesh(new THREE.BoxGeometry(.8, .06, 3.2), vHull); ts.position.set(-3.1, .1, 0); g.add(ts);
    const stp = new THREE.Mesh(new THREE.BoxGeometry(7, .05, .9), basic(col)); stp.position.y = .02; g.add(stp);
    glowAt(g, 0xff3355, 1.6, .3, 0, -5); glowAt(g, 0x33ff99, 1.6, .3, 0, 5);
    const strobe = glowAt(g, 0xffffff, 2.4, -3.4, 1.4, 0); g.userData.strobe = strobe;
    for (const z of [-2.2, 2.2]) glowAt(g, col, 1.4, -.4, -.35, z);
    trail(g, 0xffffff, 70, .45, 0, -5, .5); trail(g, 0xffffff, 70, .45, 0, 5, .5); trail(g, col, 40, .8, -.3, 0, .8); return g; },
  ship(col) { const g = new THREE.Group();
    const h = new THREE.Mesh(new THREE.ConeGeometry(.9, 4.4, 4), vBody); h.rotation.z = -Math.PI / 2; h.rotation.x = Math.PI / 4; h.scale.set(1, 1, .55); g.add(h);
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.8, .08, 5.2), vBody); w.position.x = -1.2; g.add(w);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(1.82, .04, 5.24), basic(col)); edge.position.set(-1.2, -.05, 0); g.add(edge);
    const ck = new THREE.Mesh(new THREE.SphereGeometry(.38, 16, 12), vGlass); ck.position.set(.4, .32, 0); ck.scale.set(1.6, .7, .8); g.add(ck);
    for (const z of [-.9, .9]) glowAt(g, col, 2.6, -2.4, 0, z);
    for (const z of [-.9, .9]) trail(g, col, 46, .7, 0, z);
    return g; },
};
const COLS = [0xFF45B5, 0x00E5FF, 0xF3C969, 0xA78BFA];
const movers = [];
// type, colour, axis ('x' or 'z'), dir (±1), speed, lane, height, time it crosses the centre line, wrap (ambient traffic)
const addMover = (type, col, axis, dir, speed, lane, y, tp, wrap = 0) => {
  const obj = MAKE[type](col); obj.rotation.y = axis === 'x' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? -Math.PI / 2 : Math.PI / 2);
  scene.add(obj); movers.push({ obj, axis, dir, speed, lane, y, tp, wrap, type, ph: Math.random() * 6 }); };
const moveAll = (tm, el) => { for (const m of movers) {
  let d = m.dir * m.speed * (tm - m.tp); if (m.wrap) d = ((d + m.wrap) % (2 * m.wrap) + 2 * m.wrap) % (2 * m.wrap) - m.wrap;
  if (m.axis === 'x') m.obj.position.set(d, m.y, m.lane); else m.obj.position.set(m.lane, m.y, d);
  if (m.type === 'ship') { m.obj.position.y += Math.sin(el * 2 + m.ph) * .4; m.obj.rotation.x = Math.sin(el * 1.3 + m.ph) * .25; }
  if (m.type === 'plane') { m.obj.rotation.x = .12; m.obj.userData.strobe.material.opacity = (el * 1.5 + m.ph) % 1 < .12 ? 1 : 0; }
  if (m.type === 'bike') m.obj.rotation.x = Math.sin(el * 3 + m.ph) * .08 * m.dir; } };
const ambient = () => {   // background traffic on far lanes and high in the sky
  [[16, 1], [-16, -1], [24, -1], [-24, 1], [34, 1], [-34, -1]].forEach(([lane, dir], i) => {
    for (let k = 0; k < 3; k++) addMover(k === 1 ? 'bike' : 'car', COLS[(i + k) % 4], i % 2 ? 'z' : 'x', dir, k === 1 ? 46 : 30, lane, 0, k * 3.7 + i, 150); });
  for (let i = 0; i < 4; i++) addMover('plane', COLS[i], i % 2 ? 'z' : 'x', i < 2 ? 1 : -1, 55, -60 + i * 40, 70 + i * 9, i * 4, 320);
  for (let i = 0; i < 5; i++) addMover('ship', COLS[(i + 1) % 4], i % 2 ? 'x' : 'z', i % 3 ? 1 : -1, 85, -50 + i * 25, 34 + i * 4, i * 2.3, 280);
};
// speed lines that flash around the edges during the whip orbit
const lines = document.createElement('div'); lines.setAttribute('aria-hidden', 'true');
lines.style.cssText = 'position:fixed;inset:-25%;pointer-events:none;z-index:58;opacity:0;mix-blend-mode:screen;background:repeating-conic-gradient(from 0deg,rgba(255,255,255,0) 0deg 3.4deg,rgba(255,255,255,.55) 3.4deg 3.8deg,rgba(255,120,210,0) 3.8deg 7deg,rgba(0,229,255,.45) 7deg 7.3deg);-webkit-mask:radial-gradient(circle,transparent 30%,#000 62%);mask:radial-gradient(circle,transparent 30%,#000 62%)';
document.body.append(lines);


/* ---------- the city for the skyline takes: towers with lit windows, an elevated highway, skyways, a bridge, rain ---------- */
const STYLES = {
  a: { name: 'Neon Metropolis', fog: [0x3a0f45, .0075], sky: [[.85, .16, .55], [.12, .03, .26], [.01, 0, .04]], metal: .6, rough: .4, bldg: [0x120a1e, 0x0e0c1c, 0x1a0d24], win: ['#ff45b5', '#00e5ff', '#f3c969', '#a78bfa', '#ffd9f2', '#ffffff'], lit: .4, wi: 1.5, neon: 1, space: 1, grid: 1, rain: false },
  b: { name: 'Chrome Skyline', fog: [0xc08a86, .0052], sky: [[1.0, .68, .45], [.62, .38, .55], [.16, .1, .3]], metal: .55, rough: .28, bldg: [0xc9d0de, 0xaab3c6, 0xe2e6ee], win: ['#ffe2a8', '#ffd28a', '#fff3d6', '#bfefff'], lit: .22, wi: .7, bright: 2.2, neon: .35, space: .3, grid: .25, rain: false, sun: true },
  c: { name: 'Midnight Rain', fog: [0x0c131d, .011], sky: [[.14, .18, .27], [.05, .07, .11], [0, .005, .02]], metal: .45, rough: .65, bldg: [0x161a21, 0x1c1f25, 0x111419], win: ['#ffb35c', '#ffe7c2', '#fff8ee', '#8fd9ff', '#ff9a3c'], lit: .48, wi: 1.3, neon: .55, space: .45, grid: .12, rain: true },
};
let ST = null, GRIDK = 1, SPACEK = 1; const tickers = [];
const winTex = (cols, lit, seed) => { const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 512); let sd = seed; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const cw = 8, rh = 32, W = 128 / cw, H = 512 / rh;
  for (let j = 0; j < rh; j++) { const floorOn = r() < .12; for (let i = 0; i < cw; i++) if (floorOn || r() < lit) { g.globalAlpha = .45 + r() * .55; g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(i * W + W * .16, j * H + H * .2, W * .68, H * .58); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
const fcarGeo = (() => { const sh = new THREE.Shape(); sh.moveTo(-1.15, .2); sh.lineTo(1.18, .2); sh.lineTo(1.28, .27); sh.quadraticCurveTo(.75, .34, .22, .6); sh.lineTo(-.5, .63); sh.quadraticCurveTo(-1.02, .57, -1.15, .43); sh.lineTo(-1.15, .2);
  const g = new THREE.ExtrudeGeometry(sh, { depth: .86, bevelEnabled: true, bevelThickness: .08, bevelSize: .07, bevelSegments: 3, curveSegments: 12 }); g.translate(0, 0, -.43); return g; })();
MAKE.fcar = col => { const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: ST && ST.sun ? 0xd8dce6 : 0x17121f, metalness: .9, roughness: .18, clearcoat: 1, clearcoatRoughness: .05 });
  g.add(new THREE.Mesh(fcarGeo, paint));
  const can = new THREE.Mesh(new THREE.SphereGeometry(.5, 24, 14), vGlass); can.position.set(-.08, .56, 0); can.scale.set(1.25, .22, .62); g.add(can);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(.04, .045, 1.0), basic(0xffffff)); fr.position.set(1.33, .27, 0); g.add(fr);
  const rr = new THREE.Mesh(new THREE.BoxGeometry(.04, .06, 1.02), basic(0xFF2D7A)); rr.position.set(-1.22, .42, 0); g.add(rr);
  for (const z of [-.53, .53]) { const sd = new THREE.Mesh(new THREE.BoxGeometry(2.3, .03, .02), basic(col)); sd.position.set(0, .23, z); g.add(sd); }
  const ug = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.8), new THREE.MeshBasicMaterial({ map: glowTex, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); ug.rotation.x = -Math.PI / 2; ug.position.y = -.12; g.add(ug);
  for (const x of [-.7, .7]) glowAt(g, col, .8, x, .1, 0);
  glowAt(g, 0xffffff, 1.6, 1.45, .28, 0); trail(g, col, 18, .55, .35); g.position.y = .25; const w = new THREE.Group(); w.add(g); return w; };
MAKE.fbike = col => { const g = new THREE.Group();
  const fair = new THREE.Mesh(new THREE.SphereGeometry(.5, 24, 14), new THREE.MeshPhysicalMaterial({ color: 0x15101f, metalness: .9, roughness: .2, clearcoat: 1 })); fair.scale.set(1.5, .42, .32); fair.position.y = .62; g.add(fair);
  for (const x of [-.62, .62]) { const w = new THREE.Mesh(new THREE.TorusGeometry(.32, .06, 10, 32), basic(col)); w.position.set(x, .34, 0); g.add(w); glowAt(g, col, 1.2, x, .34, 0); }
  const rider = new THREE.Mesh(new THREE.CapsuleGeometry(.14, .34, 6, 12), vBody); rider.position.set(-.12, .95, 0); rider.rotation.z = -1.1; g.add(rider);
  const hel = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 12), vGlass); hel.position.set(.18, 1.1, 0); g.add(hel);
  glowAt(g, 0xffffff, 1.2, .8, .62, 0); trail(g, col, 24, .4, .55); return g; };
const buildCity = key => {
  const st = ST = STYLES[key]; GRIDK = st.grid; SPACEK = st.space;
  scene.fog = new THREE.FogExp2(st.fog[0], st.fog[1]);
  sky.material.uniforms.hz.value.set(...st.sky[0]); sky.material.uniforms.md.value.set(...st.sky[1]); sky.material.uniforms.tp.value.set(...st.sky[2]);
  let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const GY = -40;   // street level far below the deck
  // the grid becomes the streets far below
  floor.position.y = GY; floor.scale.set(8, 8, 1); gridGlow.position.y = GY + .02; gridGlow.scale.set(8, 8, 1); glowGridTex.repeat.set(1280, 1280);
  scene.remove(grid); const big = new THREE.GridHelper(3200, 1280, 0xff8fd6, 0xFF45B5); big.material.transparent = true; big.material.blending = THREE.AdditiveBlending; big.position.y = GY + .01; scene.add(big); grid.material = big.material;
  floorGlow.scale.setScalar(.48); floorGlow.position.y = .015;
  // towers: three height classes, each with its own window texture scale
  const CLS = [[30, 70], [70, 130], [130, 210]];
  const mats = CLS.map(([lo, hi], i) => { const t = winTex(st.win, st.lit, 11 + i * 7); t.repeat.set(1, ((lo + hi) / 2) / 102);
    const side = new THREE.MeshStandardMaterial({ color: st.bldg[i], metalness: st.metal, roughness: st.rough, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: st.wi });
    const roof = new THREE.MeshStandardMaterial({ color: st.bldg[i], metalness: .3, roughness: .8 });
    return [side, side, roof, roof, side, side]; });
  const spots = [[], [], []], tall = [];
  const clear = (x, z, w) => Math.abs(z - 8.2) < 15 + w / 2 || x * x + z * z < 32 * 32 || Math.abs(x - 40) < 8 + w / 2 || Math.abs(x + 90) < 8 + w / 2 || Math.abs(z + 170) < 10 + w / 2;
  for (let gx = -340; gx <= 340; gx += 21) for (let gz = -340; gz <= 340; gz += 21) {
    const w = 8 + r() * 8, d = 8 + r() * 8, x = gx + (r() - .5) * 4, z = gz + (r() - .5) * 4; if (clear(x, z, Math.max(w, d))) continue;
    const near = Math.max(0, 1 - Math.min(Math.abs(z - 8.2), Math.hypot(x, z)) / 160);
    const h = 30 + Math.pow(r(), 1.6) * 120 + near * 70 * r(); const c = h < 70 ? 0 : h < 130 ? 1 : 2;
    spots[c].push([x, z, w, h, d]); if (h > 150) tall.push([x, GY + h, z]); }
  const m4 = new THREE.Matrix4(), box = new THREE.BoxGeometry(1, 1, 1);
  spots.forEach((list, c) => { const im = new THREE.InstancedMesh(box, mats[c], list.length);
    list.forEach(([x, z, w, h, d], i) => im.setMatrixAt(i, m4.compose(V(x, GY + h / 2, z), new THREE.Quaternion(), V(w, h, d)))); scene.add(im); });
  // rooftop beacons and antenna lights
  const beac = tall.map(([x, y, z], i) => { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff2a3a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); g.position.set(x, y + 1.5, z); g.scale.setScalar(5); scene.add(g); return { g, ph: i * .37 }; });
  tickers.push(el => beac.forEach(b => { b.g.material.opacity = (el * .9 + b.ph) % 1 < .18 ? 1 : .08; }));
  // neon signs on the towers facing the highway canyon
  const NEON = [0xFF45B5, 0x00E5FF, 0xF3C969, 0xA78BFA];
  spots.flat().forEach(([x, z, w, h, d], i) => { if (Math.abs(z - 8.2) > 50 || Math.abs(x) > 240 || r() > .55 * st.neon) return;
    const face = z > 8.2 ? z - d / 2 - .15 : z + d / 2 + .15, col = NEON[i % 4];
    if (r() < .6) { const len = 8 + r() * Math.min(28, h * .5); const sg = new THREE.Mesh(new THREE.BoxGeometry(.7, len, .25), basic(col)); sg.position.set(x + (r() - .5) * w * .6, -20 + r() * 40, face); scene.add(sg);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false })); gl.scale.set(5, len * 1.3, 1); gl.position.copy(sg.position); scene.add(gl); }
    else { const bw = Math.min(w * .8, 10), bh = 3 + r() * 3; const c2 = document.createElement('canvas'); c2.width = 256; c2.height = 96; const g2 = c2.getContext('2d');
      const gr = g2.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, '#' + col.toString(16).padStart(6, '0')); gr.addColorStop(1, '#' + NEON[(i + 1) % 4].toString(16).padStart(6, '0')); g2.fillStyle = gr; g2.fillRect(0, 0, 256, 96);
      g2.fillStyle = 'rgba(0,0,0,.55)'; for (let k = 0; k < 5; k++) g2.fillRect(18 + k * 46, 22, 30 + r() * 10, 52);
      const tx = new THREE.CanvasTexture(c2); tx.colorSpace = THREE.SRGBColorSpace;
      const bb = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide })); bb.position.set(x, -10 + r() * 50, face); scene.add(bb); } });
  // the elevated highway the camera races along, with pillars down to the street
  const asphalt = new THREE.MeshStandardMaterial({ color: st.sun ? 0x1e2026 : 0x07060b, metalness: .05, roughness: .9, envMapIntensity: .2 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1400, .6, 8.4), asphalt); deck.position.set(0, -.3, 8.2); scene.add(deck);
  for (const z of [4.05, 12.35]) { const e = new THREE.Mesh(new THREE.BoxGeometry(1400, .05, .05), basic(z < 8 ? 0x00E5FF : 0xFF45B5)); e.position.set(0, .5, z); scene.add(e);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1400, .5, .08), new THREE.MeshStandardMaterial({ color: 0x8890a0, metalness: .9, roughness: .3, transparent: true, opacity: .5 })); rail.position.set(0, .25, z); scene.add(rail); }
  for (const z of [5.9, 7.3, 8.7, 10.1]) for (let x = -700; x < 700; x += 9) { const ln = new THREE.Mesh(new THREE.BoxGeometry(4, .02, .1), basic(0x9aa0b4)); ln.position.set(x, .01, z); scene.add(ln); }
  const pillarM = new THREE.MeshStandardMaterial({ color: st.sun ? 0x9aa0ad : 0x1b1726, metalness: .7, roughness: .35 });
  for (let x = -700; x < 700; x += 36) { if (Math.abs(x) < 10) continue; const pl = new THREE.Mesh(new THREE.BoxGeometry(2.4, 39.4, 3.2), pillarM); pl.position.set(x, GY / 2 - .3, 8.2); scene.add(pl); }
  // the astronaut's launch platform: a floating disc on a column, joined to the highway
  const platM = new THREE.MeshPhysicalMaterial({ color: st.sun ? 0xe8ebf2 : 0x1a1426, metalness: .85, roughness: .22, clearcoat: 1 });
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.0, 1.2, 64), platM); plat.position.y = -.6; scene.add(plat);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.4, .06, 8, 96), basic(0x00E5FF)); rim.rotation.x = Math.PI / 2; scene.add(rim);
  const rim2 = new THREE.Mesh(new THREE.TorusGeometry(2.2, .035, 8, 80), basic(0xFF45B5)); rim2.rotation.x = Math.PI / 2; rim2.position.y = .01; scene.add(rim2);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 39, 24), pillarM); col.position.y = GY / 2 - 1.2; scene.add(col);
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.2, .5, 1.4), asphalt); ramp.position.set(0, -.25, 3.8); scene.add(ramp);
  tickers.push(el => { rim.material.color.setHSL((.52 + Math.sin(el * .8) * .1) % 1, 1, .55); });
  // skyways crossing over the highway, and a suspension bridge across the far river of traffic
  const skyway = (x, y) => { const d = new THREE.Mesh(new THREE.BoxGeometry(7, .5, 900), asphalt); d.position.set(x, y - .25, 0); scene.add(d);
    for (const dx of [-3.5, 3.5]) { const e = new THREE.Mesh(new THREE.BoxGeometry(.12, .12, 900), basic(dx < 0 ? 0xF3C969 : 0x00E5FF)); e.position.set(x + dx, y + .1, 0); scene.add(e); }
    for (let z = -440; z < 440; z += 40) { if (Math.abs(z - 8.2) < 14) continue; const pl = new THREE.Mesh(new THREE.BoxGeometry(2, y - GY, 2), pillarM); pl.position.set(x, (y + GY) / 2, z); scene.add(pl); } };
  skyway(40, 14); skyway(-90, 26);
  { const by = -18, bz = -170; const d = new THREE.Mesh(new THREE.BoxGeometry(700, .8, 10), asphalt); d.position.set(0, by, bz); scene.add(d);
    const cableM = new THREE.LineBasicMaterial({ color: st.sun ? 0xffe2b0 : 0xFF45B5, transparent: true, opacity: .8 });
    for (const tx of [-90, 90]) { for (const dz of [-4.5, 4.5]) { const tw = new THREE.Mesh(new THREE.BoxGeometry(2.4, 110, 2.4), pillarM); tw.position.set(tx, by + 55 - 20, bz + dz); scene.add(tw);
        const lt = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff2a3a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); lt.scale.setScalar(4); lt.position.set(tx, by + 92, bz + dz); scene.add(lt); }
      for (const dz of [-4.5, 4.5]) { const pts = []; for (let k = 0; k <= 40; k++) { const u = k / 40, x = lerp(tx - 120 * Math.sign(tx) * 0 - 90 * Math.sign(tx) * 0, 0, 0); } }
    }
    for (const dz of [-4.5, 4.5]) { const pts = []; for (let k = 0; k <= 80; k++) { const x = -270 + k * 540 / 80, u = (Math.abs(x) - 90) / 180; const y = Math.abs(x) < 90 ? by + 90 - (1 - (x / 90) ** 2) * 70 : by + 90 - (Math.abs(x) - 90) * .4; pts.push(V(x, y, bz + dz)); }
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableM));
      for (let x = -260; x <= 260; x += 12) { const y = Math.abs(x) < 90 ? by + 90 - (1 - (x / 90) ** 2) * 70 : by + 90 - (Math.abs(x) - 90) * .4; scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(x, by, bz + dz), V(x, y, bz + dz)]), cableM)); } }
    for (let k = 0; k < 8; k++) addMover('fcar', COLS[k % 4], 'x', k % 2 ? 1 : -1, 34, bz + (k % 2 ? 2.5 : -2.5), by + .4, k * 2.1, 340); }
  // the sun for the dusk style
  if (st.bright) scene.add(new THREE.HemisphereLight(0xffe6d0, 0x6a5070, st.bright));
  if (st.sun) { const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sun.position.set(380, 40, -600); sun.scale.setScalar(260); scene.add(sun);
    const warm = new THREE.DirectionalLight(0xffc89a, 1.6); warm.position.set(300, 120, -400); scene.add(warm); }
  // rain for the midnight style
  if (st.rain) { const n = 2600, pos = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * 60, y = Math.random() * 40, z = (Math.random() - .5) * 60; pos.set([x, y, z, x - .15, y - 1.1, z], i * 6); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const rm = new THREE.LineBasicMaterial({ color: 0xbfd8ff, transparent: true, opacity: .35, depthWrite: false });
    const rain = new THREE.Group(); const a = new THREE.LineSegments(rg, rm), b = new THREE.LineSegments(rg, rm); b.position.y = 40; rain.add(a, b); scene.add(rain);
    tickers.push((el, cp) => { rain.position.set(cp.x, cp.y - 20 - ((el * 38) % 40), cp.z); }); }
};
const cityAmbient = () => {   // the rest of the city's traffic: streets far below, skyways, flying lanes over the canyon, jets up high
  for (let i = 0; i < 10; i++) { const lane = [-40, -62, 40, 62, 84, -84][i % 6]; addMover(i % 3 === 1 ? 'fbike' : 'fcar', COLS[i % 4], i % 2 ? 'z' : 'x', i % 4 < 2 ? 1 : -1, 30 + (i % 3) * 8, lane, -40, i * 2.9, 330); }
  for (let i = 0; i < 6; i++) addMover('fcar', COLS[(i + 1) % 4], 'z', i % 2 ? 1 : -1, 32, (i < 3 ? 40 : -90) + (i % 2 ? 1.6 : -1.6), i < 3 ? 14 : 26, i * 3.3, 440);
  for (let i = 0; i < 9; i++) addMover('ship', COLS[i % 4], 'x', i % 2 ? 1 : -1, 60 + (i % 3) * 15, -2 + (i % 5) * 4.5, 22 + (i % 4) * 11, i * 3.1, 420);
  for (let i = 0; i < 5; i++) addMover('ship', COLS[(i + 2) % 4], 'z', i % 2 ? 1 : -1, 70, i < 3 ? 40 : -90, 40 + i * 9, i * 4, 420);
  for (let i = 0; i < 4; i++) addMover('plane', COLS[i], i % 2 ? 'z' : 'x', i < 2 ? 1 : -1, 60, -80 + i * 55, 170 + i * 18, i * 5, 500);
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


// Shared ending for the traffic demos: swoop in, two very fast sharp laps around the astronaut, crash zoom on the visor, blast off.
const finish = (t, pre, c) => {
  const { A, B, L, blend = .55 } = c;
  if (c.A0 == null) { const q = pre(A - blend).p; const a = ((Math.atan2(q.x, q.z) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); c.A0 = a + (a >= Math.PI ? Math.PI * 2 : Math.PI * 4); }
  const y = launchY(t, L);
  const orb = u => { const e = u * .7 + sm(0, 1, u) * .3, ang = lerp(c.A0, 0, e), r = lerp(3.6, 2.2, u);
    return { p: orbit(ang, r, lerp(.9, 1.5, u) + Math.sin(u * Math.PI * 4) * .25), tgt: V(0, lerp(1.0, 1.5, u), 0), fov: 46 + Math.sin(u * Math.PI) * 12, roll: Math.sin(u * Math.PI * 4) * .3, speed: Math.pow(Math.sin(u * Math.PI), .4) }; };
  let s;
  if (t < A - blend) s = pre(t);
  else if (t < A) { const w = eIn(A - blend, A, t), a = pre(t), b = orb(0);
    s = { p: a.p.clone().lerp(b.p, w), tgt: a.tgt.clone().lerp(b.tgt, w), fov: lerp(a.fov, b.fov, w), roll: lerp(a.roll || 0, 0, w), speed: w * .8 }; }
  else if (t < B) s = orb((t - A) / (B - A));
  else { const z = sm(B, L - .15, t), e = orb(1);
    s = { p: e.p.clone().lerp(V(0, 1.66, .95), z), tgt: V(0, lerp(1.5, 1.62, z), 0), fov: lerp(e.fov, 26, z), roll: 0, speed: (1 - z) * .5, shake: .03 * z }; }
  if (t >= L) { const w = sm(L, L + .45, t); s.p = V(0, 1.66, .95).lerp(V(0, 2.6, 7.5), w); s.tgt = V(0, lerp(1.6, 1.4 + y * .7, sm(L, L + 3, t)), 0); s.fov = lerp(26, 78, w); s.speed = (1 - w) * .6; }
  return Object.assign(s, { y, pose: sm(L - 1.4, L, t), crouch: sm(L - 1.2, L - .1, t) * (1 - sm(L, L + .3, t)), jet: sm(L - .25, L + .1, t),
    flash: Math.max(1 - Math.abs(t - L) * 6, 0, (1 - Math.abs(t - A) * 9) * .35), cine: true, lift: sm(L, L + 4, t) });
};
const Tk = { A: 6.0, B: 8.4, L: 9.6 };
// Each take returns the camera, astronaut state and effects for time t (seconds).
const TAKES = {

  ...Object.fromEntries([['4', 'a'], ['5', 'b'], ['6', 'c']].map(([id, key]) => [id, { name: id + ' · Chase Cam City · ' + STYLES[key].name, title: 10.6, city: key,
    note: 'Chase Cam inside a living city: futuristic cars and bikes on an elevated highway, skyways and a bridge, towers and air traffic all around, the astronaut on a launch platform',
    heroes() { const cx = t => -64 + 13 * t, tp = (tc, v) => tc - cx(tc) / v;
      [[.5, 6.6], [1.0, 5.2], [1.5, 6.6], [2.0, 5.2], [1.25, 8.0]].forEach(([tc, z], i) => addMover('fcar', COLS[i % 4], 'x', 1, 26, z, 0, tp(tc, 26)));
      [[2.3, 9.4], [2.65, 8.0], [3.0, 9.4], [3.3, 6.6]].forEach(([tc, z], i) => addMover('fbike', COLS[(i + 1) % 4], 'x', 1, 44, z, 0, tp(tc, 44)));
      [[.8, 6.6, -1], [1.7, 5.2, -1], [2.6, 6.6, -1]].forEach(([tp0, z], i) => addMover('fcar', COLS[(i + 2) % 4], 'x', -1, 30, z - 0.0 + 0, 0, 3 + i));
      [[3.9, -2, 30], [4.4, 6, 36]].forEach(([tc, z, y], i) => addMover('plane', COLS[i + 1], 'x', 1, 72, z, y, tp(tc, 72)));
      [[4.15, 2, 22], [4.5, 9, 25], [4.8, 0, 20], [5.05, 6, 27]].forEach(([tc, z, y], i) => addMover('ship', COLS[i % 4], 'x', 1, 105, z, y, tp(tc, 105)));
    }, c: { ...Tk, blend: .7 }, run(t) { return finish(t, t => { const x = -64 + 13 * Math.min(t, 5), up = sm(3.4, 4.8, t);
      return { p: V(x, lerp(.8, 17, up), 10.5), tgt: V(x + lerp(20, 30, up), lerp(.8, 27, up), lerp(8, 2, up)), fov: lerp(50, 62, up), roll: Math.sin(t * 2.6) * .035 * (1 - up) - up * .08 }; }, this.c); } }])),

  1: { name: '1 · Street Level', title: 10.6, note: 'low camera on the grid: cars then motorcycles blast past inches away, tilt up as planes and spaceships roar overhead, whip down into the orbit', heroes() {
    [[.4, 5, -1], [.75, 6.6, 1], [1.1, 5, -1], [1.45, 6.6, 1], [1.8, 5, -1]].forEach(([tp, z, d], i) => addMover('car', COLS[i % 4], 'x', d, 42, z, 0, tp));
    [[2.15, 4, 1], [2.45, 7.6, -1], [2.75, 4, 1], [3.05, 7.6, -1]].forEach(([tp, z, d], i) => addMover('bike', COLS[(i + 1) % 4], 'x', d, 64, z, 0, tp));
    [[3.9, -8, 28], [4.35, -18, 34], [4.8, -4, 24]].forEach(([tp, z, y], i) => addMover('plane', COLS[i], 'x', 1, 62, z, y, tp));
    [[4.1, 1, 13], [4.55, -3, 17], [4.95, 3, 11], [5.25, -1, 15]].forEach(([tp, z, y], i) => addMover('ship', COLS[(i + 2) % 4], 'x', -1, 95, z, y, tp));
  }, c: { ...Tk }, run(t) { return finish(t, t => { const up = sm(3.3, 4.3, t);
      return { p: V(3.2, .55, 9.5), tgt: V(lerp(0, -3, up), lerp(.9, 19, up), lerp(0, -12, up)), fov: lerp(44, 64, up), roll: Math.sin(t * 9) * .01 }; }, this.c); } },
  2: { name: '2 · Chase Cam', title: 10.6, note: 'the camera races along the grid as cars and bikes overtake it, cranes up while planes and spaceships fly over, then dives into the orbit', heroes() {
    const cx = t => -64 + 13 * t, tp = (tc, v) => tc - cx(tc) / v;
    [[.5, 5], [1.0, 3.5], [1.5, 5], [2.0, 3.5]].forEach(([tc, z], i) => addMover('car', COLS[i % 4], 'x', 1, 26, z, 0, tp(tc, 26)));
    [[2.3, 6], [2.65, 4.2], [3.0, 6], [3.3, 4.2]].forEach(([tc, z], i) => addMover('bike', COLS[(i + 1) % 4], 'x', 1, 44, z, 0, tp(tc, 44)));
    [[3.9, -4, 30], [4.4, 3, 36]].forEach(([tc, z, y], i) => addMover('plane', COLS[i + 1], 'x', 1, 72, z, y, tp(tc, 72)));
    [[4.15, 0, 22], [4.5, 6, 25], [4.8, -3, 20], [5.05, 4, 27]].forEach(([tc, z, y], i) => addMover('ship', COLS[i % 4], 'x', 1, 105, z, y, tp(tc, 105)));
  }, c: { ...Tk, blend: .7 }, run(t) { return finish(t, t => { const x = -64 + 13 * Math.min(t, 5), up = sm(3.4, 4.8, t);
      return { p: V(x, lerp(.75, 17, up), 7.5), tgt: V(x + lerp(20, 30, up), lerp(.8, 27, up), lerp(5.5, 0, up)), fov: lerp(50, 60, up), roll: Math.sin(t * 2.6) * .035 * (1 - up) - up * .08 }; }, this.c); } },
  3: { name: '3 · Sky Dive', title: 10.6, note: 'starts high above the city grid with cars and bikes streaking below, tilts up as planes and spaceships blast past the lens, then a barrel-roll dive into the orbit', heroes() {
    [[.3, 'x', 5, 1], [.55, 'z', -5, -1], [.8, 'x', -5, -1], [1.05, 'z', 5, 1], [1.3, 'x', 5, 1]].forEach(([tp, ax, l, d], i) => addMover('car', COLS[i % 4], ax, d, 40, l, 0, tp));
    [[1.55, 'z', 5, -1], [1.8, 'x', -5, 1], [2.05, 'z', -5, 1], [2.3, 'x', 5, -1], [2.55, 'z', 5, -1]].forEach(([tp, ax, l, d], i) => addMover('bike', COLS[(i + 1) % 4], ax, d, 62, l, 0, tp));
    [[3.3, 10, 50], [3.85, 4, 54]].forEach(([tp, z, y], i) => addMover('plane', COLS[i + 2], 'x', 1, 70, z, y, tp));
    [[3.6, 16, 43, -1], [4.0, 12, 46, 1], [4.4, 18, 41, -1], [4.75, 11, 45, 1], [5.05, 15, 44, -1]].forEach(([tp, z, y, d], i) => addMover('ship', COLS[i % 4], 'x', d, 115, z, y, tp));
  }, c: { ...Tk, blend: .75 }, run(t) { const self = this; return finish(t, t => { const up = sm(2.7, 3.6, t);
      return { p: V(lerp(-5, 3, Math.min(t, 5.3) / 5.3), lerp(20, 40, up), lerp(14, 22, up)), tgt: V(0, lerp(0, 40, up), lerp(0, -30, up)), fov: lerp(52, 62, up),
        roll: up * .06 + sm(5.25, 6.0, t) * Math.PI * 2 }; }, self.c); } },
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

const pick = (location.search.match(/[?&]take=(\w+)/) || [])[1], take = TAKES[pick] || TAKES.b, D = take.title + 1.4;   // ?take=1|2|3 previews a demo
if (take.city) { buildCity(take.city); take.heroes(); cityAmbient(); movers.forEach(m => { if (m.type === 'plane') m.obj.scale.setScalar(1.7); if (m.type === 'ship') m.obj.scale.setScalar(1.3); }); }
else if (take.heroes) { take.heroes(); ambient();   // a bigger grid so the edge never shows from up high
  floor.scale.set(6, 6, 1); gridGlow.scale.set(6, 6, 1); glowGridTex.repeat.set(960, 960);
  scene.remove(grid); const big = new THREE.GridHelper(2400, 960, 0xff8fd6, 0xFF45B5); big.material.transparent = true; big.material.blending = THREE.AdditiveBlending; big.position.y = .012; scene.add(big); grid.material = big.material;
  movers.forEach(m => { if (m.type === 'plane') m.obj.scale.setScalar(1.7); if (m.type === 'ship') m.obj.scale.setScalar(1.3); }); }   // intro length (s); the panels slide in at the end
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
  moveAll(skipped ? el + 30 : t, el);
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
    grid.material.opacity = fade * GRIDK; gridGlow.material.opacity = .9 * pulse * fade * GRIDK; floorGlow.material.opacity = (.8 + .2 * Math.sin(el * 3)) * fade; }
  sky.material.uniforms.lift.value = s.lift;
  auroras.forEach((a, i) => { a.material.map.offset.x = el * (.02 + i * .01); });
  const spk = SPACEK + (1 - SPACEK) * s.lift; nebulae.forEach(o => { const k = .5 + .5 * Math.sin(el * .9 + o.ph); o.sp.material.opacity = (.55 + .4 * k) * spk; o.sp.material.rotation = el * .015 + o.ph; o.core.material.opacity = .12 + .25 * k; o.sp.scale.setScalar(o.size * (1 + .04 * k)); });
  planet.visible = ring.visible = spk > .6; shimmer.forEach(o => { o.m.visible = spk > .6; const k = .5 + .5 * Math.sin(el * 1.6 + o.ph); o.halo.material.opacity = (.3 + .45 * k) * spk; o.halo.scale.setScalar(o.d.r * (3.8 + k * 1.2)); o.m.material.emissiveIntensity = .7 + k * .9; o.m.rotation.y = el * .05; });
  sparkles.forEach(o => { const k = Math.max(0, Math.sin(el * o.sp2 + o.ph)); o.sp.material.opacity = k ** 6; });
  let rumble = 0; if (movers.length && !skipped) for (const m of movers) { const d = m.obj.position.distanceTo(s.p); if (d < 9) rumble = Math.max(rumble, (1 - d / 9) ** 2); }
  // shake is for the intro and the lift-off only: it fades out right after take-off so the dashboard stays calm
  const Lt = take.c ? take.c.L : 99, calm = skipped ? 1 : sm(Lt + .9, Lt + 1.8, t), boom = Math.max(0, 1 - Math.abs(t - Lt - .2) / 1.1);
  rumble *= 1 - calm;
  const sh = ((s.shake || 0) + rumble * .12 + (s.speed || 0) * .03 + boom * .05) * (1 - calm);
  cam.position.copy(s.p).add(V(Math.sin(el * 61) * sh, Math.sin(el * 47 + 1) * sh, Math.sin(el * 53 + 2) * sh));
  cam.fov = s.fov + rumble * 6; cam.updateProjectionMatrix(); look.copy(s.tgt); cam.lookAt(look);
  if (s.roll || sh) cam.rotateZ((s.roll || 0) + Math.sin(el * 37) * sh * .4);
  lines.style.opacity = movers.length && intro && !skipped ? Math.min(1, (s.speed || 0) * .75 + rumble * .5) * (1 - calm) : 0;
  if (movers.length) lines.style.transform = `rotate(${(el * 900) % 360}deg)`;
  flashEl.style.opacity = Math.min(1, s.flash) * (intro && !skipped ? 1 : 0);
  tickers.forEach(f => f(el, cam.position));
  renderer.render(scene, cam);
  requestAnimationFrame(loop);
};
loop();
}

}
