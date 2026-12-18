/* Aescendex shared header: logo in the top-left corner, no menu.
   Pages that want them can include #ax-install (install-app box) and #ax-out (sign-out button). */
{
const css = `
.ax-bar{position:sticky;top:0;z-index:50;display:flex;align-items:center;justify-content:flex-start;gap:12px;height:calc(60px + env(safe-area-inset-top));padding:env(safe-area-inset-top) max(2vw,14px,env(safe-area-inset-right)) 0 max(2vw,14px,env(safe-area-inset-left));background:rgba(5,5,8,.9);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-bottom:1px solid #1f1f2b;font-family:Inter,system-ui,sans-serif}
.ax-home{display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none;font:700 16px/1 Cinzel,Georgia,serif;letter-spacing:.04em;min-height:44px;padding:0 4px;border-radius:10px}
.ax-home:focus-visible{outline:2px solid #00e5ff;outline-offset:2px}
.ax-home img{width:34px;height:34px}
.ax-back{margin-left:auto;display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid rgba(0,229,255,.45);background:rgba(0,229,255,.08);color:#e9fdff;text-decoration:none;font:600 14px/1 Inter,system-ui,sans-serif;white-space:nowrap;transition:background .15s,border-color .15s}
.ax-back:hover{background:rgba(0,229,255,.16);border-color:#00e5ff}
.ax-back:focus-visible{outline:2px solid #00e5ff;outline-offset:2px}
.ax-back svg{width:16px;height:16px;flex:none}
.ax-install{padding:14px;border:1px solid #2f2f40;border-radius:12px;background:#101018}
.ax-install button{width:100%;min-height:44px;border:0;border-radius:10px;font:700 14px/1 Inter,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#050508;background:linear-gradient(90deg,#ff45b5,#00e5ff);cursor:pointer}
.ax-install button:focus-visible{outline:2px solid #fff;outline-offset:2px}
.ax-install p{margin:0 0 10px;font-size:13.5px;color:#c9c9d6;line-height:1.5}
.ax-install ol{margin:10px 0 0;padding-left:20px;font-size:13.5px;color:#c9c9d6;line-height:1.6}`;

const signedIn = /(?:^|; )ax_at=/.test(document.cookie) || (() => { try { return Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k)); } catch (_) { return false; } })();
const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
const bar = document.createElement('div');
bar.className = 'ax-bar';
bar.innerHTML = `<a class="ax-home" href="${signedIn ? '/dashboard/' : '/'}" aria-label="Aescendex home"><img src="/assets/mark-sm.webp" alt="">Aescendex</a>`;
/* Every portal page gets a way back to the dashboard */
const path = location.pathname;
if (signedIn && path !== '/' && !/^\/dashboard\/?$/.test(path)) {
  const back = document.createElement('a');
  back.className = 'ax-back'; back.href = '/dashboard/';
  back.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>Back to dashboard';
  bar.appendChild(back);
}
document.body.prepend(bar);

/* Sign out (only where the page has a #ax-out button) */
const out = document.getElementById('ax-out');
if (out) out.addEventListener('click', async () => {
  try { if (window.AX) await window.AX.signOut(); } catch (_) {}
  document.cookie = 'ax_at=; Path=/; Max-Age=0; Secure; SameSite=Lax';
  try { Object.keys(localStorage).filter(k => /^sb-.*-auth-token$/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (_) {}
  location.href = '/';
});

/* Installable app */
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
const box = document.getElementById('ax-install');
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let deferred = null;
const show = html => { if (!box) return; box.innerHTML = html; box.hidden = false; };
if (box && !standalone) {
  if (ios) {
    show(`<p><b>Get the Aescendex app</b></p><button type="button" id="ax-ios">How to install</button><ol id="ax-steps" hidden><li>Open this site in <b>Safari</b>.</li><li>Tap the <b>Share</b> button (the square with an arrow).</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>`);
    document.getElementById('ax-ios').addEventListener('click', () => { document.getElementById('ax-steps').hidden = false; });
  }
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); deferred = e;
    show(`<p><b>Get the Aescendex app</b> on this device. It opens full-screen like a real app.</p><button type="button" id="ax-go">Install app</button>`);
    document.getElementById('ax-go').addEventListener('click', async () => {
      if (!deferred) return;
      deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null;
      if (outcome === 'accepted') box.hidden = true;
    });
  });
  window.addEventListener('appinstalled', () => { box.hidden = true; });
}
}

