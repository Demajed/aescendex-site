// Dark gray "Inactive" role for students quiet for 2+ weeks (no messages, no voice). It sits above every role they hold,
// so their name turns gray and they're listed in their own group. Nobody loses any other role, and Inactive comes off the
// moment they write or join voice. 《 APPOINTMENT SETTER 》 and 《 REMOTE CLOSER 》 holders never get it (the 🎯 Setter and
// 💰 Closer ranks are XP levels, not those roles). Who is a student, and when they were last active, comes from activity.js.
const ROLE = 'Inactive', GRAY = 0x4A4A4F, INACTIVE_ROLE_DAYS = 14, DAY = 24 * 3600 * 1000;
const EXEMPT = /appointment setter|remote closer|offer owner|business owner/i;

function createInactive({ reportChannelId, EmbedBuilder, log = console }) {
  const find = g => g.roles.cache.find(r => r.name === ROLE && !r.managed);
  const has = m => m.roles.cache.some(r => r.name === ROLE);
  const exempt = m => m.roles.cache.some(r => EXEMPT.test(r.name));
  let said = '';
  const say = (bad, text) => { if (text !== said) { said = text; bad ? log.error(text) : log.log(text); } }; // checked often, logged once

  async function tell(g, gone, back) {
    const ch = g.channels.cache.get(reportChannelId);
    if (!ch || !ch.isTextBased() || !(gone.length || back.length)) return;
    const embed = new EmbedBuilder().setColor(GRAY).setTitle('💤 Inactive role').setTimestamp(new Date());
    if (gone.length) embed.addFields({ name: `Inactive ${INACTIVE_ROLE_DAYS}+ days, now has the role (${gone.length})`, value: gone.join('\n').slice(0, 1024) });
    if (back.length) embed.addFields({ name: `Role removed (${back.length})`, value: back.join('\n').slice(0, 1024) });
    await ch.send({ embeds: [embed], allowedMentions: { parse: [] } }).catch(e => log.error('Inactive report:', e.message));
  }

  // Makes the role and keeps it straight above the highest role these students hold. Everything else keeps its order.
  // Discord lets a bot move only roles below its own, so if its role is too low this says which ones are in the way.
  async function ensure(g, students) {
    const me = g.members.me || await g.members.fetchMe();
    if (!me.permissions.has('ManageRoles')) { say(true, 'Inactive role: the bot needs the Manage Roles permission'); return null; }
    await g.roles.fetch();
    const role = find(g) || await g.roles.create({ name: ROLE, color: GRAY, hoist: true, mentionable: false, permissions: [], reason: 'Students quiet for 2+ weeks' });
    if (role.color !== GRAY || !role.hoist) await role.edit({ color: GRAY, hoist: true }).catch(e => log.error('Inactive role look:', e.message));

    const held = new Set();
    for (const m of students) if (!exempt(m)) for (const r of m.roles.cache.values()) held.add(r.id);
    held.delete(role.id);
    const order = [...g.roles.cache.values()].filter(r => r.id !== g.id).sort((a, b) => a.comparePositionTo(b));
    const bot = me.roles.highest, below = order.filter(r => r.comparePositionTo(bot) < 0), mine = below.filter(r => r.id !== role.id);
    const at = mine.reduce((n, r, i) => held.has(r.id) ? i + 1 : n, 0);
    const want = [...mine.slice(0, at), role, ...mine.slice(at)];
    if (want.some((r, i) => r.id !== below[i]?.id)) {
      await g.roles.setPositions(want.map((r, i) => ({ role: r.id, position: i + 1 }))).catch(e => log.error('Inactive role order:', e.message));
    }
    const above = order.filter(r => held.has(r.id) && r.id !== bot.id && r.comparePositionTo(bot) > 0).map(r => r.name);
    if (above.length) say(true, `Inactive role: students also hold roles above the bot's, so it can't show on top of: ${above.join(', ')}. Fix: Server Settings, Roles, drag "${bot.name}" above "${above.at(-1)}".`);
    else say(false, `Inactive role ready: on top of every role students hold (bot role "${bot.name}")`);
    return role;
  }

  // students: everyone who can have the role. state: Discord ID → { last_active }. recent: seen by the bot since it started.
  async function sweep(g, students, state, recent = new Map()) {
    const role = find(g); if (!role) return;
    const now = Date.now(), gone = [], back = [], ids = new Set(students.map(m => m.id));
    const last = m => Math.max(new Date(state.get(m.id)?.last_active ?? now).getTime(), m.joinedTimestamp || 0, recent.get(m.id) || 0);
    for (const m of students) {
      const days = Math.floor((now - last(m)) / DAY), quiet = days >= INACTIVE_ROLE_DAYS && !exempt(m);
      if (quiet === has(m)) continue;
      try {
        if (quiet) { await m.roles.add(role, `Inactive for ${days} days`); gone.push(`${m} · ${days} days`); }
        else { await m.roles.remove(role, 'Not inactive'); back.push(`${m} · ${exempt(m) ? 'has a setter or closer role' : 'active again'}`); }
      } catch (e) { log.error(`Inactive role for ${m.user.tag}:`, e.message); }
    }
    // Became staff while they had it
    for (const m of g.members.cache.values()) if (has(m) && !ids.has(m.id) && !m.user.bot) await m.roles.remove(role, 'Not a student').catch(e => log.error('Inactive role:', e.message));
    await tell(g, gone, back);
    log.log(`Inactive role: ${gone.length} added, ${back.length} removed, ${students.filter(has).length} inactive now`);
  }

  const busy = new Set();
  async function takeOff(m, why) {
    if (!has(m) || busy.has(m.id)) return;
    busy.add(m.id);
    try { await m.roles.remove(find(m.guild), why); await tell(m.guild, [], [`${m} · ${why}`]); }
    catch (e) { log.error(`Inactive role for ${m.user.tag}:`, e.message); }
    finally { busy.delete(m.id); }
  }
  const active = m => takeOff(m, 'active again'); // they just wrote something or joined voice
  const changed = async m => { if (exempt(m)) await takeOff(m, 'has a setter or closer role'); }; // their roles changed
  return { ensure, sweep, active, changed };
}
module.exports = { createInactive, ROLE, INACTIVE_ROLE_DAYS };
