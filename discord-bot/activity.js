// Activity alerts for the coaches, posted in #system-data once a day (10am Pacific):
//  • Inactive: students with no messages or voice in the server for 5+ days
//  • Commitments: students who haven't posted in the daily-commitments channel for 3+ days
// Plus a daily 9am Pacific reminder for Certified students to apply to 5 offers.
const { allMembers } = require('./members');
const STAFF = /executive|coach|founder|creator/i;
const CERTIFIED = /certified/i;
const DAY = 24 * 3600 * 1000;
const INACTIVE_DAYS = 5, COMMIT_DAYS = 3, APPLY_PER_DAY = 5;

const ptParts = (d = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', hour12: false }).formatToParts(d).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: +p.hour % 24 };
};

function createActivity({ client, db, guildId, reportChannelId, EmbedBuilder, portal, log = console }) {
  const lastSeen = new Map();   // throttle DB writes: one per person per 10 minutes
  const lastCommit = new Map();
  const done = { report: '', apply: '' };
  const commitChannel = g => g.channels.cache.find(c => c.isTextBased && c.isTextBased() && /accountability|commit/i.test(c.name));
  const applyChannel = g => g.channels.cache.find(c => c.isTextBased && c.isTextBased() && /opportunity-board/i.test(c.name));

  function seen(member, channelId) {
    if (!member || member.user.bot) return;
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
      .setFooter({ text: 'Reach out to these students today' });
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

  return { seen, start, report, applyReminder };
}

module.exports = { createActivity, ptParts };
