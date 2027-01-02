// Aescendex leveling bot. Members earn XP for chatting, hanging out in voice, daily check-ins
// and posting wins. XP and levels are shared with the aescendexco.com portal.
const {
  Client, GatewayIntentBits, Partials, Events, EmbedBuilder, PermissionFlagsBits,
  SlashCommandBuilder, REST, Routes, MessageFlags,
} = require('discord.js');
const db = require('./db');
const { allMembers } = require('./members');
const { levelFor, bar, LEVELS } = require('./levels');
const { createXp, LEVEL_NAMES } = require('./xp');

// Variable names are matched without caring about capital letters (Discord_Token works too).
const env = k => {
  if (process.env[k]) return process.env[k].trim();
  const hit = Object.keys(process.env).find(n => n.toUpperCase() === k);
  return hit ? (process.env[hit] || '').trim() : '';
};
for (const k of ['DISCORD_TOKEN', 'SUPABASE_URL', 'SUPABASE_SERVICE_KEY']) if (!process.env[k] && env(k)) process.env[k] = env(k);
const TOKEN = env('DISCORD_TOKEN');
const GUILD_ID = env('GUILD_ID');
// Fallback for rank-up shoutouts if no network chat is found (see rankUpChannel).
const LEVELUP_CHANNEL_ID = env('SHOUTOUT_CHANNEL_ID') || env('LEVELUP_CHANNEL_ID') || '1546227370615251066'; // #🍾・share-wins
const WINS_CHANNEL_ID = env('WINS_CHANNEL_ID') || '1546227370615251066'; // #🍾・share-wins
const PORTAL = env('PORTAL_URL') || 'https://aescendexco.com';
const GOLD = 0xF3C969, PINK = 0xFF45B5, CYAN = 0x00E5FF;
const STAFF_ROLE = /executive|coach/i; // left off the leaderboard
const CERTIFIED_ROLE = /certified/i; // ♛ CERTIFIED ♛ unlocks the job board on the website

for (const k of ['DISCORD_TOKEN', 'GUILD_ID', 'SUPABASE_URL', 'SUPABASE_SERVICE_KEY']) {
  if (!env(k)) { console.error(`Missing ${k}. Add it to the bot's environment variables.`); process.exit(1); }
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates, GatewayIntentBits.GuildMembers, GatewayIntentBits.DirectMessages],
  partials: [Partials.GuildMember, Partials.Message, Partials.Channel],
});

// ----- Level-up: announce and give the level's role -----
async function ensureLevelRole(guild, name, color) {
  let role = guild.roles.cache.find(r => r.name === name);
  if (!role) {
    role = await guild.roles.create({ name, color, hoist: false, mentionable: false, reason: 'Aescendex level role' });
  } else if (role.color !== color) {
    await role.setColor(color, 'Aescendex rank colour').catch(() => {});
  }
  return role;
}

async function applyLevelRole(member, lvl) {
  try {
    const keep = await ensureLevelRole(member.guild, lvl.role, lvl.color);
    const remove = member.roles.cache.filter(r => LEVEL_NAMES.includes(r.name) && r.id !== keep.id);
    if (remove.size) await member.roles.remove(remove, 'Level changed');
    if (!member.roles.cache.has(keep.id)) await member.roles.add(keep, 'Reached a new level');
  } catch (e) {
    console.error('Level role:', member.user?.tag, e.message, '(the bot needs Manage Roles, and its role must sit above the level roles)');
  }
}

