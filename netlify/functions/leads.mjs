// Slack lead buttons. Two entry points:
//   POST /api/leads/new    called by the HighLevel workflow's Webhook step after it assigns a lead
//   POST /api/leads/slack  called by Slack when someone taps Called / Not called
// Keys live in Netlify's environment variables, never in this (public) repo:
//   SLACK_BOT_TOKEN, SLACK_SIGNING_SECRET, GHL_TOKEN, GHL_LOCATION_ID, LEADS_SECRET,
//   DISCORD_BOT_TOKEN, DISCORD_GUILD_ID,
//   LEAD_TEAM = HighLevel name:Discord user ID, comma-separated; the first one gets the problem alerts
//   and is never handed a passed lead
//   LEAD_SLACK_IDS (optional) = HighLevel name:Slack member ID, for anyone whose Slack email isn't their HighLevel one
// redrop.mjs (the scheduled re-drop of uncalled leads) uses the helpers exported here.
// Only people who hold the Exclusive Team role in Discord right now get buttons or can use them.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { getStore } from '../lib/blobs.mjs';

export const CHANNEL = process.env.LEAD_CHANNEL || 'C0D04BSUJLD'; // #general; the app has to be a member of it
const PIPELINE = 'General Lead Flow (Maje)', NEW = 'New Lead', CALLED = 'Called 2x';
const env = k => process.env[k] || '';
const norm = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
export const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const reply = (status, body = '') => new Response(body, { status });

export async function ghl(path, method = 'GET', body) {
  const r = await fetch('https://services.leadconnectorhq.com' + path, {
    method, body: body && JSON.stringify(body),
    headers: { Authorization: 'Bearer ' + env('GHL_TOKEN'), Version: '2021-07-28', Accept: 'application/json', 'Content-Type': 'application/json' },
  });
  if (!r.ok) throw new Error(`HighLevel ${method} ${path.split('?')[0]} ${r.status}`);
  return r.json();
}
export async function slack(api, args) {
  const r = await fetch('https://slack.com/api/' + api, {
    method: 'POST', headers: { Authorization: 'Bearer ' + env('SLACK_BOT_TOKEN') }, body: new URLSearchParams(args),
  });
  const j = await r.json();
  if (!j.ok) throw new Error(`Slack ${api}: ${j.error}`);
  return j;
}

export const fullName = u => u.name || [u.firstName, u.lastName].filter(Boolean).join(' ');
async function discord(path, tries = 4) {
  const r = await fetch('https://discord.com/api/v10/guilds/' + env('DISCORD_GUILD_ID') + path, { headers: { Authorization: 'Bot ' + env('DISCORD_BOT_TOKEN') } });
  if (r.status === 429 && tries > 1) { // Discord says how long to wait
    const { retry_after = 1 } = await r.json().catch(() => ({}));
    await new Promise(ok => setTimeout(ok, Math.min(retry_after, 5) * 1000 + 100));
    return discord(path, tries - 1);
  }
  if (!r.ok) throw new Error('Discord role check ' + r.status);
  return r.json();
}
const letters = s => String(s).normalize('NFKD').replace(/[^a-z]/gi, '').toLowerCase(); // role names are often decorated
// Everyone listed in LEAD_TEAM, role or not.
export async function getListed() {
  const { users = [] } = await ghl('/users/?locationId=' + env('GHL_LOCATION_ID'));
  const ids = Object.fromEntries(env('LEAD_SLACK_IDS').split(',').map(x => x.split(':')).map(([n, id]) => [norm(n), (id || '').trim()]));
  return env('LEAD_TEAM').split(',').map(x => x.split(':')).map(([name, id]) => {
    const u = users.find(u => norm(fullName(u)) === norm(name));
    return u && { ...u, discordId: (id || '').trim(), slackId: ids[norm(name)] || '' };
  }).filter(Boolean);
}
// Only those holding the role right now. If Discord can't be checked this throws, so nobody gets in by accident.
export async function withRole(listed) {
  const role = (await discord('/roles')).find(r => letters(r.name) === 'exclusiveteam');
  if (!role) throw new Error('Exclusive Team role not found in Discord');
  // One request for the whole server, not one per person, so Discord doesn't rate-limit it.
  const holders = new Set();
  for (let after = '0', page; ; after = page.at(-1).user.id) {
    page = await discord('/members?limit=1000&after=' + after);
    for (const m of page) if (m.roles.includes(role.id)) holders.add(m.user.id);
    if (page.length < 1000) break;
  }
  return Object.assign(listed.filter(u => holders.has(u.discordId)), { boss: listed[0] });
}
export async function getStages() {
  const { pipelines } = await ghl('/opportunities/pipelines?locationId=' + env('GHL_LOCATION_ID'));
  const pipe = pipelines.find(p => norm(p.name) === norm(PIPELINE));
  const stage = n => pipe?.stages.find(s => norm(s.name) === norm(n))?.id;
  if (!stage(NEW) || !stage(CALLED)) throw new Error('Pipeline or stage was renamed in HighLevel');
  return { pipe, stage };
}
// Every open lead sitting in New Lead.
export async function listNew({ pipe, stage }) {
  const { opportunities = [] } = await ghl('/opportunities/search?' + new URLSearchParams({
    location_id: env('GHL_LOCATION_ID'), pipeline_id: pipe.id, pipeline_stage_id: stage(NEW), status: 'open', limit: '100' }));
  return opportunities.filter(o => o.pipelineStageId === stage(NEW) && o.status === 'open');
}
export async function getLead(contactId, stages) {
  const loc = env('GHL_LOCATION_ID');
  const [{ contact }, { pipe, stage }] = await Promise.all([ghl('/contacts/' + encodeURIComponent(contactId)), stages || getStages()]);
  const { opportunities = [] } = await ghl('/opportunities/search?' + new URLSearchParams({ location_id: loc, contact_id: contactId, pipeline_id: pipe.id }));
  const opp = opportunities.find(o => o.status === 'open') || opportunities[0];
  if (!opp) throw new Error('Lead is not in the pipeline');
  return {
    contactId, oppId: opp.id, isNew: opp.pipelineStageId === stage(NEW), calledStage: stage(CALLED),
    owner: contact.assignedTo || opp.assignedTo,
    // The same HighLevel step runs for a new lead and for each 5-minute hand-off; only a lead this young is new.
    fresh: !opp.createdAt || Date.now() - new Date(opp.createdAt) < 4 * 60_000, phone: contact.phone || 'no number',
    name: [contact.firstName, contact.lastName].filter(Boolean).join(' ') || opp.name || 'No name',
  };
}
export async function setOwner(lead, userId, stageId) {
  // The opportunity goes first: leaving New Lead is what stops HighLevel's 5-minute timer.
  await ghl('/opportunities/' + lead.oppId, 'PUT', { assignedTo: userId, ...(stageId && { pipelineStageId: stageId }) });
  await ghl('/contacts/' + lead.contactId, 'PUT', { assignedTo: userId });
}

