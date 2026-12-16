// Same levels as the dashboard on aescendexco.com.
const LEVELS = [
  [0, 'Beginner', '🌱'], [100, 'Initiate', '⚡'], [250, 'Dialer', '📞'], [500, 'Setter', '🎯'], [900, 'Conversationalist', '🗣️'],
  [1400, 'Closer', '💰'], [2000, 'Strategist', '♟️'], [2800, 'Mentor', '🛡️'], [3800, 'Expert', '💎'], [5000, 'Prestige', '👑'],
];
function levelFor(xp) {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][0]) i++;
  const next = LEVELS[i + 1];
  return { level: i + 1, name: LEVELS[i][1], symbol: LEVELS[i][2], role: `${LEVELS[i][2]} ${LEVELS[i][1]}`, floor: LEVELS[i][0], next: next ? next[0] : null, nextName: next ? `${next[2]} ${next[1]}` : null };
}
function bar(xp, width = 12) {
  const l = levelFor(xp);
  if (l.next === null) return '█'.repeat(width);
  const f = Math.max(0, Math.min(width, Math.round(((xp - l.floor) / (l.next - l.floor)) * width)));
  return '█'.repeat(f) + '░'.repeat(width - f);
}
module.exports = { LEVELS, levelFor, bar };
