// Locks member pages: only visitors with a valid Aescendex (Supabase) session get through.
const SUPABASE_URL = 'https://ifzntpcbubwajolloord.supabase.co';
const SUPABASE_KEY = 'sb_publishable_w0A64t_DLVEkapuSXTW8kg_6Vne1fQ1';

export default async (request, context) => {
  const url = new URL(request.url);
  const toLogin = () =>
    new Response(null, {
      status: 302,
      headers: { Location: '/?signin=1&next=' + encodeURIComponent(url.pathname), 'Cache-Control': 'no-store' },
    });

  const token = context.cookies.get('ax_at');
  if (!token) return toLogin();

  let ok = false;
  try {
    const r = await fetch(SUPABASE_URL + '/auth/v1/user', {
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + token },
    });
    ok = r.ok;
  } catch (_) { ok = false; }
  if (!ok) return toLogin();

  const res = await context.next();
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', 'private, no-store');
  return new Response(res.body, { status: res.status, headers });
};

export const config = { path: ['/dashboard', '/dashboard/*', '/jobs', '/jobs/*', '/scripts', '/scripts/*'] };