// Rank-ups go to the network chat. Set NETWORK_CHANNEL_ID to pin it; otherwise the bot finds the text channel
// with "network" in its name (preferring one that also says "chat"), and falls back to #share-wins.
function rankUpChannel(guild) {
  const byId = id => id && guild.channels.cache.get(id);
  const text = c => c && c.isTextBased && c.isTextBased() && !c.isThread?.();
  const pinned = byId(env('NETWORK_CHANNEL_ID'));
  if (text(pinned)) return pinned;
  const nets = guild.channels.cache.filter(c => text(c) && /network/i.test(c.name));
  const net = nets.find(c => /chat/i.test(c.name)) || nets.first();
  if (net) return net;
  const old = byId(LEVELUP_CHANNEL_ID);
  return text(old) ? old : null;
}
const lastLevel = new Map(); // discord id -> last level we announced (so a rank-up is only shouted once)
async function onLevelUp(member, lvl, xp, channel) {
  const prev = lastLevel.get(member.id) || 0;
  lastLevel.set(member.id, Math.max(prev, lvl.level));
  await applyLevelRole(member, lvl);
  if (prev >= lvl.level) return;
  const embed = new EmbedBuilder()
    .setColor(lvl.color)
    .setAuthor({ name: 'RANK UP', iconURL: member.guild.iconURL() || undefined })
    .setTitle(`${lvl.symbol} ${member.displayName} is now ${lvl.name}`)
    .setDescription(`Shoutout to ${member} for putting in the work. 🔥\n\`${bar(xp)}\` **${xp} XP**` +
      (lvl.next !== null ? `\nNext up: **${lvl.nextName}** at ${lvl.next} XP` : '\n**🔱 Aescend. The top of the ladder.**') +
      `\n\nEarn XP on the [portal](${PORTAL}/dashboard/) and in here. Who's next?`)
    .setThumbnail(member.displayAvatarURL());
  const target = rankUpChannel(member.guild) || channel;
  if (target && target.isTextBased()) await target.send({ content: `🎉 ${member}`, embeds: [embed] }).catch(e => console.error('Shoutout:', e.message));
}

// Rank-ups earned on the website: check everyone's total XP every 2 minutes.
let rankBaseline = false;
async function watchRankUps(guild) {
  try {
    const rows = await db.allXp();
    for (const r of rows || []) {
      const lvl = levelFor(r.xp);
      const prev = lastLevel.get(r.discord_id);
      if (!rankBaseline || prev === undefined) { lastLevel.set(r.discord_id, lvl.level); continue; } // first look: remember, don't announce
      if (lvl.level > prev) {
        const m = await guild.members.fetch(r.discord_id).catch(() => null);
        if (m && !m.user.bot) await onLevelUp(m, lvl, r.xp, null); else lastLevel.set(r.discord_id, lvl.level);
      }
    }
    rankBaseline = true;
  } catch (e) { console.error('Rank-up watch:', e.message); }
}

const xp = createXp({ db, winsChannelId: WINS_CHANNEL_ID, onLevelUp });

// Create every rank role (Beginner up to Aescend), each in its rank colour. They're put in order among themselves, in the
// places they already hold, so they never jump over other roles when the bot's own role is moved up.
async function ensureAllLevelRoles(guild) {
  try {
    await guild.roles.fetch();
    const roles = [];
    for (const [, name, sym, color] of LEVELS) roles.push(await ensureLevelRole(guild, `${sym} ${name}`, color));
    // Aescend sits highest; Beginner lowest.
    const slots = [...roles].sort((a, b) => a.comparePositionTo(b)).map(r => r.position);
    if (new Set(slots).size === slots.length && roles.some((r, k) => r.position !== slots[k])) {
      await guild.roles.setPositions(roles.map((r, k) => ({ role: r.id, position: slots[k] }))).catch(e => console.error('Role order:', e.message));
    }
    console.log('Rank roles ready:', roles.map(r => r.name).join(', '));
  } catch (e) {
    console.error('Rank roles:', e.message, '(the bot needs Manage Roles)');
  }
}

// ----- Slash commands -----
const commands = [
  new SlashCommandBuilder().setName('rank').setDescription('See your level and XP')
    .addUserOption(o => o.setName('member').setDescription('Someone else (optional)')),
  new SlashCommandBuilder().setName('leaderboard').setDescription('Top members by XP'),
  new SlashCommandBuilder().setName('daily').setDescription('Daily check-in: XP plus a streak bonus'),
  new SlashCommandBuilder().setName('link').setDescription('Connect your Discord to your Aescendex portal account')
    .addStringOption(o => o.setName('code').setDescription('The 6-character code from your dashboard').setRequired(true)),
  new SlashCommandBuilder().setName('checkins').setDescription('Turn your every-3-days check-in DMs on or off')
    .addStringOption(o => o.setName('setting').setDescription('On or off').setRequired(true)
      .addChoices({ name: 'on', value: 'on' }, { name: 'off', value: 'off' })),
  new SlashCommandBuilder().setName('award').setDescription('Give a member bonus XP (admins)')
    .addUserOption(o => o.setName('member').setDescription('Who').setRequired(true))
    .addIntegerOption(o => o.setName('points').setDescription('How much XP (1 to 500)').setRequired(true).setMinValue(1).setMaxValue(500))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
].map(c => c.toJSON());

