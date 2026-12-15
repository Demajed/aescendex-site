/* Aescendex portal menu. Add a new section by adding one line to SECTIONS. */
{
const SECTIONS = [
  { label: 'Dashboard', href: '/dashboard/' },
  { label: 'Job board', href: '/jobs/', note: 'High-ticket setter and closer offers' },
  { label: 'Scripts', href: '/scripts/', note: 'Appointment setting script' },
  { label: 'Slides', soon: true },
];

const css = `
.ax-bar{position:sticky;top:0;z-index:50;display:flex;align-items:center;gap:12px;height:calc(60px + env(safe-area-inset-top));padding:env(safe-area-inset-top) max(2vw,10px,env(safe-area-inset-right)) 0 max(2vw,10px,env(safe-area-inset-left));background:rgba(5,5,8,.9);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-bottom:1px solid #1f1f2b;font-family:Inter,system-ui,sans-serif}
.ax-burger{width:44px;height:44px;display:grid;place-content:center;gap:5px;background:none;border:1px solid transparent;border-radius:10px;cursor:pointer;padding:0}
.ax-burger span{display:block;width:22px;height:2px;border-radius:2px;background:#fff;transition:transform .2s,opacity .2s}
.ax-burger:hover,.ax-burger:focus-visible{border-color:#00e5ff;outline:none}
.ax-home{display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none;font:700 16px/1 Cinzel,Georgia,serif;letter-spacing:.04em}
.ax-home img{width:34px;height:34px}
.ax-scrim{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.6);opacity:0;pointer-events:none;transition:opacity .2s}
.ax-drawer{position:fixed;top:0;bottom:0;left:0;z-index:61;width:min(320px,86vw);background:#0b0b11;border-right:1px solid #22222e;padding:18px 14px 24px;transform:translateX(-102%);transition:transform .22s ease;display:flex;flex-direction:column;gap:6px;overflow-y:auto;font-family:Inter,system-ui,sans-serif}
.ax-open .ax-scrim{opacity:1;pointer-events:auto}.ax-open .ax-drawer{transform:none}
.ax-dhead{display:flex;align-items:center;justify-content:space-between;margin:0 4px 14px}
.ax-dhead img{width:52px;height:52px}
.ax-close{width:44px;height:44px;background:none;border:0;color:#9a9aab;font-size:28px;cursor:pointer;border-radius:10px}
.ax-close:hover,.ax-close:focus-visible{color:#fff;outline:1px solid #00e5ff}
.ax-drawer a,.ax-soon{display:block;padding:12px 14px;border-radius:10px;color:#fff;text-decoration:none;border:1px solid transparent}
.ax-drawer a b,.ax-soon b{display:block;font-size:16px;font-weight:600}
.ax-drawer a small,.ax-soon small{display:block;font-size:13px;color:#9a9aab;margin-top:2px}
.ax-drawer a:hover,.ax-drawer a:focus-visible{border-color:#2f2f40;background:#13131c;outline:none}
.ax-drawer a[aria-current]{background:linear-gradient(90deg,rgba(255,69,181,.16),rgba(0,229,255,.08));border-color:#3a2440}
.ax-drawer a[aria-current] b{color:#ff45b5}
.ax-soon{opacity:.5;cursor:default}
.ax-out{margin:10px 4px 0;min-height:44px;border:1px solid #2f2f40;border-radius:10px;background:none;color:#c9c9d6;font:600 14px Inter,system-ui,sans-serif;cursor:pointer}
.ax-out:hover,.ax-out:focus-visible{color:#fff;border-color:#ff45b5;outline:none}
.ax-bar.out .ax-burger{display:none}
.ax-install{margin:14px 4px 0;padding:14px;border:1px solid #2f2f40;border-radius:12px;background:#101018}
.ax-install button{width:100%;min-height:44px;border:0;border-radius:10px;font:700 14px/1 Inter,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#050508;background:linear-gradient(90deg,#ff45b5,#00e5ff);cursor:pointer}
.ax-install button:focus-visible{outline:2px solid #fff;outline-offset:2px}
.ax-install p{margin:0 0 10px;font-size:13.5px;color:#c9c9d6;line-height:1.5}
.ax-install ol{margin:10px 0 0;padding-left:20px;font-size:13.5px;color:#c9c9d6;line-height:1.6}
.ax-foot{margin-top:auto;padding:18px 14px 0;font:600 15px/1.2 Cinzel,Georgia,serif}
.ax-foot i{font-style:normal}.ax-foot i:nth-child(1){color:#ff45b5}.ax-foot i:nth-child(2){color:#00e5ff}
@media (prefers-reduced-motion:reduce){.ax-drawer,.ax-scrim{transition:none}}`;

const path = location.pathname.replace(/index\.html$/, '');
const signedIn = /(?:^|; )ax_at=/.test(document.cookie) || (() => { try { return Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k)); } catch (_) { return false; } })();
const isHere = h => h === '/' ? path === '/' : path.startsWith(h);
const items = SECTIONS.map(s => s.soon
  ? `<div class="ax-soon" aria-disabled="true"><b>${s.label}</b><small>Coming soon</small></div>`
  : `<a href="${s.href}"${isHere(s.href) ? ' aria-current="page"' : ''}><b>${s.label}</b>${s.note ? `<small>${s.note}</small>` : ''}</a>`
).join('');

