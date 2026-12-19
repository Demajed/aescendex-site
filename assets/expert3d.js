/* 💎 Expert rank background, 3D version ("Crystal Tide at sea"). Real 3D (three.js): a neon sea at night under a striped cyan sun,
   a ridge of crystal mountains, floating crystals, and a fleet of cruise ships whose windows pulse through shifting colours.
   The 10-second intro chases the diamond from behind: it swoops out from behind a liner's stern, races down the lane between
   the ships past their windows, then climbs while the camera settles on the full view of the sun, mountains and water.
   Preview: /dashboard/?bg=expert&intro&take=sea1 (Laser Lane), sea2 (Searchlight Dive) or sea3 (Corkscrew Gauntlet) or sea4 (Windblown). Tap or press a key to skip. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
if (window.AX_RANKBG === 'expert') {
{
const host = document.createElement('div'); host.className = 'rk-cv'; host.setAttribute('aria-hidden', 'true'); document.body.prepend(host);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
host.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x041a28, .0016);
const cam = new THREE.PerspectiveCamera(55, 1, .1, 4000);
const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sm = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const lerp = (a, b, u) => a + (b - a) * u;
const TIME = { value: 0 };
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const glow = (col, size, op = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s; };

/* ---------- sky, stars, sun ---------- */
scene.add(new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
  vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec3 p; void main(){ float h = p.y; vec3 top = vec3(.008,.024,.09), mid = vec3(.024,.165,.24), hz = vec3(.055,.45,.56);
    vec3 c = h < 0. ? vec3(.01,.05,.08) : mix(hz, mix(mid, top, clamp(h*2.2,0.,1.)), clamp(h*5.,0.,1.)); gl_FragColor = vec4(c,1.); }` })));
{ const n = 2200, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const th = Math.random() * Math.PI * 2, ph = Math.random() * 1.3, r = 2600;
    pos.set([Math.cos(th) * Math.cos(ph) * r, Math.sin(ph) * r * .9 + 60, Math.sin(th) * Math.cos(ph) * r], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcffafe, size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: .85 }))); }
const SUN = V(0, 215, -1300);
const sun = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShaderMaterial({ transparent: true, uniforms: { time: TIME },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec2 vUv; uniform float time; void main(){ vec2 p = vUv*2.-1.; float r = length(p); if (r > 1.) discard;
    vec3 c = mix(vec3(.03,.57,.7), vec3(.94,.99,1.), smoothstep(-1.,.9,p.y));
    if (p.y < .15) { float sp = fract(-p.y*5.5 + time*.35); if (sp < .12 + (.15 - p.y)*.32) discard; }
    gl_FragColor = vec4(c*1.25, smoothstep(1.,.97,r)); }` }));
sun.position.copy(SUN); scene.add(sun);
const sunGlow = glow(0x22d3ee, 1100, .55); sunGlow.position.copy(SUN).add(V(0, 0, -10)); scene.add(sunGlow);

/* ---------- the sea: dark water with rolling cyan wave lines and the sun's striped reflection ---------- */
const sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000, 1, 1), new THREE.ShaderMaterial({ uniforms: { time: TIME },
  vertexShader: 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position,1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `varying vec3 wp; uniform float time;
    void main(){ float dist = distance(wp, cameraPosition), fade = exp(-dist*.0018);
      vec3 c = mix(vec3(.02,.13,.2), vec3(.005,.03,.055), clamp(dist/1400.,0.,1.));
      float w = sin(wp.x*.03 + time*1.3)*2. + sin(wp.x*.011 - time*.7)*4.;
      float band = fract((wp.z + w)*.045 + time*.5), line = smoothstep(0.,.03,band)*smoothstep(.09,.03,band);
      c += vec3(.13,.83,.93)*line*(.12 + .5*fade);
      float spread = 20. + max(0., -wp.z - 300.)*.08, refl = exp(-pow(wp.x/spread, 2.)) * smoothstep(400., -400., wp.z);
      float rs = step(.45, fract(wp.z*.025 + time*.9 + sin(wp.x*.08 + time)*.3));
      c += vec3(.35,.9,1.)*refl*rs*.4;
      c = mix(c, vec3(.06,.38,.47), smoothstep(900., 2600., dist)*.6);
      gl_FragColor = vec4(c,1.); }` }));
