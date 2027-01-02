// Mastermind recordings: every video link the owner or staff post in #mastermind-chamber is listed on the
// Mastermind page of aescendexco.com, oldest first. The whole channel is re-read on start and after any change
// there, so new posts, edits and deletions all carry over.
const { canAnnounce } = require('./mastermind');

const LINK = /https?:\/\/[^\s<>()|]+/gi;
const VIDEO = /^https:\/\/(?:www\.)?(?:fathom\.video\/share\/|loom\.com\/share\/|youtu\.be\/|youtube\.com\/(?:watch|live|shorts)|vimeo\.com\/\d|drive\.google\.com\/file\/|[\w-]+\.zoom\.us\/rec\/)/i;

// "@everyone Mastermind going over Setting Secrets w/ @Majé" → "Setting Secrets"
function titleFrom(text) {
  const t = String(text || '').replace(LINK, ' ').replace(/<[@#:a][^>]*>|@(?:everyone|here)/g, ' ')
    .replace(/\s+/g, ' ').trim()
    .replace(/^master\s?mind\b[\s:,-]*/i, '').replace(/^(?:going|went|go) over\s+/i, '').replace(/\s*(?:\bw\/|\bwith)\s*$/i, '').replace(/^(?:w\/|with\b)\s*/i, '')
    .replace(/[\s:,.-]+$/, '').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1, 120) : 'Mastermind session';
}

function parse(msg) {
  const links = [...new Set((String(msg.content || '').match(LINK) || []).map(u => u.replace(/[.,!]+$/, '')))].filter(u => VIDEO.test(u));
  return links.map(url => {
    const e = (msg.embeds || []).find(x => x.url && x.url.split('?')[0] === url.split('?')[0]);
    const pic = e && ((e.thumbnail && e.thumbnail.url) || (e.image && e.image.url));
    return { msg: msg.id, url, title: titleFrom(msg.content), thumb: /^https:\/\//.test(pic || '') ? pic : null, at: new Date(msg.createdTimestamp).toISOString() };
  });
}

function createRecordings({ rpc, channelId, log = console }) {
  const find = guild => (channelId && guild.channels.cache.get(channelId)) ||
    guild.channels.cache.find(c => c.isTextBased && c.isTextBased() && /mastermind-?chamber/i.test(c.name || ''));

  async function sync(guild) {
    const ch = find(guild);
    if (!ch) { log.error('Recordings: #mastermind-chamber not found'); return null; }
    const items = [];
    let before;
    for (;;) { // if Discord fails part-way this throws, so a half-read channel never wipes the list
      const page = [...(await ch.messages.fetch(before ? { limit: 100, before } : { limit: 100 })).values()];
      for (const m of page) {
        const found = m.author.bot ? [] : parse(m);
        if (!found.length) continue;
        const member = m.member || await guild.members.fetch(m.author.id).catch(() => null);
        if (canAnnounce(member)) items.push(...found);
      }
      if (page.length < 100) break;
      before = page.reduce((a, b) => (BigInt(a.id) < BigInt(b.id) ? a : b)).id;
    }
    items.sort((a, b) => a.at.localeCompare(b.at));
    const n = await rpc('bot_sync_recordings', { p_items: items });
    log.log(`Recordings: ${n} on the Mastermind page`);
    return items;
  }

  // Discord adds link previews a moment after the post, so wait for things to settle, then re-read once.
  let timer = null;
  function changed(msg, wait = 8000) {
    const ch = msg.guild && find(msg.guild);
    if (!ch || msg.channelId !== ch.id) return;
    clearTimeout(timer);
    timer = setTimeout(() => sync(msg.guild).catch(e => log.error('Recordings:', e.message)), wait);
  }
  return { sync, changed };
}

module.exports = { createRecordings, parse, titleFrom };
