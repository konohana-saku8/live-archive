import { aggregate } from './aggregate.js';

function decompress(bytes) {
  return new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
}

// Two passes over the same compressed bytes: user statistics, then co-attendance.
// Each line contains at most 4096 events. Never materialize the entire year's JSON.
async function* readBatches(parts, label, total) {
  let processed = 0;
  const decoder = new TextDecoder();
  for (const bytes of parts) {
    const reader = decompress(bytes).getReader();
    // Decode once per complete line, including when a UTF-8 character spans chunks.
    const fragments = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      let start = 0;
      for (let i = value.indexOf(10); i !== -1; i = value.indexOf(10, start)) {
        fragments.push(decoder.decode(value.subarray(start, i)));
        const rows = JSON.parse(fragments.join(''));
        fragments.length = 0;
        yield rows;
        processed += rows.length;
        start = i + 1;
      }
      if (start < value.length) fragments.push(decoder.decode(value.subarray(start), { stream: true }));
    }
    if (fragments.length) throw Error('integrity');
    postMessage({ status: label + ' · ' + Math.floor(processed / total * 100) + '%' });
  }
  if (processed !== total) throw Error('integrity');
}

async function generate({ uid, edition, base }) {
  const { index, files, year } = edition;
  let received = 0;
  async function download(file) {
    const url = new URL(file.file, base);
    url.searchParams.set('v', file.hash.slice(0, 16));
    const response = await fetch(url);
    if (!response.ok || !response.body) throw Error('download');
    const reader = response.body.getReader();
    const bytes = new Uint8Array(file.bytes);
    let offset = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.byteLength > bytes.length) throw Error('integrity');
      bytes.set(value, offset);
      offset += value.byteLength;
      received += value.byteLength;
      postMessage({ received });
    }
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    if (offset !== file.bytes || Array.from(hash, b => b.toString(16).padStart(2, '0')).join('') !== file.hash)
      throw Error('integrity');
    return bytes;
  }

  const { users, sessions, quotes } = await new Response(decompress(await download(index))).json();
  if (!Object.hasOwn(users, uid)) throw Error('missing');
  postMessage({ status: '正在下载全年互动数据…' });
  const parts = [];
  for (const file of files) parts.push(await download(file));
  let pass = 0;
  function batches() {
    const label = ++pass === 1 ? '正在统计年度互动和弹幕' : '正在计算同场观众和年度称号';
    postMessage({ status: label + '…' });
    return readBatches(parts, label, edition.events);
  }
  const report = await aggregate({ uid, year, user: users[uid], sessions, batches });
  report.quote = quotes[Math.floor(Math.random() * quotes.length)];
  const { buddies, global } = report.fun;
  for (const entry of [...buddies.list, global.topUser]) {
    if (!entry) continue;
    entry.name = users[entry.uid]?.n || '某位观众';
    delete entry.uid;
  }
  return report;
}

self.onmessage = async ({ data }) => {
  try {
    postMessage({ report: await generate(data) });
  } catch (error) {
    postMessage({ error: error.message || 'download' });
  }
};
