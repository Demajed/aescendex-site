// Offline test of the XP rules with a fake database and fake Discord objects. Run: node test.js
const assert = require('assert');
const { createXp } = require('./xp');
const { levelFor, bar } = require('./levels');

const store = {}, counts = {}, used = {};
const db = {
  async addXp(id, name, kind, points) {
    const before = store[id] || 0; let give = points;
    if (kind === 'voice') { const u = used[id + kind] || 0; give = Math.min(points, Math.max(6 - u, 0)); used[id + kind] = u + give; }
    store[id] = before + give; return { given: give, before, after: store[id] };
  },
  async countMessage(id) {
    counts[id] = (counts[id] || 0) + 1;
    if (counts[id] % 200) return { given: 0, count: counts[id] };
    const before = store[id] || 0; store[id] = before + 5; return { given: 5, before, after: store[id] };
  },
};
let clock = 0;
const ups = [];
const xp = createXp({ db, now: () => clock, winsChannelId: 'wins', onLevelUp: async (m, l) => ups.push([m.id, l.name]) });
const member = id => ({ id, displayName: 'u' + id, user: { bot: false }, voice: { selfDeaf: false, serverDeaf: false } });
const msg = (id, content, channelId = 'gen', files = 0) => ({ guild: {}, author: { bot: false }, member: member(id), content, channelId, channel: {}, attachments: { size: files } });

(async () => {
  assert.strictEqual(levelFor(0).name, 'Beginner');
  assert.strictEqual(levelFor(100).name, 'Initiate');
  assert.strictEqual(levelFor(99999).name, 'Aescend');
  assert.strictEqual(levelFor(7499).name, 'Prestige');
  assert.strictEqual(bar(50).length, 12);

  for (let k = 0; k < 199; k++) { clock += 10_000; await xp.handleMessage(msg('a', 'real message')); }
  assert.strictEqual(store.a, undefined, 'no XP before 200 messages');
  clock += 10_000; await xp.handleMessage(msg('a', 'number two hundred'));
  assert.strictEqual(store.a, 5, '5 XP at 200 messages');
  await xp.handleMessage(msg('a', 'spam right away'));
  assert.strictEqual(counts.a, 200, 'spam within 10 seconds does not count');
  clock += 10_000; await xp.handleMessage(msg('a', 'ok'));
  assert.strictEqual(counts.a, 200, 'tiny messages ignored');
  await xp.handleMessage({ ...msg('b', 'bot talk'), author: { bot: true } });
  assert.strictEqual(counts.b, undefined, 'bots ignored');

  clock += 10_000; await xp.handleMessage(msg('c', 'closed my first deal!', 'wins', 1));
  assert.strictEqual(store.c, 10, 'win gives 10');

  const vc = (...ms) => ({ isVoiceBased: () => true, id: 'v' + ms.length, members: new Map(ms.map(m => [m.id, m])) });
  const deaf = { ...member('e'), voice: { selfDeaf: true } };
  const guild = { afkChannelId: 'afk', channels: { cache: new Map([['v1', vc(member('d'), deaf)], ['v2', vc(member('f'))], ['t', { isVoiceBased: () => false }]]) } };
  for (let m = 0; m < 9; m++) await xp.voiceTick(guild);
  assert.strictEqual(store.d, undefined, 'no voice XP before 10 minutes');
  await xp.voiceTick(guild);
  assert.strictEqual(store.d, 1, '1 XP at 10 minutes');
  for (let m = 0; m < 100; m++) await xp.voiceTick(guild);
  assert.strictEqual(store.d, 6, 'voice capped at 6 a day');
  assert.strictEqual(store.e, undefined, 'deafened people earn nothing');
  assert.strictEqual(store.f, undefined, 'alone in voice earns nothing');

  store.g = 99; counts.g = 199; clock += 10_000;
  await xp.handleMessage(msg('g', 'level me up'));
  assert.deepStrictEqual(ups.pop(), ['g', 'Initiate']);
  console.log('All XP tests passed');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
