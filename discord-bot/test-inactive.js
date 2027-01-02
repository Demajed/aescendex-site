// Offline test of the Inactive role. Run: node test-inactive.js
const assert = require('assert');
const { createInactive } = require('./inactive');
class E { constructor() { this.f = []; } setColor() { return this; } setTitle() { return this; } setTimestamp() { return this; } addFields(x) { this.f.push(x); return this; } }
const DAY = 86400000, posts = [], errs = [];
const mk = (names, perms = true) => { // names: lowest role first
  const roles = new Map(); const add = (name, x = {}) => { const r = { id: name, name, position: roles.size, color: 0, hoist: false, managed: false, edit: async x => {}, comparePositionTo(o) { return this.position - o.position; }, ...x }; roles.set(name, r); return r; };
  add('g'); names.forEach(n => add(n)); roles.find = f => [...roles.values()].find(f);
  const g = { id: 'g', moves: 0, roles: { cache: roles, fetch: async () => {}, create: async o => { for (const r of roles.values()) if (r.position >= 1) r.position++; return add(o.name, { ...o, position: 1 }); },
    setPositions: async l => { g.moves++; for (const { role, position } of l) roles.get(role).position = position; } },
    members: { cache: new Map(), me: { permissions: { has: () => perms }, roles: { get highest() { return roles.get('BOT'); } } } },
    channels: { cache: new Map([['sys', { isTextBased: () => true, send: async m => { assert.deepStrictEqual(m.allowedMentions, { parse: [] }); posts.push(m.embeds[0].f); } }]]) } };
  g.person = (id, has, joined = 0) => { const c = new Map(has.map(n => [n, roles.get(n)])); c.some = f => [...c.values()].some(f);
    const m = { id, guild: g, joinedTimestamp: joined, user: { bot: false, tag: id }, toString: () => '@' + id, roles: { cache: c, add: async r => c.set(r.id, r), remove: async r => c.delete(r.id) } }; g.members.cache.set(id, m); return m; };
  g.order = () => [...roles.values()].sort((a, b) => a.position - b.position).map(r => r.name).slice(1);
  return g;
};
const SET = '《 APPOINTMENT SETTER 》', CLO = '《 REMOTE CLOSER 》', HTS = '《 HTS STUDENT/MEMBER 》';
const make = () => createInactive({ reportChannelId: 'sys', EmbedBuilder: E, log: { log() {}, error: (...a) => errs.push(a.join(' ')) } });
(async () => {
  let g = mk(['💰 Closer', '🎯 Setter', 'CERTIFIED', HTS, SET, CLO, 'Coach', 'BOT', 'Founder']), i = make();
  const quiet = g.person('quiet', ['💰 Closer', 'CERTIFIED', HTS]), edge = g.person('edge', [HTS]), rejoin = g.person('rejoin', [HTS], Date.now() - DAY), chatty = g.person('chatty', [HTS]),
    setter = g.person('setter', ['🎯 Setter', HTS, SET]), closer = g.person('closer', [HTS, CLO]), unknown = g.person('unknown', []);
  const list = [quiet, edge, rejoin, chatty, setter, closer, unknown], ago = d => ({ last_active: new Date(Date.now() - d * DAY - 1000).toISOString() });
  await i.ensure(g, list);
  assert.deepStrictEqual(g.order(), ['💰 Closer', '🎯 Setter', 'CERTIFIED', HTS, 'Inactive', SET, CLO, 'Coach', 'BOT', 'Founder']); // on top of what they hold, rest in the same order
  assert.deepStrictEqual(g.roles.cache.get('Inactive').permissions, []); assert(g.roles.cache.get('Inactive').hoist);
  await i.ensure(g, list); assert.strictEqual(g.moves, 1); assert.strictEqual(g.roles.cache.size, 11); // nothing to do the second time
  const state = new Map([['quiet', ago(14)], ['edge', ago(13.9)], ['rejoin', ago(40)], ['chatty', ago(40)], ['setter', ago(40)], ['closer', ago(40)]]), now = new Map([['chatty', Date.now()]]);
  const gray = () => list.filter(m => m.roles.cache.has('Inactive')).map(m => m.id), give = m => m.roles.cache.set('Inactive', g.roles.cache.get('Inactive'));
  await i.sweep(g, list, state, now);
  assert.deepStrictEqual(gray(), ['quiet']); assert.strictEqual(quiet.roles.cache.size, 4); assert.match(posts[0][0].value, /^@quiet · 14 days$/); // the Closer rank doesn't exempt
  await i.sweep(g, list, state, now); assert.strictEqual(posts.length, 1); // no repeat post
  await i.changed(quiet); assert.deepStrictEqual(gray(), ['quiet']);
  quiet.roles.cache.set(SET, g.roles.cache.get(SET)); await i.changed(quiet); assert.deepStrictEqual(gray(), []); assert.match(posts[1][0].value, /setter or closer/); // became a setter
  quiet.roles.cache.delete(SET); give(quiet);
  await Promise.all([i.active(quiet), i.active(quiet), i.active(edge)]); assert.deepStrictEqual(gray(), []); assert.strictEqual(posts.length, 3); // writes again: off at once
  give(quiet); state.set('quiet', ago(0)); give(closer); await i.sweep(g, list, state, now); assert.deepStrictEqual(gray(), []);
  give(quiet); await i.sweep(g, list.slice(1), state, now); assert.deepStrictEqual(gray(), []); // became staff
  // bot too low: goes as high as it can, others stay put, and it says what to drag, once
  g = mk(['Beginner', 'BOT', 'CERTIFIED', HTS, SET]); i = make(); const a = [g.person('a', ['Beginner', 'CERTIFIED', HTS])]; await i.ensure(g, a); await i.ensure(g, a);
  assert.deepStrictEqual(g.order(), ['Beginner', 'Inactive', 'BOT', 'CERTIFIED', HTS, SET]); assert.strictEqual(errs.length, 1); assert.match(errs[0], /drag "BOT" above "《 HTS/);
  const bot = g.roles.cache.get('BOT'); bot.position = 9; await i.ensure(g, a); assert.deepStrictEqual(g.order(), ['Beginner', 'CERTIFIED', HTS, 'Inactive', SET, 'BOT']); // after the drag it fixes itself
  g = mk(['Beginner', 'BOT'], false); assert.strictEqual(await make().ensure(g, []), null); assert.strictEqual(g.roles.cache.size, 3); // no permission: nothing made
  // rank roles mixed in with the server's own (as on Jan 1): back together at the bottom, the rest untouched, and stable
  g = mk(['Beginner', 'Aescendex', 'Initiate', 'CERTIFIED', HTS, 'Inactive', 'Prestige', SET, 'Aescend', CLO, 'BOT', 'Whop']); const R = ['Beginner', 'Initiate', 'Prestige', 'Aescend'].map(n => g.roles.cache.get(n));
  const { placeRanks } = require('./levels'); for (let k = 0; k < 2; k++) await placeRanks(g, R, g.roles.cache.get('BOT'));
  assert.deepStrictEqual(g.order(), ['Beginner', 'Initiate', 'Prestige', 'Aescend', 'Aescendex', 'CERTIFIED', HTS, 'Inactive', SET, CLO, 'BOT', 'Whop']); assert.strictEqual(g.moves, 1);
  await make().ensure(g, [g.person('z', ['Aescend', HTS])]); assert.strictEqual(g.moves, 1); // the two agree, so they never undo each other
  console.log('All inactive role tests passed');
})().catch(e => { console.error(e); process.exit(1); });
