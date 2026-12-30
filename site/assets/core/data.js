import { createLookup } from '../search.mjs';

const D = window.DATA;

/* ---------- 按需数据 ----------
   逐字稿按场次拆进 records/<key>.json；摘录全量在 quotes.json；日记正文在
   diary/<key>.json。首页只用索引和统计数据，正文在打开对应页面或搜索时加载。
   文件内容不变时 URL 上的 ?v= 也不变，可以放心吃长缓存。 */
const records = { sess: {}, inflight: {} };

function chunkURL(sid) {
  var s = D.sessions[sid];
  var name = (s && (s.chunk || s.key)) || '';
  var v = (s && s.recVer) || '';
  return 'records/' + encodeURIComponent(name) + '.json' + (v ? '?v=' + v : '');
}

// 片内每条是 [t, jp, zh, tp]：s 在单场文件里恒定，键名也是每行重复一遍，
// 省掉后体积约小四分之一。读进来补回对象形态，后面渲染仍按 r.t / r.jp 取。
function hydrate(sid, rows) {
  var out = new Array(rows.length);
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    out[i] = { s: sid, t: r[0], jp: r[1], zh: r[2], tp: r[3] };
  }
  return out;
}

function loadSession(sid) {
  if (records.sess[sid]) return Promise.resolve(records.sess[sid]);
  if (records.inflight[sid]) return records.inflight[sid];
  var p = fetch(chunkURL(sid), { credentials: 'same-origin' })
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (rows) {
      records.sess[sid] = hydrate(sid, rows || []);
      delete records.inflight[sid];
      return records.sess[sid];
    })
    .catch(function (err) {
      delete records.inflight[sid];
      throw err;
    });
  records.inflight[sid] = p;
  return p;
}

const lookupRecords = createLookup(D, loadSession);

/* ---------- 摘录与日记正文 ----------
   这两块不进 data.js：摘录页 / 搜索才要摘录，
   日记详情才要正文。取到后挂回 D.quotes 与日记条目上，后续渲染仍按原字段取。 */
const quotes = { rows: null, inflight: null, failed: false };
const diaries = { all: false, allInflight: null, inflight: {} };

function loadQuotes() {
  if (quotes.rows) return Promise.resolve(quotes.rows);
  if (quotes.inflight) return quotes.inflight;
  var v = (D.meta && D.meta.quotesVer) || '';
  quotes.inflight = fetch('quotes.json' + (v ? '?v=' + v : ''), { credentials: 'same-origin' })
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (rows) {
      quotes.rows = rows || [];
      // 摘录正文只存 lines（逐字稿原条目）；jp/zh 由它拼出，供搜索、复制、卡片共用
      quotes.rows.forEach(function (q) {
        if (!q.lines) return;
        q.jp = q.lines.map(function (l) { return l.jp; }).join('\n');
        q.zh = q.lines.map(function (l) { return l.zh; }).join('\n');
      });
      quotes.failed = false;
      D.quotes = quotes.rows;
      quotes.inflight = null;
      return quotes.rows;
    })
    .catch(function (err) {
      quotes.failed = true;
      quotes.inflight = null;
      throw err;
    });
  return quotes.inflight;
}

function loadDiaryBody(d) {
  if (!d || d.body) return Promise.resolve(d);
  var key = d.key;
  if (diaries.inflight[key]) return diaries.inflight[key];
  var v = (D.meta && D.meta.diaryVer) || '';
  diaries.inflight[key] = fetch('diary/' + encodeURIComponent(key) + '.json' + (v ? '?v=' + v : ''),
                           { credentials: 'same-origin' })
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (blob) {
      d.glossary = (blob && blob.glossary) || [];
      d.headings = (blob && blob.headings) || {};
      d.youtube = (blob && blob.youtube) || null;
      d.body = (blob && blob.body) || [];
      d.names = (blob && blob.names) || [];
      d.scNames = (blob && blob.scNames) || [];
      d.dmNames = (blob && blob.dmNames) || [];
      delete diaries.inflight[key];
      return d;
    })
    .catch(function (err) {
      delete diaries.inflight[key];
      throw err;
    });
  return diaries.inflight[key];
}

// 搜索要翻正文，只有它需要全部日记；单篇失败按空正文处理，不拖累整体
function loadAllDiary() {
  if (diaries.all) return Promise.resolve();
  if (diaries.allInflight) return diaries.allInflight;
  diaries.allInflight = Promise.all((D.diary || []).map(function (d) {
    return loadDiaryBody(d).catch(function () {});
  })).then(function () {
    diaries.all = true;
    diaries.allInflight = null;
  });
  return diaries.allInflight;
}

function cachedSession(sid) { return records.sess[sid]; }
function quotesReady() { return !!quotes.rows; }
function quotesFailed() { return quotes.failed; }
function diaryReady() { return diaries.all; }

export {
  D, cachedSession, loadSession, lookupRecords,
  loadQuotes, quotesReady, quotesFailed,
  loadDiaryBody, loadAllDiary, diaryReady
};
