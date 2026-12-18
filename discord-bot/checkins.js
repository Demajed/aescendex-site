// Personal check-ins: every 3 days the bot DMs each student their rank, XP to the next rank,
// streak and one thing to do next. Sent between 10am and 7pm Pacific, a few at a time.
// Students turn it off or back on with /checkins.
const { levelFor } = require('./levels');

const EVERY_MS = 3 * 24 * 60 * 60 * 1000;
const PER_RUN = 8;               // at most this many DMs per 15-minute run
const STAFF = /executive|coach|founder|creator/i;
const CERTIFIED = /certified/i;

function pacificHour(d = new Date()) {
  return +new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', hour12: false }).format(d) % 24;
}

// One next step, picked from where they are.
function nextStep(p, certified, portal) {
  if (!p.linked) return `🔗 **Link your portal:** open your [dashboard](${portal}/dashboard/), tap **Connect Discord**, then type \`/link CODE\` here. Your website XP and Discord XP become one level.`;
  if (!p.streak) return `🔥 **Start a streak:** do today's check-in on your [dashboard](${portal}/dashboard/) or type \`/daily\` in the server. Every day in a row adds bonus XP.`;
  if (certified) return `💼 **Go get a seat:** new offers hit the [job board](${portal}/jobs/) every day. Pick two that fit and apply today, then run one [outreach method](${portal}/outreach/).`;
  return `🎯 **Keep training:** run a mock call in [Communications](${portal}/communications/) and knock out today's quests on your [dashboard](${portal}/dashboard/). Reps now are what get you placed later.`;
}

function createCheckins({ client, db, guildId, portal, EmbedBuilder, log = console }) {
  let running = false;

  async function run(force = false) {
    if (running) return; running = true;
    try {
      if (!force) { const h = pacificHour(); if (h < 10 || h >= 19) return; }
      const guild = client.guilds.cache.get(guildId);
      if (!guild) return;
      const members = await guild.members.fetch();
      const state = new Map((await db.rpc('bot_checkin_state', {}) || []).map(r => [r.discord_id, r]));
      const now = Date.now();
      const due = [...members.values()].filter(m => {
        if (m.user.bot || m.roles.cache.some(r => STAFF.test(r.name)) || m.id === guild.ownerId) return false;
        const s = state.get(m.id);
        if (s && s.checkins_off) return false;
        // New faces get their first check-in a day after they join, not the minute the bot starts.
        if (!s || !s.last_checkin) return now - (m.joinedTimestamp || 0) > 24 * 3600 * 1000;
        return now - new Date(s.last_checkin).getTime() >= EVERY_MS;
      }).slice(0, PER_RUN);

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
              nextStep(p, certified, portal) +
              `\n\nStuck on anything? Hit **Support** on the [portal](${portal}/support/) and we’ve got you.`)
            .setFooter({ text: 'Aescendex · Set. Close. Ascend. · Type /checkins in the server to turn these off' });
          await m.send({ embeds: [embed] });
          log.log(`Check-in sent: ${m.user.tag}`);
        } catch (e) {
          log.error(`Check-in to ${m.user.tag} failed:`, e.message, '(DMs may be closed)');
        }
        // Mark either way so someone with DMs closed isn't retried every 15 minutes.
        await db.rpc('bot_mark_checkin', { p_discord: m.id, p_name: name }).catch(e => log.error('mark check-in', e.message));
      }
    } catch (e) { log.error('Check-ins:', e.message); }
    finally { running = false; }
  }

  return { run };
}

module.exports = { createCheckins, nextStep, pacificHour };
