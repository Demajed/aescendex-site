// Applications from the funnel (aescendexco.com/start/) → a contact and a New Lead opportunity in HighLevel, which sets off
// the same rotation and Slack buttons as every other lead. Uses the HighLevel settings listed in leads.mjs.
import { createHash } from 'node:crypto';
import { getStore } from '../lib/blobs.mjs';
import { ghl, getStages, getListed, alertOwner, esc } from './leads.mjs';

const SOURCE = 'Instagram bio funnel';
const out = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

export function check(b) {
  const first = clean(b.first, 60), last = clean(b.last, 60), email = clean(b.email, 120).toLowerCase();
  let phone = String(b.phone ?? '').trim().slice(0, 30);
  const digits = phone.replace(/\D/g, '');
  phone = phone.startsWith('+') ? '+' + digits : digits.length === 10 ? '+1' + digits : digits.length === 11 && digits[0] === '1' ? '+' + digits : '';
  if (!first) return { error: 'first' };
  if (!last) return { error: 'last' };
  if (!/^\+\d{8,15}$/.test(phone) || (phone.startsWith('+1') && !/^\+1[2-9]\d{2}[2-9]\d{6}$/.test(phone))) return { error: 'phone' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: 'email' };
  if (b.agree !== true) return { error: 'agree' };
  return { first, last, phone, email };
}

// 5 applications an hour from one connection. The address itself isn't stored, only a hash.
async function tooMany(ip) {
  const store = getStore({ name: 'funnel-limit', consistency: 'strong' });
  const key = createHash('sha256').update(ip + process.env.LEADS_SECRET).digest('hex').slice(0, 32), now = Date.now();
  const times = ((await store.get(key, { type: 'json' })) || []).filter(t => now - t < 3600_000);
  if (times.length >= 5) return true;
  await store.setJSON(key, [...times, now]);
  return false;
}

export default async (req, ctx) => {
  if (req.method !== 'POST') return out(405, { error: 'method' });
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(req.url).host) return out(403, { error: 'origin' });
  let b;
  try { const t = await req.text(); if (t.length > 4000) throw 0; b = JSON.parse(t); } catch { return out(400, { error: 'body' }); }
  if (b.website || !(Number(b.ms) > 2500)) return out(200, { ok: true }); // filled by a bot: say nothing, do nothing
  const p = check(b);
  if (p.error) return out(400, p);
  if (await tooMany(ctx?.ip || 'unknown').catch(() => false)) return out(429, { error: 'busy' });
  try {
    const locationId = process.env.GHL_LOCATION_ID, { pipe, stage } = await getStages();
    const { contact } = await ghl('/contacts/upsert', 'POST', { locationId, firstName: p.first, lastName: p.last, email: p.email, phone: p.phone, source: SOURCE });
    const { opportunities = [] } = await ghl('/opportunities/search?' + new URLSearchParams({ location_id: locationId, contact_id: contact.id, pipeline_id: pipe.id }));
    if (!opportunities.some(o => o.status === 'open')) { // already a lead: don't start them over
      await ghl('/opportunities/', 'POST', { locationId, pipelineId: pipe.id, pipelineStageId: stage('New Lead'), status: 'open', contactId: contact.id, name: `${p.first} ${p.last}`, source: SOURCE });
    }
    await ghl(`/contacts/${contact.id}/notes`, 'POST', { body: `Applied at aescendexco.com/start on ${new Date().toISOString()}. Ticked: 18 or older, and agreed to be called, texted and emailed by Aescendex Co about its sales training.` })
      .catch(e => console.error(e.message));
    return out(200, { ok: true });
  } catch (e) {
    console.error(e.message);
    await alertOwner((await getListed().catch(() => []))[0], `An application from the funnel couldn't be added to HighLevel. Add it by hand: ${esc(p.first)} ${esc(p.last)}, ${esc(p.phone)}, ${esc(p.email)}`).catch(() => {});
    return out(200, { ok: true }); // the team has it in Slack, so the applicant is done
  }
};
export const config = { path: '/api/funnel/apply', method: 'POST' };
