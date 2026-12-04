import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { TextEncoder } from 'node:util';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('./pgh-sweep-check.html', import.meta.url), 'utf8');
const script = html.match(/<script id="sweep-engine">([\s\S]+?)<\/script>/)[1];
const { checkSweep, easternInstant, decodeRoute, nextRouteDate, fictionalSigns } = runInNewContext(
  script + '\n;({ checkSweep, easternInstant, decodeRoute, nextRouteDate, fictionalSigns })', { TextEncoder });
const sample = {
  block: 'Example Way between Fixture Lane and Demo Court', side: 'North', ...fictionalSigns.North,
  checked: '2026-09-04', rule: 'posted', holiday: 'ordinary', temporary: 'clear', sample: true
};
const today = '2026-12-04';
const evaluate = (changes, date = today, now) => checkSweep({ ...sample, ...changes }, date, now);
const decisions = [
  ['fictional north curb', {}, 'posted', '09:00'],
  ['fictional south curb', { side: 'South', ...fictionalSigns.South }, 'posted', '11:00'],
  ['first day of season', { date: '2026-04-01', checked: '2026-03-30' }, 'posted'],
  ['last day of season', { date: '2026-11-30', checked: '2026-11-05' }, 'posted'],
  ['December out of season', { date: '2026-12-01' }, 'inactive', 'outside'],
  ['March out of season', { date: '2026-03-31', checked: '2026-03-30' }, 'inactive', 'outside'],
  ['observed holiday cancels', { date: '2026-09-07', holiday: 'observed' }, 'inactive', 'cancels'],
  ['date excluded by the sign', { rule: 'other' }, 'inactive'],
  ['unknown sign', { rule: 'unknown' }, 'hold', 'Confirm'],
  ['conflict takes priority over holiday', { rule: 'conflict', holiday: 'observed' }, 'hold', 'conflict'],
  ['unverified holiday', { holiday: 'unknown' }, 'hold'],
  ['unverified temporary signs', { temporary: 'unknown' }, 'hold', 'temporary'],
  ['temporary sign takes priority over season', { temporary: 'posted', date: '2026-12-01' }, 'hold', 'temporary restriction'],
  ['ambiguous side', { side: '' }, 'hold', 'unambiguous'],
  ['invalid side', { side: 'Maybe east' }, 'hold'],
  ['blank sign observation', { checked: '' }, 'hold'],
  ['future sign observation', { checked: '2026-12-05' }, 'hold'],
  ['stale sign observation', { date: '2026-11-02' }, 'hold', '30 days'],
  ['invalid date', { date: '2026-09-31' }, 'hold'],
  ['reversed time window', { end: '08:59' }, 'hold'],
  ['ambiguous fall-back time', { date: '2026-11-01', checked: '2026-10-28', start: '01:30' }, 'hold', 'ambiguous']
];
for (const [name, input, state, text] of decisions) {
  test(name, () => {
    const result = evaluate(input);
    assert.equal(result.state, state);
    if (text) assert.ok(result.reason.includes(text));
    assert.equal(Boolean(result.calendar), state === 'posted');
    assert.equal(Boolean(result.text), state === 'posted');
  });
}

test('City estimates bind each supported route to its own date', () => {
  assert.equal(decodeRoute(' 2SW10A-4M ').code, '2SW10A-4M');
  assert.equal(nextRouteDate('2SW10A-4M', '2026-09-01'), '2026-09-28');
  assert.equal(nextRouteDate('2SW10B-4T', '2026-09-01'), '2026-09-22');
  assert.equal(nextRouteDate('2SW10A-4M', '2026-12-04'), '2027-04-26');
});
test('blank, null, malformed and unsupported routes yield unknown', () => {
  for (const code of ['', '  ', null, 'TBD', '2SW10A-5M', '2SW10A-4X', '2SW10A-4S', '2SW10A-4M;2SW10B-4T']) {
    assert.equal(decodeRoute(code), null);
    assert.equal(nextRouteDate(code, '2026-09-01'), null);
  }
});
test('Eastern offsets change across DST and skipped or repeated minutes hold', () => {
  assert.equal(easternInstant('2026-11-20', '09:00').toISOString(), '2026-11-20T14:00:00.000Z');
  assert.equal(easternInstant('2026-09-14', '09:00').toISOString(), '2026-09-14T13:00:00.000Z');
  assert.equal(easternInstant('2026-03-08', '02:30'), null);
  assert.equal(easternInstant('2026-11-01', '01:30'), null);
});
test('manual reminders require an upcoming start', () => {
  assert.equal(evaluate({ sample: false }).calendar, null);
  const sameDay = evaluate({ sample: false }, '2026-09-14', new Date('2026-09-14T14:00Z'));
  assert.equal(sameDay.calendar, null);
  assert.equal(sameDay.text, null);
  assert.match(evaluate({ sample: false }, '2026-09-14', new Date('2026-09-14T12:00Z')).text, /STREET SWEEPING REMINDER/);
});
test('one-time exports agree on curb, time and example provenance', () => {
  const north = evaluate({});
  const south = evaluate({ side: 'South', ...fictionalSigns.South });
  assert.equal(north.calendar, evaluate({}).calendar);
  assert.equal((north.calendar.match(/BEGIN:VEVENT/g) ?? []).length, 1);
  assert.match(north.calendar, /\r\nDTSTART:20260914T130000Z\r\nDTEND:20260914T150000Z\r\n/);
  assert.match(south.calendar, /DTSTART:20260915T150000Z/);
  assert.match(north.calendar, /\r\nTRIGGER:-PT30M\r\n/);
  assert.doesNotMatch(north.calendar, /RRULE/);
  assert.match(north.text, /FICTIONAL.*\n.*\nNorth curb\n2026-09-14 · 09:00–11:00 America\/New_York/);
  assert.match(south.text, /South curb\n2026-09-15 · 11:00–13:00/);
});
test('calendar escapes separators and folds UTF-8 lines', () => {
  const longName = evaluate({ block: 'Étée, '.repeat(30) + 'corner; \\ vicinity' }).calendar;
  assert.match(longName, /Étée\\,/);
  assert.ok(longName.split('\r\n').every(line => Buffer.byteLength(line) <= 75));
});

