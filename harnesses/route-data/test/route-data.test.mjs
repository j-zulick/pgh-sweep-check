import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ARMS, applyEdits, loadEngine, runCase } from '../replay.mjs';

const replay = fileURLToPath(new URL('../replay.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [replay, ...args, '--no-receipt'], { encoding: 'utf8' });

test('replay matches every frozen case', () => {
  const r = run();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /24\/24 match/);
});
test('each negative-control arm misses at least one case', () => {
  for (const arm of Object.keys(ARMS)) assert.equal(run('--arm', arm).status, 1, arm);
});
test('an arm whose edit no longer applies exits 2, not a silent pass', () => {
  ARMS.bogus = ['text that is not in the engine', ''];
  assert.throws(() => loadEngine('bogus'), (e) => e.code === 2);
  delete ARMS.bogus;
});
test('edits are applied to a copy; the embedded snapshot is unchanged', () => {
  const engine = loadEngine();
  const before = engine.snapshot;
  applyEdits(before, [['set', '/features/0/attributes/carteid', 'X']]);
  assert.equal(engine.snapshot, before);
  assert.throws(() => applyEdits(before, [['set', '/nope/deeper/x', 1]]), /bad pointer/);
});
test('unavailable evidence never exports', () => {
  const engine = loadEngine();
  const got = runCase(engine, { kind: 'check', edits: [['delete', '/features']], input: { side: 'North', date: '2027-04-26', start: '09:00', end: '11:00', checked: '2027-04-19', rule: 'posted', holiday: 'ordinary', temporary: 'clear' } });
  assert.deepEqual(got, { state: 'hold', evidence: 'unavailable', route: null, export: false });
});
test('the replay makes no network call (no fetch, http or https import)', () => {
  const src = execFileSync('cat', [replay], { encoding: 'utf8' });
  assert.doesNotMatch(src, /\bfetch\(|node:https?|from 'https?'/);
});
