// Mock call stage: microphone permission, the live call (ElevenLabs agent) and the sound ring.
const $ = id => document.getElementById(id);
const statusEl = $('status');
const say = (t, cls = '') => { statusEl.textContent = t; statusEl.className = 'status ' + cls; };
const agentId = (window.AX_MOCK || {}).agentId;

// Show Demajed's photo when it's been added to the site.
const photo = new Image();
photo.onload = () => { $('face').innerHTML = ''; photo.alt = 'Demajed'; $('face').appendChild(photo); };
photo.src = '/assets/demajed.webp?v=1';

// ---------- Sound ring ----------
const cv = $('ring'), ctx = cv.getContext('2d');
const BARS = 96;
let level = 0, target = 0, mode = 'idle'; // idle | listening | speaking
let getOut = () => 0, getIn = () => 0;
const seeds = Array.from({ length: BARS }, (_, i) => Math.random() * Math.PI * 2 + i);
function size() {
  const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
}
new ResizeObserver(size).observe(cv); size();
function draw(t) {
  const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2;
  const base = W * 0.30, maxLen = W * 0.18;
  if (mode === 'speaking') target = Math.min(1, getOut() * 2.2);
  else if (mode === 'listening') target = Math.min(1, getIn() * 2.2) * 0.6;
  else target = 0;
  level += (target - level) * 0.25;
  ctx.clearRect(0, 0, W, H);
  // soft glow
  const g = ctx.createRadialGradient(cx, cy, base * 0.9, cx, cy, base + maxLen * 1.2);
  g.addColorStop(0, `rgba(255,69,181,${0.10 + level * 0.25})`);
  g.addColorStop(1, 'rgba(0,229,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, base + maxLen * 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, W * 0.007);
  const time = t / 1000;
  for (let i = 0; i < BARS; i++) {
    const a = (i / BARS) * Math.PI * 2 - Math.PI / 2;
    const wob = 0.5 + 0.5 * Math.sin(time * 3 + seeds[i]) * Math.sin(time * 1.7 + i * 0.35);
    const idle = 0.05 + 0.04 * Math.sin(time * 1.4 + i * 0.2);
    const len = maxLen * Math.max(idle, level * (0.35 + 0.65 * wob));
    const x1 = cx + Math.cos(a) * base, y1 = cy + Math.sin(a) * base;
    const x2 = cx + Math.cos(a) * (base + len), y2 = cy + Math.sin(a) * (base + len);
    const mix = (Math.sin(a + time * 0.4) + 1) / 2; // pink <-> cyan around the ring
    const r = Math.round(255 * mix), gg = Math.round(69 + (229 - 69) * (1 - mix)), b = Math.round(181 + (255 - 181) * (1 - mix));
    ctx.strokeStyle = `rgba(${r},${gg},${b},${0.55 + level * 0.45})`;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  $('face').style.transform = `scale(${1 + level * 0.04})`;
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);

// ---------- Microphone ----------
let micStream = null;
async function micAllowed() {
  try { const p = await navigator.permissions.query({ name: 'microphone' }); return p.state === 'granted'; } catch (_) { return false; }
}
function micReady() {
  $('mic').hidden = true; $('start').hidden = false; $('micok').classList.add('on');
  say(agentId ? 'Pick your call on the left, then hit Start.' : 'Mock calls are being set up and will be ready soon.');
  $('start').disabled = !agentId;
}
$('mic').addEventListener('click', async () => {
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    micStream.getTracks().forEach(t => t.stop()); // just asking for permission; the call opens its own
    micReady();
  } catch (_) {
    say('Microphone is blocked. Click the lock or mic icon in your address bar, allow the microphone, then try again.', 'err');
  }
});
micAllowed().then(ok => { if (ok) micReady(); });

// ---------- The call ----------
let convo = null;
const lock = on => document.querySelectorAll('#setup input').forEach(i => { i.disabled = on; });
// Hiring interview mode: swap the objection picker for the role, and relabel the difficulty
const syncMode = () => {
  const iv = (new FormData($('setup'))).get('type') === 'hiring manager interview';
  $('roleGroup').hidden = !iv; $('objGroup').hidden = iv;
  $('levelLabel').textContent = iv ? 'Hiring manager' : 'Prospect';
};
$('setup').addEventListener('change', syncMode);
if (new URLSearchParams(location.search).get('type') === 'interview') { const r = document.querySelector('input[name="type"][value="hiring manager interview"]'); if (r) r.checked = true; }
syncMode();

$('start').addEventListener('click', async () => {
  if (!agentId) return;
  $('start').disabled = true; say('Connecting…');
  const f = new FormData($('setup'));
  let name = 'there';
  try { const me = await window.AX.me(); if (me && me.username) name = me.username; } catch (_) {}
  try {
    const { Conversation } = await import('https://cdn.jsdelivr.net/npm/@elevenlabs/client/+esm');
    convo = await Conversation.startSession({
      agentId,
      dynamicVariables: { call_type: f.get('type'), difficulty: f.get('level'), objection: f.get('type') === 'hiring manager interview' ? 'none' : f.get('obj'), interview_role: f.get('role') || 'appointment setter', student_name: name },
      onConnect: () => { say(f.get('type') === 'hiring manager interview' ? 'Live. Treat it like a real interview.' : 'Live. Open the call like it’s real.', 'live'); },
      onModeChange: m => { mode = m.mode === 'speaking' ? 'speaking' : 'listening'; say(mode === 'speaking' ? 'Demajed is talking…' : 'Your turn. Go.', 'live'); },
      onDisconnect: () => { mode = 'idle'; convo = null; lock(false); $('end').hidden = true; $('start').hidden = false; $('start').disabled = false; say('Call ended. Run it back whenever you’re ready.'); },
      onError: () => { say('The call dropped. Check your connection and try again.', 'err'); },
    });
    getOut = () => { try { return convo ? convo.getOutputVolume() : 0; } catch (_) { return 0; } };
    getIn = () => { try { return convo ? convo.getInputVolume() : 0; } catch (_) { return 0; } };
    mode = 'listening'; lock(true);
    $('start').hidden = true; $('end').hidden = false;
  } catch (_) {
    $('start').disabled = false; say('Couldn’t start the call. Make sure your microphone is allowed, then try again.', 'err');
  }
});
$('end').addEventListener('click', async () => { try { await convo?.endSession(); } catch (_) {} });
