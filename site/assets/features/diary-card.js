import { ui } from '../core/i18n.js';
import { esc } from '../core/format.js';

/* ---------- diary ---------- */
function diaryInfo(d) {
  // 摘录条数在构建期算进日记索引，列表页不必为此拉 quotes.json
  var qn = d.qn || 0;
  return esc(d.start) + ' – ' + esc(d.end) + ' · ' + d.dur + ` ${ui('分钟 ·')} ` + d.count + ` ${ui('条记录')}` +
    (qn ? ' · ' + qn + ` ${ui('段摘录')}` : '');
}

function diaryHref(d) {
  return '#/diary/' + encodeURIComponent(d.key);
}

export { diaryHref, diaryInfo };
