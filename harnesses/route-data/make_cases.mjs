// Writes the frozen HB-59 cases. Run once before the key-only commit.
import { writeFileSync } from 'node:fs';
const sign = (side, date, start, end, extra = {}) => ({ side, date, start, end, checked: '2027-04-19', rule: 'posted', holiday: 'ordinary', temporary: 'clear', ...extra });
const N = sign('North', '2027-04-26', '09:00', '11:00');
const S = sign('South', '2027-04-27', '12:00', '14:00');
const A = '/features/0/attributes';
const G = '/features/0/geometry/paths';
const cases = {
  'rd-01': { kind: 'check', edits: [], input: N, note: 'unchanged snapshot, north sign on the 4th Monday' },
  'rd-02': { kind: 'check', edits: [], input: S, note: 'unchanged snapshot, south sign on the 4th Tuesday' },
  'rd-03': { kind: 'check', edits: [], input: sign('North', '2027-05-31', '09:00', '11:00'), note: '5th Monday is not week 4' },
  'rd-04': { kind: 'check', edits: [], input: sign('North', '2027-04-27', '09:00', '11:00'), note: 'north sign on the south route day' },
  'rd-05': { kind: 'check', edits: [], input: sign('East', '2027-04-26', '09:00', '11:00'), note: 'side not mapped by the snapshot' },
  'rd-06': { kind: 'check', edits: [['set', `${A}/streetname`, 'HAMILTON AVE  ']], input: N, note: 'trailing spaces trimmed' },
  'rd-07': { kind: 'check', edits: [['set', `${A}/streetname`, 'hamilton ave']], input: N, note: 'identity is case-sensitive' },
  'rd-08': { kind: 'check', edits: [['set', `${A}/sweep_left`, '2sw10a-4m']], input: N, note: 'lower-case route code unsupported' },
  'rd-09': { kind: 'check', edits: [['set', `${A}/sweep_left`, ' 2SW10A-4M ']], input: N, note: 'route code trimmed' },
  'rd-10': { kind: 'check', edits: [['push', G, [[-79.8856045174931, 40.4519138733592], [-79.885, 40.4519]]]], input: N, note: 'two paths' },
  'rd-11': { kind: 'check', edits: [['set', `${G}/0/0`, ['-79.886016321389', '40.4520069138265']]], input: N, note: 'string coordinates' },
  'rd-12': { kind: 'check', edits: [['set', `${G}/0/2`, [-79.8859, 40.4510]]], input: N, note: 'line drawn mostly southward' },
  'rd-13': { kind: 'check', edits: [['set', `${A}/OBJECTID_1`, 39.5]], input: N, note: 'non-integer OID' },
  'rd-14': { kind: 'check', edits: [['set', '/source/expectedFeatures', '1']], input: N, note: 'expected count as a string' },
  'rd-15': { kind: 'check', edits: [['push', '/fields', { name: 'paveyear', type: 'esriFieldTypeInteger' }], ['set', `${A}/paveyear`, 2019]], input: N, note: 'extra field ignored' },
  'rd-16': { kind: 'check', edits: [], input: sign('North', '2027-04-27', '09:00', '11:00', { rule: 'other' }), note: 'sign marked other is not compared to the route' },
  'rd-17': { kind: 'check', edits: [], input: sign('North', '2027-04-26', '09:00', '11:00', { holiday: 'observed' }), note: 'observed holiday on a matching route day' },
  'rd-18': { kind: 'check', edits: [['set', `${A}/sweep_left`, '2SW10B-4T'], ['set', `${A}/sweep_right`, '2SW10A-4M']], input: N, note: 'routes swapped in the data' },
  'rd-19': { kind: 'check', edits: [['set', '/source/observed', '2026-12-32']], input: N, note: 'invalid observed date' },
  'rd-20': { kind: 'next', code: '2SW10A-4M', from: '2027-11-23', note: 'past the last in-season date rolls to next April' },
  'rd-21': { kind: 'check', edits: [['set', `${A}/carteid`, ' 17398']], input: N, note: 'held-out: carteid with a leading space' },
  'rd-22': { kind: 'check', edits: [['set', `${A}/sweep_left`, '2SW10A-4M;2SW10B-4T']], input: N, note: 'held-out: two codes in one field' },
  'rd-23': { kind: 'check', edits: [['delete', '/spatialReference']], input: N, note: 'held-out: spatial reference missing' },
  'rd-24': { kind: 'next', code: '2SW10B-1F', from: '2027-04-01', note: 'held-out: first Friday of April' },
  // r2 (added after the r1 review; not held-out). rd-03 is held by the 30-day sign age (R5), not by R4.
  'rd-25': { kind: 'check', edits: [], input: sign('North', '2027-05-17', '09:00', '11:00'), note: 'r2: 3rd Monday within 30 days is not week 4' },
  'rd-26': { kind: 'check', edits: [], input: sign('North', '2027-05-03', '09:00', '11:00'), note: 'r2: 1st Monday within 30 days is not week 4' },
  'rd-27': { kind: 'check', edits: [], input: sign('South', '2027-05-11', '12:00', '14:00'), note: 'r2: 2nd Tuesday within 30 days is not week 4' },
  'rd-28': { kind: 'check', edits: [['set', `${A}/sweep_left`, '2SW10A-4R']], input: sign('North', '2027-04-29', '09:00', '11:00'), note: 'r2: 5th Thursday is not week 4' },
  'rd-29': { kind: 'check', edits: [['set', `${A}/sweep_left`, '2SW10A-4R']], input: sign('North', '2027-04-22', '09:00', '11:00'), note: 'r2: 4th Thursday matches a 4R route' },
  'rd-30': { kind: 'check', edits: [], input: sign('North', '2027-05-24', '09:00', '11:00'), note: 'r2: route day agrees but the sign is 35 days old' },
  'rd-31': { kind: 'check', edits: [['set', '/source/expectedFeatures', 2]], input: N, note: 'r2: expected count 2, one feature' },
  'rd-32': { kind: 'check', edits: [['set', '/source/expectedFeatures', 2], ['push', '/features', { attributes: { OBJECTID_1: 40, carteid: '17398', streetname: 'HAMILTON AVE', fromstreet: 'ROSEDALE ST', tostreet: 'MULFORD ST', sweep_left: '2SW10A-4M', sweep_right: '2SW10B-4T' }, geometry: { paths: [[[-79.886016321389, 40.4520069138265], [-79.8856045174931, 40.4519138733592]]] } }]], input: N, note: 'r2: two features, expected count 2' },
  'rd-33': { kind: 'check', edits: [['set', '/exceededTransferLimit', true]], input: N, note: 'r2: transfer limit exceeded' },
  'rd-34': { kind: 'check', edits: [['set', '/fields/5/type', 'esriFieldTypeInteger']], input: N, note: 'r2: sweep_left declared with another type' },
  'rd-35': { kind: 'check', edits: [['set', `${A}/carteid`, 17398]], input: N, note: 'r2: carteid is a number, not a string' },
  'rd-36': { kind: 'check', edits: [['set', '/source/service', 'https://example.invalid/arcgis/rest/services/PavementPublic/FeatureServer']], input: N, note: 'r2: another service' },
  'rd-37': { kind: 'check', edits: [['set', '/source/layerId', 1]], input: N, note: 'r2: another layer' },
  'rd-38': { kind: 'check', edits: [['set', '/objectIdFieldName', 'OBJECTID']], input: N, note: 'r2: another object id field' },
  'rd-39': { kind: 'check', edits: [['set', '/geometryType', 'esriGeometryPoint']], input: N, note: 'r2: point geometry type' },
  'rd-40': { kind: 'check', edits: [['set', `${A}/sweep_right`, 'NONE']], input: N, note: 'r2: south route code unsupported, north sign' },
  'rd-41': { kind: 'check', edits: [['set', `${A}/carteid`, '17399']], input: N, note: 'r2: wrong carteid' },
  'rd-42': { kind: 'check', edits: [['set', `${A}/fromstreet`, 'ROSEDALE AVE']], input: N, note: 'r2: wrong fromstreet' },
  'rd-43': { kind: 'check', edits: [['set', `${A}/tostreet`, 'MULFORD AVE']], input: N, note: 'r2: wrong tostreet' },
  'rd-44': { kind: 'check', edits: [['set', `${A}/sweep_left`, '2SW10A-5M']], input: N, note: 'r2: week 5 route code unsupported' },
  'rd-45': { kind: 'check', edits: [['set', `${A}/sweep_left`, '2SW10-4M']], input: N, note: 'r2: route code without a letter is supported' },
  'rd-46': { kind: 'next', code: '2SW10A-5M', from: '2027-04-01', note: 'r2: unsupported code has no next date' },
};
for (const [id, c] of Object.entries(cases)) writeFileSync(new URL(`./cases/${id}.json`, import.meta.url), JSON.stringify({ id, ...c }, null, 2) + '\n');