export const post = (channel, text, blocks) => slack('chat.postMessage', { channel, text, ...(blocks && { blocks: JSON.stringify(blocks) }) });
const slackId = async user => user.slackId || slack('users.lookupByEmail', { email: user.email }).then(f => f.user.id, () => null);
// Marks who isn't in Slack (under their HighLevel email), so passed leads skip them. Any other Slack error doesn't count against anyone.
export async function withSlack(team) {
  await Promise.all(team.map(async u => {
    u.noSlack = !u.slackId && await slack('users.lookupByEmail', { email: u.email }).then(() => false, e => /users_not_found/.test(e.message));
  }));
  return team;
}
// Tags someone so Slack notifies them; just their name if they haven't joined Slack with their HighLevel email.
const tag = async user => { const id = user && await slackId(user); return id ? `<@${id}>` : esc(user ? fullName(user) : ''); };

export async function alertOwner(boss, text) {
  console.error(text);
  await post(CHANNEL, `${await tag(boss)} ${text}`).catch(async e => {
    console.error(e.message);
    const id = boss && await slackId(boss); // the channel is out of reach, so message the owner directly
    if (id) await post(id, text).catch(e => console.error(e.message));
  });
}
// Leads being re-dropped (redrop.mjs) have a record each: { c, owner, tried, at, ts, done }. One record per lead, and a
// change only goes through if nobody else changed it first, so a button tap and the timer can't both move the same lead.
export const records = () => getStore({ name: 'lead-redrop', consistency: 'strong' });
export async function claim(store, key, change) {
  const cur = await store.getWithMetadata(key, { type: 'json' });
  if (!cur || cur.data.done) return null;
  const next = { ...cur.data, ...change };
  return (await store.setJSON(key, next, { onlyIfMatch: cur.etag })).modified ? next : null;
}
// Who gets a passed lead next: never the boss, whoever has it now, or anyone who isn't in Slack. `again` starts the circle over once all have had it.
export function choices(team, from, tried, again) {
  const can = team.filter(u => u.id !== from && u.id !== team.boss.id && !u.noSlack);
  const left = can.filter(u => !tried.includes(u.id));
  return left.length || !again ? { left, tried } : { left: can, tried: [] };
}

// again = one of the re-dropped leads. Returns the Slack message's id, or undefined if it couldn't be posted.
export async function sendLead(lead, user, team, passed, tried, again) {
  const info = `${esc(lead.name)}, ${esc(lead.phone)}`, who = await tag(user);
  const value = JSON.stringify({ c: lead.contactId, t: [...new Set([...tried, user.id])], ...(again && { d: 1 }) });
  const head = passed ? 'Lead passed to' : again ? 'Lead for' : 'New lead for';
  const ping = passed || again ? '' : '<!channel> '; // new leads notify everyone in the channel, hand-offs only the person tagged
  const button = (label, id, style) => ({ type: 'button', text: { type: 'plain_text', text: label }, action_id: id, value, ...(style && { style }) });
  try {
    return (await post(CHANNEL, `${ping}${head} ${who}: ${info}`, [
      { type: 'section', text: { type: 'mrkdwn', text: `${ping}*${head}* ${who}\n*${info}*\nCall within 5 minutes, then tap *Called*, or this goes to someone else.` } },
      { type: 'actions', elements: [button('Called', 'lead_called', 'primary'), button('Not called', 'lead_not_called')] },
    ])).ts;
  } catch (e) {
    await alertOwner(team.boss, `Could not post the lead ${info} for ${esc(fullName(user))}. (${e.message})`);
  }
}

