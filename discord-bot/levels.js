// Same levels as the dashboard on aescendexco.com.
const LEVELS = [
  [0, 'Rookie'], [100, 'Dialer'], [250, 'Setter'], [500, 'Senior Setter'], [900, 'Closer'],
  [1400, 'Senior Closer'], [2000, 'Top Closer'], [2800, 'Sales Leader'], [3800, 'Elite'], [5000, 'Ascended'],
];
function levelFor(xp) {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][0]) i++;
  const next = LEVELS[i + 1];
  return { level: i + 1, name: LEVELS[i][1], floor: LEVELS[i][0], next: next ? next[0] : null, nextName: next ? next[1] : null };
}
function bar(xp, width = 12) {
  const l = levelFor(xp);
  if (l.next === null) return '█'.repeat(width);
  const f = Math.max(0, Math.min(width, Math.round(((xp - l.floor) / (l.next - l.floor)) * width)));
  return '█'.repeat(f) + '░'.repeat(width - f);
}
module.exports = { LEVELS, levelFor, bar };
