// Mastermind confirmations: when the owner or staff mention a mastermind in an announcements channel,
// the bot ties it to the next session (Thursdays & Sundays, 6:00 PM Pacific), saves it, and reacts ✅.
// The website countdown then shows that session as confirmed.
const ADMINISTRATOR = 8n, MANAGE_GUILD = 32n; // Discord permission bits

const TZ = 'America/Los_Angeles', DAYS = [0, 4], HOUR = 18, LIVE_MIN = 90;
const KEYWORD = /master\s*-?\s*mind/i;
const STAFF_ROLE = /executive|coach/i;

const fmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short' });
const wall = t => { const o = {}; for (const p of fmt.formatToParts(new Date(t))) o[p.type] = p.value; return o; };
const offset = t => { const w = wall(t); return Date.UTC(+w.year, +w.month - 1, +w.day, +w.hour, +w.minute, +w.second) - Math.floor(t / 1000) * 1000; };
const at = (y, mo, d, h) => { let t = Date.UTC(y, mo, d, h); t -= offset(t); return Date.UTC(y, mo, d, h) - offset(t); };
const WD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

// The session a message posted at time `now` is about: the next one, or the one happening right now.
function sessionFor(now) {
  const w = wall(now), dow = WD[w.weekday];
  for (let k = 0; k <= 7; k++) {
    if (!DAYS.includes((dow + k) % 7)) continue;
    const start = at(+w.year, +w.month - 1, +w.day + k, HOUR);
    if (now < start + LIVE_MIN * 60000) return start;
  }
  return null;
}

const isAnnouncements = (ch, id) => !!ch && (id ? ch.id === id : /announce/i.test(ch.name || ''));

function canAnnounce(member) {
  if (!member) return false;
  if (member.id === member.guild.ownerId) return true;
  if (member.permissions && (member.permissions.has(ADMINISTRATOR) || member.permissions.has(MANAGE_GUILD))) return true;
  return member.roles.cache.some(r => STAFF_ROLE.test(r.name));
}

function create({ rpc, channelId }) {
  async function handle(msg, { react = true } = {}) {
    if (msg.author.bot || !isAnnouncements(msg.channel, channelId)) return false;
    const text = [msg.content, ...msg.embeds.map(e => `${e.title || ''} ${e.description || ''}`)].join(' ');
    if (!KEYWORD.test(text)) return false;
    const member = msg.member || await msg.guild.members.fetch(msg.author.id).catch(() => null);
    if (!canAnnounce(member)) return false;
    const start = sessionFor(msg.createdTimestamp);
    if (!start) return false;
    await rpc('bot_mastermind_post', {
      p_message: msg.id, p_channel: msg.channelId, p_author: msg.author.username,
      p_content: text.trim().slice(0, 300), p_posted: new Date(msg.createdTimestamp).toISOString(), p_session: new Date(start).toISOString(),
    });
    if (react && !msg.reactions.cache.get('✅')?.me) await msg.react('✅').catch(() => {});
    console.log(`Mastermind confirmed for ${new Date(start).toISOString()} (message ${msg.id})`);
    return true;
  }

  // On startup, look back through recent announcements so nothing posted while the bot was offline is missed.
  async function backfill(guild) {
    const chans = guild.channels.cache.filter(c => c.isTextBased && c.isTextBased() && isAnnouncements(c, channelId));
    for (const ch of chans.values()) {
      const msgs = await ch.messages.fetch({ limit: 30 }).catch(() => null);
      if (!msgs) continue;
      const cutoff = Date.now() - 8 * 86400000;
      for (const m of [...msgs.values()].reverse()) if (m.createdTimestamp > cutoff) await handle(m).catch(e => console.error('mastermind backfill', e.message));
    }
  }
  return { handle, backfill };
}

module.exports = { create, sessionFor, canAnnounce, isAnnouncements, KEYWORD };
