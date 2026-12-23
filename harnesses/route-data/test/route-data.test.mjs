import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARMS, applyEdits, loadEngine, runCase } from '../replay.mjs';

const replay = fileURLToPath(new URL('../replay.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [replay, ...args, '--no-receipt'], { encoding: 'utf8' });

test('replay matches every frozen case', () => {
  const r = run();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const n = Object.keys(JSON.parse(readFileSync(new URL('../answer-key.json', import.meta.url), 'utf8')).cases).length;
  assert.match(r.stdout, new RegExp(`${n}/${n} match`));
});
test('each negative-control arm misses at least one case', () => {
  for (const arm of Object.keys(ARMS)) assert.equal(run('--arm', arm).status, 1, arm);
});
test('the week-of-month arm (r1 B1 mutant) misses the r2 week cases', () => {
  const r = run('--arm', 'no-week-of-month');
  assert.equal(r.status, 1);
  for (const id of ['rd-25', 'rd-26', 'rd-27', 'rd-28']) assert.match(r.stdout, new RegExp(`MISS ${id} `));
});
test('--check-receipt fails on an uncommitted case edit (in a temporary clone)', () => {
  const repo = fileURLToPath(new URL('../../..', import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), 'hb59-'));
  try {
    execFileSync('git', ['clone', '-q', '--no-hardlinks', repo, dir]);
    const p = join(dir, 'harnesses/route-data/cases/rd-12.json');
    writeFileSync(p, readFileSync(p, 'utf8').replace('40.451', '40.452'));
    const r = spawnSync(process.execPath, [join(dir, 'harnesses/route-data/replay.mjs'), '--check-receipt'], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /uncommitted changes: .*rd-12\.json/);
    assert.match(r.stderr, /frozen inputs changed: cases\/rd-12\.json/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test('the r3 and r4 arms miss the cases they target', () => {
  const want = { 'week-off-by-one': ['rd-47', 'rd-48', 'rd-49', 'rd-50', 'rd-51', 'rd-52', 'rd-53'], 'direction-either-way': ['rd-54'], 'identity-prefix': ['rd-55', 'rd-56', 'rd-57'], 'sign-age-31': ['rd-64'] };
  for (const [arm, ids] of Object.entries(want)) {
    const r = run('--arm', arm);
    assert.equal(r.status, 1, arm);
    for (const id of ids) assert.match(r.stdout, new RegExp(`MISS ${id} `), `${arm} ${id}`);
  }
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
test('the replay runs when started through a symlinked path', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hb59-'));
  try {
    symlinkSync(fileURLToPath(new URL('../../..', import.meta.url)), join(dir, 'link'));
    const r = spawnSync(process.execPath, [join(dir, 'link/harnesses/route-data/replay.mjs'), '--arm', 'no-week-of-month', '--no-receipt'], { encoding: 'utf8' });
    assert.equal(r.status, 1, 'a failing arm must not exit 0 without running');
    assert.match(r.stdout, /MISS rd-25 /);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