function rankEmbed(member, p) {
  const l = levelFor(p.xp);
  return new EmbedBuilder()
    .setColor(l.color)
    .setAuthor({ name: member.displayName, iconURL: member.displayAvatarURL() })
    .setTitle(`${l.symbol} Level ${l.level} · ${l.name}`)
    .setDescription(`\`${bar(p.xp)}\` **${p.xp} XP**` +
      (l.next !== null ? `\n${l.next - p.xp} XP to **${l.nextName}**` : '\nMax level: 🔱 Aescend'))
    .addFields(
      { name: 'Rank', value: `#${p.rank}`, inline: true },
      { name: 'Streak', value: `🔥 ${p.streak} day${p.streak === 1 ? '' : 's'}`, inline: true },
      { name: 'Portal', value: p.linked ? 'Linked ✅' : `Not linked: get a code on your [dashboard](${PORTAL}/dashboard/)`, inline: true },
    );
}

client.on(Events.InteractionCreate, async i => {
  if (!i.isChatInputCommand() || !i.inGuild()) return;
  const name = i.member.displayName || i.user.username;
  try {
    if (i.commandName === 'rank') {
      const target = i.options.getMember('member') || i.member;
      const p = await db.profile(target.id);
      await i.reply({ embeds: [rankEmbed(target, p)] });
      return applyLevelRole(target, levelFor(p.xp)); // keeps their level role in sync
    }
    if (i.commandName === 'leaderboard') {
      const all = await db.leaderboard(25);
      // Staff (anyone with the Executive/Coach role) stay off the board.
      const ids = all.map(r => r.discord_id);
      const got = ids.length ? await i.guild.members.fetch({ user: ids }).catch(() => null) : null;
      const staff = id => { const m = got && got.get(id); return !!(m && m.roles.cache.some(r => STAFF_ROLE.test(r.name))); };
      const rows = all.filter(r => r.xp > 0 && !staff(r.discord_id)).slice(0, 10);
      const medal = n => ['🥇', '🥈', '🥉'][n] || `**${n + 1}.**`;
      const lines = rows.map((r, n) => `${medal(n)} <@${r.discord_id}> · ${levelFor(r.xp).role} · ${r.xp} XP`);
      const embed = new EmbedBuilder().setColor(CYAN).setTitle('🏆 Aescendex leaderboard')
        .setDescription(lines.join('\n') || 'No XP yet. Start chatting to get on the board.');
      return i.reply({ embeds: [embed], allowedMentions: { parse: [] } });
    }
    if (i.commandName === 'daily') {
      const r = await db.daily(i.user.id, name);
      if (r.already) {
        return i.reply({ content: `You already checked in today. 🔥 Streak: **${r.streak}**. Come back tomorrow.`, flags: MessageFlags.Ephemeral });
      }
      await i.reply(`✅ ${i.member} checked in: **+${r.given} XP** · 🔥 ${r.streak}-day streak`);
      return xp.checkLevel(i.member, r.before, r.after, i.channel);
    }
    if (i.commandName === 'link') {
      const r = await db.link(i.user.id, name, i.options.getString('code'));
      if (!r.ok) return i.reply({ content: r.error, flags: MessageFlags.Ephemeral });
      await i.reply({ content: `🔗 Linked to your Aescendex portal. Your website and Discord XP are now one level: **${r.after} XP**.`, flags: MessageFlags.Ephemeral });
      await xp.checkLevel(i.member, r.before, r.after, i.channel);
      return applyLevelRole(i.member, levelFor(r.after));
    }
    if (i.commandName === 'checkins') {
      const off = i.options.getString('setting') === 'off';
      await db.rpc('bot_set_checkins', { p_discord: i.user.id, p_name: name, p_off: off });
      return i.reply({ content: off ? '🔕 Check-in DMs are off. Type `/checkins on` anytime to bring them back.' : '🔔 Check-in DMs are on. You’ll hear from me every 3 days.', flags: MessageFlags.Ephemeral });
    }
    if (i.commandName === 'award') {
      const target = i.options.getMember('member');
      const pts = i.options.getInteger('points');
      if (!target || target.user.bot) return i.reply({ content: 'Pick a member.', flags: MessageFlags.Ephemeral });
      const r = await xp.award(target, 'award', pts, i.channel);
      return i.reply(`🎁 ${target} got **+${r.given} XP** from ${i.member}. Total: ${r.after} XP`);
    }
  } catch (e) {
    console.error(i.commandName, e.message);
    const reply = { content: 'Something went wrong. Try again in a minute.', flags: MessageFlags.Ephemeral };
    if (i.replied || i.deferred) i.followUp(reply).catch(() => {}); else i.reply(reply).catch(() => {});
  }
});

