/* 👑 Prestige rank background for the dashboard (5,000–7,499 XP). Real 3D (three.js): two light-cycles, cyan and pink,
   race across a gold suspension bridge and vanish toward the sun; their light trails stay. The camera rises over a city
   with a gold crown on every tower, above a fast-flowing gold grid. Intro plays after sign-in; tap or press a key to skip.
   Preview: /dashboard/?bg=prestige&intro */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
if (window.AX_RANKBG === 'prestige') {

{
const host = document.createElement('div'); host.className = 'rk-cv'; host.setAttribute('aria-hidden', 'true'); document.body.prepend(host);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
host.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x2a0a45, 60, 760);
const cam = new THREE.PerspectiveCamera(55, 1, .1, 3000);
const resize = () => { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();
const GOLD = 0xF3C969, PINK = 0xFF45B5, CYAN = 0x00E5FF;

/* sky + striped sun */
scene.add(new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec3 p; void main(){ float h = p.y;
    vec3 c = mix(vec3(.75,.12,.45), vec3(.23,.05,.36), smoothstep(0.,.25,h)); c = mix(c, vec3(.04,.01,.12), smoothstep(.25,.7,h));
    if (h < 0.) c = vec3(.12,.03,.2); gl_FragColor = vec4(c,1.); }` })));
const sunMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { t: { value: 0 } },
  vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec2 v; uniform float t; void main(){ vec2 q = v * 2. - 1.; float r = length(q); if (r > 1.) discard;
    vec3 c = mix(vec3(.88,.33,.61), vec3(1.,.97,.84), smoothstep(-1.,.9,q.y)); c = mix(c, vec3(.95,.79,.41), smoothstep(-.2,.5,q.y) * .6);
    float y = q.y; if (y < .15) { float band = fract((y - t * .08) * 9.); float w = .12 + (.15 - y) * .5; if (band < w) discard; }
    float glow = smoothstep(1., .85, r); gl_FragColor = vec4(c * 1.6, glow); }` });
const sun = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), sunMat); sun.position.set(0, 120, -1200); scene.add(sun);
const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,200,120,.8)'); r.addColorStop(1, 'rgba(255,69,181,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
halo.scale.setScalar(900); halo.position.set(0, 120, -1250); scene.add(halo);
const stars = new THREE.BufferGeometry(); const sp = new Float32Array(1500 * 3);
for (let i = 0; i < 1500; i++) { sp[i * 3] = (Math.random() - .5) * 2600; sp[i * 3 + 1] = 200 + Math.random() * 900; sp[i * 3 + 2] = -300 - Math.random() * 1100; }
stars.setAttribute('position', new THREE.BufferAttribute(sp, 3));
scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xfde68a, size: 2, fog: false })));

/* flowing gold grid: drawn in a shader so it moves fast and smooth, no popping lines */
const gridMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { off: { value: 0 }, fade: { value: 1 } },
  vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `varying vec3 w; uniform float off; uniform float fade;
    float line(float x, float s){ float f = abs(fract(x / s - .5) - .5) * s; float d = fwidth(x); return 1. - smoothstep(0., d * 1.6, f) + (1. - smoothstep(0., d * 7., f)) * .35; }
    void main(){ float g = max(line(w.x, 12.), line(w.z + off, 12.));
      float dist = length(w.xz - cameraPosition.xz); float a = g * (1. - smoothstep(250., 900., dist)) * fade;
      vec3 c = mix(vec3(1.,.82,.4), vec3(1.,.4,.75), smoothstep(200., 700., dist)); gl_FragColor = vec4(c * 1.7, a); }` });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshBasicMaterial({ color: 0x07020f }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -14; scene.add(ground);
const gridPlane = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), gridMat); gridPlane.rotation.x = -Math.PI / 2; gridPlane.position.y = -13.9; scene.add(gridPlane);

/* city: towers on both sides and a skyline at the far end, a gold crown on every top */
const winTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#12051f'; g.fillRect(0, 0, 64, 128);
  for (let y = 4; y < 128; y += 8) for (let x = 4; x < 64; x += 10) if (Math.random() < .42) { g.fillStyle = Math.random() < .8 ? '#f3c969' : '#ff8fd6'; g.fillRect(x, y, 5, 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t; })();