sea.rotation.x = -Math.PI / 2; scene.add(sea);

/* ---------- crystal mountains ---------- */
const mtnM = new THREE.MeshStandardMaterial({ color: 0x031a26, roughness: .5, metalness: .4, flatShading: true });
const edgeM = new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: .85 });
[[-1400, 1400, -980, 105, 1], [-1500, 1500, -1100, 150, .7]].forEach(([x0, x1, z, hmax, op], row) => {
  for (let x = x0, i = 0; x < x1; x += 82 + (i % 3) * 18, i++) { const h = (Math.sin(i * 2.3 + row) * .5 + .7) * hmax, r = h * .42;
    const geo = new THREE.ConeGeometry(r, h, 4); const m = new THREE.Mesh(geo, mtnM); m.position.set(x + (row ? 40 : 0), h / 2 - 1, z - (i % 2) * 30); m.rotation.y = Math.PI / 4 + i * .3; scene.add(m);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeM); e.position.copy(m.position); e.rotation.copy(m.rotation); scene.add(e); } });

/* ---------- floating rhombuses: glowing outlines, as in the 2D scene ---------- */
const rhombTex = (fill) => { const c = document.createElement('canvas'); c.width = 128; c.height = 192; const g = c.getContext('2d'), w = 64, h = 96;
  const path = () => { g.beginPath(); g.moveTo(64, 96 - 80); g.lineTo(64 + 50, 96); g.lineTo(64, 96 + 80); g.lineTo(64 - 50, 96); g.closePath(); };
  if (fill) { const cg = g.createLinearGradient(14, 16, 114, 176); cg.addColorStop(0, 'rgba(240,253,255,.97)'); cg.addColorStop(.5, 'rgba(103,232,249,.8)'); cg.addColorStop(1, 'rgba(8,145,178,.92)');
    g.shadowColor = '#22d3ee'; g.shadowBlur = 18; path(); g.fillStyle = cg; g.fill(); g.shadowBlur = 0; g.strokeStyle = '#ecfeff'; g.lineWidth = 3; path(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(64, 16); g.lineTo(64, 176); g.moveTo(14, 96); g.lineTo(114, 96); g.moveTo(39, 56); g.lineTo(89, 136); g.moveTo(89, 56); g.lineTo(39, 136); g.stroke(); }
  else { g.shadowColor = '#22d3ee'; g.shadowBlur = 12; g.strokeStyle = '#a5f3fc'; g.lineWidth = 4; path(); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const outlineTex = rhombTex(false), gemTex = rhombTex(true);
const floaters = Array.from({ length: 60 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: outlineTex, transparent: true, opacity: .8, depthWrite: false, fog: false }));
  const s = 6 + Math.random() * 14; sp.scale.set(s * .67, s, 1); sp.position.set((Math.random() - .5) * 1100, Math.random() * 300, -380 - Math.random() * 650); scene.add(sp);
  return { m: sp, v: 4 + Math.random() * 9, vr: (Math.random() - .5) * 1.2 }; });
/* ---------- lights ---------- */
scene.add(new THREE.HemisphereLight(0x8fe9ff, 0x02121c, .55));
const key = new THREE.DirectionalLight(0xbff6ff, .8); key.position.copy(SUN); scene.add(key);

