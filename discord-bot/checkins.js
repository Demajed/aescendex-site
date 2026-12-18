// Personal check-ins: every 3 days the bot DMs each student their rank, XP to the next rank,
// streak and one thing to do next. Sent between 10am and 7pm Pacific, a few at a time.
// Students turn it off or back on with /checkins.
const { allMembers } = require('./members');
const { levelFor } = require('./levels');

const EVERY_MS = 3 * 24 * 60 * 60 * 1000;
// No mass blasts: 2 DMs per 15-minute run, spread across 10am–7pm Pacific (up to ~70 a day).
// Each student still gets one every 3 days, so with ~30 students that's ~10 a day, never under 5 once you have 15+.
const PER_RUN = 2;
const STAFF = /executive|coach|founder|creator/i;
const CERTIFIED = /certified/i;

function pacificHour(d = new Date()) {
  return +new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', hour12: false }).format(d) % 24;
}

// The reminders every check-in carries. Edit these lines to change what students are reminded of.
const REMINDERS = [
  '☀️ **Say good morning in the chat** every day',
  '📝 **Drop your 3 daily commitments** in the server',
  '💬 **Stay active in Discord**: chat, hop in voice, post your wins',
  '📩 **Questions, comments or thoughts? DM the coaches.** That’s what they’re here for',
];

function nextStep(p, certified, portal) {
  let extra = '';
  if (!p.linked) extra = `\n🔗 Haven’t linked your portal yet? Tap **Connect Discord** on your [dashboard](${portal}/dashboard/), then type \`/link CODE\` in the server.`;
  if (certified) extra += `\n💼 New offers hit the [job board](${portal}/jobs/) every day. **Apply to 5 offers a day.**`;
  else extra += '\n♛ **Think you’re ready for certification?** Send a DM to the coaches.';
  return '**Your reminders:**\n' + REMINDERS.map(r => '• ' + r).join('\n') + extra +
    '\n\n🤝 Let us know how we can help you. DM one of the coaches anytime.';
}

function createCheckins({ client, db, guildId, portal, EmbedBuilder, reportChannelId = '', log = console }) {
  let running = false;

  async function run(force = false) {
    if (running) return; running = true;
    try {
      if (!force) { const h = pacificHour(); if (h < 10 || h >= 19) return; }
      const guild = client.guilds.cache.get(guildId);
      if (!guild) return;
      const members = await allMembers(guild);
      const state = new Map((await db.rpc('bot_checkin_state', {}) || []).map(r => [r.discord_id, r]));
      const now = Date.now();
      const due = [...members.values()].filter(m => {
        // Staff are skipped, except the server owner (Demajed), who gets check-ins too.
        if (m.user.bot || (m.id !== guild.ownerId && m.roles.cache.some(r => STAFF.test(r.name)))) return false;
        const s = state.get(m.id);
        if (s && s.checkins_off) return false;
        // New faces get their first check-in a day after they join, not the minute the bot starts.
        if (!s || !s.last_checkin) return m.id === guild.ownerId || now - (m.joinedTimestamp || 0) > 24 * 3600 * 1000;
        return now - new Date(s.last_checkin).getTime() >= EVERY_MS;
      })
        // Longest-waiting first, so nobody gets skipped.
        .sort((a, b) => (b.id === guild.ownerId) - (a.id === guild.ownerId) || (new Date(state.get(a.id)?.last_checkin || 0)) - (new Date(state.get(b.id)?.last_checkin || 0)))
        .slice(0, PER_RUN);

      const sent = [], failed = [];
      for (const m of due) {
        const name = m.displayName || m.user.username;
        try {
          const p = await db.profile(m.id);
          const l = levelFor(p.xp || 0);
          const certified = m.roles.cache.some(r => CERTIFIED.test(r.name));
          const toNext = l.next !== null ? `**${l.next - p.xp} XP** to ${l.nextName}` : 'You’re at the top: 👑 Prestige';
          const embed = new EmbedBuilder()
            .setColor(l.color)
            .setTitle(`Hey ${name}, quick check-in 👋`)
            .setDescription(
              `You’re **${l.symbol} ${l.name}** with **${p.xp} XP** · ${toNext}.\n` +
              `🔥 Streak: **${p.streak || 0} day${p.streak === 1 ? '' : 's'}** · 🏆 #${p.rank} on the leaderboard\n\n` +
              nextStep(p, certified, portal))
            .setFooter({ text: 'Reply here and the coaches will see it · /checkins in the server turns these off' });
          await m.send({ embeds: [embed] });
          log.log(`Check-in sent: ${m.user.tag}`); sent.push(m);
        } catch (e) {
          log.error(`Check-in to ${m.user.tag} failed:`, e.message, '(DMs may be closed)'); failed.push(m);
        }
        // Mark either way so someone with DMs closed isn't retried every 15 minutes.
        await db.rpc('bot_mark_checkin', { p_discord: m.id, p_name: name }).catch(e => log.error('mark check-in', e.message));
      }
      // Update for the coaches in #system-data.
      const ch = reportChannelId && guild.channels.cache.get(reportChannelId);
      if (ch && ch.isTextBased() && (sent.length || failed.length)) {
        const who = list => list.map(m => `${m} (${m.displayName || m.user.username})`).join('\n');
        const embed = new EmbedBuilder().setColor(0x00E5FF).setTitle('📬 Check-in DMs sent').setTimestamp(new Date());
        if (sent.length) embed.addFields({ name: `Sent (${sent.length})`, value: who(sent).slice(0, 1024) });
        if (failed.length) embed.addFields({ name: `Couldn’t DM (${failed.length}) · DMs closed`, value: who(failed).slice(0, 1024) });
        embed.setFooter({ text: 'Every student gets one every 3 days · replies show up here' });
        await ch.send({ embeds: [embed], allowedMentions: { parse: [] } }).catch(e => log.error('Check-in report:', e.message));
      }
    } catch (e) { log.error('Check-ins:', e.message); }
    finally { running = false; }
  }

  return { run };
}

module.exports = { createCheckins, nextStep, pacificHour, REMINDERS };