// Pull-to-refresh for the installed app (phones don't give standalone apps one).
(function () {
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if (!standalone || !('ontouchstart' in window)) return;
  var TRIGGER = 80, MAX = 120, startY = null, pull = 0, busy = false;
  var el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:fixed;left:50%;top:0;z-index:9999;width:40px;height:40px;margin-left:-20px;border-radius:50%;background:#12121c;border:1px solid rgba(243,201,105,.45);box-shadow:0 8px 24px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;transform:translateY(-60px);opacity:0;pointer-events:none;transition:none';
  el.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F3C969" stroke-width="2.4" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg>';
  var st = document.createElement('style');
  st.textContent = '@keyframes axspin{to{transform:rotate(360deg)}}html,body{overscroll-behavior-y:contain}';
  document.head.appendChild(st);
  document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(el); });
  if (document.body) document.body.appendChild(el);
  var svg = function () { return el.querySelector('svg'); };
  function atTop() { return (window.scrollY || document.documentElement.scrollTop) <= 0; }
  function inScroller(t) {
    for (var n = t; n && n !== document.body; n = n.parentElement) {
      if (n.scrollHeight > n.clientHeight + 2 && n.scrollTop > 0) { var o = getComputedStyle(n).overflowY; if (o === 'auto' || o === 'scroll') return true; }
    }
    return false;
  }
  function paint(d) {
    var y = Math.min(d, MAX) - 50;
    el.style.transform = 'translateY(' + y + 'px)';
    el.style.opacity = Math.min(1, d / TRIGGER);
    svg().style.transform = 'rotate(' + (d * 3) + 'deg)';
  }
  addEventListener('touchstart', function (e) {
    if (busy || e.touches.length !== 1 || !atTop() || inScroller(e.target) || document.fullscreenElement) { startY = null; return; }
    startY = e.touches[0].clientY; pull = 0; el.style.transition = 'none';
  }, { passive: true });
  addEventListener('touchmove', function (e) {
    if (startY == null) return;
    var dy = e.touches[0].clientY - startY;
    if (dy <= 0 || !atTop()) { pull = 0; paint(0); return; }
    pull = dy * 0.5; paint(pull);
    if (pull > 6 && e.cancelable) e.preventDefault();
  }, { passive: false });
  addEventListener('touchend', function () {
    if (startY == null) return;
    startY = null;
    el.style.transition = 'transform .25s ease, opacity .25s ease';
    if (pull >= TRIGGER) {
      busy = true; paint(TRIGGER + 10);
      svg().style.animation = 'axspin .7s linear infinite';
      setTimeout(function () { location.reload(); }, 250);
    } else { paint(0); }
    pull = 0;
  }, { passive: true });
})();

/* Background music: the Aescendex theme, on every page with the header.
   Browsers block sound until the visitor interacts, so it starts on their first tap/click/key.
   If they turn it off, that choice is saved and it stays off on every page and on later visits.
   The track resumes where it left off when they move to another page. */