/* ---------- cruise ships with pulsing, colour-shifting windows ---------- */
const winMat = (cols, rows, seed) => new THREE.ShaderMaterial({ uniforms: { time: TIME, cols: { value: cols }, rows: { value: rows }, seed: { value: seed } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec2 vUv; uniform float time, cols, rows, seed;
    vec3 hsl(vec3 c){ vec3 rgb = clamp(abs(mod(c.x*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); return c.z + c.y*(rgb-.5)*(1.-abs(2.*c.z-1.)); }
    void main(){ vec2 g = vUv*vec2(cols, rows), c = floor(g), f = fract(g);
      float win = step(.16,f.x)*step(f.x,.84)*step(.2,f.y)*step(f.y,.8), k = c.x + c.y*7. + seed*13.;
      float hue = fract(seed*.37 + k*.071 + time*.09 + .15*sin(time*.9 + k*.21)), pulse = .5 + .5*sin(time*5.2 - c.x*.45 + c.y*1.3 + seed*2.1);
      vec3 col = hsl(vec3(hue, 1., .42 + .3*pulse)) * (1.1 + pulse*.9), wall = vec3(.035,.05,.09);
      float rim = smoothstep(.0,.06,vUv.y) * smoothstep(1.,.94,vUv.y);
      gl_FragColor = vec4(mix(wall + vec3(.5,.9,1.)*(1.-rim)*.25, col, win), 1.); }` });
const hullM = new THREE.MeshStandardMaterial({ color: 0x0a1020, roughness: .45, metalness: .5 });
const deckTop = new THREE.MeshStandardMaterial({ color: 0x1b2438, roughness: .6, metalness: .3 });
const white = new THREE.MeshBasicMaterial({ color: 0xe6fdff });
const bowGeo = (() => { const s = new THREE.Shape(); s.moveTo(-9, 0); s.lineTo(9, 0); s.lineTo(0, 26); s.lineTo(-9, 0); const g = new THREE.ExtrudeGeometry(s, { depth: 9, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); return g; })();
const ships = [];
function cruise(x0, z0, seed, len = 110) {
  const g = new THREE.Group(); g.position.set(x0, 0, z0);
  const hull = new THREE.Mesh(new THREE.BoxGeometry(18, 9, len), hullM); hull.position.y = 3.5; g.add(hull);
  const bow = new THREE.Mesh(bowGeo, hullM); bow.position.set(0, -1, -len / 2); g.add(bow);
  const port = new THREE.Mesh(new THREE.BoxGeometry(18.1, 1.6, len - 4), [winMat(len / 3, 1, seed), winMat(len / 3, 1, seed + 1), deckTop, deckTop, hullM, hullM]); port.position.y = 3.4; g.add(port);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(18.15, .5, len), white); stripe.position.y = 6.2; g.add(stripe);
  for (let d = 0; d < 4; d++) { const dl = len * (.86 - d * .11), w = 16 - d * 1.6;
    const mats = [winMat(dl / 3.6, 2, seed + d * 3), winMat(dl / 3.6, 2, seed + d * 3 + 1), deckTop, deckTop, winMat(w / 3.6, 2, seed + d), winMat(w / 3.6, 2, seed + d + 2)];
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 5.2, dl), mats); m.position.set(0, 10.6 + d * 5.2, len * .05 + d * 2.5); g.add(m); }
  for (let f = 0; f < 2; f++) { const fn = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 8, 16), hullM); fn.position.set(0, 35, len * .12 - f * 16); g.add(fn);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, 1.6, 16), new THREE.MeshBasicMaterial({ color: f ? 0x00e5ff : 0xff45b5 })); band.position.set(0, 38.4, len * .12 - f * 16); g.add(band); }
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(60, len * 1.25), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: .32, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = .2; g.add(halo);
  const lt = new THREE.PointLight(0xff9de0, 0, 70, 1.6); lt.position.set(0, 14, 0); g.add(lt);
  scene.add(g); ships.push({ g, halo, lt, seed }); return g; }
// the lane the diamond races down, liners on both sides, more of the fleet farther out
[[-27, 210], [27, 140], [-27, 70], [27, 0], [-27, -70], [27, -140], [-27, -210], [27, -280]].forEach(([x, z], i) => cruise(x, z, i * 1.7 + .3));
[[-80, 170], [85, 40], [-90, -110], [80, -230], [-140, 60], [150, -80], [-170, -260], [190, 160], [-230, 230], [240, -30]].forEach(([x, z], i) => cruise(x, z, i * 2.3 + 9, 100 + (i % 3) * 15));

/* ---------- laser beams from the windows: pulsing colours, timed to just miss the diamond ---------- */
const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), UP = V(0, 1, 0);
const beams = [];
const beam = (spec) => { const core = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const halo = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xff45b5, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const flare = glow(0xff45b5, 7, 0); scene.add(core, halo, flare); beams.push({ core, halo, flare, ...spec }); };
const placeBeam = (b, a, z) => { const d = z.clone().sub(a), L = d.length(); for (const m of [b.core, b.halo]) { m.position.copy(a).add(z).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); }
  b.core.scale.set(.16, L, .16); b.halo.scale.set(.75, L, .75); b.flare.position.copy(a); };
/* ---------- the diamond, with its light and a glittering wake ---------- */
const gem = new THREE.Group(); scene.add(gem);
const gemMesh = new THREE.Sprite(new THREE.SpriteMaterial({ map: gemTex, transparent: true, depthWrite: false, fog: false })); gemMesh.scale.set(2.6, 3.9, 1); gem.add(gemMesh);
const gemGlow = glow(0x67e8f9, 12, .8); gem.add(gemGlow);
const gemLight = new THREE.PointLight(0x67e8f9, 60, 60, 1.6); gem.add(gemLight);
const WAKE = 260, wakePos = new Float32Array(WAKE * 3), wakeCol = new Float32Array(WAKE * 3), wakeLife = new Float32Array(WAKE), wakeVel = [];
const wakeGeo = new THREE.BufferGeometry(); wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePos, 3)); wakeGeo.setAttribute('color', new THREE.BufferAttribute(wakeCol, 3));
scene.add(new THREE.Points(wakeGeo, new THREE.PointsMaterial({ size: .9, vertexColors: true, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false })));
const HUES = [new THREE.Color('#ff45b5'), new THREE.Color('#00e5ff'), new THREE.Color('#f3c969'), new THREE.Color('#a78bfa'), new THREE.Color('#5ef2a0'), new THREE.Color('#ffffff')];
let wi = 0;
const emit = p => { for (let k = 0; k < 3; k++) { const i = wi++ % WAKE; wakePos.set([p.x + (Math.random() - .5), p.y + (Math.random() - .5), p.z + (Math.random() - .5)], i * 3);
  const c = HUES[Math.floor(Math.random() * HUES.length)]; wakeCol.set([c.r, c.g, c.b], i * 3); wakeLife[i] = 1; wakeVel[i] = V((Math.random() - .5) * 4, (Math.random() - .3) * 3, 6 + Math.random() * 10); } };

/* ---------- three intros, all chasing the diamond from behind ---------- */
const FINAL_CAM = V(0, 16, -360), FINAL_TGT = V(0, 120, -1300), FINAL_GEM = V(-150, 150, -720);
const take = (location.search.match(/[?&]take=sea(\d)/) || [])[1] || '1';
const rise = t => { const u = sm(6.4, 8.6, t); return V(0, 9, -340).lerp(FINAL_GEM, u).add(V(0, Math.sin(u * Math.PI) * 40, 0)); };
const lane = (t, wob = 7) => { const u = (t - 1.4) / 5, z = 262 - (u * .82 + u * u * .18) * 602; return V(Math.sin(u * Math.PI * 3.2) * wob, 9 + Math.sin(u * Math.PI * 5) * 2.6, z); };
const VAR = {
  // 1 · Laser Lane: out from behind a liner's stern, then weaving down the lane as beams cross it just above and below
  1: { path(t) { if (t < 1.4) { const u = sm(0, 1.4, t); return V(lerp(-62, 0, u), lerp(12, 9, u) + Math.sin(u * Math.PI) * 4, lerp(300, 262, u)); } return t < 6.4 ? lane(t) : rise(t); },
    start: { p: V(22, 7, 340), fov: 50 },
    beams() { for (let i = 0, tc = 1.9; tc < 6.2; tc += .32, i++) { const at = this.path(tc), y = at.y + (i % 2 ? 5.5 : -4.5), z = at.z - 3, sl = (i % 3 - 1) * 4;
        beam({ from: V(-18, y - sl, z), to: V(18, y + sl, z - (i % 2 ? 6 : -6)), on: tc - .28, off: tc + .3, hue: i * .13 }); } } },
  // 2 · Searchlight Dive: from high behind the fleet, the diamond dives down behind the last stern while beams sweep up from the decks
  2: { path(t) { if (t < 1.8) { const u = sm(0, 1.8, t); return V(lerp(0, 2, u), lerp(90, 9, Math.pow(u, 1.3)), lerp(430, 262, u)); } return t < 6.4 ? lane(t, 5) : rise(t); },
    start: { p: V(0, 105, 470), fov: 58 }, chase: [0, 6, 18],
    beams() { for (let i = 0; i < 16; i++) { const side = i % 2 ? 1 : -1, z = 230 - i * 36; beam({ sweep: true, from: V(side * 27, 31, z), side, ph: i * .7, hue: i * .11, on: 0, off: 9 }); }
      for (let i = 0, tc = 2.4; tc < 6.2; tc += .45, i++) { const at = this.path(tc); beam({ from: V(i % 2 ? 18 : -18, 6, at.z - 4), to: V(i % 2 ? -18 : 18, 34, at.z - 10), on: tc - .3, off: tc + .25, hue: i * .17 }); } } },
  // 3 · Corkscrew Gauntlet: low on the water, the diamond spirals through beams that cross the lane in an X
  3: { path(t) { if (t < 1.2) { const u = sm(0, 1.2, t); return V(lerp(40, 0, u), lerp(5, 8, u), lerp(300, 262, u)); }
      if (t < 6.4) { const b = lane(t, 0), a = (t - 1.2) * 4.2; return V(Math.cos(a) * 5, 8 + Math.sin(a) * 4, b.z); } return rise(t); },
    start: { p: V(-6, 2.5, 330), fov: 52 }, chase: [0, 1.8, 11], roll: true,
    beams() { for (let i = 0, tc = 1.8; tc < 6.2; tc += .28, i++) { const at = this.path(tc), off = at.clone().sub(V(0, 8, at.z)).normalize().multiplyScalar(-5.5); const c = V(off.x, 8 + off.y, at.z - 2), k = i % 2 ? 1 : -1;
        beam({ from: V(-18, c.y + k * 9, c.z), to: V(18, c.y - k * 9, c.z - 5), on: tc - .25, off: tc + .25, hue: i * .19 }); } } },
  // 4 · Windblown: the Laser Lane run, but the diamond is carried by the wind: it tumbles, flutters and lurches in gusts, drifting aimlessly toward the sun
  4: { base(t) { if (t < 1.4) { const u = sm(0, 1.4, t); return V(lerp(-62, 0, u), lerp(12, 10, u) + Math.sin(u * Math.PI) * 5, lerp(300, 262, u)); } return t < 6.4 ? lane(t, 3) : rise(t); },
    wind(t) { const g = Math.max(0, Math.sin(t * 1.7 + 1)) ** 6 * 5;   // gusts
      return V(Math.sin(t * 2.3) * 4.5 + Math.sin(t * 5.7 + 1) * 1.6 + g * Math.sin(t * 9), Math.sin(t * 3.1 + 2) * 2.6 + Math.sin(t * 7.3) * 1.1 + g * .6, Math.sin(t * 1.9) * 4); },
    path(t) { const k = t < 6.4 ? 1 : 1 + Math.sin(sm(6.4, 8.6, t) * Math.PI) * 3.2 * (1 - sm(8, 8.6, t)); return this.base(t).add(this.wind(t).multiplyScalar(t >= 8.6 ? 0 : k)); },
    cam(t) { return this.base(t).add(this.wind(t - .35).multiplyScalar(.3)); },
    start: { p: V(22, 7, 340), fov: 50 }, flail: true,
    beams() { for (let i = 0, tc = 1.9; tc < 6.2; tc += .34, i++) { const at = this.path(tc), y = at.y + (i % 2 ? 6 : -5), z = at.z - 3, sl = (i % 3 - 1) * 4;
        beam({ from: V(-18, y - sl, z), to: V(18, y + sl, z - (i % 2 ? 6 : -6)), on: tc - .28, off: tc + .3, hue: i * .13 }); } } },
};
const VR = VAR[take] || VAR[1], path = t => VR.path(t);
VR.beams();
const shot = t => {
  const fovW = cam.aspect < 1 ? 74 : 56, st = VR.start, ch = VR.chase || [0, 3.2, 13];
  const cp = VR.cam ? t2 => VR.cam(t2) : path, g = cp(t), ahead = cp(t + .25), chase = g.clone().add(V(...ch)), tgt = ahead.clone().add(V(0, .6, -20));
  if (t < 1.0) return { p: st.p, tgt: path(t).add(V(0, 2, 0)), fov: st.fov, roll: 0 };
  if (t < 1.7) { const w = sm(1.0, 1.7, t); return { p: st.p.clone().lerp(chase, w), tgt: g.clone().add(V(0, 2, 0)).lerp(tgt, w), fov: lerp(st.fov, 64, w), roll: 0 }; }
  if (t < 6.4) { const r = VR.roll ? Math.atan2(g.y - 8, g.x) * .25 : -(ahead.x - g.x) * .06; return { p: chase, tgt, fov: 64 + Math.sin((t - 1.7) / 4.7 * Math.PI) * 8, roll: r }; }
  const w = sm(6.4, 8.6, t); return { p: chase.lerp(FINAL_CAM, w), tgt: tgt.lerp(FINAL_TGT, w), fov: lerp(64, fovW, w), roll: 0 };
};
const tickBeams = (t, el) => beams.forEach((b, i) => {
  let e = sm(b.on, b.on + .06, t) * (1 - sm(b.off - .08, b.off, t)); if (t >= 8.6) e = 0;
  if (b.sweep) { const a = Math.sin(el * .9 + b.ph) * .55, from = b.from, to = V(from.x - b.side * 60 + Math.sin(el * .7 + b.ph) * 70, 300, from.z - 40 + Math.cos(el * .8 + b.ph) * 60); placeBeam(b, from, to); e *= 1 - sm(6.2, 8.2, t); }
  else placeBeam(b, b.from, b.to);
  const pulse = .6 + .4 * Math.sin(el * 14 + i), col = new THREE.Color().setHSL((b.hue + el * .25) % 1, 1, .6);
  b.core.material.opacity = e * pulse; b.halo.material.opacity = e * .32 * pulse; b.halo.material.color.copy(col); b.core.material.color.copy(col).lerp(new THREE.Color(1, 1, 1), .5);
  b.flare.material.opacity = e; b.flare.material.color.copy(col); b.core.visible = b.halo.visible = b.flare.visible = e > .01; });
const D = 10, root = document.documentElement, intro = root.classList.contains('hd-intro');
let t0 = performance.now(), skipped = !intro || matchMedia('(prefers-reduced-motion: reduce)').matches, done = false;
const tag = document.createElement('div'); tag.className = 'hd-tag'; tag.setAttribute('aria-hidden', 'true'); tag.innerHTML = '<b>Set. Close. Ascend.</b><span>💎 Expert</span>';
const reveal = () => { if (done) return; done = true; dispatchEvent(new Event('ax-intro-done')); root.classList.add('hd-in'); setTimeout(() => { root.classList.remove('hd-intro', 'hd-in'); tag.remove(); }, 1600); };
if (intro && !skipped) { document.body.append(tag); setTimeout(() => tag.classList.add('on'), 7800); setTimeout(() => { tag.classList.remove('on'); tag.classList.add('gone'); }, 9400); setTimeout(reveal, D * 1000);
  const skip = () => { if (done) return; skipped = true; tag.remove(); reveal(); }; addEventListener('pointerdown', skip, { once: true }); addEventListener('keydown', skip, { once: true });
} else if (intro) reveal();
let paused = false; document.addEventListener('visibilitychange', () => { paused = document.hidden; if (!paused) loop(); });
const clock = new THREE.Clock(); let last = 0;
const loop = () => {
  if (paused) return;
  const t = skipped ? 20 : (performance.now() - t0) / 1000, el = clock.getElapsedTime(), dt = Math.min(.05, el - last); last = el; TIME.value = el;
  const s = shot(Math.min(t, 9)); let g = path(Math.min(t, 9));
  if (t >= 8.6) { g = FINAL_GEM.clone().add(VR.flail ? V(Math.sin(el * .7) * 14 + Math.sin(el * 1.9) * 4, Math.sin(el * 1.2) * 7 + Math.sin(el * 2.7) * 3, 0) : V(0, Math.sin(el * 1.2) * 4, 0)); s.tgt = FINAL_TGT.clone().add(V(Math.sin(el * .05) * 30, Math.sin(el * .07) * 6, 0)); }
  gem.position.copy(g); gemMesh.material.rotation = VR.flail ? Math.sin(el * 2.3) * 1.1 + Math.sin(el * 5.3 + 1) * .45 + Math.max(0, Math.sin(el * 1.7 + 1)) ** 6 * 2.5 : Math.sin(el * 1.1) * .35 + (s.roll || 0);
  const sz = t < 6.4 ? 1.1 : lerp(1.1, 9, sm(6.4, 8.6, t)); gem.scale.setScalar(sz);
  gemGlow.material.opacity = .75 + .2 * Math.sin(el * 3); gemLight.intensity = t < 7 ? 60 : 20;
  if (t < 8.6 && !skipped) emit(g);
  tickBeams(t, el);
  const fleetGone = skipped || t > 8.8; ships.forEach(o => { o.g.visible = !fleetGone; });
  for (let i = 0; i < WAKE; i++) { if (wakeLife[i] <= 0) continue; wakeLife[i] -= dt * .9; const v = wakeVel[i]; wakePos[i * 3] += v.x * dt; wakePos[i * 3 + 1] += v.y * dt; wakePos[i * 3 + 2] += v.z * dt;
    if (wakeLife[i] <= 0) wakePos[i * 3 + 1] = -999; }
  wakeGeo.attributes.position.needsUpdate = true; wakeGeo.attributes.color.needsUpdate = true;
  ships.forEach((o, i) => { o.halo.material.color.setHSL((el * .08 + o.seed * .13) % 1, 1, .6); const d = o.g.position.distanceTo(g); o.lt.intensity = d < 60 ? (1 - d / 60) * 40 : 0; });
  floaters.forEach(f => { f.m.position.y += f.v * dt; f.m.material.rotation += f.vr * dt; if (f.m.position.y > 320) f.m.position.y = -10; });
  cam.position.copy(s.p); cam.fov = s.fov; cam.updateProjectionMatrix(); cam.lookAt(s.tgt); if (s.roll) cam.rotateZ(s.roll);
  renderer.render(scene, cam); requestAnimationFrame(loop);
};
loop();
}
}
