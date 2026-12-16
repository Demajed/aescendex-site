// Offline test of the XP rules with a fake database and fake Discord objects. Run: node test.js
const assert = require('assert');
const { createXp } = require('./xp');
const { levelFor, bar } = require('./levels');

const store = {};
const caps = { chat: 50, voice: 60 };
const used = {};
const db = {
  async addXp(id, name, kind, points) {
    const before = store[id] || 0;
    let give = points;
    if (caps[kind]) { const u = used[id + kind] || 0; give = Math.min(points, Math.max(caps[kind] - u, 0)); used[id + kind] = u + give; }
    store[id] = before + give;
    return { given: give, before, after: store[id] };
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
  assert.strictEqual(levelFor(99999).name, 'Prestige');
  assert.strictEqual(bar(50).length, 12);

  await xp.handleMessage(msg('a', 'hello team'));
  assert.strictEqual(store.a, 5, 'first message counts');
  await xp.handleMessage(msg('a', 'again right away'));
  assert.strictEqual(store.a, 5, 'cooldown blocks spam');
  clock += 60_000;
  await xp.handleMessage(msg('a', 'ok'));
  assert.strictEqual(store.a, 5, 'tiny messages ignored');
  await xp.handleMessage(msg('a', 'real message'));
  assert.strictEqual(store.a, 10, 'counts after a minute');
  await xp.handleMessage({ ...msg('b', 'bot talk'), author: { bot: true } });
  assert.strictEqual(store.b, undefined, 'bots ignored');

  for (let k = 0; k < 20; k++) { clock += 60_000; await xp.handleMessage(msg('a', 'grinding hard')); }
  assert.strictEqual(store.a, 50, 'chat capped at 50 a day');

  await xp.handleMessage(msg('c', 'closed my first deal!', 'wins', 1));
  assert.strictEqual(store.c, 30, 'win (25) + chat (5)');

  // Voice: two people talking earn XP; someone alone or deafened doesn't.
  const vc = (...ms) => ({ isVoiceBased: () => true, id: 'v' + ms.length, members: new Map(ms.map(m => [m.id, m])) });
  const deaf = { ...member('e'), voice: { selfDeaf: true } };
  const guild = { afkChannelId: 'afk', channels: { cache: new Map([
    ['v1', vc(member('d'), deaf)], ['v2', vc(member('f'))], ['t', { isVoiceBased: () => false }],
  ]) } };
  const got = await xp.voiceTick(guild);
  assert.deepStrictEqual(got, ['d'], 'only the non-deafened person in a shared call earns');

  // Level-up fires when crossing 100 XP.
  store.g = 98;
  await xp.handleMessage(msg('g', 'one more message'));
  assert.deepStrictEqual(ups.pop(), ['g', 'Initiate']);
  console.log('All XP tests passed');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
