import { locale, monthName } from './i18n.js';
import { D } from './data.js';

/* ---------- 存档日历索引 ----------
   用 dateLong 建索引：同一天可能开两场（白天场 + 深夜场），不能按日期一对一。
   月份只保留「有场次的月」，翻月就在这些月份之间跳，不会翻出空月。 */
function dayKey(s) { return s.dateLong.replace(/\./g, '-'); }   // 2026.11.15 → 2026-11-15
var byDay = {}, dayKeys = [], monthKeys = [];
D.sessions.forEach(function (s) {
  var k = dayKey(s);
  if (!byDay[k]) { byDay[k] = []; dayKeys.push(k); }
  byDay[k].push(s);
});
dayKeys.sort();
dayKeys.forEach(function (k) {
  var m = k.slice(0, 7);
  if (monthKeys.indexOf(m) < 0) monthKeys.push(m);
});

function monthLabel(m) {
  const [year,month] = m.split('-');
  if (locale === 'en') return monthName(month) + ' ' + year;
  return year + ' 年 ' + (+month) + ' 月';
}
function pad2(n) { return String(n).padStart(2, '0'); }

export { byDay, dayKey, dayKeys, monthKeys, monthLabel, pad2 };
