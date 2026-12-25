// Contract test against a running server:
//   BASE=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... npm test
import test from 'node:test';
import assert from 'node:assert';
const B = process.env.BASE, AE = process.env.ADMIN_EMAIL, AP = process.env.ADMIN_PASSWORD;
const j = async (p, o = {}, t) => { const r = await fetch(B + p, { method: o.body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: o.body && JSON.stringify(o.body) }); let d; try { d = await r.json(); } catch {} return { s: r.status, d }; };
test('contract', { skip: !B, timeout: 60000 }, async () => {
  const email = `f${Date.now()}@t.com`, email2 = `g${Date.now()}@t.com`;
  assert.equal((await j('/api/health')).d.status, 'ok');
  const su = await j('/api/auth/signup', { body: { email, password: 'secret1', name: 'Asha' } });
  assert.equal(su.s, 201); assert(su.d.token && su.d.user);
  assert.equal((await j('/api/auth/signup', { body: { email, password: 'secret1', name: 'Asha' } })).s, 409);
  const lg = await j('/api/auth/login', { body: { email, password: 'secret1' } }); assert.equal(lg.s, 200);
  assert.equal((await j('/api/auth/login', { body: { email, password: 'bad' } })).s, 401);
  const fan = lg.d.token;
  assert.equal((await j('/api/matches/demo/simulate', { body: {} }, fan)).s, 403);
  assert.equal((await j('/api/matches/demo/simulate', { body: {} })).s, 401);
  if (AE && AP) { const a = await j('/api/auth/login', { body: { email: AE, password: AP } }); assert.equal((await j('/api/matches/demo/simulate', { body: {} }, a.d.token)).s, 200); }
  await new Promise(r => setTimeout(r, 3500));
  const bl = (await j('/api/matches/demo/balls?since=0')).d.balls;
  assert(bl.every((b, i) => b.seq === bl[0].seq + i), 'seq has gaps');
  const open = (await j('/api/matches')).d[0].openOver;
  const pr = b => j('/api/matches/demo/predictions', { body: { innings: open.innings, over: open.over, bucket: b } }, fan);
  assert([201, 409].includes((await pr('6-10')).s));
  assert.equal((await pr('6-10')).s, 409, 'double prediction');
  assert.equal((await pr('7-9')).s, 400);
  assert(Array.isArray((await j('/api/matches/demo/leaderboard')).d.leaderboard));
  const rs = []; for (let i = 0; i < 6; i++) rs.push((await j('/api/matches/demo/chat', { body: { text: 'nice ' + i } }, fan)).s);
  assert.equal(rs.join(), '201,201,201,201,201,429');
  const f2 = (await j('/api/auth/signup', { body: { email: email2, password: 'secret1', name: 'Ravi' } })).d.token;
  assert.equal((await j('/api/matches/demo/chat', { body: { text: 'you stupid idiot' } }, f2)).s, 422);
  assert((await j('/api/matches/demo/ask', { body: { question: 'Who is the top scorer?' } }, f2)).d.answer.includes('top scorer'));
  assert((await j('/api/matches/demo/ask', { body: { question: 'Who will win?' } }, f2)).d.answer.includes("can't answer"));
  const since = bl.at(-1).seq - 3;
  const seqs = await new Promise(res => { const ws = new WebSocket(B.replace(/^http/, 'ws') + `/ws?matchId=demo&since=${since}`); const a = []; ws.onmessage = e => { const d = JSON.parse(e.data); if (d.type === 'ball') { a.push(d.seq); if (a.length >= 5) { ws.close(); res(a); } } }; setTimeout(() => res(a), 15000); });
  assert(seqs.length >= 3 && seqs.every((s, i) => i === 0 ? s === since + 1 : s === seqs[i - 1] + 1), 'replay not ordered: ' + seqs);
});
