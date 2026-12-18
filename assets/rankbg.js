/* Rank backgrounds for the dashboard. Students at a top rank get their own scene instead of the car drive.
   💎 Expert (3,800–4,999 XP): "Crystal Tide": a neon sea under a cyan sun with a crystal skyline.
   Its 10-second intro rides a crystal up out of the sea and pulls back into the full scene, then the panels slide in.
   The rank is read from the last XP the dashboard saw (localStorage 'ax-xp'); add ?bg=expert to the URL to preview.
   Tap, click or press a key to skip the intro. */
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
    setTimeout(() => tag.classList.add('on'), 6600);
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
    const u = sm(0.3, 8.6, it);
    const hero = { x: lerp(W * .3, W * .22, sm(0, 8, it)), y: lerp(H * .96, H * .26, sm(0, 7.5, it)), rot: t * 1.1 };
    const z = Math.pow(26, 1 - u), b = (1 / z - 1 / 26) / (1 - 1 / 26);
    x.save(); cam(z, lerp(hero.x, W / 2, b), lerp(hero.y, H / 2, b)); scene(still ? 0 : t, hero); x.restore();
    if (!still) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
