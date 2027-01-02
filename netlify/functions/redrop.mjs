// Re-drop of the leads nobody has called: on Saturday, January 2, 2027 from 10:00 AM Central, every older lead still in
// New Lead goes back into Slack with its Called / Not called buttons. Not called within 5 minutes → next person, new
// post, old post removed, round and round until it's called or the day ends. Runs by itself every minute on those dates.
// Leads that arrive after CUTOFF belong to HighLevel's own rotation workflow and are left alone.
import { getListed, withRole, withSlack, fullName, getStages, listNew, getLead, setOwner, post, slack, sendLead, alertOwner, records, claim, choices, esc, CHANNEL } from './leads.mjs';

const START = Date.parse('2027-01-02T16:00:00Z'); // 10:00 AM Central, 8:00 AM Pacific
const END = Date.parse('2027-01-03T02:00:00Z');   // 8:00 PM Central, 9:00 PM Eastern
const CUTOFF = Date.parse('2027-01-02T06:30:00Z'); // HighLevel's rotation is finished with anything older than this by START
const TURN = 275_000; // 5 minutes, less a few seconds so the run on the fifth minute catches it
const BUDGET = 20_000; // Netlify stops a scheduled run at 30 seconds; whatever is left goes in the next minute's run
const isTest = name => /<test lead|dummy data/i.test(name || '');

export async function run(now = Date.now(), log = console) {
  const store = records(), from = Date.now(), time = () => Date.now() - from < BUDGET;
  if (now < START) { // before the start: only check that everything can be reached. Nothing is posted or changed.
    if (new Date(now).getUTCMinutes() % 10) return;
    const [team, stages] = await Promise.all([getListed().then(withRole).then(withSlack), getStages()]);
    await store.setJSON('check', { now });
    const ok = (await store.get('check', { type: 'json' }))?.now === now;
    const due = (await listNew(stages)).filter(o => Date.parse(o.createdAt) < CUTOFF && !isTest(o.name));
    return log.log(`Ready: ${due.length} leads waiting, ${team.length} people with the role, storage ${ok ? 'ok' : 'NOT OK'}, skipped because not in Slack: ${team.filter(u => u.noSlack).map(fullName).join(', ') || 'nobody'}`);
  }
  if (await store.get('over')) return;
  const started = await store.get('started', { type: 'json' });
  if (!started && now >= END) return;

  const wrapUp = async text => { if ((await store.setJSON('over', { now }, { onlyIfNew: true })).modified) await post(CHANNEL, text); };
  const stages = await getStages();
  const waiting = (await listNew(stages)).filter(o => Date.parse(o.createdAt) < CUTOFF && !isTest(o.name));
  if (now >= END) return waiting.length ? wrapUp(`That's it for today's lead rotation. Not called yet: ${waiting.length}. The buttons above still work.`) : wrapUp('Every lead in the rotation has been called. :tada:');

  const team = await withSlack(await withRole(await getListed()));
  if (!waiting.length && !started) return wrapUp('No leads are waiting in New Lead this morning.');
  if (!started && (await store.setJSON('started', { now }, { onlyIfNew: true })).modified) {
    await post(CHANNEL, `<!channel> Good morning! ${waiting.length === 1 ? '1 lead is' : waiting.length + ' leads are'} waiting for a call. Tap *Called* as soon as you call yours. After 5 minutes it goes to someone else.`);
  }

  const load = {}; // leads handed to each person in this run, so they spread out evenly
  const next = (list) => list.map(u => [load[u.id] || 0, Math.random(), u]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0]?.[2];
  const hand = async (lead, user, tried, passed) => {
    load[user.id] = (load[user.id] || 0) + 1;
    return sendLead(lead, user, team, passed, tried, true);
  };
  const open = new Set(waiting.map(o => o.id));

  for (const o of waiting) {
    if (!time()) break;
    const contactId = o.contactId || o.contact?.id;
    try {
      const rec = await store.get(o.id, { type: 'json' });
      if (rec?.done) continue;
      if (!rec) { // first drop: back to whoever has it, or to someone else if they can't take leads (not in Slack, no role, or the boss)
        if (!(await store.setJSON(o.id, { c: contactId, at: now, tried: [] }, { onlyIfNew: true })).modified) continue;
        const lead = await getLead(contactId, stages);
        if (!lead.isNew) continue;
        let user = team.find(u => u.id === lead.owner && u.id !== team.boss.id && !u.noSlack);
        if (!user) { user = next(choices(team, lead.owner, [], true).left); if (!user) throw new Error('nobody on the team has the role'); await setOwner(lead, user.id); }
        const ts = await hand(lead, user, [], false);
        await claim(store, o.id, { owner: user.id, ts });
      } else if (now - rec.at >= TURN) {
        if (!await claim(store, o.id, { at: now })) continue;
        const lead = await getLead(contactId, stages);
        const { left, tried } = choices(team, lead.owner, rec.tried, true), user = next(left);
        // Last look, in case someone tapped Called a moment ago.
        if (!lead.isNew || !user || (await store.get(o.id, { type: 'json' })).done) continue;
        await setOwner(lead, user.id);
        const had = [...tried, lead.owner].filter(Boolean), ts = await hand(lead, user, had, true);
        await claim(store, o.id, { owner: user.id, tried: had, ts });
        if (ts && rec.ts) await slack('chat.delete', { channel: CHANNEL, ts: rec.ts }).catch(e => log.error(e.message));
      }
    } catch (e) { log.error(`Lead ${o.id}: ${e.message}`); } // it gets another go in 5 minutes
  }

  // Moved out of New Lead by hand in HighLevel: take the buttons off its post.
  const { blobs } = await store.list();
  for (const { key } of blobs) {
    if (['check', 'started', 'over'].includes(key) || key.startsWith('alert') || open.has(key) || !time()) continue;
    const rec = await claim(store, key, { done: true });
    if (rec?.ts) await slack('chat.update', { channel: CHANNEL, ts: rec.ts, text: 'This lead has been handled in HighLevel.', blocks: '[]' }).catch(e => log.error(e.message));
  }
  if (!waiting.length) await wrapUp('Every lead in the rotation has been called. :tada:');
}

export default async () => {
  try { await run(); } catch (e) {
    console.error(e.message);
    const now = Date.now();
    if (now < START || now >= END) return;
    // Tell the boss, at most once an hour. The next minute's run tries again either way.
    const first = await records().setJSON('alert-' + new Date(now).getUTCHours(), { now }, { onlyIfNew: true }).catch(() => ({}));
    if (first.modified) await alertOwner((await getListed().catch(() => []))[0], 'The lead rotation hit a problem and is trying again: ' + esc(e.message));
  }
};

export const config = { schedule: '* * 2,3 1 *' };
