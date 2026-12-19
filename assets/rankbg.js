/* Rank backgrounds for the dashboard. Students at a top rank get their own scene instead of the car drive.
   💎 Expert (3,800–4,999 XP): "Crystal Tide": a neon sea under a cyan sun with a crystal skyline.
   Its 10-second intro rides a crystal up out of the sea and pulls back into the full scene, then the panels slide in.
   The rank is read from the last XP the dashboard saw (localStorage 'ax-xp'); add ?bg=expert to the URL to preview.
   Tap, click or press a key to skip the intro.
   Demo intros at sea (?take=1, 2 or 3): the diamond flies past cruise ships whose windows pulse in shifting colours, then rises into this scene. */
(function () {
  const root = document.documentElement;
  if (!root.classList.contains('rk-bg') || window.AX_RANKBG !== 'expert') return;
  const intro = root.classList.contains('hd-intro');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const cv = document.createElement('canvas');
  cv.className = 'rk-cv';
  cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  const x = cv.getContext('2d');
  let W = 0, H = 0;
  const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); };
  addEventListener('resize', size); size();

  const rnd = (a, b) => a + Math.random() * (b - a);
  const sm = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
  const lerp = (a, b, u) => a + (b - a) * u;
  const stars = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random() * 0.55, s: rnd(.4, 1.6), p: rnd(0, 6) }));
  const crystals = Array.from({ length: 22 }, () => ({ x: Math.random(), y: rnd(.1, 1), s: rnd(6, 18), v: rnd(.012, .035), r: rnd(0, 6), vr: rnd(-.6, .6) }));

  function sun(cx, cy, r, t) {
    x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.clip();
    const g = x.createLinearGradient(0, cy - r, 0, cy + r);
    g.addColorStop(0, '#f0fdff'); g.addColorStop(.5, '#67e8f9'); g.addColorStop(1, '#0891b2');
    x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9; i++) x.fillRect(cx - r, cy + r * (0.05 + i * 0.11) + ((t * 14) % (r * 0.11)), r * 2, 2 + i * 1.6);
    x.restore();
  }

  function scene(t, hero) {
    const hz = H * 0.56;
    const sky = x.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, '#020617'); sky.addColorStop(.6, '#062a3d'); sky.addColorStop(1, '#0e7490');
    x.fillStyle = sky; x.fillRect(0, 0, W, hz);
    for (const s of stars) { x.globalAlpha = .4 + .6 * Math.abs(Math.sin(t * 1.4 + s.p)); x.fillStyle = '#cffafe'; x.fillRect(s.x * W, s.y * H, s.s, s.s); }
    x.globalAlpha = 1;
    const r = Math.min(W, H) * 0.2;
    x.shadowColor = '#22d3ee'; x.shadowBlur = 60; sun(W / 2, hz - r * 0.35, r, t); x.shadowBlur = 0;
    x.fillStyle = '#031a26'; x.strokeStyle = 'rgba(103,232,249,.7)'; x.lineWidth = 1.2;
    for (let i = 0; i < 14; i++) {
      const bx = (i / 13) * W, w = W / 16, h = (Math.sin(i * 2.3) * .5 + .7) * H * .12;
      x.beginPath(); x.moveTo(bx - w / 2, hz); x.lineTo(bx, hz - h); x.lineTo(bx + w / 2, hz); x.closePath(); x.fill(); x.stroke();
    }
    const sea = x.createLinearGradient(0, hz, 0, H); sea.addColorStop(0, '#04263a'); sea.addColorStop(1, '#010409');
    x.fillStyle = sea; x.fillRect(0, hz, W, H - hz);
    x.fillStyle = 'rgba(103,232,249,.25)';
    for (let i = 0; i < 18; i++) { const y = hz + i * i * 1.6 + 4, w = r * (1.4 - i * .05) * (0.8 + .2 * Math.sin(t * 3 + i)); x.fillRect(W / 2 - w / 2, y, w, 2); }
    x.lineWidth = 1.2;
    for (let i = 1; i < 26; i++) {
      const p = (i + (t * 1.2) % 1) / 26, y = hz + (H - hz) * p * p;
      x.strokeStyle = `rgba(34,211,238,${.12 + p * .6})`; x.beginPath();
      for (let sx = 0; sx <= W; sx += 16) { const yy = y + Math.sin(sx * .012 + t * 2 + i) * (2 + p * 10); sx ? x.lineTo(sx, yy) : x.moveTo(sx, yy); }
      x.stroke();
    }
    for (const c of crystals) {
      if (!still) { c.y -= c.v / 60; c.r += c.vr / 60; } if (c.y < -0.05) { c.y = 1.05; c.x = Math.random(); }
      const px = c.x * W + Math.sin(t + c.r) * 10, py = c.y * H, s = c.s;
      x.save(); x.translate(px, py); x.rotate(c.r); x.globalAlpha = .75;
      x.strokeStyle = '#a5f3fc'; x.shadowColor = '#22d3ee'; x.shadowBlur = 14; x.lineWidth = 1.4;
      x.beginPath(); x.moveTo(0, -s); x.lineTo(s * .6, 0); x.lineTo(0, s); x.lineTo(-s * .6, 0); x.closePath(); x.stroke(); x.restore();
    }
    x.globalAlpha = 1; x.shadowBlur = 0;
    if (hero) { // the crystal the intro rides in on
      const sz = 26;
      x.save(); x.translate(hero.x, hero.y); x.rotate(hero.rot);
      const cg = x.createLinearGradient(-sz, -sz, sz, sz);
      cg.addColorStop(0, 'rgba(240,253,255,.95)'); cg.addColorStop(.5, 'rgba(103,232,249,.75)'); cg.addColorStop(1, 'rgba(8,145,178,.9)');
      x.shadowColor = '#22d3ee'; x.shadowBlur = 30;
      x.beginPath(); x.moveTo(0, -sz); x.lineTo(sz * .62, 0); x.lineTo(0, sz); x.lineTo(-sz * .62, 0); x.closePath();
      x.fillStyle = cg; x.fill(); x.strokeStyle = '#ecfeff'; x.lineWidth = 1.2; x.stroke();
      x.shadowBlur = 0; x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = .6;
      x.beginPath(); x.moveTo(0, -sz); x.lineTo(0, sz); x.moveTo(-sz * .62, 0); x.lineTo(sz * .62, 0); x.moveTo(-sz * .31, -sz * .5); x.lineTo(sz * .31, sz * .5); x.moveTo(sz * .31, -sz * .5); x.lineTo(-sz * .31, sz * .5); x.stroke();
      x.restore();
    }
  }


  /* ---------- the cruise-ship intros (?take=1|2|3) ---------- */
  const take = (location.search.match(/[?&]take=(\d)/) || [])[1] || '';
  const PAL = [330, 190, 45, 270, 150, 15];   // pink, cyan, gold, purple, green, orange hues
  const winCol = (t, i, d, seed) => { const h = (PAL[(i + d * 2 + seed) % PAL.length] + Math.sin(t * .9 + i * .21 + seed) * 40 + t * 35) % 360;
    const p = .5 + .5 * Math.sin(t * 5.2 - i * .45 + d * 1.3 + seed * 2.1); return `hsl(${h},100%,${48 + p * 30}%)`; };
  function gem(px, py, rot, sz) {
    x.save(); x.translate(px, py); x.rotate(rot);
    const cg = x.createLinearGradient(-sz, -sz, sz, sz);
    cg.addColorStop(0, 'rgba(240,253,255,.97)'); cg.addColorStop(.5, 'rgba(103,232,249,.8)'); cg.addColorStop(1, 'rgba(8,145,178,.92)');
    x.shadowColor = '#22d3ee'; x.shadowBlur = sz * 1.4;
    x.beginPath(); x.moveTo(0, -sz); x.lineTo(sz * .62, 0); x.lineTo(0, sz); x.lineTo(-sz * .62, 0); x.closePath(); x.fillStyle = cg; x.fill(); x.strokeStyle = '#ecfeff'; x.lineWidth = Math.max(1, sz * .05); x.stroke();
    x.shadowBlur = 0; x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = Math.max(.6, sz * .025);
    x.beginPath(); x.moveTo(0, -sz); x.lineTo(0, sz); x.moveTo(-sz * .62, 0); x.lineTo(sz * .62, 0); x.moveTo(-sz * .31, -sz * .5); x.lineTo(sz * .31, sz * .5); x.moveTo(sz * .31, -sz * .5); x.lineTo(-sz * .31, sz * .5); x.stroke(); x.restore(); }
  const trail = [];
  function sparkle(px, py, t, vx = -1) {   // glittering wake behind the diamond
    trail.push({ x: px, y: py, a: 1, vx: vx * rnd(40, 160), vy: rnd(-30, 30), h: PAL[Math.floor(Math.random() * PAL.length)] });
    if (trail.length > 140) trail.shift();
    for (const p of trail) { p.x += p.vx / 60; p.y += p.vy / 60; p.a -= .022; if (p.a <= 0) continue; x.globalAlpha = p.a; x.fillStyle = `hsl(${p.h},100%,75%)`; x.fillRect(p.x, p.y, 2.5, 2.5); }
    x.globalAlpha = 1; }
  // a cruise ship broadside: hull, four lit decks of windows, funnels, and window light spilling onto the water
  function cruise(cx, base, s, t, seed, blur = 0) {
    const L = 240 * s, hh = 24 * s;
    x.fillStyle = '#0a1020'; x.beginPath(); x.moveTo(cx - L / 2, base - hh); x.lineTo(cx + L / 2 + 14 * s, base - hh - 2 * s); x.lineTo(cx + L / 2 - 8 * s, base); x.lineTo(cx - L / 2 + 6 * s, base); x.closePath(); x.fill();
    x.fillStyle = 'rgba(236,254,255,.85)'; x.fillRect(cx - L / 2, base - hh + 5 * s, L + 8 * s, Math.max(1, 1.2 * s));
    for (let i = 0, n = Math.floor(L / (9 * s)); i < n; i++) { x.fillStyle = winCol(t, i, 0, seed); x.globalAlpha = .7; x.fillRect(cx - L / 2 + 6 * s + i * 9 * s, base - hh + 11 * s, 2.6 * s + blur, 2.6 * s); }
    x.globalAlpha = 1;
    for (let d = 0; d < 4; d++) {
      const dw = L * (.9 - d * .13), dx = cx - L / 2 + L * .04 + d * 7 * s, dy = base - hh - (d + 1) * 11 * s;
      x.fillStyle = d % 2 ? '#141a2c' : '#10172a'; x.fillRect(dx, dy, dw, 11 * s);
      x.fillStyle = 'rgba(236,254,255,.5)'; x.fillRect(dx, dy, dw, Math.max(1, .8 * s));
      const n = Math.floor(dw / (6.5 * s));
      for (let i = 0; i < n; i++) { const c = winCol(t, i, d + 1, seed), wx = dx + 2.5 * s + i * 6.5 * s, wy = dy + 3 * s;
        x.globalAlpha = .28; x.fillStyle = c; x.fillRect(wx - 1.2 * s, wy - 1.2 * s, 6.4 * s + blur, 7.4 * s);
        x.globalAlpha = 1; x.fillRect(wx, wy, 4 * s + blur, 5 * s); }
    }
    for (let f = 0; f < 2; f++) { const fx = cx - L * .1 + f * L * .2, fy = base - hh - 44 * s;
      x.fillStyle = '#0d1426'; x.fillRect(fx, fy - 18 * s, 16 * s, 18 * s); x.fillStyle = f ? '#00e5ff' : '#ff45b5'; x.fillRect(fx, fy - 18 * s, 16 * s, 4 * s); }
    x.globalAlpha = .22;   // reflections
    for (let i = 0; i < 26; i++) { const rx = cx - L / 2 + (i + .5) * L / 26, len = (20 + 30 * Math.abs(Math.sin(i * 1.7 + seed))) * s;
      x.fillStyle = winCol(t, i * 3, 2, seed); x.fillRect(rx + Math.sin(t * 3 + i) * 2 * s, base + 2 * s, 3 * s, len); }
    x.globalAlpha = 1; }
  function nightSea(hz, t, flow) {   // the sea at night, before the scene opens up
    const sky = x.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, '#01030c'); sky.addColorStop(1, '#06243a');
    x.fillStyle = sky; x.fillRect(0, -H, W, hz + H);
    for (const s of stars) { x.globalAlpha = .3 + .5 * Math.abs(Math.sin(t * 1.4 + s.p)); x.fillStyle = '#cffafe'; x.fillRect(s.x * W, s.y * hz * 1.4 - H * .1, s.s, s.s); } x.globalAlpha = 1;
    const sea = x.createLinearGradient(0, hz, 0, H); sea.addColorStop(0, '#05283d'); sea.addColorStop(1, '#010409'); x.fillStyle = sea; x.fillRect(0, hz, W, H - hz + H);
    x.lineWidth = 1.2;
    for (let i = 1; i < 26; i++) { const p = (i + (flow % 1)) / 26, y = hz + (H - hz) * p * p; x.strokeStyle = `rgba(34,211,238,${.08 + p * .45})`; x.beginPath();
      for (let sx = 0; sx <= W; sx += 18) { const yy = y + Math.sin(sx * .012 + t * 2 + i) * (2 + p * 9); sx ? x.lineTo(sx, yy) : x.moveTo(sx, yy); } x.stroke(); } }
  const FINAL = () => ({ x: W * .22, y: H * .26 });
  // each intro returns where the diamond is; the shared ending tilts up out of the sea and opens into the Crystal Tide scene
  const INTROS = {
    // 1 · Harbour Fly-by: side-on parallax run along a fleet; the near ships pass right by the diamond's window line
    1: { T1: 5.6, T2: 7.4, draw(t) { const hz = H * .42, X = 420 * t + 160 * t * t, S = H / 1000;
        nightSea(hz, t, t * 2.4);
        [[.22, 1.6, hz + H * .015, 900, 3], [.55, 3.4, hz + H * .07, 1400, 1], [1.25, 7.4, H * .98, 2600, 0]].forEach(([par, sc, base, gap, sd], layer) => {
          const s = sc * S, span = gap * S * 1.0, off = (X * par) % span;
          for (let k = -1; k < Math.ceil(W / span) + 2; k++) cruise(k * span - off + span * .3, base, s, t, sd + k + layer * 3, layer === 2 ? Math.min(14, X * .002) : 0); });
        const g = { x: W * .38 + Math.sin(t * 2.1) * W * .02, y: H * .58 + Math.sin(t * 3.3) * H * .015 }; sparkle(g.x, g.y, t); return { ...g, sz: 46 }; } },
    // 2 · Window Run: hugging the hull of one giant liner, windows streaking past, out past the bow into the open fleet
    2: { T1: 5.0, T2: 7.0, draw(t) { const hz = H * .4, S = H / 52, L = 240 * S;
        nightSea(hz, t, t * 3.2);
        for (let k = 0; k < 6; k++) cruise(((k * 360 - t * 60) % (W + 600)) - 200, hz + H * .02, H / 900, t, k + 4);
        for (let k = 0; k < 3; k++) cruise(((k * 620 - t * 140) % (W + 900)) - 300, hz + H * .09, H / 380, t, k + 9);
        const prog = Math.pow(Math.min(1, t / 4.6), 1.15), cx = W + L / 2 - prog * (W + L + W * .2);
        cruise(cx, H * 1.02, S, t, 2, 30 * Math.sin(Math.min(1, t / 4.6) * Math.PI));
        const g = { x: W * .45 + Math.sin(t * 2.4) * W * .03, y: H * .5 + Math.sin(t * 3.1) * H * .03 }; sparkle(g.x, g.y, t, -2); return { ...g, sz: 50 }; } },
    // 3 · Fleet Slalom: chasing the diamond down a lane of liners that loom up on both sides and rush past
    3: { T1: 5.4, T2: 7.3, draw(t) { const hz = H * .4, f = H * 1.1, camZ = 300 * t + 70 * t * t, camX = Math.sin(t * 1.6) * 34;
        x.save(); x.translate(W / 2, H / 2); x.rotate(Math.sin(t * 1.6) * .05); x.translate(-W / 2, -H / 2);
        nightSea(hz, t, camZ / 60);
        const ships = []; for (let k = 0; k < 16; k++) { const z = 160 + k * 120 - camZ % (16 * 120); const zz = z < 12 ? z + 16 * 120 : z; ships.push({ z: zz, lx: (k % 2 ? 1 : -1) * (125 + (k % 3) * 30), seed: k }); }
        ships.sort((a, b) => b.z - a.z).forEach(o => { const sc = f / o.z; if (sc > 14) return; cruise(W / 2 + (o.lx - camX) * sc, hz + 14 * sc, sc / 1.0 * .9, t, o.seed); });
        x.restore();
        const g = { x: W / 2 + Math.sin(t * 1.6 + .6) * W * .1, y: H * .64 + Math.sin(t * 3) * H * .02 }; sparkle(g.x, g.y, t, -.3); return { ...g, sz: 48 }; } },
  };
  function introFrame(t, it) {
    const I = INTROS[take], { T1, T2 } = I, k = sm(T1, T2, it), fade = sm(T1 + .5, T2 + .2, it), drop = k * k * H * 1.1;
    let g = I.p0 || { x: W * .4, y: H * .6, sz: 30 };
    if (fade < 1) { x.save(); x.translate(0, drop); const d = I.draw(it); x.restore(); if (it < T1) I.p0 = g = d; }
    if (fade > 0) { x.globalAlpha = fade; scene(t, null); x.globalAlpha = 1; }
    const e = FINAL(), w = sm(T1, T2 + .2, it);
    gem(lerp(g.x, e.x, w), lerp(g.y, e.y, w) - Math.sin(w * Math.PI) * H * .18, t * (1.1 + (1 - w) * 2), lerp(g.sz, 26, w));
  }


  // intro timeline (10 s): ride the crystal up from the sea while the camera pulls back
  const D = 10;
  let t0 = performance.now(), skipped = !intro || still;
  const tag = document.createElement('div');
  tag.className = 'hd-tag'; tag.setAttribute('aria-hidden', 'true');
  tag.innerHTML = '<b>Set. Close. Ascend.</b><span>💎 Expert</span>';
  if (intro && !still) document.body.append(tag);
  let done = false;
  const reveal = () => {
    if (done) return; done = true;
    dispatchEvent(new Event('ax-intro-done'));
    root.classList.add('hd-in');
    setTimeout(() => { root.classList.remove('hd-intro', 'hd-in'); tag.remove(); }, 1600);
  };
  if (intro && !still) {
    setTimeout(() => tag.classList.add('on'), INTROS[take] ? 7800 : 6600);
    setTimeout(() => { tag.classList.remove('on'); tag.classList.add('gone'); }, 9000);
    setTimeout(reveal, D * 1000);
    const skip = () => { if (done) return; skipped = true; tag.remove(); reveal(); };
    addEventListener('pointerdown', skip, { once: true }); addEventListener('keydown', skip, { once: true });
  } else if (intro) reveal();

  const cam = (s, cx, cy) => { x.translate(W / 2, H / 2); x.scale(s, s); x.translate(-cx, -cy); };
  let paused = false;
  document.addEventListener('visibilitychange', () => { paused = document.hidden; if (!paused) requestAnimationFrame(frame); });
  function frame(now) {
    if (paused) return;
    const t = (now - t0) / 1000;
    x.setTransform(Math.min(2, devicePixelRatio || 1), 0, 0, Math.min(2, devicePixelRatio || 1), 0, 0);
    x.clearRect(0, 0, W, H);
    const it = skipped ? D : t;              // after the intro (or when skipped) hold the final framing
    if (INTROS[take]) { introFrame(still ? 0 : t, it); if (!still) requestAnimationFrame(frame); return; }
    const u = sm(0.3, 8.6, it);
    const hero = { x: lerp(W * .3, W * .22, sm(0, 8, it)), y: lerp(H * .96, H * .26, sm(0, 7.5, it)), rot: t * 1.1 };
    const z = Math.pow(26, 1 - u), b = (1 / z - 1 / 26) / (1 - 1 / 26);
    x.save(); cam(z, lerp(hero.x, W / 2, b), lerp(hero.y, H / 2, b)); scene(still ? 0 : t, hero); x.restore();
    if (!still) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