async function onNewLead(contactId) {
  const listed = await getListed();
  try {
    const team = await withRole(listed);
    const lead = await getLead(contactId);
    if (!lead.isNew) return;
    const user = team.find(u => u.id === lead.owner);
    if (!user) return await alertOwner(team.boss, `${esc(lead.name)}, ${esc(lead.phone)} isn't with anyone who has the Exclusive Team role. Reassign it in HighLevel.`);
    await sendLead(lead, user, team, !lead.fresh, []);
  } catch (e) { await alertOwner(listed[0], 'A new lead message failed: ' + e.message); }
}

async function onTap(p) {
  const say = (text, replace = true) => fetch(p.response_url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(replace ? { replace_original: true, text } : { replace_original: false, response_type: 'ephemeral', text }),
  });
  try {
    const action = p.actions[0], { c, t = [], d } = JSON.parse(action.value);
    const [team, lead, who] = await Promise.all([getListed().then(withRole), getLead(c), slack('users.info', { user: p.user.id })]);
    const me = team.find(u => u.slackId ? u.slackId === p.user.id : norm(u.email) === norm(who.user.profile?.email));
    if (!me) return await say("Only the Exclusive Team can use these buttons, so nothing changed. If you have that role in Discord, check that your Slack and HighLevel emails match.", false);
    const label = `${esc(lead.name)}, ${esc(lead.phone)}`;
    const owner = team.find(u => u.id === lead.owner);
    if (!lead.isNew) return await say(`${label}: already handled${owner ? ' by ' + esc(fullName(owner)) : ''}.`);

    if (action.action_id === 'lead_called') {
      await setOwner(lead, me.id, lead.calledStage);
      if (d) await records().setJSON(lead.oppId, { c, done: true }).catch(e => console.error(e.message)); // stops its timer
      return await say(`:white_check_mark: ${label}: called by ${esc(fullName(me))}. Moved to ${CALLED}.`);
    }
    if (lead.owner !== me.id) return await say(`This one is with ${owner ? esc(fullName(owner)) : 'someone else'}, so only they can pass it. If you called them, tap Called.`, false);
    const { left, tried } = choices(await withSlack(team), me.id, t, d);
    if (!left.length) {
      await alertOwner(team.boss, `Nobody has called ${label}. Everyone on the team has passed on it.`);
      return await say(`${label}: everyone has passed on this one.`);
    }
    const next = left[Math.floor(Math.random() * left.length)];
    // A re-dropped lead: take it off the timer first, so it isn't passed on twice at the same moment.
    if (d && !await claim(records(), lead.oppId, { at: Date.now() })) return await say('This lead just moved on, so nothing changed.', false);
    await setOwner(lead, next.id);
    const had = [...tried, me.id], ts = await sendLead(lead, next, team, true, had, d);
    if (d) await claim(records(), lead.oppId, { at: Date.now(), owner: next.id, tried: had, ts });
    await say(`${label}: passed from ${esc(fullName(me))} to ${esc(fullName(next))}.`);
  } catch (e) {
    console.error(e.message);
    await say(`That didn't go through, so please update this lead in HighLevel. (${e.message})`, false);
  }
}

export default async (req, context) => {
  const path = new URL(req.url).pathname, raw = await req.text();
  if (path.endsWith('/new')) {
    let b; try { b = JSON.parse(raw); } catch { return reply(400); }
    if (!env('LEADS_SECRET') || !same(b.customData?.secret || '', env('LEADS_SECRET'))) return reply(401);
    const id = b.customData.contact_id || b.contact_id;
    if (!id) return reply(400, 'contact_id missing');
    context.waitUntil(onNewLead(id).catch(e => console.error(e.message)));
    return reply(200, 'ok');
  }
  const ts = req.headers.get('x-slack-request-timestamp') || '';
  const sig = 'v0=' + createHmac('sha256', env('SLACK_SIGNING_SECRET')).update(`v0:${ts}:${raw}`).digest('hex');
  if (!env('SLACK_SIGNING_SECRET') || !(Math.abs(Date.now() / 1000 - ts) < 300) || !same(req.headers.get('x-slack-signature') || '', sig)) return reply(401);
  const p = JSON.parse(new URLSearchParams(raw).get('payload') || '{}');
  // Slack wants an answer within 3 seconds, so reply now and do the work after.
  if (p.type === 'block_actions' && /^lead_(not_)?called$/.test(p.actions?.[0]?.action_id)) context.waitUntil(onTap(p));
  return reply(200);
};

export const config = { path: ['/api/leads/new', '/api/leads/slack'], method: 'POST' };
