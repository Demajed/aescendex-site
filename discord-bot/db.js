// Talks to Supabase with the service key. Only the bot ever has this key.
const URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_KEY || '';

async function rpc(fn, args) {
  const headers = { apikey: KEY, 'Content-Type': 'application/json' };
  if (KEY.startsWith('eyJ')) headers.Authorization = 'Bearer ' + KEY; // older JWT-style keys
  const res = await fetch(`${URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(args || {}) });
  const text = await res.text();
  if (!res.ok) throw new Error(`${fn} failed (${res.status}): ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

module.exports = {
  rpc,
  addXp: (id, name, kind, points) => rpc('bot_add_xp', { p_discord: id, p_name: name, p_kind: kind, p_points: points }),
  countMessage: (id, name) => rpc('bot_count_message', { p_discord: id, p_name: name }),
  daily: (id, name) => rpc('bot_daily', { p_discord: id, p_name: name }),
  profile: id => rpc('bot_profile', { p_discord: id }),
  leaderboard: n => rpc('bot_leaderboard', { p_limit: n }),
  link: (id, name, code) => rpc('bot_link', { p_discord: id, p_name: name, p_code: code }),
  allXp: () => rpc('bot_all_xp', {}),
  setCertified: (id, name, on) => rpc('bot_set_certified', { p_discord: id, p_name: name, p_certified: on }),
  syncCertified: (ids, names) => rpc('bot_sync_certified', { p_ids: ids, p_names: names }),
};
