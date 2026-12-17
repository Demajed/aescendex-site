// Locks member pages: only signed-in people who are on the Aescendex members list get through.
// /admin also needs the admin role.
const SUPABASE_URL = 'https://ifzntpcbubwajolloord.supabase.co';
const SUPABASE_KEY = 'sb_publishable_w0A64t_DLVEkapuSXTW8kg_6Vne1fQ1';

export default async (request, context) => {
  const url = new URL(request.url);
  const redirect = to => new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store' } });
  const toLogin = () => redirect('/?signin=1&next=' + encodeURIComponent(url.pathname));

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
  if (url.pathname.startsWith('/admin') && me.role !== 'admin') return redirect('/dashboard/');

  const res = await context.next();
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', 'private, no-store');
  return new Response(res.body, { status: res.status, headers });
};

export const config = { path: ['/dashboard', '/dashboard/*', '/jobs', '/jobs/*', '/scripts', '/scripts/*', '/admin', '/admin/*', '/objections', '/objections/*', '/communications', '/communications/*', '/leaderboard', '/leaderboard/*', '/profile', '/profile/*', '/slides', '/slides/*', '/support', '/support/*', '/roadmap', '/roadmap/*', '/interview', '/interview/*', '/quest', '/quest/*'] };
