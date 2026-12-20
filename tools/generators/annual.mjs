/** Once per edition: node tools/generators/annual.mjs <hinome-annual-app/data> */
import { readFileSync, mkdirSync, writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const source = process.argv[2];
if (!source) throw Error('请指定 hinome-annual-app/data 目录');
const dest = fileURLToPath(new URL('../../site/annual/', import.meta.url));
const read = name => readFileSync(join(source, name));
const meta = JSON.parse(read('manifest.json'));
const year = Number(meta.years.at(-1));
if (!Number.isInteger(year) || year < 2000 || year > 9999) throw Error('无效年份');
const { sessions, events } = JSON.parse(gunzipSync(read('year-' + year + '.json.gz')));
const { users } = JSON.parse(gunzipSync(read('index.json.gz')));
const quotes = JSON.parse(read('quotes.json'));
const sample = read('../preview.html').toString('utf8')
  .match(/<script id="report-data" type="application\/json">([\s\S]*?)<\/script>/);
const preview = JSON.parse(sample?.[1] || 'null');
if (Number(preview?.meta.year) !== year || String(preview.meta.uid) !== '0')
  throw Error('请先生成本年度 0 号账户的示例报告');
if (!events.length || !sessions.length || !quotes.length || events.length !== meta.totalEvents)
  throw Error('年度数据与清单不一致');
mkdirSync(dest, { recursive: true });

function pack(file, text) {
  const data = gzipSync(text, { level: 9 });
  if (data.length > 24 * 1024 * 1024) throw Error('文件过大，请调整分包大小');
  writeFileSync(join(dest, file), data);
  return { file, bytes: data.length, hash: createHash('sha256').update(data).digest('hex') };
}

// 只保留桌面版统计和渲染使用的用户字段。
for (const [id, u] of Object.entries(users)) {
  users[id] = { n: u.n, a: Object.keys(u.a || {}).slice(0, 8), y: Object.keys(u.y || {}), f: u.f };
}
const index = pack('index.bin', JSON.stringify({ users, sessions, quotes }));
// 每行独立解析，避免手机同时持有全年的解压文本和数百万个 JS 数组。
const files = [];
const batch = 4096;
const perFile = batch * 100;
let last = 0;
for (let start = 0; start < events.length; start += perFile) {
  const lines = [];
  for (let i = start; i < Math.min(start + perFile, events.length); i += batch) {
    const rows = events.slice(i, i + batch);
    for (const row of rows) last = Math.max(last, row[1]);
    lines.push(JSON.stringify(rows));
  }
  files.push(pack('events-' + files.length + '.bin', lines.join('\n') + '\n'));
}
const through = new Date(last + 8 * 3600000).toISOString().slice(0, 10);
const manifest = { year, through, sessions: sessions.length, events: events.length, index, files };
writeFileSync(join(dest, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
writeFileSync(join(dest, '../assets/annual/preview.json'), JSON.stringify(preview) + '\n');
// A shorter edition must not leave any previous-year event packs in the public directory.
for (const name of readdirSync(dest)) {
  if (/^events-\d+\.bin$/.test(name) && !files.some(f => f.file === name)) unlinkSync(join(dest, name));
}
console.log(year, through, events.length, 'events, bytes:', index.bytes + files.reduce((s,f)=>s+f.bytes,0));
