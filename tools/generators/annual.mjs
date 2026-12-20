/** Run once per edition: node tools/generators/annual.mjs <hinome-annual-app/data> */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const source = process.argv[2];
if (!source) throw Error('请指定 hinome-annual-app/data 目录');
const dest = fileURLToPath(new URL('../../site/annual/', import.meta.url));
const meta = JSON.parse(readFileSync(join(source, 'manifest.json')));
const year = String(meta.years.at(-1));
if (!/^\d{4}$/.test(year)) throw Error('无效年份');
const { sessions, events } = JSON.parse(gunzipSync(readFileSync(join(source, 'year-' + year + '.json.gz'))));
// 与桌面端 resolveUsers 的查询范围保持一致。
const indexUsers = JSON.parse(gunzipSync(readFileSync(join(source, 'index.json.gz')))).users;
const users = new Map();
const offset = 8 * 3600000;
const start = Date.UTC(Number(year), 0, 1);
const end = Date.UTC(Number(year) + 1, 0, 1);
let last = 0;
for (const [id, ts, type, , , , index] of events) {
  const uid = String(id);
  const local = ts + offset;
  if (!/^[1-9]\d*$/.test(uid) || !Object.hasOwn(indexUsers, uid) || local < start || local >= end) continue;
  let u = users.get(uid);
  if (!u) {
    u = { first: local, last: local, messages: 0, lives: new Set(), days: new Set(),
          night: 0, months: Array(12).fill(0) };
    users.set(uid, u);
  }
  u.first = Math.min(local, u.first);
  u.last = Math.max(local, u.last);
  last = Math.max(local, last);
  const date = new Date(local);
  u.months[date.getUTCMonth()]++;
  if (date.getUTCHours() >= 23 || date.getUTCHours() < 5) u.night++;
  if (type === 0) {
    u.messages++;
    const live = sessions[index]?.liveId;
    if (live) {
      u.lives.add(live);
      u.days.add(Math.floor(local / 86400000));
    }
  }
}
if (!users.size) throw Error('年度数据为空');
const sha = value => createHash('sha256').update(value).digest('hex');
const day = ms => new Date(ms).toISOString().slice(0, 10);
const parts = Array.from({length: 16}, () => ({}));
for (const [uid, u] of users) {
  // 只用作查询键，不提供身份验证。静态包仅含公开展示所需的汇总。
  const key = sha(year + ':' + uid).slice(0, 24);
  const part = parts[parseInt(key[0], 16)];
  if (Object.hasOwn(part, key)) throw Error('重复的报告键');
  part[key] = [day(u.first), day(u.last), u.messages, u.lives.size, u.days.size, u.night, u.months];
}
mkdirSync(dest, { recursive: true });
const files = parts.map((part, i) => {
  const bytes = gzipSync(JSON.stringify(part), {level: 9});
  const file = 'part-' + i + '.bin';
  writeFileSync(join(dest, file), bytes);
  return { file, bytes: bytes.length, hash: sha(bytes) };
});
const manifest = { year, through: day(last), sessions: sessions.length, users: users.size, files };
writeFileSync(join(dest, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(year, manifest.through, users.size, sessions.length, files.map(x => x.bytes));
