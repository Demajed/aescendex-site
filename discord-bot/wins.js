// Student wins: posts with a screenshot in the wins channel are read, sorted and saved so the
// "Student wins" page on aescendexco.com shows them. Screenshots are copied to Supabase Storage
// because Discord's own image links expire.

const KINDS = [
  ['Landed a seat', /\b(hired|landed|got (the|a|my) (job|role|seat|position|offer)|offer accepted|accepted (an|the) offer|onboard(ed|ing)?|first day|new (role|seat|position))\b/i],
  ['Closed a deal', /\b(clos(e|ed|ing)|deal|sale|sold|pif|paid in full|cash collected|collected|deposit|commission|payout|got paid|cash|g['’]?s|grand|bands|racks)\b|\d+\s?k\b/i],
  ['Booked calls', /\b(book(ed|ing)?|set (a |my )?(call|appointment)s?|appointments?|calls? (set|booked)|show(ed|s)? up)\b/i],
];

// Biggest dollar figure in the post: $5k, $5,000, 5k, $2.5k, 10K cash…
function amountIn(text) {
  let best = null;
  // Slang: "30 g's", "5 grand", "10 bands", "3 racks" = thousands
  for (const m of String(text).matchAll(/(\d+(?:\.\d+)?)\s?(g['’]?s|grand|bands|racks)\b/gi)) {
    const v = Math.round(parseFloat(m[1]) * 1000);
    if (v >= 50 && v <= 5_000_000 && (best === null || v > best)) best = v;
  }
  const re = /\$?\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s?(k|K)?\b/g;
  let m;
  while ((m = re.exec(text))) {
    const hasDollar = m[0].includes('$');
    const k = !!m[2];
    if (!hasDollar && !k) continue; // plain numbers ("3 calls") aren't money
    let v = parseFloat(m[1].replace(/,/g, ''));
    if (k) v *= 1000;
    if (v >= 50 && v <= 5_000_000 && (best === null || v > best)) best = Math.round(v);
  }
  return best;
}

function analyze(text) {
  const t = text || '';
  const kind = (KINDS.find(([, re]) => re.test(t)) || ['Milestone'])[0];
  return { kind, amount: amountIn(t) };
}

function createWins({ rpc, supabaseUrl, serviceKey, channelId, onWin = async () => {}, log = console }) {
  const isImage = a => (a.contentType || '').startsWith('image/') || /\.(png|jpe?g|gif|webp)$/i.test(a.name || '');

  async function store(att, msgId, n = 1) {
    try {
      const res = await fetch(att.url);
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      const ext = ((att.name || '').match(/\.(png|jpe?g|gif|webp)$/i) || ['.png'])[0].toLowerCase();
      const path = `${msgId}${n > 1 ? '-' + n : ''}${ext}`;
      const headers = { apikey: serviceKey, 'Content-Type': att.contentType || 'image/png', 'x-upsert': 'true' };
      if (serviceKey.startsWith('eyJ')) headers.Authorization = 'Bearer ' + serviceKey;
      const up = await fetch(`${supabaseUrl}/storage/v1/object/wins/${path}`, { method: 'POST', headers, body: buf });
      if (!up.ok) { log.error('Win image upload:', up.status, (await up.text()).slice(0, 150)); return null; }
      return `${supabaseUrl}/storage/v1/object/public/wins/${path}`;
    } catch (e) { log.error('Win image:', e.message); return null; }
  }

  async function save(msg, { fresh = false } = {}) {
    if (!channelId || msg.channelId !== channelId || !msg.guild || msg.author?.bot || msg.system) return false;
    const pics = msg.attachments ? [...msg.attachments.values()].filter(isImage) : [];
    if (!pics.length) return false;
    const member = msg.member || await msg.guild.members.fetch(msg.author.id).catch(() => null);
    const name = (member && member.displayName) || msg.author.username;
    const { kind, amount } = analyze(msg.content);
    const images = [];
    for (const [i, a] of pics.entries()) images.push(await store(a, msg.id, i + 1));
    const image = images[0];
    await rpc('bot_add_win', {
      p_msg: msg.id, p_discord: msg.author.id, p_name: name,
      p_avatar: (member || msg.author).displayAvatarURL({ size: 128, extension: 'png' }),
      p_content: (msg.content || '').slice(0, 2000), p_image: image, p_kind: kind, p_amount: amount,
      p_at: new Date(msg.createdTimestamp).toISOString(),
    });
    // More than one screenshot: save the full set too (wins-images.sql)
    if (images.length > 1) await rpc('bot_set_win_images', { p_msg: msg.id, p_images: images.filter(Boolean) }).catch(e => log.error('Win images:', e.message));
    log.log(`Win saved: ${name} · ${kind}${amount ? ' · $' + amount : ''}`);
    if (fresh && member) await onWin(member, { kind, amount, content: msg.content || '', url: msg.url }).catch(e => log.error('onWin', e.message));
    return true;
  }

  async function remove(msgId) { await rpc('bot_remove_win', { p_msg: msgId }); }

  // On start: pick up recent wins posted while the bot was offline.
  async function backfill(guild) {
    const ch = channelId && guild.channels.cache.get(channelId);
    if (!ch || !ch.isTextBased()) return;
    const msgs = await ch.messages.fetch({ limit: 100 }).catch(() => null);
    if (!msgs) return;
    let n = 0;
    for (const m of msgs.values()) if (await save(m).catch(e => { log.error('Win backfill:', e.message); return false; })) n++;
    log.log(`Wins backfill: ${n} saved`);
  }

  return { save, remove, backfill, analyze };
}

module.exports = { createWins, analyze, amountIn };
