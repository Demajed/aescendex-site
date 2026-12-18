// Netlify build step: counts job board offers by posted date into /jobs/counts.json
// (served behind the same Certified lock as the board). The dashboard shows "N new offers today" from it.
import { readFileSync, writeFileSync } from 'node:fs';
try {
  const html = readFileSync('jobs/index.html', 'utf8');
  const counts = {};
  for (const m of html.matchAll(/"posted":"(\d{4}-\d{2}-\d{2})"/g)) counts[m[1]] = (counts[m[1]] || 0) + 1;
  writeFileSync('jobs/counts.json', JSON.stringify({ total: Object.values(counts).reduce((a, b) => a + b, 0), byDate: counts }));
  console.log('Offer counts:', JSON.stringify(counts));
} catch (e) { console.error('Offer counts skipped:', e.message); }