const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
const bar = document.createElement('div');
bar.className = 'ax-bar' + (signedIn ? '' : ' out');
bar.innerHTML = `<button class="ax-burger" id="ax-burger" aria-label="Open menu" aria-expanded="false" aria-controls="ax-drawer"><span></span><span></span><span></span></button>
<a class="ax-home" href="/"><img src="/assets/mark-sm.webp" alt="">Aescendex</a>`;
const shell = document.createElement('div');
shell.innerHTML = `<div class="ax-scrim" id="ax-scrim"></div>
<nav class="ax-drawer" id="ax-drawer" aria-label="Aescendex sections" inert>
  <div class="ax-dhead"><img src="/assets/mark-sm.webp" alt="Aescendex"><button class="ax-close" id="ax-close" aria-label="Close menu">×</button></div>
  ${items}
  <div class="ax-install" id="ax-install" hidden></div>
  <button type="button" class="ax-out" id="ax-out">Sign out</button>
  <p class="ax-foot"><i>Set.</i> <i>Close.</i> <i>Ascend.</i></p>
</nav>`;
document.body.prepend(bar);
document.body.append(...shell.children);

const root = document.documentElement, drawer = document.getElementById('ax-drawer'), btn = document.getElementById('ax-burger');
const open = v => {
  root.classList.toggle('ax-open', v);
  btn.setAttribute('aria-expanded', v);
  drawer.inert = !v;
  if (v) drawer.querySelector('a,button.ax-close')?.focus(); else btn.focus();
};
btn.addEventListener('click', () => open(true));
document.getElementById('ax-close').addEventListener('click', () => open(false));
document.getElementById('ax-scrim').addEventListener('click', () => open(false));
document.getElementById('ax-out').addEventListener('click', async () => {
  try { if (window.AX) await window.AX.signOut(); } catch (_) {}
  document.cookie = 'ax_at=; Path=/; Max-Age=0; Secure; SameSite=Lax';
  try { Object.keys(localStorage).filter(k => /^sb-.*-auth-token$/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (_) {}
  location.href = '/';
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('ax-open')) open(false); });

/* Installable app */
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
const box = document.getElementById('ax-install');
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let deferred = null;
const show = html => { box.innerHTML = html; box.hidden = false; };
if (!standalone) {
  if (ios) {
    show(`<p><b>Get the Aescendex app</b></p><button type="button" id="ax-ios">How to install</button><ol id="ax-steps" hidden><li>Open this site in <b>Safari</b>.</li><li>Tap the <b>Share</b> button (the square with an arrow).</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>`);
    document.getElementById('ax-ios').addEventListener('click', () => { document.getElementById('ax-steps').hidden = false; });
  }
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); deferred = e;
    show(`<p><b>Get the Aescendex app</b> on this device. It opens full-screen and keeps the script handy offline.</p><button type="button" id="ax-go">Install app</button>`);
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
