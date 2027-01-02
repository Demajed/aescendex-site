// Offline test of the accountability DMs. Run: node test-activity.js
const assert = require('assert');
const Module = require('module'), load = Module._load;
Module._load = (n, ...a) => n === './members' ? { allMembers: async g => g.people } : load(n, ...a);
const { createActivity } = require('./activity');
class E { constructor() { this.d = { fields: [] }; } setColor() { return this; } setTimestamp() { return this; } setTitle(t) { this.d.title = t; return this; } setDescription(t) { this.d.text = t; return this; } setFooter(f) { this.d.footer = f; return this; } addFields(...f) { this.d.fields.push(...f); return this; } }
const DAY = 86400000, real = Date.now;
let now = Date.parse('2027-01-02T18:30:00Z'); // 10:30am Pacific
const D = Date; global.Date = class extends D { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } };
const coll = a => ({ some: f => a.some(f), find: f => a.find(f), get: id => a.find(x => x.id === id) });
const person = (id, roles = []) => { const box = []; return { id, displayName: id, user: { bot: false }, roles: { cache: coll(roles.map(name => ({ name }))) }, box, toString: () => '@' + id,
  createDM: async () => { if (id === 'closed') throw Error('closed'); return { messages: { fetch: async () => new Map(box.map((m, i) => [i, m])) }, send: async m => box.push({ author: { id: 'bot' }, createdTimestamp: now, embeds: m.embeds.map(e => ({ ...e.d, footer: e.d.footer })) }) }; } }; };
const ids = { fine: [0, 0], skips: [1, 3], almost: [1, 2], gone: [5, 9], goneoff: [5, 9], team: [1, 9], off: [1, 8], closed: [1, 4], coach: [30, 30], owner: [30, 30] };
const people = new Map(Object.keys(ids).map(k => [k, person(k, k === 'coach' ? ['Head Coach'] : k === 'team' ? ['《 EXCLUSIVE TEAM 》'] : [])]));
const posts = []; const ch = { id: 'sys', name: 'system-data', isTextBased: () => true, send: async m => posts.push(m.embeds[0].d) };
const g = { ownerId: 'owner', people, channels: { cache: coll([ch, { id: 'cc', name: 'daily-commitments', isTextBased: () => true }]) } };
let t0 = now; const at = d => new D(t0 - d * DAY - 1000).toISOString();
const db = { rpc: async f => f === 'bot_checkin_state' ? ['off', 'goneoff'].map(discord_id => ({ discord_id, checkins_off: true })) : Object.entries(ids).map(([k, [a, c]]) => ({ discord_id: k, last_active: at(a), last_commitment: at(c) })) };
const make = () => createActivity({ client: { user: { id: 'bot' }, guilds: { cache: { get: () => g } } }, db, guildId: 'g', reportChannelId: 'sys', EmbedBuilder: E, portal: '', log: { log() {}, error() {} }, pause: async () => {} });
const counts = () => Object.fromEntries([...people].filter(([, p]) => p.box.length).map(([k, p]) => [k, p.box.length]));
(async () => {
  let a = make(); const go = async () => { await a.nudgeInactive(); await a.pushCommitments(); };
  await go(); assert.deepStrictEqual(counts(), { skips: 1, gone: 1, goneoff: 1 });
  const text = k => { const e = people.get(k).box[0].embeds[0]; return e.title + ' ' + e.text; };
  assert.match(text('skips'), /3 days.*accountable.*<#cc>/s); assert.match(text('gone'), /5 days.*executive will be contacting you soon.*Ask questions/s);
  assert(posts.some(p => /Commitment/.test(p.title) && p.fields.some(f => f.value === '@closed')));
  await go(); a = make(); await go(); assert.deepStrictEqual(counts(), { skips: 1, gone: 1, goneoff: 1 }); // same day, and after a restart
  now += DAY; await go(); assert.deepStrictEqual(counts(), { skips: 2, gone: 2, goneoff: 1, almost: 1 }); // both daily; inactivity only once with check-ins off
  ids.skips[1] = -2; ids.gone[0] = -2; ids.gone[1] = -2; now += DAY; await go(); assert.strictEqual(counts().skips, 2); assert.strictEqual(counts().gone, 2); // posted, or active again: reminders stop
  now = Date.parse('2027-01-10T05:00:00Z'); a = make(); const before = JSON.stringify(counts()); await go(); assert.strictEqual(JSON.stringify(counts()), before); // never at night
  console.log('All activity tests passed');
})().catch(e => { console.error(e); process.exit(1); });
