#!/usr/bin/env node
// Offline, keyless replay of the frozen route-data cases (HB-59) through the page's own engine.
// node harnesses/route-data/replay.mjs [--arm <name>] [--no-receipt] | --check-receipt
import { readFileSync, writeFileSync, readdirSync, existsSync, realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { hostname } from 'node:os';
import { TextEncoder } from 'node:util';
import { runInNewContext } from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..');
const WORK_ID = 'HB-59-route-data-20261215-v1';
const TODAY = '2027-04-20';
const NOW = '2027-04-20T12:00:00Z';
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
// Each negative-control arm removes exactly one product check by editing the engine text.
export const ARMS = {
  'no-direction': ['if (!(x1 - x0 > Math.abs(y1 - y0))) return', 'if (false) return'],
  'no-route-agreement': ["if (input.rule === 'posted' && validDay(input.date) && !routeMatches(route, input.date))", 'if (false)'],
  'no-identity': ['if (attributes[name].trim() !== expected) return', 'if (false) return'],
  'no-expected-count': ['!Number.isInteger(source.expectedFeatures) ||\n        features.length !== source.expectedFeatures ||', 'false &&\n        features.length !== source.expectedFeatures ||'],
  'no-week-of-month': [' && Math.ceil(Number(date.slice(8)) / 7) === route.week', ''],
  // r3 arms: weaken one check the way the r2 review's surviving mutants did.
  'week-off-by-one': ['Math.ceil(Number(date.slice(8)) / 7)', '(Math.floor(Number(date.slice(8)) / 7) + 1)'],
  'direction-either-way': ['if (!(x1 - x0 > Math.abs(y1 - y0))) return', 'if (!(Math.abs(x1 - x0) > Math.abs(y1 - y0))) return'],
  'identity-prefix': ['if (attributes[name].trim() !== expected) return', 'if (!attributes[name].trim().startsWith(expected)) return'],
  // r4 arm: the sign-age cutoff moved from 30 to 31 days (r3 review B1).
  'sign-age-31': ['> 30 * 86400000', '> 31 * 86400000'],
};
// Everything the receipt vouches for: engine, harness code, rules, frozen inputs, tests and the CI gate.
const CODE_PATHS = [
  'pgh-sweep-check.html', 'harnesses/route-data/replay.mjs', 'harnesses/route-data/cases', 'harnesses/route-data/answer-key.json',
  'harnesses/route-data/cases.sha256', 'harnesses/route-data/key.sha256', 'harnesses/route-data/CRITERIA.md',
  'harnesses/route-data/make_cases.mjs', 'harnesses/route-data/test', '.github/workflows/harness-replay.yml',
];

export function loadEngine(arm) {
  const html = readFileSync(join(repo, 'pgh-sweep-check.html'), 'utf8');
  let script = html.match(/<script id="sweep-engine">([\s\S]+?)<\/script>/)[1];
  if (arm) {
    const [from, to] = ARMS[arm];
    if (!script.includes(from)) throw Object.assign(new Error(`arm ${arm}: engine text not found`), { code: 2 });
    script = script.replace(from, to);
  }
  const engine = runInNewContext(script + '\n;({ checkCityCurb, nextRouteDate })', { TextEncoder });
  const snapshot = html.match(/<script type="application\/json" id="city-snapshot">([\s\S]+?)<\/script>/)[1];
  return { ...engine, snapshot };
}

function walk(obj, pointer) {
  const parts = pointer.split('/').slice(1);
  const last = parts.pop();
  let at = obj;
  for (const p of parts) { if (at == null || !(p in Object(at))) throw new Error(`bad pointer ${pointer}`); at = at[p]; }
  return [at, last];
}
export function applyEdits(text, edits) {
  const data = JSON.parse(text);
  for (const [op, pointer, value] of edits) {
    const [parent, key] = walk(data, pointer);
    if (op === 'set') parent[key] = value;
    else if (op === 'delete') delete parent[key];
    else if (op === 'push') parent[key].push(value);
    else throw new Error(`bad op ${op}`);
  }
  return JSON.stringify(data);
}

export function runCase(engine, c) {
  if (c.kind === 'next') return { date: engine.nextRouteDate(c.code, c.from) };
  const r = engine.checkCityCurb({ block: 'ignored', ...c.input }, applyEdits(engine.snapshot, c.edits), TODAY, new Date(NOW));
  return { state: r.state, evidence: r.evidence, route: r.route ?? null, export: Boolean(r.calendar && r.text) };
}

function checkHashes() {
  const bad = [];
  const listed = new Set();
  for (const line of readFileSync(join(here, 'cases.sha256'), 'utf8').trim().split('\n')) {
    const [h, p] = line.split(/\s+/);
    listed.add(p);
    if (!existsSync(join(here, p)) || sha(join(here, p)) !== h) bad.push(p);
  }
  for (const line of readFileSync(join(here, 'key.sha256'), 'utf8').trim().split('\n')) {
    const [h, p] = line.split(/\s+/);
    if (!existsSync(join(here, p)) || sha(join(here, p)) !== h) bad.push(p);
  }
  for (const f of readdirSync(join(here, 'cases'))) if (!listed.has(`cases/${f}`)) bad.push(`unlisted cases/${f}`);
  return bad;
}

const git = (args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();

function checkReceipt() {
  const p = join(here, 'receipt.json');
  if (!existsSync(p)) { console.error('receipt.json missing'); return 1; }
  const r = JSON.parse(readFileSync(p, 'utf8'));
  const errs = [];
  const s = Date.parse(r.started_utc), e = Date.parse(r.ended_utc);
  if (!Number.isFinite(s) || !Number.isFinite(e)) errs.push('bad timestamps');
  if (s > Date.now() + 5 * 60e3 || e > Date.now() + 5 * 60e3) errs.push('future timestamp');
  if (e < s) errs.push('ended before started');
  if (r.work_id !== WORK_ID) errs.push('work_id');
  if (r.cost !== 0) errs.push('cost must be 0');
  try { git(['merge-base', '--is-ancestor', r.commit, 'HEAD']); } catch { errs.push(`commit ${r.commit} not an ancestor of HEAD`); }
  try { if (git(['diff', '--name-only', r.commit, 'HEAD', '--', ...CODE_PATHS])) errs.push('engine or cases changed since receipt commit'); } catch { errs.push('git diff failed'); }
  // Uncommitted or untracked changes in the working tree count too, not only commits.
  try {
    const dirty = execFileSync('git', ['status', '--porcelain', '--', ...CODE_PATHS], { cwd: repo, encoding: 'utf8' }).split('\n').filter(Boolean);
    if (dirty.length) errs.push('uncommitted changes: ' + dirty.map((l) => l.slice(3)).join(', '));
  } catch { errs.push('git status failed'); }
  const bad = checkHashes();
  if (bad.length) errs.push('frozen inputs changed: ' + bad.join(', '));
  const key = JSON.parse(readFileSync(join(here, 'answer-key.json'), 'utf8'));
  if (r.answer_key_sha256 !== sha(join(here, 'answer-key.json'))) errs.push('answer key hash');
  if (r.cases_sha256 !== sha(join(here, 'cases.sha256'))) errs.push('cases hash');
  if (r.counts?.miss !== 0 || r.counts?.total !== Object.keys(key.cases).length) errs.push('counts');
  if (errs.length) { console.error('receipt check FAILED: ' + errs.join('; ')); return 1; }
  console.log(`receipt OK (${r.commit.slice(0, 7)}, ${r.counts.total} cases)`);
  return 0;
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--check-receipt')) return checkReceipt();
  const ai = args.indexOf('--arm');
  const arm = ai >= 0 ? args[ai + 1] : null;
  if (arm && !ARMS[arm]) { console.error(`unknown arm ${arm}`); return 2; }
  const bad = checkHashes();
  if (bad.length) { console.error('frozen inputs changed: ' + bad.join(', ')); return 1; }
  let engine;
  try { engine = loadEngine(arm); } catch (err) { console.error(err.message); return err.code ?? 1; }
  const started = new Date().toISOString();
  const key = JSON.parse(readFileSync(join(here, 'answer-key.json'), 'utf8'));
  const counts = { total: 0, match: 0, miss: 0 };
  const results = {};
  for (const id of Object.keys(key.cases).sort()) {
    const c = JSON.parse(readFileSync(join(here, 'cases', `${id}.json`), 'utf8'));
    const want = key.cases[id];
    let got;
    try { got = runCase(engine, c); } catch (err) { got = { error: err.message }; }
    const ok = Object.keys(want).every((k) => got[k] === want[k]) && !got.error;
    counts.total++; counts[ok ? 'match' : 'miss']++;
    results[id] = { got, ok };
    console.log(`${ok ? 'ok  ' : 'MISS'} ${id} ${JSON.stringify(got)}${ok ? '' : ` want ${JSON.stringify(want)}`}`);
  }
  const ended = new Date().toISOString();
  console.log(`${arm ? `arm ${arm}: ` : ''}${counts.match}/${counts.total} match`);
  if (!arm && !args.includes('--no-receipt') && counts.miss === 0) {
    writeFileSync(join(here, 'receipt.json'), JSON.stringify({
      work_id: WORK_ID, product: 'pgh-sweep-check', commit: git(['rev-parse', 'HEAD']), started_utc: started, ended_utc: ended,
      host: hostname(), node: process.version, cost: 0, network: false, today: TODAY, now: NOW,
      answer_key_sha256: sha(join(here, 'answer-key.json')), cases_sha256: sha(join(here, 'cases.sha256')),
      engine_sha256: sha(join(repo, 'pgh-sweep-check.html')), counts, results,
    }, null, 2) + '\n');
    console.log('receipt written');
  }
  return counts.miss === 0 ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) process.exitCode = main();
