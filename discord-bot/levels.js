// Same levels as the dashboard on aescendexco.com.
const LEVELS = [
  [0, 'Beginner', '🌱', 0x6EE7B7],
  [100, 'Initiate', '⚡', 0xFDE047],
  [250, 'Dialer', '📞', 0x38BDF8],
  [500, 'Setter', '🎯', 0xF87171],
  [900, 'Conversationalist', '🗣️', 0xFB923C],
  [1400, 'Closer', '💰', 0x34D399],
  [2000, 'Strategist', '♟️', 0xA78BFA],
  [2800, 'Mentor', '🛡️', 0xCBD5E1],
  [3800, 'Expert', '💎', 0x22D3EE],
  [5000, 'Prestige', '👑', 0xF3C969],
  [7500, 'Aescend', '🔱', 0xFF45B5],
];
function levelFor(xp) {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][0]) i++;
  const next = LEVELS[i + 1];
  return { level: i + 1, name: LEVELS[i][1], symbol: LEVELS[i][2], color: LEVELS[i][3], role: `${LEVELS[i][2]} ${LEVELS[i][1]}`, floor: LEVELS[i][0], next: next ? next[0] : null, nextName: next ? `${next[2]} ${next[1]}` : null };
}
function bar(xp, width = 12) {
  const l = levelFor(xp);
  if (l.next === null) return '█'.repeat(width);
  const f = Math.max(0, Math.min(width, Math.round(((xp - l.floor) / (l.next - l.floor)) * width)));
  return '█'.repeat(f) + '░'.repeat(width - f);
}
// Rank roles go at the bottom of the role list, lowest rank first; every other role keeps its order above them.
async function placeRanks(guild, ranks, bot) {
  const ids = new Set(ranks.map(r => r.id));
  const below = [...guild.roles.cache.values()].filter(r => r.id !== guild.id && r.comparePositionTo(bot) < 0).sort((a, b) => a.comparePositionTo(b));
  const want = [...ranks.filter(r => below.includes(r)), ...below.filter(r => !ids.has(r.id))];
  if (want.some((r, i) => r.id !== below[i].id)) await guild.roles.setPositions(want.map((r, i) => ({ role: r.id, position: i + 1 })));
}
module.exports = { LEVELS, levelFor, bar, placeRanks };
