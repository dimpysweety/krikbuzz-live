// Usage: BASE=https://your-app node scripts/load.mjs
// 50 clients each collect 5 live balls. For every ball we measure the gap between the first and
// last client to receive it (clock-independent). It must stay under 1 second.
const BASE = process.env.BASE || 'http://localhost:3000', N = 50, NEED = 5;
const url = BASE.replace(/^http/, 'ws') + '/ws?matchId=demo&since=' + 2 ** 31;
const seen = new Map();
await Promise.all(Array.from({ length: N }, () => new Promise((done, fail) => {
  const ws = new WebSocket(url); let got = 0;
  ws.onerror = () => fail(new Error('connect failed'));
  ws.onmessage = e => {
    const d = JSON.parse(e.data); if (d.type !== 'ball') return;
    (seen.get(d.seq) || seen.set(d.seq, []).get(d.seq)).push(performance.now());
    if (++got === NEED) { ws.close(); done(); }
  };
  setTimeout(() => fail(new Error('timeout')), 60000);
})));
let worst = 0, ok = true;
for (const times of seen.values()) {
  if (times.length < N) continue;
  const spread = Math.max(...times) - Math.min(...times); worst = Math.max(worst, spread);
  if (spread > 1000) ok = false;
}
console.log(`${ok ? 'PASS' : 'FAIL'}: ${N} clients, worst spread ${worst.toFixed(0)} ms`);
process.exit(ok ? 0 : 1);