const towerMat = new THREE.MeshStandardMaterial({ color: 0x1a0a2c, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 1.1, roughness: .7, map: winTex });
const crownMat = new THREE.MeshStandardMaterial({ color: GOLD, emissive: GOLD, emissiveIntensity: 1.6, metalness: .8, roughness: .3 });
const T = [];
const addTower = (x, z, w, h) => T.push({ x, z, w, h });
for (let z = -40; z > -900; z -= 22 + Math.random() * 18) for (const side of [-1, 1]) {
  const x = side * (34 + Math.random() * 110), w = 10 + Math.random() * 14, h = 30 + Math.random() * (z < -500 ? 140 : 90);
  addTower(x, z, w, h);
  if (Math.random() < .6) addTower(side * (150 + Math.random() * 200), z - 10, 12 + Math.random() * 16, 40 + Math.random() * 120);
}
for (let x = -420; x < 420; x += 18 + Math.random() * 14) addTower(x, -960 - Math.random() * 120, 14 + Math.random() * 18, 60 + Math.random() * 220);
const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), towerMat, T.length);
const crownGeo = (() => { const g = new THREE.CylinderGeometry(.55, .5, .35, 10, 1, true); return g; })();
const crowns = new THREE.InstancedMesh(crownGeo, crownMat, T.length);
const spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(.12, .5, 6), crownMat, T.length * 5);
const gem = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.16), new THREE.MeshBasicMaterial({ color: PINK }), T.length);
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
T.forEach((b, i) => {
  towers.setMatrixAt(i, m4.compose(p3.set(b.x, -14 + b.h / 2, b.z), q.identity(), s3.set(b.w, b.h, b.w * .9)));
  const cw = b.w * .7, top = -14 + b.h;
  crowns.setMatrixAt(i, m4.compose(p3.set(b.x, top + cw * .18, b.z), q.identity(), s3.set(cw, cw, cw)));
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; spikes.setMatrixAt(i * 5 + k, m4.compose(p3.set(b.x + Math.cos(a) * cw * .5, top + cw * .5, b.z + Math.sin(a) * cw * .5), q.identity(), s3.set(cw, cw, cw))); }
  gem.setMatrixAt(i, m4.compose(p3.set(b.x, top + cw * .45, b.z), q.identity(), s3.set(cw, cw, cw)));
});
scene.add(towers, crowns, spikes, gem);

/* the bridge: deck, glowing gold rails, towers and cables */
const deck = new THREE.Mesh(new THREE.BoxGeometry(14, .6, 1400), new THREE.MeshStandardMaterial({ color: 0x140726, roughness: .25, metalness: .7 }));
deck.position.set(0, -.3, -620); scene.add(deck);
const railMat = new THREE.MeshBasicMaterial({ color: GOLD });
for (const x of [-7, 7]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.25, .25, 1400), railMat); r.position.set(x, .5, -620); scene.add(r); }
const dashMat = new THREE.MeshBasicMaterial({ color: 0xffe6a8 });
const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(.18, .04, 3), dashMat, 200);
for (let i = 0; i < 200; i++) dashes.setMatrixAt(i, m4.compose(p3.set(0, .02, 60 - i * 7), q.identity(), s3.set(1, 1, 1)));
scene.add(dashes);
const pylonMat = new THREE.MeshStandardMaterial({ color: 0x2a0f40, emissive: GOLD, emissiveIntensity: .25, metalness: .6, roughness: .4 });
const cablePts = [];
for (let z = -20; z > -1300; z -= 90) {
  for (const x of [-8.5, 8.5]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 34, 1.2), pylonMat); p.position.set(x, 16, z); scene.add(p);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.7, 12, 8), new THREE.MeshBasicMaterial({ color: PINK })); cap.position.set(x, 33.5, z); scene.add(cap);
    for (let k = 1; k <= 6; k++) { cablePts.push(x, 33, z, x * .85, .6, z + k * 7.5); cablePts.push(x, 33, z, x * .85, .6, z - k * 7.5); } }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(18, .8, .8), pylonMat); beam.position.set(0, 30, z); scene.add(beam);
}
const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cablePts, 3));
scene.add(new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: .55 })));

