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
