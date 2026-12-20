import { esc } from '../core/format.js';

/* ---------- diary ---------- */
function diaryInfo(d) {
  // 摘录条数在构建期算进日记索引，列表页不必为此拉 quotes.json
  var qn = d.qn || 0;
  return esc(d.start) + ' – ' + esc(d.end) + ' · ' + d.dur + ' 分钟 · ' + d.count + ' 条记录' +
    (qn ? ' · ' + qn + ' 段摘录' : '');
}

function diaryHref(d) {
  return '#/diary/' + encodeURIComponent(d.key);
}

function latestDiaryCard(d) {
  return '<article class="dcard">' +
    '<div class="dhead">' +
      '<div class="ddate">' + esc(d.dateLong) + ' <em>' + esc(d.week) + '</em></div>' +
      '<div class="dinfo">' + diaryInfo(d) + '</div>' +
    '</div>' +
    '<h3 class="dtitle">' + esc(d.title) + '</h3>' +
    (d.tagline ? '<div class="dtag">' + esc(d.tagline) + '</div>' : '') +
    '<p class="dexcerpt">' + esc(d.summary || '') + '</p>' +
    '<div class="dlinks"><a href="' + diaryHref(d) + '">读全文 →</a>' +
      '<a href="#/archive/' + d.s + '">逐字稿 →</a></div>' +
  '</article>';
}

export { diaryHref, diaryInfo, latestDiaryCard };
