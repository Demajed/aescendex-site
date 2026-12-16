// Real 3D 80s supercar for the dashboard (three.js). Falls back to the SVG car if WebGL or the library isn't available.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

export function mountCar(host, opts = {}) {
  const speed = opts.speed || (() => 6);     // ground speed in car-lengths-ish per second (for wheel spin)
  const W = () => host.clientWidth, H = () => host.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  cam.position.set(-3.1, 2.15, 8.6);
  cam.lookAt(0.15, 0.55, 0);

  // Lighting: warm sun ahead, pink rim from the horizon, cyan bounce from the grid
  scene.add(new THREE.HemisphereLight(0xb9a8ff, 0x0a1a2a, 0.9));
  const sun = new THREE.DirectionalLight(0xffd58a, 1.4); sun.position.set(1, 4, -10); scene.add(sun);
  const rimL = new THREE.PointLight(0xff45b5, 9, 12, 1.6); rimL.position.set(-2.6, 1.6, -2.2); scene.add(rimL);
  const rimR = new THREE.PointLight(0xff45b5, 7, 12, 1.6); rimR.position.set(2.8, 1.4, -1.5); scene.add(rimR);
  const fill = new THREE.DirectionalLight(0xe4e0ff, 1.5); fill.position.set(-4, 3, 6); scene.add(fill);
  const floor = new THREE.PointLight(0x00e5ff, 6, 6, 1.4); floor.position.set(0, -0.6, 1.5); scene.add(floor);

  // Fake chrome environment: a tiny gradient sky for reflections
  const envCanvas = document.createElement('canvas'); envCanvas.width = 64; envCanvas.height = 32;
  const ec = envCanvas.getContext('2d'); const eg = ec.createLinearGradient(0, 0, 0, 32);
  eg.addColorStop(0, '#120a2e'); eg.addColorStop(.45, '#ff5fc0'); eg.addColorStop(.55, '#ffd27a'); eg.addColorStop(.62, '#2a1a5e'); eg.addColorStop(1, '#00e5ff');
  ec.fillStyle = eg; ec.fillRect(0, 0, 64, 32);
  const env = new THREE.CanvasTexture(envCanvas); env.mapping = THREE.EquirectangularReflectionMapping; env.colorSpace = THREE.SRGBColorSpace;
  scene.environment = env;

  const car = new THREE.Group(); scene.add(car);
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xd9d4ff, metalness: 0.35, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.15, envMapIntensity: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x120c26, metalness: 0.4, roughness: 0.6 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x07061a, metalness: 0.1, roughness: 0.08, clearcoat: 1, envMapIntensity: 0.35 });
  const edge = new THREE.LineBasicMaterial({ color: 0xff3fb0, transparent: true, opacity: 1, toneMapped: false });

  // Body: side profile (x = length, front at -x) extruded across the width, with bevelled edges
  const L = 2.25, HW = 0.98;
  const prof = new THREE.Shape();
  prof.moveTo(-L, 0.28); prof.lineTo(-L - 0.05, 0.42); prof.lineTo(-L + 0.55, 0.6); prof.lineTo(-0.2, 0.8);
  prof.lineTo(L - 0.35, 0.93); prof.lineTo(L + 0.02, 0.9); prof.lineTo(L + 0.06, 0.52); prof.lineTo(L, 0.26); prof.lineTo(-L, 0.26);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(prof, { depth: HW * 2, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 4, steps: 1 }), paint);
  body.geometry.translate(0, 0, -HW); car.add(body);

  // Cabin: low wedge greenhouse, narrower than the body
  const cab = new THREE.Shape();
  cab.moveTo(-0.75, 0.8); cab.lineTo(0.05, 1.2); cab.lineTo(0.85, 1.22); cab.lineTo(1.55, 0.93); cab.lineTo(-0.75, 0.8);
  const CW = 0.7;
  const cabin = new THREE.Mesh(new THREE.ExtrudeGeometry(cab, { depth: CW * 2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3 }), glass);
  cabin.geometry.translate(0, 0, -CW); car.add(cabin);
  // roof panel over the glass
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.04, CW * 2 + 0.08), paint);
  roof.position.set(0.45, 1.235, 0); roof.rotation.z = -0.02; car.add(roof);

  // Neon edge lines on the body and cabin (the "outrun" glow)
  for (const m of [body, cabin]) {
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 28), edge);
    car.add(lines);
  }

  // Tail: full-width louvered light panel at the back
  const tc = document.createElement('canvas'); tc.width = 512; tc.height = 64; const tx = tc.getContext('2d');
  const tg = tx.createLinearGradient(0, 0, 512, 0); tg.addColorStop(0, '#ff2e9a'); tg.addColorStop(.5, '#ffb3e6'); tg.addColorStop(1, '#ff2e9a');
  tx.fillStyle = tg; tx.fillRect(0, 0, 512, 64); tx.fillStyle = '#1a0a24';
  for (let y = 9; y < 64; y += 11) tx.fillRect(0, y, 512, 4);
  const tailTex = new THREE.CanvasTexture(tc); tailTex.colorSpace = THREE.SRGBColorSpace;
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 - 0.1, 0.24), new THREE.MeshBasicMaterial({ map: tailTex, toneMapped: false }));
  tail.position.set(L + 0.15, 0.68, 0); tail.rotation.y = Math.PI / 2; car.add(tail);
  const tailGlow = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 + 0.4, 0.6), new THREE.MeshBasicMaterial({ color: 0xff45b5, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
  tailGlow.position.set(L + 0.2, 0.68, 0); tailGlow.rotation.y = Math.PI / 2; tailGlow.visible = false;
  // rear diffuser + plate
  const diff = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, HW * 2), dark); diff.position.set(L + 0.08, 0.36, 0); car.add(diff);
  const pc = document.createElement('canvas'); pc.width = 256; pc.height = 64; const px = pc.getContext('2d');
  px.fillStyle = '#F3C969'; px.fillRect(0, 0, 256, 64); px.fillStyle = '#2a1a06'; px.font = 'bold 40px Georgia'; px.textAlign = 'center'; px.textBaseline = 'middle'; px.fillText('ASCEND', 128, 34);
  const plateTex = new THREE.CanvasTexture(pc); plateTex.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.12), new THREE.MeshBasicMaterial({ map: plateTex }));
  plate.position.set(L + 0.15, 0.42, 0); plate.rotation.y = Math.PI / 2; car.add(plate);
  // exhausts
  for (const z of [-0.6, 0.6]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 16), new THREE.MeshBasicMaterial({ color: 0x00e5ff, toneMapped: false }));
    ex.rotation.z = Math.PI / 2; ex.position.set(L + 0.14, 0.32, z); car.add(ex);
  }

  // Wheels: tyres with spoked rims that spin with the road
  const wheels = [];
  const tyreGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.3, 32); tyreGeo.rotateX(Math.PI / 2);
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x0a0910, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x8f86b8, metalness: 0.9, roughness: 0.25 });
  for (const [x, z] of [[-1.4, HW + 0.02], [-1.4, -HW - 0.02], [1.45, HW + 0.02], [1.45, -HW - 0.02]]) {
    const w = new THREE.Group(); w.position.set(x, 0.34, z);
    w.add(new THREE.Mesh(tyreGeo, tyreMat));
    const side = Math.sign(z);
    for (let k = 0; k < 5; k++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.02), rimMat);
      s.rotation.z = (k / 5) * Math.PI; s.position.z = side * 0.155; w.add(s);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 16), rimMat); hub.rotation.x = Math.PI / 2; hub.position.z = side * 0.16; w.add(hub);
    car.add(w); wheels.push(w);
  }

  // Shadow + pink road glow under the car
  const scv = document.createElement('canvas'); scv.width = scv.height = 128; const sx = scv.getContext('2d');
  const sgr = sx.createRadialGradient(64, 64, 8, 64, 64, 64); sgr.addColorStop(0, 'rgba(0,0,0,.75)'); sgr.addColorStop(.6, 'rgba(0,0,0,.35)'); sgr.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = sgr; sx.fillRect(0, 0, 128, 128);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(scv), transparent: true, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.005; car.add(sh);
  const gcv = document.createElement('canvas'); gcv.width = gcv.height = 128; const gx = gcv.getContext('2d');
  const ggr = gx.createRadialGradient(64, 64, 4, 64, 64, 64); ggr.addColorStop(0, 'rgba(255,69,181,.55)'); ggr.addColorStop(1, 'rgba(255,69,181,0)'); gx.fillStyle = ggr; gx.fillRect(0, 0, 128, 128);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gcv), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  gl.rotation.x = -Math.PI / 2; gl.scale.set(1.25, 0.85, 1); gl.position.set(L * 0.35, 0.01, 0); gl.material.opacity = 0.45; car.add(gl);

  // Pink light trail streaming back along the grid from behind the car
  const tr_tcv = document.createElement('canvas'); tr_tcv.width = 256; tr_tcv.height = 16; const tr_tx = tr_tcv.getContext('2d');
  const tr_tgr = tr_tx.createLinearGradient(0, 0, 256, 0);
  tr_tgr.addColorStop(0, 'rgba(255,90,200,1)'); tr_tgr.addColorStop(.25, 'rgba(255,63,176,.75)'); tr_tgr.addColorStop(1, 'rgba(255,63,176,0)');
  tr_tx.fillStyle = tr_tgr; tr_tx.fillRect(0, 0, 256, 16);
  const tr_vgr = tr_tx.createLinearGradient(0, 0, 0, 16); tr_vgr.addColorStop(0, 'rgba(0,0,0,1)'); tr_vgr.addColorStop(.5, 'rgba(0,0,0,0)'); tr_vgr.addColorStop(1, 'rgba(0,0,0,1)');
  tr_tx.globalCompositeOperation = 'destination-out'; tr_tx.fillStyle = tr_vgr; tr_tx.fillRect(0, 0, 256, 16);
  const tr_trailTex = new THREE.CanvasTexture(tr_tcv);
  const trails = [];
  const ribbon = (z, width, len, opacity, y) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, width), new THREE.MeshBasicMaterial({ map: tr_trailTex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(L - 0.05 + len / 2, y, z); car.add(m); trails.push(m); return m;
  };
  for (const z of [-0.62, 0.62]) { ribbon(z, 0.16, 9, 1, 0.03); ribbon(z, 0.6, 7, 0.35, 0.025); }
  ribbon(0, 2.1, 6, 0.22, 0.02);

  // Car faces away from the viewer (driving toward the sun), slight angle so the side shows
  car.rotation.y = -Math.PI / 2 + 0.24;

  // Grid mode: the camera shares the dashboard grid's horizon and perspective, so the car sits on the grid.
  const sceneEl = opts.scene || null;
  const HZ = opts.horizon || 488 / 720;        // grid horizon, as a fraction of the scene height
  const RPS = opts.rowsPerSec || 3;            // grid rows per second
  const AT = opts.at || [0.695, 0.865];         // where the middle of the rear tyres touches the grid (scene fractions)
  const CAM_H = 1.6, FOV = 62;                 // camera height above the grid (car ≈ 1.2 tall), vertical field of view
  let groundSpeed = 6;
  const SC = sceneEl ? (opts.scale || 1) : 1;
  if (sceneEl) { car.rotation.y = -Math.PI / 2 + (opts.yaw || 0.02); car.scale.setScalar(SC); }
  const size = () => {
    const w = W(), h = H(); if (!w || !h) return;
    renderer.setSize(w, h, false);
    if (!sceneEl) { cam.aspect = w / h; cam.updateProjectionMatrix(); return; }
    const sr = sceneEl.getBoundingClientRect(), hr = host.getBoundingClientRect();
    const SW = sr.width, SH = sr.height, hz = SH * HZ, fh = SH - hz;
    const FH = 2 * hz;                                     // virtual frame tall enough to put the horizon at hz
    const F = hz / Math.tan(FOV * Math.PI / 360);          // focal length in px
    const yT = SH * AT[1], xT = SW * AT[0];
    const d = F * CAM_H / (yT - hz);                       // distance from camera to the rear axle line
    const rear = 1.45 * SC;                                   // rear axle, in the car's own units
    cam.fov = FOV; cam.aspect = SW / FH;
    cam.position.set(-(xT - SW / 2) * d / F, CAM_H, rear + d);
    cam.rotation.set(0, 0, 0);
    cam.setViewOffset(SW, FH, hr.left - sr.left, hr.top - sr.top, w, h);
    cam.updateProjectionMatrix();
    // Match wheel speed to the grid: rows at y = hz + fh*(1.15/u - .08), u = .9*row + .15, rows move RPS per second
    const u = 1.15 / ((yT - hz) / fh + 0.08);
    const pxPerSec = fh * 1.15 / (u * u) * 0.9 * RPS;      // grid speed on screen at the tyres
    groundSpeed = pxPerSec * d * d / (F * CAM_H);          // the same speed in world units
  };
  new ResizeObserver(size).observe(host); if (sceneEl) new ResizeObserver(size).observe(sceneEl); size();

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last = performance.now(), spin = 0;
  const frame = t => {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (!still) {
      spin += (sceneEl ? groundSpeed / SC : speed()) * dt / 0.34;
      for (const w of wheels) w.rotation.z = spin;
      car.position.y = Math.sin(t / 1000 * Math.PI * 2 * 3) * 0.008;
      tailGlow.material.opacity = 0.18 + 0.06 * Math.sin(t / 240);
      const fl = 0.9 + 0.1 * Math.sin(t / 70) * Math.sin(t / 130);
      for (const m of trails) m.material.color.setScalar(fl);
    }
    renderer.render(scene, cam);
    if (!still) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return { renderer, scene, cam, car };
}
