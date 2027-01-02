// Offline test of the mastermind recordings reader. Run: node test-recordings.js
const assert = require('assert');
const { createRecordings, titleFrom } = require('./recordings');
assert.strictEqual(titleFrom('@everyone Mastermind going over Setting Secrets w/ <@1> https://fathom.video/share/x'), 'Setting Secrets');
assert.strictEqual(titleFrom('<@&2> Mastermind going over student portal w/ <@1>\nhttps://www.loom.com/share/x'), 'Student portal');
assert.strictEqual(titleFrom('https://fathom.video/share/x'), 'Mastermind session');
assert.strictEqual(titleFrom('@everyone Mastermind w/ <@1>'), 'Mastermind session');
const guild = { ownerId: 'own' };
const mem = id => ({ id, guild, permissions: { has: () => false }, roles: { cache: [] } });
const msg = (id, content, who = 'own', extra = {}) => ({ id: String(id), content, author: { id: who, bot: who === 'bot' }, member: mem(who), createdTimestamp: 1.7e12 + id * 1000, embeds: [], ...extra });
const all = [msg(1, 'https://fathom.video/share/aa-_1'), msg(2, '@everyone Mastermind w/ <@1>'),
  msg(3, 'Mastermind going over Mocks https://www.loom.com/share/bb.', 'own', { embeds: [{ url: 'https://www.loom.com/share/bb', thumbnail: { url: 'https://cdn.loom.com/t.gif' } }] }),
  msg(4, 'look https://www.loom.com/share/student', 'stu'), msg(5, 'https://www.loom.com/share/b', 'bot'), msg(6, 'notes https://example.com/x')];
for (let i = 10; i < 240; i++) all.push(msg(i, 'chat'));
all.push(msg(300, 'Mastermind: Newest https://youtu.be/abcdefghijk'));
const ch = { id: 'c', name: '🪎・mastermind-chamber', isTextBased: () => true, messages: { fetch: async ({ limit, before }) => {
  if (ch.fail && before) throw new Error('discord down');
  return new Map(all.filter(m => !before || +m.id < +before).sort((a, b) => b.id - a.id).slice(0, limit).map(m => [m.id, m])); } } };
guild.channels = { cache: Object.assign(new Map([['c', ch]]), { find: f => (f(ch) ? ch : undefined) }) };
guild.members = { fetch: async id => mem(id) };
(async () => {
  const calls = []; const quiet = { log() {}, error() {} };
  const r = createRecordings({ rpc: async (f, a) => { calls.push(a.p_items); return a.p_items.length; }, log: quiet });
  const items = await r.sync(guild);
  assert.deepStrictEqual(items.map(i => [i.title, i.url]), [['Mastermind session', 'https://fathom.video/share/aa-_1'], ['Mocks', 'https://www.loom.com/share/bb'], ['Newest', 'https://youtu.be/abcdefghijk']]);
  assert.strictEqual(items[1].thumb, 'https://cdn.loom.com/t.gif');
  ch.fail = true; await assert.rejects(r.sync(guild)); assert.strictEqual(calls.length, 1, 'a failed read never syncs'); ch.fail = false;
  r.changed({ guild, channelId: 'other' }, 1); r.changed({ guild, channelId: 'c' }, 5); r.changed({ guild, channelId: 'c' }, 5);
  await new Promise(s => setTimeout(s, 60)); assert.strictEqual(calls.length, 2, 'changes are grouped, other channels ignored');
  console.log('All recordings tests passed');
})().catch(e => { console.error('FAIL', e); process.exit(1); });
