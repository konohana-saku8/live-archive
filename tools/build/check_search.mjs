/** Run after npm run build. Compare indexed results with the complete transcript. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createLookup } from '../../site/assets/search.mjs';

const read = name => readFileSync('dist/' + name, 'utf8');
const hash = text => createHash('sha256').update(text).digest('hex').slice(0, 12);
const data = JSON.parse(read('assets/data.js').trim().slice('window.DATA = '.length, -1));
for (const [i, version] of data.meta.searchVersions.entries()) {
  assert.equal(hash(read('search/' + i + '.json')), version);
}
const groups = data.sessions.map(s => {
  const text = read('records/' + s.chunk + '.json');
  assert.equal(hash(text), s.recVer);
  return JSON.parse(text).map(([t, jp, zh]) => ({ s, t, jp, zh }));
});
const all = groups.flat();
const load = async id => groups[id];
const lookup = createLookup(data, load);
globalThis.fetch = async url => {
  const [file, version] = url.split('?v=');
  const text = read(file);
  assert.equal(hash(text), version);
  return { ok: true, json: async () => JSON.parse(text) };
};
const includes = (text, q) => !q || (text || '').toLowerCase().includes(q.toLowerCase());
for (const [term, f = {}] of [
  ['陆行鸟'], ['玄奘'], ['ちいかわ'], ['火'], ['FF14'], ['🐷'], ['不存在的检索测试字串'],
  ['', { date: '12-20' }], ['', { jp: 'チョコボ', zh: '陆行鸟' }], ['明天', { date: '12' }]
]) {
  const matches = r => (!f.date || r.s.date.includes(f.date) || r.s.dateLong.includes(f.date)) &&
    includes(r.jp, f.jp) && includes(r.zh, f.zh) && (includes(r.jp, term) || includes(r.zh, term));
  const result = lookup(term, f);
  await result.ready;
  const actual = result.rows.filter(matches);
  const expected = all.filter(matches);
  assert.equal(actual.length, expected.length);
  assert(actual.every((row, i) => row === expected[i]));
  console.log(term || JSON.stringify(f), actual.length, 'hits,', result.rows.length, 'candidate rows');
}
globalThis.fetch = async () => ({ ok: false });
const fallback = createLookup(data, load)('索引不可用');
await fallback.ready;
assert.equal(fallback.rows.length, all.length);
const source = JSON.parse(readFileSync('site/data/stats.json', 'utf8'));
const stats = JSON.parse(read('stats.json'));
const ranges = read('stats-ranges.json');
assert.equal(hash(ranges), stats.extra.fans.rangesVer);
assert.deepEqual(JSON.parse(ranges), source.extra.fans.sessionRanges);
assert.deepEqual(stats.sessions, source.sessions);
assert.deepEqual(stats.extra.fans.sessions, source.extra.fans.sessions);