const mastermind = require('./mastermind').create({ rpc: db.rpc, channelId: env('ANNOUNCEMENTS_CHANNEL_ID') || '', systemChannelId: env('SYSTEM_CHANNEL_ID') || '1571740508995325952' });

// Student testimonials: a closed deal or a landed seat gets a DM asking for a short video.
// Their reply (and any video they send) lands in #system-data through the DM forwarder.
async function askTestimonial(member, win) {
  if (!['Closed a deal', 'Landed a seat'].includes(win.kind)) return;
  const what = win.kind === 'Landed a seat' ? 'landing that seat' : `closing that deal${win.amount ? ` ($${win.amount.toLocaleString()})` : ''}`;
  const embed = new EmbedBuilder().setColor(GOLD).setTitle(`🔥 Huge win, ${member.displayName}!`)
    .setDescription(`Congrats on ${what}. That’s exactly what Aescendex is about.\n\n` +
      '🎥 **Can you record a quick 30–60 second video testimonial?** Just talk to the camera:\n' +
      '• Where you were before Aescendex\n• What you did (the training, the reps, the coaches)\n• The win you just got\n\n' +
      'Send the video right here in this chat. It helps the next student believe it’s possible. 🙏')
    .setFooter({ text: 'Aescendex · Set. Close. Ascend.' });
  let ok = true;
  await member.send({ embeds: [embed] }).catch(() => { ok = false; });
  const ch = member.guild.channels.cache.get(SYSTEM_CHANNEL_ID);
  if (ch && ch.isTextBased()) await ch.send({ content: ok ? `🎥 Asked ${member} for a video testimonial after their win: **${win.kind}**${win.amount ? ` · $${win.amount.toLocaleString()}` : ''}. ${win.url}` : `🎥 Couldn’t DM ${member} for a testimonial (DMs closed). Their win: ${win.url}`, allowedMentions: { parse: [] } }).catch(() => {});
  console.log(`Testimonial ask: ${member.user.tag} ${ok ? 'sent' : 'failed'}`);
}

const wins = require('./wins').createWins({
  rpc: db.rpc, supabaseUrl: env('SUPABASE_URL').replace(/\/$/, ''), serviceKey: env('SUPABASE_SERVICE_KEY'), channelId: WINS_CHANNEL_ID,
  onWin: askTestimonial,
});
client.on(Events.MessageUpdate, (_old, msg) => {
  if (msg.guildId !== GUILD_ID || msg.channelId !== WINS_CHANNEL_ID) return;
  (msg.partial ? msg.fetch() : Promise.resolve(msg)).then(m => wins.save(m)).catch(e => console.error('win edit', e.message));
});
client.on(Events.MessageDelete, msg => {
  if (msg.guildId === GUILD_ID && msg.channelId === WINS_CHANNEL_ID) wins.remove(msg.id).catch(e => console.error('win delete', e.message));
});

// ----- #mastermind-chamber videos → Mastermind page on aescendexco.com -----
const recordings = require('./recordings').createRecordings({ rpc: db.rpc, channelId: env('RECORDINGS_CHANNEL_ID') || '1572810873066749972' });
for (const ev of [Events.MessageCreate, Events.MessageDelete]) client.on(ev, msg => { if (msg.guildId === GUILD_ID) recordings.changed(msg); });
client.on(Events.MessageUpdate, (_old, msg) => { if (msg.guildId === GUILD_ID) recordings.changed(msg); });

