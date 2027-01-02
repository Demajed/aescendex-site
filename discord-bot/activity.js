// Activity alerts for the coaches, posted in #system-data once a day (10am Pacific):
//  • Inactive: students with no messages or voice in the server for 5+ days
//  • Commitments: students who haven't posted in the daily-commitments channel for 3+ days
// Plus DMs to the students themselves, between 10am and 7pm Pacific:
//  • 3+ days without commitments: a push to post today, every day until they do (respects /checkins off)
//  • 5+ days inactive: an executive will be contacting them soon, every day until they're active
//    (with /checkins off: once per quiet stretch)
// Plus the dark gray Inactive role after 14+ days (inactive.js), checked at start and once a day.
// Plus a daily 9am Pacific reminder for Certified students to apply to 5 offers.
const { allMembers } = require('./members');
const { createInactive } = require('./inactive');
const STAFF = /executive|coach|founder|creator/i;
// The sales team: no daily-commitment DMs. Letters only, because role names are decorated.
const onTeam = m => m.roles.cache.some(r => r.name.normalize('NFKD').replace(/[^a-z]/gi, '').toLowerCase() === 'exclusiveteam');
const CERTIFIED = /certified/i;
const DAY = 24 * 3600 * 1000;
const INACTIVE_DAYS = 5, COMMIT_DAYS = 3, APPLY_PER_DAY = 5;
const NUDGE_TAG = 'Aescendex · inactivity check-in';
const COMMIT_TAG = 'Aescendex · daily commitments · reply here and the coaches will see it';

const ptParts = (d = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', hour12: false }).formatToParts(d).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: +p.hour % 24 };
};