// Saved City source -> curb decision guard (fixture only; no network).
const { readCitySnapshot, checkCityCurb } = runInNewContext(
  script + '\n;({ readCitySnapshot, checkCityCurb })', { TextEncoder });
const snapshotText = html.match(/<script type="application\/json" id="city-snapshot">([\s\S]+?)<\/script>/)[1];
const mutate = edit => { const data = JSON.parse(snapshotText); edit(data); return JSON.stringify(data); };
const feature = data => data.features[0].attributes;
// Hypothetical driver sign entries for tests only; no curb sign was checked on this block.
const hamilton = {
  North: { side: 'North', date: '2027-04-26', start: '09:00', end: '11:00' },
  South: { side: 'South', date: '2027-04-27', start: '12:00', end: '14:00' }
};
const cityCheck = (changes = {}, text = snapshotText, side = 'North') => checkCityCurb({
  block: 'ignored', checked: '2027-04-19', rule: 'posted', holiday: 'ordinary', temporary: 'clear',
  ...hamilton[side], ...changes
}, text, '2027-04-20', new Date('2027-04-20T12:00Z'));

test('saved City source binds carteid 17398 routes to curbs by line direction', () => {
  const city = readCitySnapshot(snapshotText);
  assert.equal(city.status, 'verified');
  assert.equal(city.observed, '2026-12-04');
  assert.equal(city.carteid, '17398');
  assert.equal(city.routes.North.code, '2SW10A-4M');
  assert.equal(city.routes.North.curb, 'left');
  assert.equal(city.routes.South.code, '2SW10B-4T');
  assert.equal(city.routes.South.curb, 'right');
});
test('verified City route plus matching sign exports one Eastern-time reminder per curb', () => {
  const north = cityCheck();
  assert.equal(north.state, 'posted');
  assert.equal(north.evidence, 'verified');
  assert.equal(north.route, '2SW10A-4M');
  assert.match(north.calendar, /DTSTART:20270426T130000Z\r\nDTEND:20270426T150000Z/);
  assert.match(north.text, /^STREET SWEEPING REMINDER\nHamilton Ave, Rosedale St to Mulford St\nNorth curb/);
  assert.match(north.text, /City route 2SW10A-4M \(left curb\), saved source observed 2026-12-04/);
  const south = cityCheck({}, snapshotText, 'South');
  assert.equal(south.state, 'posted');
  assert.equal(south.route, '2SW10B-4T');
  assert.match(south.calendar, /DTSTART:20270427T160000Z/);
});
test('City path keeps sign, season, holiday and Eastern-time controls', () => {
  for (const [changes, state] of [
    [{ checked: '2027-03-01' }, 'hold'], [{ checked: '' }, 'hold'], [{ holiday: 'unknown' }, 'hold'],
    [{ holiday: 'observed' }, 'inactive'], [{ temporary: 'posted' }, 'hold'], [{ rule: 'conflict' }, 'hold'],
    [{ rule: 'unknown' }, 'hold'], [{ date: '2026-12-28', checked: '2026-12-20' }, 'inactive'],
    [{ end: '08:00' }, 'hold'], [{ side: 'East' }, 'hold']
  ]) {
    const result = cityCheck(changes);
    assert.equal(result.state, state, JSON.stringify(changes));
    assert.equal(result.calendar ?? null, null);
    assert.equal(result.text ?? null, null);
  }
  const past = checkCityCurb({ block: '', checked: '2027-04-19', rule: 'posted', holiday: 'ordinary', temporary: 'clear', ...hamilton.North },
    snapshotText, '2027-04-26', new Date('2027-04-26T14:00Z'));
  assert.equal(past.calendar, null);
});
test('posted sign conflicting with the City route holds with verified evidence', () => {
  for (const changes of [{ date: '2027-04-19', checked: '2027-04-12' }, { side: 'South' }]) {
    const result = cityCheck(changes);
    assert.equal(result.state, 'hold');
    assert.equal(result.evidence, 'verified');
    assert.match(result.reason, /conflicts with City route/);
    assert.equal(result.calendar ?? null, null);
  }
});
const brokenSources = [
  ['truncated source text', snapshotText.slice(0, Math.floor(snapshotText.length * 0.6)), 'truncated'],
  ['empty source text', '', 'truncated'],
  ['transfer limit exceeded', mutate(d => { d.exceededTransferLimit = true; }), 'incomplete'],
  ['feature dropped', mutate(d => { d.features = []; }), 'incomplete'],
  ['extra feature', mutate(d => { d.features.push(d.features[0]); }), 'incomplete'],
  ['expected count missing', mutate(d => { delete d.source.expectedFeatures; }), 'incomplete'],
  ['missing required field', mutate(d => { d.fields = d.fields.filter(f => f.name !== 'tostreet'); }), 'tostreet is missing'],
  ['renamed required field', mutate(d => {
    d.fields.find(f => f.name === 'sweep_left').name = 'sweepleft';
    const a = feature(d); a.sweepleft = a.sweep_left; delete a.sweep_left;
  }), 'sweep_left is missing or renamed'],
  ['declared type changed', mutate(d => { d.fields.find(f => f.name === 'carteid').type = 'esriFieldTypeInteger'; }), 'changed type'],
  ['value type changed', mutate(d => { feature(d).carteid = 17398; }), 'declared type'],
  ['value missing', mutate(d => { delete feature(d).sweep_right; }), 'sweep_right is missing'],
  ['blank route', mutate(d => { feature(d).sweep_left = '  '; }), 'route'],
  ['null route', mutate(d => { feature(d).sweep_right = null; }), 'declared type'],
  ['invalid route', mutate(d => { feature(d).sweep_right = '2SW10B-5T'; }), 'route'],
  ['different layer', mutate(d => { d.source.layerId = 1; }), 'expected City pavement layer'],
  ['different service', mutate(d => { d.source.service = d.source.service.replace('PavementPublic', 'Other'); }), 'expected City pavement layer'],
  ['different object id field', mutate(d => { d.objectIdFieldName = 'OBJECTID'; }), 'expected City pavement layer'],
  ['different spatial reference', mutate(d => { d.spatialReference.wkid = 3857; }), 'expected City pavement layer'],
  ['missing saved-source date', mutate(d => { delete d.source.observed; }), 'date'],
  ['inconsistent carteid', mutate(d => { feature(d).carteid = '17399'; }), 'identity'],
  ['inconsistent street', mutate(d => { feature(d).tostreet = 'LINCOLN AVE'; }), 'identity'],
  ['reversed geometry', mutate(d => { d.features[0].geometry.paths[0].reverse(); }), 'direction'],
  ['geometry truncated to one point', mutate(d => { d.features[0].geometry.paths[0].length = 1; }), 'geometry'],
  ['geometry missing', mutate(d => { delete d.features[0].geometry; }), 'geometry']
];
for (const [name, text, why] of brokenSources) {
  test(`City evidence unavailable: ${name}`, () => {
    const city = readCitySnapshot(text);
    assert.equal(city.status, 'unavailable');
    assert.ok(city.reason.includes(why), city.reason);
    assert.equal(city.routes, undefined);
    for (const side of ['North', 'South']) {
      const result = cityCheck({}, text, side);
      assert.equal(result.state, 'hold');
      assert.equal(result.evidence, 'unavailable');
      assert.equal(result.title, 'City evidence unavailable');
      assert.equal(result.calendar ?? null, null);
      assert.equal(result.text ?? null, null);
    }
  });
}
test('a hold after a successful selection withholds both exports', () => {
  const before = cityCheck();
  assert.ok(before.calendar && before.text);
  for (const after of [cityCheck({}, brokenSources[0][1]), cityCheck({ date: '2027-04-19', checked: '2027-04-12' }), cityCheck({ temporary: 'posted' })]) {
    assert.equal(after.state, 'hold');
    assert.equal(after.calendar ?? null, null);
    assert.equal(after.text ?? null, null);
  }
  const ui = html.match(/<script id="sweep-ui">([\s\S]+?)<\/script>/)[1];
  assert.match(ui, /function download\(kind[\s\S]+?const \{ result \} = evaluate\(\);[\s\S]+?content !== output\[kind\]/);
  assert.match(ui, /clearOutput\(\);\s+if \(result\.state === 'posted' && result\.calendar && result\.text\)/);
});
