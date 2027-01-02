// Offline test: a win with several screenshots keeps all of them. Run: node test-wins.js
const assert = require('assert');
const { createWins } = require('./wins');
const calls = [], up = [];
global.fetch = async (u, o) => { if (o && o.method === 'POST') { up.push(u.split('/wins/')[1]); return new Response('{}'); } return new Response('img'); };
const w = createWins({ rpc: async (f, a) => calls.push([f, a]), supabaseUrl: 'https://s', serviceKey: 'k', channelId: 'c', log: { log() {}, error(...a) { throw Error(a.join(' ')); } } });
const pic = (name, contentType = 'image/png') => ({ name, url: 'https://cdn/' + name, contentType });
const msg = (id, ...a) => ({ id, channelId: 'c', guild: {}, content: 'Calm 30 g’s on the day', createdTimestamp: 1, attachments: new Map(a.map((x, i) => [i, x])), author: { id: 'u' }, member: { displayName: 'Ann', displayAvatarURL: () => '' } });
(async () => {
  await w.save(msg('1', pic('a.png'), pic('v.mp4', 'video/mp4'), pic('b.jpg')));
  assert.deepStrictEqual(up, ['1.png', '1-2.jpg']); assert.strictEqual(calls[0][1].p_image, 'https://s/storage/v1/object/public/wins/1.png'); assert.strictEqual(calls[0][1].p_amount, 30000);
  assert.deepStrictEqual(calls[1], ['bot_set_win_images', { p_msg: '1', p_images: ['https://s/storage/v1/object/public/wins/1.png', 'https://s/storage/v1/object/public/wins/1-2.jpg'] }]);
  calls.length = 0; await w.save(msg('2', pic('a.png'))); assert.strictEqual(calls.length, 1); assert.strictEqual(await w.save(msg('3')), false);
  console.log('All win tests passed');
})().catch(e => { console.error(e); process.exit(1); });
