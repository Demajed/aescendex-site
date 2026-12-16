// XP rules for Discord activity. Kept separate from the Discord connection so it can be tested.
const { levelFor, LEVELS } = require('./levels');

const RULES = {
  // Balanced so an active student reaches Setter (500 XP) in about 3-4 weeks.
  chatCooldownMs: 10_000, // a message counts at most once every 10 seconds (stops spam)
  chatMinChars: 4,        // ignore tiny messages like "ok"
  // Chat: the database gives 5 XP for every 200 counted messages.
  voiceMinutes: 10,       // 1 XP for every 10 minutes in voice with at least one other person
  voicePoints: 1,
  winPoints: 10,          // first win posted with a screenshot each day
  // Caps live in the database: voice 6/day, /daily and wins once a day.
};

const LEVEL_NAMES = LEVELS.map(l => `${l[2]} ${l[1]}`); // Discord role names, e.g. "👑 Prestige"

function createXp({ db, log = console, now = () => Date.now(), winsChannelId = '', onLevelUp = async () => {} }) {
  const lastChat = new Map();
  const voiceMins = new Map();

  async function award(member, kind, points, channel) {
    const r = await db.addXp(member.id, member.displayName || member.user?.username || member.id, kind, points);
    if (r && r.given > 0) await checkLevel(member, r.before, r.after, channel);
    return r;
  }

  async function checkLevel(member, before, after, channel) {
    const a = levelFor(before || 0), b = levelFor(after || 0);
    if (b.level > a.level) await onLevelUp(member, b, after, channel);
  }

  async function handleMessage(msg) {
    if (!msg.guild || msg.author.bot || msg.system) return null;
    const member = msg.member;
    if (!member) return null;
    const results = [];
    // Student wins: a post with an image in the wins channel, once a day.
    if (winsChannelId && msg.channelId === winsChannelId && msg.attachments && msg.attachments.size > 0) {
      results.push(await award(member, 'win', RULES.winPoints, msg.channel));
    }
    const text = (msg.content || '').trim();
    const t = now();
    if (text.length >= RULES.chatMinChars && (!lastChat.has(member.id) || t - lastChat.get(member.id) >= RULES.chatCooldownMs)) {
      lastChat.set(member.id, t);
      const r = await db.countMessage(member.id, member.displayName || member.user?.username || member.id);
      if (r && r.given > 0) await checkLevel(member, r.before, r.after, msg.channel);
      results.push(r);
    }
    return results;
  }

  // Called once a minute. People earn voice XP when they're actually talking with others.
  async function voiceTick(guild) {
    const awarded = [];
    for (const channel of guild.channels.cache.values()) {
      if (!channel.isVoiceBased || !channel.isVoiceBased()) continue;
      if (guild.afkChannelId && channel.id === guild.afkChannelId) continue;
      const humans = [...channel.members.values()].filter(m => !m.user.bot);
      const active = humans.filter(m => m.voice && !m.voice.selfDeaf && !m.voice.serverDeaf);
      if (humans.length < 2) continue;
      for (const m of active) {
        const mins = (voiceMins.get(m.id) || 0) + 1;
        voiceMins.set(m.id, mins);
        if (mins % RULES.voiceMinutes !== 0) continue;
        try { await award(m, 'voice', RULES.voicePoints, null); awarded.push(m.id); }
        catch (e) { log.error('voice xp', e.message); }
      }
    }
    return awarded;
  }

  return { award, checkLevel, handleMessage, voiceTick, RULES };
}

module.exports = { createXp, RULES, LEVEL_NAMES };