function createActivity({ client, db, guildId, reportChannelId, EmbedBuilder, portal, log = console, pause = ms => new Promise(r => setTimeout(r, ms)) }) {
  const lastSeen = new Map();   // throttle DB writes: one per person per 10 minutes
  const lastCommit = new Map();
  const done = { report: '', apply: '', nudge: '', commit: '', role: '' };
  const commitChannel = g => g.channels.cache.find(c => c.isTextBased && c.isTextBased() && /accountability|commit/i.test(c.name));
  const applyChannel = g => g.channels.cache.find(c => c.isTextBased && c.isTextBased() && /opportunity-board/i.test(c.name));

  const inactive = createInactive({ reportChannelId, EmbedBuilder, log });

  function seen(member, channelId) {
    if (!member || member.user.bot) return;
    inactive.active(member);
    const g = member.guild, cc = commitChannel(g);
    const isCommit = !!cc && channelId === cc.id;
    const now = Date.now();
    const key = member.id;
    if (!isCommit && lastSeen.has(key) && now - lastSeen.get(key) < 10 * 60 * 1000) return;
    if (isCommit && lastCommit.has(key) && now - lastCommit.get(key) < 60 * 60 * 1000) return;
    lastSeen.set(key, now); if (isCommit) lastCommit.set(key, now);
    db.rpc('bot_seen', { p_discord: member.id, p_name: member.displayName || member.user.username, p_commit: isCommit })
      .catch(e => log.error('activity seen', e.message));
  }

  const students = async g => [...(await allMembers(g)).values()]
    .filter(m => !m.user.bot && m.id !== g.ownerId && !m.roles.cache.some(r => STAFF.test(r.name)));

  async function start() {
    const g = client.guilds.cache.get(guildId); if (!g) return;
    const list = await students(g);
    await db.rpc('bot_track_members', { p_ids: list.map(m => m.id), p_names: list.map(m => m.displayName || m.user.username) })
      .catch(e => log.error('activity track', e.message));
    const cc = commitChannel(g);
    log.log(`Activity tracking: ${list.length} students · commitments channel: ${cc ? '#' + cc.name : 'not found'}`);
  }

  async function report(force = false) {
    const g = client.guilds.cache.get(guildId); if (!g) return;
    const { day, hour } = ptParts();
    if (!force && (hour < 10 || done.report === day)) return;
    done.report = day;
    const ch = g.channels.cache.get(reportChannelId); if (!ch || !ch.isTextBased()) return;
    const state = new Map((await db.rpc('bot_activity_state', {}) || []).map(r => [r.discord_id, r]));
    const now = Date.now(), list = await students(g);
    const ago = t => Math.floor((now - new Date(t).getTime()) / DAY);
    const quiet = list.filter(m => state.get(m.id) && ago(state.get(m.id).last_active) >= INACTIVE_DAYS)
      .sort((a, b) => ago(state.get(b.id).last_active) - ago(state.get(a.id).last_active));
    const noCommit = list.filter(m => state.get(m.id) && ago(state.get(m.id).last_commitment) >= COMMIT_DAYS)
      .sort((a, b) => ago(state.get(b.id).last_commitment) - ago(state.get(a.id).last_commitment));
    const lines = (arr, col) => arr.map(m => `${m} · ${ago(state.get(m.id)[col])} days`).join('\n').slice(0, 1024);
    const cc = commitChannel(g);
    const embed = new EmbedBuilder().setColor(0xFF45B5).setTitle('🚨 Daily activity alert').setTimestamp(new Date())
      .addFields(
        { name: `Inactive ${INACTIVE_DAYS}+ days (${quiet.length})`, value: quiet.length ? lines(quiet, 'last_active') : 'Nobody. Everyone’s been active. ✅' },
        { name: `No commitments in ${COMMIT_DAYS}+ days (${noCommit.length})${cc ? ` · #${cc.name}` : ''}`, value: noCommit.length ? lines(noCommit, 'last_commitment') : 'Nobody. Everyone’s posting. ✅' })
      .setFooter({ text: 'Inactive 5+ days: the bot tells them an executive will be contacting them soon. Reach out today.' });
    await ch.send({ embeds: [embed], allowedMentions: { parse: [] } }).catch(e => log.error('activity report', e.message));
    log.log(`Activity alert: ${quiet.length} inactive, ${noCommit.length} without commitments`);
  }

  async function applyReminder() {
    const g = client.guilds.cache.get(guildId); if (!g) return;
    const { day, hour } = ptParts();
    if (hour < 9 || hour >= 12 || done.apply === day) return;
    done.apply = day;
    const ch = applyChannel(g); const role = g.roles.cache.find(r => CERTIFIED.test(r.name));
    if (!ch || !role) return log.error('Apply reminder: channel or Certified role not found');
    await ch.send({
      content: `${role} 💼 **Today’s target: apply to ${APPLY_PER_DAY} offers.** New ones hit the [job board](${portal}/jobs/) every day. Pick ${APPLY_PER_DAY} that fit, send your applications, then run one [outreach method](${portal}/outreach/). Reply here with ✅ when your ${APPLY_PER_DAY} are in.`,
      allowedMentions: { roles: [role.id] },
    }).catch(e => log.error('apply reminder', e.message));
    log.log('Apply reminder posted');
  }

  // Has the bot already sent this kind of DM after `since`? Looked up in the DM itself, so a restart can't double-send.
  async function alreadySent(dm, tag, since) {
    const recent = await dm.messages.fetch({ limit: 20 }).catch(() => null);
    return !!recent && [...recent.values()].some(x => x.author.id === client.user.id && x.createdTimestamp > since && x.embeds.some(e => e.footer && e.footer.text === tag));
  }
  // DMs each student in turn, slowly, then tells the coaches in #system-data who got one.
  async function dmAll(g, list, { tag, since, embed, title, note }) {
    const sent = [], failed = [];
    for (const m of list) {
      try {
        const dm = await m.createDM();
        if (await alreadySent(dm, tag, since(m))) continue;
        const { days, message } = embed(m);
        await dm.send({ embeds: [message.setFooter({ text: tag })] });
        sent.push(`${m} · ${days} days`);
      } catch (e) { failed.push(`${m}`); }
      await pause(1500);
    }
    const ch = g.channels.cache.get(reportChannelId);
    if (ch && ch.isTextBased() && (sent.length || failed.length)) {
      const out = new EmbedBuilder().setColor(0xFF45B5).setTitle(title).setTimestamp(new Date())
        .setDescription(`${note}\n\n${sent.join('\n') || 'None sent.'}`.slice(0, 4000));
      if (failed.length) out.addFields({ name: `Couldn’t DM (DMs closed) (${failed.length})`, value: failed.join('\n').slice(0, 1024) });
      await ch.send({ embeds: [out], allowedMentions: { parse: [] } }).catch(e => log.error('DM report', e.message));
    }
    log.log(`${title}: ${sent.length} sent, ${failed.length} failed`);
  }
  const daysSince = t => Math.floor((Date.now() - new Date(t).getTime()) / DAY);
  const states = async () => new Map((await db.rpc('bot_activity_state', {}) || []).map(r => [r.discord_id, r]));
  const checkinsOff = async () => new Set((await db.rpc('bot_checkin_state', {}) || []).filter(r => r.checkins_off).map(r => r.discord_id));
  const dmHours = (kind, force) => { // once a day, never at night
    const { day, hour } = ptParts();
    if (!force && (hour < 10 || hour >= 19 || done[kind] === day)) return false;
    done[kind] = day; return true;
  };

  // Quiet for 5+ days: an executive will be in touch. Every day until they're active again; anyone who turned check-ins
  // off gets it once per quiet stretch.
  async function nudgeInactive(force = false) {
    const g = client.guilds.cache.get(guildId); if (!g || !dmHours('nudge', force)) return;
    const state = await states(), off = await checkinsOff();
    const quiet = (await students(g)).filter(m => state.get(m.id) && daysSince(state.get(m.id).last_active) >= INACTIVE_DAYS);
    await dmAll(g, quiet, {
      tag: NUDGE_TAG, since: m => off.has(m.id) ? new Date(state.get(m.id).last_active).getTime() : Date.now() - 20 * 3600 * 1000,
      title: `📩 Inactivity DMs sent (${INACTIVE_DAYS}+ days quiet)`, note: 'They were told an executive will be contacting them soon. They get this daily until they’re active.',
      embed: m => {
        const days = daysSince(state.get(m.id).last_active);
        return { days, message: new EmbedBuilder().setColor(0xFF45B5).setTitle(`🚨 ${m.displayName}, you’ve been inactive for ${days} days`)
          .setDescription('**An executive will be contacting you soon** if you’re not active in the Discord.\n\n' +
            '💬 **Ask questions.**\n⚡ **Stay active.**\n📅 **Be frequent.**\n\nOtherwise, you’re just falling behind. Get back in the chat today.') };
      },
    });
  }

  // 3+ days without daily commitments: a firm push, every day until they post. Anyone inactive for 5+ days gets the
  // DM above instead, so nobody gets both.
  async function pushCommitments(force = false) {
    const g = client.guilds.cache.get(guildId); if (!g || !dmHours('commit', force)) return;
    const state = await states(), cc = commitChannel(g);
    const off = await checkinsOff();
    const late = (await students(g)).filter(m => state.get(m.id) && !off.has(m.id) && !onTeam(m)
      && daysSince(state.get(m.id).last_commitment) >= COMMIT_DAYS && daysSince(state.get(m.id).last_active) < INACTIVE_DAYS);
    await dmAll(g, late, {
      tag: COMMIT_TAG, since: () => Date.now() - 20 * 3600 * 1000,
      title: `📝 Commitment DMs sent (${COMMIT_DAYS}+ days without posting)`, note: 'They were told to post today and hold themselves accountable. They get this daily until they do.',
      embed: m => {
        const days = daysSince(state.get(m.id).last_commitment);
        return { days, message: new EmbedBuilder().setColor(0xF3C969).setTitle(`⚠️ ${m.displayName}, no daily commitments in ${days} days`)
          .setDescription(`Hold yourself accountable. **Drop your 3 daily commitments today**${cc ? ` in <#${cc.id}>` : ' in the server'}, then go do them.\n\n` +
            'Every day you skip, you’re falling behind the people who show up.\n\n**Post them now, and post them every day.** You’ll get this reminder daily until you do.') };
      },
    });
  }

  // Dark gray Inactive role: kept in place on every run, handed out or taken back at start and then once a day.
  async function inactiveRole() {
    const g = client.guilds.cache.get(guildId); if (!g) return;
    const list = await students(g), { day } = ptParts();
    if (!await inactive.ensure(g, list) || done.role === day) return;
    await inactive.sweep(g, list, await states(), lastSeen);
    done.role = day;
  }

  return { seen, start, report, applyReminder, nudgeInactive, pushCommitments, inactiveRole, rolesChanged: inactive.changed };
}

module.exports = { createActivity, ptParts };
