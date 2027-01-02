// Locks member pages: only signed-in people who are on the Aescendex members list get through.
// /admin also needs the admin role.
const SUPABASE_URL = 'https://ifzntpcbubwajolloord.supabase.co';
const SUPABASE_KEY = 'sb_publishable_w0A64t_DLVEkapuSXTW8kg_6Vne1fQ1';

export default async (request, context) => {
  const url = new URL(request.url);
  const redirect = to => new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store' } });
  const toLogin = () => redirect('/?signin=1&next=' + encodeURIComponent(url.pathname + url.search));

  const token = context.cookies.get('ax_at');
  if (!token) return toLogin();

  let me = null;
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/my_member', {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (r.ok) me = await r.json();
  } catch (_) { me = null; }
  if (!me || !me.role) return toLogin();
  if ((url.pathname.startsWith('/admin') || url.pathname.startsWith('/owner')) && me.role !== 'admin') return redirect('/dashboard/');
  // Job board, Outreach and Hiring roadmap: only for people with the ♛ CERTIFIED ♛ role in the Aescendex Discord (admins always get in).
  if (/^\/(jobs|outreach|roadmap)(\/|$)/.test(url.pathname) && me.role !== 'admin' && !me.certified) return lockedJobs(!!me.discord_linked);

  const res = await context.next();
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', 'private, no-store');
  return new Response(res.body, { status: res.status, headers });
};

function lockedJobs(linked) {
  const step = linked
    ? 'Your Discord is linked. This page opens as soon as you get the <b>♛ Certified ♛</b> role in the Aescendex Discord.'
    : 'First connect your Discord: on your dashboard tap <b>Connect Discord</b>, then type <code>/link CODE</code> in the Aescendex server. Once you have the <b>♛ Certified ♛</b> role, this page opens.';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Certified members only · Aescendex</title><link rel="icon" href="/assets/icons/favicon-32.png">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(circle at 50% 0,#14163a,#05060f 70%);color:#e9ecff;font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif;padding:24px}
.card{max-width:460px;text-align:center;padding:36px 28px;border-radius:20px;background:rgba(255,255,255,.04);border:1px solid rgba(243,201,105,.35);box-shadow:0 0 60px rgba(255,69,181,.12)}
img{width:72px;height:72px}h1{font:600 26px Georgia,serif;margin:14px 0 6px;color:#F3C969}p{color:#b9bfe6;margin:0 0 22px}code{color:#00E5FF}
a{display:inline-block;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600;margin:4px}
.p{background:linear-gradient(90deg,#FF45B5,#00E5FF);color:#05060f}.s{border:1px solid rgba(255,255,255,.2);color:#e9ecff}</style></head>
<body><div class="card"><img src="/assets/mark.webp" alt=""><h1>♛ Certified members only</h1><p>${step}</p>
<a class="p" href="/dashboard/">Back to dashboard</a><a class="s" href="https://discord.gg/25ff4EAu3M" target="_blank" rel="noopener">Open Discord</a></div></body></html>`;
  return new Response(html, { status: 403, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' } });
}

export const config = { path: ['/dashboard', '/dashboard/*', '/jobs', '/jobs/*', '/outreach', '/outreach/*', '/wins', '/wins/*', '/owner', '/owner/*', '/scripts', '/scripts/*', '/admin', '/admin/*', '/objections', '/objections/*', '/communications', '/communications/*', '/leaderboard', '/leaderboard/*', '/member', '/member/*', '/profile', '/profile/*', '/slides', '/slides/*', '/support', '/support/*', '/roadmap', '/roadmap/*', '/interview', '/interview/*', '/quest', '/quest/*', '/mastermind', '/mastermind/*', '/call-reviews', '/call-reviews/*'] };