(function () {
  var SRC = '/assets/music/theme.mp3';
  var VOL = 0.22;
  var KEY_ON = 'ax_music', KEY_POS = 'ax_music_pos2';
  var get = function (k) { try { return localStorage.getItem(k); } catch (_) { return null; } };
  var set = function (k, v) { try { localStorage.setItem(k, v); } catch (_) {} };
  var bar = document.querySelector('.ax-bar');
  if (!bar) return;
  // Pages with live voice (mock calls, interview practice) never start the music by themselves.
  var quietPage = /^\/(communications|interview)(\/|$)/.test(location.pathname);
  var wantOn = get(KEY_ON) !== 'off';

  var st = document.createElement('style');
  st.textContent =
    '.ax-music{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;flex:none;border-radius:999px;border:1px solid rgba(255,69,181,.45);background:rgba(255,69,181,.08);color:#ffd6ef;cursor:pointer;padding:0;transition:background .15s,border-color .15s,box-shadow .15s}' +
    '.ax-music:hover{background:rgba(255,69,181,.16);border-color:#ff45b5}' +
    '.ax-music:focus-visible{outline:2px solid #00e5ff;outline-offset:2px}' +
    '.ax-music.on{border-color:#ff45b5;box-shadow:0 0 14px rgba(255,69,181,.45)}' +
    '.ax-music svg{width:18px;height:18px}' +
    '.ax-music .eq rect{transform-origin:bottom;transform-box:fill-box}' +
    '.ax-music.on .eq rect{animation:axeq 1s ease-in-out infinite}' +
    '.ax-music.on .eq rect:nth-child(2){animation-delay:-.35s}.ax-music.on .eq rect:nth-child(3){animation-delay:-.7s}' +
    '@keyframes axeq{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}' +
    '@media (prefers-reduced-motion:reduce){.ax-music.on .eq rect{animation:none}}';
  document.head.appendChild(st);

  var btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'ax-music';
  if (!bar.querySelector('.ax-back')) btn.style.marginLeft = 'auto';
  var ICON_ON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><g class="eq"><rect x="4" y="5" width="3.5" height="14" rx="1.5"/><rect x="10.25" y="5" width="3.5" height="14" rx="1.5"/><rect x="16.5" y="5" width="3.5" height="14" rx="1.5"/></g></svg>';
  var ICON_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6"/></svg>';
  bar.appendChild(btn);

  var audio = new Audio();
  audio.src = SRC; audio.loop = true; audio.preload = 'auto'; audio.volume = VOL;
  audio.addEventListener('error', function () { btn.remove(); }); // no track uploaded yet → hide the button

  var saved = parseFloat(get(KEY_POS));
  if (saved > 0) audio.addEventListener('loadedmetadata', function () {
    if (saved < audio.duration) audio.currentTime = saved;
  }, { once: true });

  function paint() {
    var on = !audio.paused;
    btn.classList.toggle('on', on);
    btn.innerHTML = on ? ICON_ON : ICON_OFF;
    btn.setAttribute('aria-label', on ? 'Turn music off' : 'Turn music on');
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.title = on ? 'Music on' : 'Music off';
  }
  audio.addEventListener('play', paint); audio.addEventListener('pause', paint);
  paint();

  function start() { return audio.play().catch(function () {}); }
  function waitForTap() {
    var go = function (e) {
      if (e.target.closest && e.target.closest('.ax-music')) return; // the button handles itself
      off(); if (get(KEY_ON) !== 'off') start();
    };
    var off = function () { ['pointerdown', 'keydown'].forEach(function (t) { removeEventListener(t, go, true); }); };
    ['pointerdown', 'keydown'].forEach(function (t) { addEventListener(t, go, true); });
  }

  function kickoff() {
    if (get(KEY_ON) === 'off' || quietPage || !audio.paused) return;
    // Some browsers allow it right away once the visitor has used the site; otherwise wait for a tap.
    audio.play().catch(waitForTap);
  }
  if (wantOn && !quietPage) {
    // Dashboard intro running: the song kicks in the moment the intro ends and the panels slide in.
    if (document.documentElement.classList.contains('hd-intro')) addEventListener('ax-intro-done', kickoff, { once: true });
    else kickoff();
  }

  btn.addEventListener('click', function () {
    if (audio.paused) { set(KEY_ON, 'on'); start(); }
    else { set(KEY_ON, 'off'); audio.pause(); }
  });

  // Remember the spot so the next page picks up where this one left off.
  var savePos = function () { if (audio.currentTime > 0) set(KEY_POS, String(audio.currentTime)); };
  addEventListener('pagehide', savePos);
  setInterval(function () { if (!audio.paused) savePos(); }, 2000);
})();

/* 🔱 Aescend (7,500 XP, the top rank): names glow pink, gold, purple and cyan everywhere they show. */
(function () {
  var AESCEND_XP = 7500;
  var st = document.createElement('style');
  st.textContent =
    '.ax-aescend{background:linear-gradient(90deg,#FF45B5,#F3C969,#A78BFA,#00E5FF,#FF45B5);background-size:300% 100%;' +
    '-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:#F3C969;' +
    'animation:axAescend 4s linear infinite,axAescendGlow 2.4s ease-in-out infinite;font-weight:800}' +
    '@keyframes axAescend{to{background-position:300% 0}}' +
    '@keyframes axAescendGlow{0%,100%{filter:drop-shadow(0 0 6px rgba(255,69,181,.75))}25%{filter:drop-shadow(0 0 8px rgba(243,201,105,.8))}50%{filter:drop-shadow(0 0 8px rgba(167,139,250,.8))}75%{filter:drop-shadow(0 0 8px rgba(0,229,255,.8))}}' +
    '@media (prefers-reduced-motion:reduce){.ax-aescend{animation:none;filter:drop-shadow(0 0 6px rgba(255,69,181,.6))}}';
  document.head.appendChild(st);
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  window.AX_AESCEND_XP = AESCEND_XP;
  window.axName = function (name, xp) { return (xp || 0) >= AESCEND_XP ? '<span class="ax-aescend">' + esc(name) + '</span>' : esc(name); };
})();