// ----- Call reviews: AI feedback on the calls students send in on the website -----
const callReviews = require('./call-reviews').createCallReviews({ rpc: db.rpc, key: env('GEMINI_API_KEY'), model: env('GEMINI_MODEL') || undefined, supabaseUrl: env('SUPABASE_URL'), supabaseKey: env('SUPABASE_SERVICE_KEY') });

// ----- Student revenue: what students closed, read from their win screenshots, for the owner dashboard -----
const revenue = require('./revenue').createRevenue({
  rpc: db.rpc, key: env('GEMINI_API_KEY'), model: env('GEMINI_MODEL') || undefined,
  getMessage: async id => {
    const ch = await client.channels.fetch(WINS_CHANNEL_ID);
    return ch.messages.fetch({ message: id, force: true }).catch(e => { if (e.code === 10008) return null; throw e; }); // 10008: the message was deleted
  },
});

// ----- Students' DM replies to the bot → #system-data, so the coaches see them -----
const SYSTEM_CHANNEL_ID = env('SYSTEM_CHANNEL_ID') || '1571740508995325952'; // #system-data
const lastAck = new Map();
async function forwardDm(msg) {
  const guild = client.guilds.cache.get(GUILD_ID);
  const ch = guild && guild.channels.cache.get(SYSTEM_CHANNEL_ID);
  if (!ch || !ch.isTextBased()) return console.error('DM forward: #system-data not found');
  const member = await guild.members.fetch(msg.author.id).catch(() => null);
  const name = (member && member.displayName) || msg.author.username;
  const files = [...msg.attachments.values()];
  const embed = new EmbedBuilder()
    .setColor(CYAN)
    .setAuthor({ name: `${name} replied to the bot`, iconURL: msg.author.displayAvatarURL() })
    .setDescription((msg.content || '').slice(0, 4000) || '_(no text)_')
    .addFields({ name: 'Student', value: `${msg.author} · ${msg.author.tag}`, inline: true })
    .setFooter({ text: 'DM to the Aescendex bot · reply to them directly in Discord' })
    .setTimestamp(msg.createdAt);
  const img = files.find(a => (a.contentType || '').startsWith('image/'));
  if (img) embed.setImage(img.url);
  const others = files.filter(a => a !== img).map(a => a.url);
  await ch.send({ embeds: [embed], content: others.length ? others.join('\n') : undefined, allowedMentions: { parse: [] } });
  // Let them know it landed (at most once every 6 hours per student).
  const t = Date.now();
  if (!lastAck.has(msg.author.id) || t - lastAck.get(msg.author.id) > 6 * 3600 * 1000) {
    lastAck.set(msg.author.id, t);
    await msg.reply('Got it 🙌 I’ve passed this to the coaches. They’ll get back to you.').catch(() => {});
  }
}

const activity = require('./activity').createActivity({ client, db, guildId: GUILD_ID, reportChannelId: SYSTEM_CHANNEL_ID, EmbedBuilder, portal: PORTAL });
client.on(Events.VoiceStateUpdate, (_old, now) => {
  if (now.guild.id === GUILD_ID && now.channelId && now.member) activity.seen(now.member, now.channelId);
});

client.on(Events.MessageCreate, msg => {
  if (!msg.guildId) {
    if (!msg.author.bot && !msg.system) forwardDm(msg).catch(e => console.error('DM forward', e.message));
    return;
  }
  if (msg.guildId !== GUILD_ID) return;
  if (!msg.author.bot && msg.member) activity.seen(msg.member, msg.channelId);
  wins.save(msg, { fresh: true }).catch(e => console.error('win save', e.message));
  xp.handleMessage(msg).catch(e => console.error('chat xp', e.message));
  mastermind.handle(msg).catch(e => console.error('mastermind', e.message));
  mastermind.cancel(msg, EmbedBuilder).catch(e => console.error('mastermind cancel', e.message));
});

