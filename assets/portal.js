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
