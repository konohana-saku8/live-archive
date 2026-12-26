import { ui } from './i18n.js';
import { D } from './data.js';

// HH:MM[:SS] → 当天秒数；跨零点场次由调用方用 startH 决定要不要 +86400
function hmsSec(t) { var p = String(t).split(':'); return (+p[0]) * 3600 + (+p[1]) * 60 + (+(p[2] || 0)); }

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function num(n) { return n.toLocaleString('en-US'); }
function tname(i) { return D.topics[i] ? D.topics[i][0] : '杂聊'; }
// 话题色由两套主题各自的 CSS 变量混出：经典主题是原色，云纹亮色主题压深一档。
function tcolor(i) {
  return D.topics[i]
    ? 'color-mix(in srgb, ' + D.topics[i][1] + ' var(--tp-pct,48%), var(--tp-base,#47242c))'
    : 'var(--tp-none,#795455)';
}
function sess(id) { return D.sessions[id]; }
// 场次时段：绝大多数场是零点前后开播的深夜档，白天场、傍晚场是少数，
// 只写日期的标签会让人以为又是深夜场，所以按开播小时给少数场补一个角标。
function slotOf(start) {
  var h = parseInt(String(start || '0').slice(0, 2), 10) || 0;
  if (h >= 5 && h < 12) return ui('白天场');
  if (h >= 12 && h < 22) return ui('傍晚场');
  return ui('深夜档');
}
function slotBadge(start) {
  var t = slotOf(start);
  return t === ui('深夜档') ? '' : '<i class="slot">' + t + '</i>';
}

// 摘录标签不设白名单，按内容自由增加；颜色从名称做稳定 hash，
// 同一个标签在任何页面、任何一次构建里都是同一个颜色。
function tagColor(t) {
  var h = 0, s = String(t || '');
  for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return 'var(--tag-' + (h % 10) + ')';
}
function tagStyle(t) { return ' style="--tagc:' + tagColor(t) + '"'; }
// 一条摘录可以挂多个 tag；老数据只有 tag，取一下并集即可。
function qTags(q) { return q.tags && q.tags.length ? q.tags : [q.tag].filter(Boolean); }

function mark(text, q) {
  var safe = esc(text);
  if (!q) return safe;
  try {
    var re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
    return safe.replace(re, '<mark>$1</mark>');
  } catch (e) { return safe; }
}

export { esc, hmsSec, mark, num, qTags, sess, slotBadge, slotOf, tagStyle, tcolor, tname };
