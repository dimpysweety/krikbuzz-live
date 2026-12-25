import test from 'node:test';
import assert from 'node:assert';
import { nextBall, points, openOver, makeLimiter, highlights } from './game.js';

test('scoring', () => { assert.equal(points('0-5', 4), 10); assert.equal(points('0-5', 8), 3); assert.equal(points('0-5', 12), 0); });
test('wides are not legal balls', () => { const b = nextBall(null, () => 0.01); assert.equal(b.score.overs, '0.0'); assert.equal(b.score.runs, 1); });
test('a started over is locked', () => assert.equal(openOver(nextBall(null, () => 0.5)).over, 2));
test('rate limit', () => { const ok = makeLimiter(); for (let i = 0; i < 5; i++) assert(ok(1, 0)); assert(!ok(1, 1)); assert(ok(1, 10001)); });

test('highlights come from the balls', () => {
  let last = null; const inn = [];
  do { last = nextBall(last, Math.random); inn.push(last); } while (!last.state.done);
  const h = highlights(inn);
  assert.equal(h.length, 3);
  assert(h[0].includes(`${last.score.runs}/${last.score.wickets}`));
});
test('innings 1 ends, then innings 2 starts', () => {
  let last = null, n = 0;
  while (n++ < 3000) { last = nextBall(last, Math.random); if (last.innings === 2) break; }
  assert.equal(last.innings, 2);
});
// Live checks: contract.test.js and scripts/load.mjs