/* light-cycles + their light trails */
scene.add(new THREE.HemisphereLight(0xb08cff, 0x200530, .8));
const keyL = new THREE.DirectionalLight(0xffd9a0, 1.6); keyL.position.set(10, 30, -40); scene.add(keyL);
const makeBike = col => {
  const g = new THREE.Group();
  const neon = new THREE.MeshBasicMaterial({ color: col });
  const shell = new THREE.MeshStandardMaterial({ color: 0x0c0614, metalness: .9, roughness: .25, emissive: col, emissiveIntensity: .15 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.32, 1.9, 6, 16), shell); body.rotation.x = Math.PI / 2; body.position.y = .62; g.add(body);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(.06, .12, 1.9), neon); fin.position.set(0, .96, 0); g.add(fin);
  for (const z of [-1.05, 1.05]) { const w = new THREE.Mesh(new THREE.TorusGeometry(.48, .09, 10, 32), neon); w.rotation.y = Math.PI / 2; w.position.set(0, .5, z); g.add(w);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .16, 24), shell); hub.rotation.z = Math.PI / 2; hub.position.set(0, .5, z); g.add(hub); }
  const rider = new THREE.Mesh(new THREE.CapsuleGeometry(.24, .5, 6, 12), shell); rider.position.set(0, 1.08, .25); rider.rotation.x = -1.05; g.add(rider);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(.21, 16, 12), new THREE.MeshStandardMaterial({ color: 0x0c0614, metalness: 1, roughness: .1, emissive: col, emissiveIntensity: .35 })); helm.position.set(0, 1.32, -.25); g.add(helm);
  const light = new THREE.PointLight(col, 30, 14, 1.5); light.position.set(0, .8, 0); g.add(light);
  scene.add(g);
  // trail: a glowing wall that grows behind the bike
  const MAX = 900, pos = new Float32Array(MAX * 2 * 3), alpha = new Float32Array(MAX * 2);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('a', new THREE.BufferAttribute(alpha, 1));
  const idx = []; for (let i = 0; i < MAX - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } geo.setIndex(idx); geo.setDrawRange(0, 0);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(col) } },
    vertexShader: 'attribute float a; varying float va; varying float vy; void main(){ va = a; vy = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 c; varying float va; varying float vy; void main(){ float top = smoothstep(1.3, .2, vy); gl_FragColor = vec4(c * (1.4 + (1. - top) * .0) + vec3(1.) * smoothstep(.25, 0., abs(vy - .15)) * .6, va * top * .95); }' });
  const trail = new THREE.Mesh(geo, mat); trail.frustumCulled = false; scene.add(trail);
  let n = 0;
  const push = (x, z) => { if (n >= MAX) return; pos.set([x, 0, z, x, 1.3, z], n * 6); alpha[n * 2] = alpha[n * 2 + 1] = 1; n++; geo.setDrawRange(0, Math.max(0, (n - 1) * 6)); geo.attributes.position.needsUpdate = true; geo.attributes.a.needsUpdate = true; };
  const reset = () => { n = 0; geo.setDrawRange(0, 0); };
  return { g, push, reset, last: null };
};
const bikes = [makeBike(CYAN), makeBike(PINK)];

/* speed streaks near the camera */
const streakGeo = new THREE.BufferGeometry(), SN = 220, st = new Float32Array(SN * 6);
const streakSeed = Array.from({ length: SN }, () => [(Math.random() - .5) * 40, Math.random() * 14 - 2, Math.random() * 120]);
streakGeo.setAttribute('position', new THREE.BufferAttribute(st, 3));
const streakMat = new THREE.LineBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending });
const streaks = new THREE.LineSegments(streakGeo, streakMat); streaks.frustumCulled = false; scene.add(streaks);

/* timeline */
const sm = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const lerp = (a, b, u) => a + (b - a) * u;
// bike position along the bridge: fast from the start, then they hit hyperspeed and vanish toward the sun
const bikeZ = t => -(30 * t + 9 * t * t + (t > 4 ? 40 * (t - 4) ** 2.2 : 0));
const lane = (i, t) => (i ? 1 : -1) * 2.2 * (1 - sm(1.8, 3.2, t) * 2 * sm(1.8, 3.2, t) * (1 - sm(3.2, 4.4, t))) + Math.sin(t * 2.3 + i * 2) * .35;
const flashEl = document.createElement('div'); flashEl.className = 'rk-flash'; document.body.append(flashEl);
const root = document.documentElement, intro = root.classList.contains('hd-intro'), D = 10;
let t0 = performance.now(), lastT = 0, skipped = !intro, done = false;
const tag = document.createElement('div'); tag.className = 'hd-tag'; tag.setAttribute('aria-hidden', 'true');
tag.innerHTML = '<b>Set. Close. Ascend.</b><span>👑 Prestige</span>';
const reveal = () => { if (done) return; done = true; dispatchEvent(new Event('ax-intro-done')); root.classList.add('hd-in');
  setTimeout(() => { root.classList.remove('hd-intro', 'hd-in'); tag.remove(); }, 1600); };
// Without the intro (or when it's skipped) jump to the end: the race already run, trails left on the bridge.
const fastForward = () => { for (let tt = 0; tt <= 7.4; tt += .01) bikes.forEach((bk, i) => { const z = bikeZ(tt), x = lane(i, tt) + (i ? -.4 : .4) * sm(2.5, 3.5, tt), lead = i === 1 ? -sm(2.4, 3.4, tt) * 3 : 0;
  if (!bk.last || Math.abs(bk.last - (z + lead)) > .9) { bk.push(x, z + lead); bk.last = z + lead; } }); t0 = performance.now() - 11000; lastT = 11; };
