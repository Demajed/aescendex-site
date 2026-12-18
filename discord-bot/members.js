// One shared way to get every member of the server. Discord rate-limits full member fetches,
// so we fetch once (one request at a time) and reuse the cache, which the bot keeps up to date.
const last = new Map(), inflight = new Map();
async function allMembers(guild, maxAgeMs = 10 * 60 * 1000) {
  const t = last.get(guild.id) || 0;
  if (Date.now() - t < maxAgeMs && guild.members.cache.size) return guild.members.cache;
  if (inflight.has(guild.id)) return inflight.get(guild.id);
  const p = guild.members.fetch()
    .then(m => { last.set(guild.id, Date.now()); return m; })
    .catch(e => { console.error('Member fetch:', e.message); return guild.members.cache; })
    .finally(() => inflight.delete(guild.id));
  inflight.set(guild.id, p);
  return p;
}
module.exports = { allMembers };
