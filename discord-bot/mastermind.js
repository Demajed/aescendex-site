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

// "CANCEL 12/24", "CANCEL Dec 24", "CANCEL 2026-12-24" (CANCEL must be all caps) → the meet start for that date.
// Returns { start } for a meet day, { day } for a date with no meet, or null if the message isn't a cancel.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function parseCancel(text, now = Date.now()) {
  const m = /(?:^|\s)CANCEL\b[\s:,-]*(.+)/.exec(text || '');
  if (!m) return null;
  const s = m[1].trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1');
  let y = null, mo = null, d = null, r;
  if ((r = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) [y, mo, d] = [+r[1], +r[2], +r[3]];
  else if ((r = /^(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?/.exec(s))) [mo, d, y] = [+r[1], +r[2], r[3] ? +r[3] : null];
  else if ((r = /^(?:[a-z]+,?\s+)?([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?/.exec(s)) && MONTHS.includes(r[1])) [mo, d, y] = [MONTHS.indexOf(r[1]) + 1, +r[2], r[3] ? +r[3] : null];
  else return null;
  if (y !== null && y < 100) y += 2000;
  if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return null;
  const w = wall(now);
  if (y === null) { // no year: the next time that date comes around (today counts)
    y = +w.year;
    if (Date.UTC(y, mo - 1, d) < Date.UTC(+w.year, +w.month - 1, +w.day)) y++;
  }
  const start = at(y, mo - 1, d, HOUR);
  const wd = WD[wall(start).weekday];
  return DAYS.includes(wd) ? { start } : { day: start };
}
const cancelTag = start => `Mastermind cancelled · ${new Date(start).toISOString()}`;
const dayLabel = t => new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(t));

function create({ rpc, channelId, systemChannelId }) {
  // Owner or staff types "CANCEL <date>" anywhere in the server: that meet gets no student reminder,
  // and the bot confirms in #system-data (which is also where it remembers the cancellation).
  async function cancel(msg, EmbedBuilder) {
    if (msg.author.bot) return false;
    const c = parseCancel(msg.content);
    if (!c) return false;
    const member = msg.member || await msg.guild.members.fetch(msg.author.id).catch(() => null);
    if (!canAnnounce(member)) return false;
    const sys = msg.guild.channels.cache.get(systemChannelId);
    if (!sys) { console.error('Mastermind cancel: #system-data not found'); return false; }
    const embed = new EmbedBuilder();
    if (c.start) {
      embed.setColor(0xFF45B5).setTitle(`❌ Mastermind cancelled: ${dayLabel(c.start)}`)
        .setDescription(`Students **won't** get the 2-hour reminder for the ${dayLabel(c.start)} 6:00 PM meet.\nCancelled by ${member.displayName}.`)
        .setFooter({ text: cancelTag(c.start) });
    } else {
      embed.setColor(0xF3C969).setTitle(`⚠️ No meet on ${dayLabel(c.day)}`)
        .setDescription('Masterminds run Thursdays and Sundays at 6:00 PM Pacific, so nothing was cancelled. Check the date and try again.');
    }
    await sys.send({ embeds: [embed] });
    if (c.start) await msg.react('❌').catch(() => {});
    console.log(c.start ? `Mastermind cancelled for ${new Date(c.start).toISOString()}` : 'Mastermind cancel: not a meet day');
    return true;
  }

  async function isCancelled(guild, start) {
    const sys = guild.channels.cache.get(systemChannelId);
    if (!sys) return false;
    const recent = await sys.messages.fetch({ limit: 100 }).catch(() => null);
    return !!recent && [...recent.values()].some(m => m.author.id === guild.client.user.id && m.embeds.some(e => e.footer && e.footer.text === cancelTag(start)));
  }

  async function handle(msg, { react = true } = {}) {
    if (msg.author.bot || !isAnnouncements(msg.channel, channelId)) return false;
    if (parseCancel(msg.content)) return false; // a cancel isn't a confirmation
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
  // 2 hours before every session, ping everyone in announcements. Checks Discord first so a restart never double-posts.
  const REMIND_BEFORE = 2 * 3600000, REMIND_WINDOW = 30 * 60000;
  async function remind(guild, EmbedBuilder, now = Date.now()) {
    const start = reminderDue(now, REMIND_BEFORE, REMIND_WINDOW);
    if (!start) return false;
    if (await isCancelled(guild, start)) return false;
    const ch = guild.channels.cache.find(c => c.isTextBased && c.isTextBased() && isAnnouncements(c, channelId));
    if (!ch) { console.error('Mastermind reminder: no announcements channel found'); return false; }
    const tag = `Mastermind reminder · ${new Date(start).toISOString()}`;
    const recent = await ch.messages.fetch({ limit: 30 }).catch(() => null);
    if (recent && [...recent.values()].some(m => m.author.id === guild.client.user.id && m.embeds.some(e => e.footer && e.footer.text === tag))) return false;
    const unix = Math.floor(start / 1000);
    const embed = new EmbedBuilder().setColor(0xF3C969).setTitle('⏰ Mastermind starts in 2 hours')
      .setDescription(`Today at **6:00 PM Pacific** (<t:${unix}:t> your time, <t:${unix}:R>).\n\nBring your questions, your numbers and your toughest calls. See you there.`)
      .setFooter({ text: tag });
    await ch.send({ content: '@everyone', embeds: [embed], allowedMentions: { parse: ['everyone'] } });
    console.log(`Mastermind reminder sent for ${new Date(start).toISOString()}`);
    return true;
  }
  return { handle, backfill, remind, cancel, isCancelled };
}

// The session whose reminder time (start minus `before`) fell within the last `window` ms, or null.
function reminderDue(now, before, window) {
  const start = sessionFor(now);
  if (!start) return null;
  const t = start - before;
  return now >= t && now < t + window ? start : null;
}

module.exports = { create, sessionFor, reminderDue, parseCancel, canAnnounce, isAnnouncements, KEYWORD };