if (intro) {
  document.body.append(tag);
  setTimeout(() => tag.classList.add('on'), 7400);
  setTimeout(() => { tag.classList.remove('on'); tag.classList.add('gone'); }, 9400);
  setTimeout(reveal, D * 1000);
  const skip = () => { if (done) return; skipped = true; tag.remove(); fastForward(); reveal(); };
  addEventListener('pointerdown', skip, { once: true }); addEventListener('keydown', skip, { once: true });
} else fastForward();
let paused = false;
document.addEventListener('visibilitychange', () => { paused = document.hidden; if (!paused) { lastT = (performance.now() - t0) / 1000; loop(); } });
const camAt = t => {
  const bz = bikeZ(Math.min(t, 4.2));
  // 0–1.6: low and right beside the bikes · 1.6–4: chase cam right behind them · 4–6: camera brakes, bikes vanish · 6–10: rise over the crowned city
  if (t < 1.6) return { p: new THREE.Vector3(6.2, 1.3, bikeZ(t) + 3 - t * .8), l: new THREE.Vector3(0, .8, bikeZ(t) - 6), fov: 62, shake: .06 };
  const chase = { p: new THREE.Vector3(Math.sin(t * 1.3) * .8, 1.8, bikeZ(Math.min(t, 4)) + 7.5), l: new THREE.Vector3(0, 1, bikeZ(Math.min(t, 4)) - 30), fov: 74, shake: .045 };
  if (t < 4) { const k = sm(1.6, 2.1, t); return { p: new THREE.Vector3(6.2, 1.3, bikeZ(t) + 1.8).lerp(chase.p, k), l: chase.l, fov: lerp(62, 74, k), shake: .05 }; }
  // the camera coasts on, then stops halfway between two bridge towers so the rise is clear
  const stopZ = Math.round((bikeZ(4) + 7.5 - 60 + 65) / 90) * 90 - 65 - 40;
  const coast = sm(4, 6, t), rise = sm(5.6, 10, t);
  const z = lerp(bikeZ(4) + 7.5, stopZ, coast) + rise * 40;
  return { p: new THREE.Vector3(0, lerp(1.8, 48, rise), z), l: new THREE.Vector3(0, lerp(1, 34, rise), z - lerp(30, 420, sm(4, 9, t))), fov: lerp(74, 55, sm(4, 8, t)), shake: .045 * (1 - coast) };
};
const look = new THREE.Vector3(); let gridOff = 0;
const clock = new THREE.Clock();
const loop = () => {
  if (paused) return;
  const t = (performance.now() - t0) / 1000, el = clock.getElapsedTime(), dt = Math.min(.05, t - lastT); lastT = t;
  // bikes
  bikes.forEach((b, i) => {
    const tt = Math.min(t, 7.5), z = bikeZ(tt), x = lane(i, tt) + (i ? -.4 : .4) * sm(2.5, 3.5, tt);
    const lead = i === 1 ? -sm(2.4, 3.4, tt) * 3 : 0;   // the pink bike surges ahead mid-race
    b.g.position.set(x, 0, z + lead); b.g.rotation.z = -Math.cos(tt * 2.3 + i * 2) * .18; b.g.visible = tt < 7.4;
    if (!b.last || Math.abs(b.last - (z + lead)) > .9) { b.push(x, z + lead); b.last = z + lead; }
  });
  // grid flows fast and smooth (tied to the race, then a steady cruise)
  gridOff += dt * (t < 6 ? 140 : 70); gridMat.uniforms.off.value = gridOff % 12;
  sunMat.uniforms.t.value = el;
  // camera
  const c = camAt(t), sh = c.shake;
  cam.position.copy(c.p).add(new THREE.Vector3((Math.random() - .5) * sh, (Math.random() - .5) * sh, 0));
  if (t > 10) { cam.position.x += Math.sin(el * .2) * 6; }
  cam.fov = c.fov; cam.updateProjectionMatrix(); look.copy(c.l); cam.lookAt(look);
  // speed streaks while racing
  const sOn = 1 - sm(4.5, 6, t); streakMat.opacity = .7 * sOn;
  streakSeed.forEach((s, i) => { s[2] -= dt * 260; if (s[2] < 0) s[2] += 120; const z = cam.position.z - s[2], len = 6 * sOn;
    st.set([cam.position.x + s[0], s[1], z, cam.position.x + s[0], s[1], z + len], i * 6); });
  streakGeo.attributes.position.needsUpdate = true;
  flashEl.style.opacity = skipped ? 0 : Math.max(0, 1 - Math.abs(t - 4.3) * 4) * .55;
  renderer.render(scene, cam);
  requestAnimationFrame(loop);
};
loop();
}

}