// ----- ♛ CERTIFIED ♛ role → job board access on aescendexco.com -----
const isCertified = m => !!m && m.roles.cache.some(r => CERTIFIED_ROLE.test(r.name));
async function syncCertified(guild) {
  try {
    const all = await allMembers(guild);
    const certified = all.filter(m => !m.user.bot && isCertified(m));
    const n = await db.syncCertified(certified.map(m => m.id), certified.map(m => m.displayName || m.user.username));
    console.log(`Certified sync: ${n} member${n === 1 ? '' : 's'} can see the job board`);
  } catch (e) { console.error('Certified sync:', e.message); }
}
client.on(Events.GuildMemberUpdate, (before, after) => {
  if (after.guild.id !== GUILD_ID || after.user.bot) return;
  activity.rolesChanged(after);
  const was = before.partial ? null : isCertified(before), now = isCertified(after);
  if (was === now) return;
  db.setCertified(after.id, after.displayName || after.user.username, now)
    .then(() => console.log(`Certified ${now ? 'added' : 'removed'}: ${after.user.tag}`))
    .catch(e => console.error('Certified update:', e.message));
});
client.on(Events.GuildMemberRemove, m => {
  if (m.guild.id !== GUILD_ID || m.user.bot) return;
  db.setCertified(m.id, m.displayName || m.user.username, false).catch(e => console.error('Certified remove:', e.message));
});

client.once(Events.ClientReady, async c => {
  console.log(`Aescendex bot online as ${c.user.tag}`);
  await new REST().setToken(TOKEN).put(Routes.applicationGuildCommands(c.user.id, GUILD_ID), { body: commands });
  console.log('Slash commands ready: /rank /leaderboard /daily /link /checkins /award');
  const guild = c.guilds.cache.get(GUILD_ID);
  if (guild) await ensureAllLevelRoles(guild);
  if (guild) mastermind.backfill(guild).catch(e => console.error('mastermind backfill', e.message));
  if (guild) recordings.sync(guild).catch(e => console.error('Recordings:', e.message));
  if (guild) syncCertified(guild);
  const reviewCalls = () => callReviews.tick().catch(e => console.error('Call reviews:', e.message));
  reviewCalls();
  setInterval(reviewCalls, 60_000);
  const readRevenue = () => revenue.tick().catch(e => console.error('Revenue:', e.message));
  readRevenue();
  setInterval(readRevenue, 60_000);
  if (guild) await watchRankUps(guild);
  if (guild) wins.backfill(guild).catch(e => console.error('wins backfill', e.message));
  const checkins = require('./checkins').createCheckins({ client, db, guildId: GUILD_ID, portal: PORTAL, EmbedBuilder, reportChannelId: SYSTEM_CHANNEL_ID });
  setTimeout(() => checkins.run(), 60_000);       // first round a minute after start
  await activity.start();
  await activity.inactiveRole().catch(e => console.error('Inactive role:', e.message));
  setInterval(() => { activity.report().catch(e => console.error('activity', e.message)); activity.applyReminder().catch(e => console.error('apply', e.message)); activity.nudgeInactive().catch(e => console.error('inactivity DMs', e.message)); activity.pushCommitments().catch(e => console.error('commitment DMs', e.message)); activity.inactiveRole().catch(e => console.error('Inactive role:', e.message)); }, 15 * 60_000);
  setInterval(() => checkins.run(), 15 * 60_000); // every 15 minutes, sends only to people who are due
  const remindMastermind = () => { const g = c.guilds.cache.get(GUILD_ID); if (g) mastermind.remind(g, EmbedBuilder).catch(e => console.error('mastermind reminder', e.message)); };
  remindMastermind();
  setInterval(remindMastermind, 5 * 60_000); // 2-hour heads-up before each Thursday/Sunday mastermind
  setInterval(() => { const g = c.guilds.cache.get(GUILD_ID); if (g) watchRankUps(g); }, 2 * 60_000);
  setInterval(() => { const g = c.guilds.cache.get(GUILD_ID); if (g) syncCertified(g); }, 15 * 60_000); // safety net
  setInterval(() => {
    const g = c.guilds.cache.get(GUILD_ID);
    if (g) xp.voiceTick(g).catch(e => console.error('voice tick', e.message));
  }, 60_000);
});

// Never crash on a Discord hiccup (rate limits, dropped connections): log it and keep running.
client.on(Events.Error, e => console.error('Discord client error:', e.message));
process.on('unhandledRejection', e => console.error('Unhandled:', e && e.message ? e.message : e));

client.login(TOKEN);
