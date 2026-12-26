import { ui, tr, monthName, weekday } from '../core/i18n.js';
import { extrasHTML } from './extras.js';
import { esc, num, slotBadge, slotOf, tagStyle, tcolor, tname } from '../core/format.js';
import { byDay, dayKeys, pad2 } from '../core/calendar.js';
import { D } from '../core/data.js';
import { app, bindPager, countUp, pagerHTML, playReveal, setFoot } from '../core/view.js';
import { diaryHref, latestDiaryCard } from '../features/diary-card.js';

const state = { spage: 1, counted: false };

var SPAGE = 6;     // 首页「全部场次」每页场数

/* ---------- home ---------- */
// 把一场压成一条连续色带：横轴是这一场的时长，颜色是当分钟的话题。
// 连续同色的分钟先并成一块，否则整条是碎噪点。
function stripHTML(s) {
  var rb = s.ribbon, n = rb.length;
  if (!n) return '';
  var blocks = [], i = 0;
  while (i < n) {
    var j = i;
    while (j + 1 < n && rb[j + 1] === rb[i]) j++;
    blocks.push({ from: i, to: j, tp: rb[i] });
    i = j + 1;
  }
  return blocks.map(function (b) {
    var left = b.from / n * 100, w = (b.to - b.from + 1) / n * 100;
    var col = b.tp < 0 ? '#1c1815' : tcolor(b.tp);
    return '<i style="left:' + left.toFixed(2) + '%;width:' + w.toFixed(2) + '%;background:' + col +
      '" title="' + (b.tp < 0 ? ui('无记录') : esc(tname(b.tp))) + '"></i>';
  }).join('');
}

// 收录热力图：按周排列的方格，颜色深浅表示那天收录了几场。
// 主播几乎每天开播，这张图记的是整理进度，不是开播与否。
// 只画有收录的首尾跨度（两端不留空周），格内标日期、列顶标月份、左侧标星期。
function heatmapHTML() {
  var keys = dayKeys.slice().sort();
  if (!keys.length) return '';
  var first = new Date(keys[0] + 'T00:00:00');
  var last = new Date(keys[keys.length - 1] + 'T00:00:00');
  // 起点落在首日所在周的周一，终点落在末日所在周的周日
  var mon = new Date(first);
  mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  var end = new Date(last);
  end.setDate(end.getDate() + ((7 - end.getDay()) % 7));
  var weeks = Math.round((end - mon) / 604800000);

  var months = [], cols = [];
  for (var w = 0; w < weeks; w++) {
    var weekStart = new Date(mon);
    weekStart.setDate(mon.getDate() + w * 7);
    // 这一周里哪天是 1 号，就在该列顶上标月份
    var month = '';
    for (var p = 0; p < 7; p++) {
      var probe = new Date(weekStart);
      probe.setDate(weekStart.getDate() + p);
      if (probe.getDate() === 1) { month = monthName(probe.getMonth() + 1); break; }
    }
    months.push('<span>' + month + '</span>');
    var days = [];
    for (var d = 0; d < 7; d++) {
      var dt = new Date(weekStart);
      dt.setDate(weekStart.getDate() + d);
      var key = dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
      var n = byDay[key] ? byDay[key].length : 0;
      var lv = n >= 2 ? 3 : n === 1 ? 2 : 0;
      var label = key + ' · ' + (n ? `${ui('收录')} ` + n + ` ${ui('场')}` : ui('这天还没收录'));
      days.push('<a class="hm-cell lv' + lv + '"' +
        (n ? ' href="#/archive?d=' + key + '"' : '') +
        ' title="' + label + '" aria-label="' + label + '"></a>');
    }
    cols.push('<div class="hm-col">' + days.join('') + '</div>');
  }
  var total = D.sessions.length;
  return '<div class="hm">' +
    `<div class="hm-head"><div><b>${ui('收录日历')}</b><span>` + keys[0].replaceAll('-', '.') + ' — ' +
      keys[keys.length - 1].replaceAll('-', '.') + ` ${ui('· 共')} ` + total + ` ${ui('场')}</span></div>` +
      `<div class="hm-legend"><i class="lv0"></i><i class="lv1"></i><i class="lv2"></i><i class="lv3"></i><span>${ui('少 → 多')}</span></div></div>` +
    `<div class="hm-body"><div class="hm-days"><span>${ui('一')}</span><span></span><span>${ui('三')}</span><span></span><span>${ui('五')}</span><span></span><span>${weekday('日')}</span></div>` +
      '<div class="hm-main"><div class="hm-months">' + months.join('') + '</div>' +
        '<div class="hm-grid">' + cols.join('') + '</div></div></div>' +
  '</div>';
}

// 环比统一比较最近两个采集日。
function overviewStats(cvFn) {
  var ov = D.meta.statsOverview;
  if (!ov || !ov.days) return '';
  function cell(n, unit, label, chg, prefix) {
    var p = chg || {t: '0.0%', d: 0};
    var cls = p.d > 0 ? ' up' : (p.d < 0 ? ' down' : '');
    return '<div class="stat"><b>' + (prefix || '') + cvFn(n) +
      (unit ? '<i>' + unit + '</i>' : '') + '</b><span>' + label +
      '</span><em class="' + cls + '">' + esc(p.t) + '</em></div>';
  }
  return '<div class="stat-row">' +
    cell(ov.lastAud, ui('人'), ui('当日互动数'), ov.pctAud) +
    cell(ov.lastMin, ui('分钟'), ui('当日直播时长'), ov.pctMin) +
    cell(ov.dmDensity, ui('条/分钟'), ui('当日弹幕密度'), ov.pctDensity) +
    cell(ov.lastReturning, ui('人'), ui('当日回访观众'), ov.pctReturning) +
  '</div>';
}

function overviewNote() {
  var ov = D.meta.statsOverview;
  if (!ov || !ov.days) return '';
  function short(s) { return (s || '').slice(5).replace('-', '.'); }
  return tr(
          '<p class="ov-note">' + esc(short(ov.lastDate)) + ` ${ui('共')} ` + num(ov.lastDm) +
    ' 条弹幕，密度按当日直播分钟数计算。各项与 ' + esc(short(ov.prevDate)) +
    ' 相比。互动人数按场次去重，统计弹幕、SC 和礼物。回访观众指当天和此前都互动过的账号，含上舰，按天去重。</p>',
          `<p class="ov-note">${short(ov.lastDate)} のコメント数は ${num(ov.lastDm)} 件。密度は毎分の件数、増減は ${short(ov.prevDate)} 比です。コメント、SC、ギフトの人数は配信ごとに集計し、再訪者はメンバー登録を含めて日ごとに集計します。</p>`,
          `<p class="ov-note">${short(ov.lastDate)} · ${num(ov.lastDm)} messages. Rates are per minute. Changes are relative to ${short(ov.prevDate)}. Active viewers count unique chat, SC and gift senders per stream. Returning viewers include members and are counted once per day.</p>`);
}

function renderHome() {
  var last = D.sessions[D.sessions.length - 1];
  // 首屏只带构建期挑好的几句：最近一场的三条 + 随机引文池，不再筛全量摘录
  var lastQuotes = (D.home && D.home.latest) || [];
  var latestDiary = (D.diary && D.diary.length) ? D.diary[0] : null;

  // 全部场次（新的在前）按每页 SPAGE 场分页
  var allSessions = D.sessions.slice().reverse();
  var spages = Math.max(1, Math.ceil(allSessions.length / SPAGE));
  if (state.spage < 1 || state.spage > spages) state.spage = 1;
  var sfrom = (state.spage - 1) * SPAGE;

  var mini = lastQuotes.map(function (q) {
    // 摘录是整段对话，首页只摘要她自己的那句：去掉开头的观众提问，再截断
    var lines = q.zh.split('\n').filter(function (l, i) {
      return !(i === 0 && l.charAt(0) === '「');
    });
    var txt = lines.join(' ').replace(/^——/, '');
    if (txt.length > 92) txt = txt.slice(0, 92).replace(/[，、]$/, '') + '…';
    return '<a class="qmini" href="#/archive/' + q.s + '?t=' + encodeURIComponent(q.t) + '">' +
      '<p>' + esc(txt) + '</p><span>' + esc(q.t) + ' →</span></a>';
  }).join('');

  // 每次打开随机一句：池子在构建期按时间均匀取样，条数固定，不随摘录总数变重
  var dq = (function () {
    var pool = (D.home && D.home.pool) || [];
    if (!pool.length) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  })();
  // 摘录常按语音停顿断成多行、每行行首带「——」；直接 join 会连出「————」，
  // 这里剥掉行首行尾的破折号，同一处停顿只在行间补回一个
  var dqText = dq ? dq.zh.split('\n')
    .filter(function (l) { return l.charAt(0) !== '「'; })
    .map(function (l) { return l.replace(/^\s*——\s*/, '').replace(/\s*——\s*$/, '').trim(); })
    .filter(Boolean)
    .join('——') : '';

  // 首屏已经滚完数字就不再重播
  function cv(n) { return '<span class="cv" data-n="' + n + '">' + (state.counted ? num(n) : '0') + '</span>'; }

  app.innerHTML =
    extrasHTML(true) +
    '<section class="hero">' +
      // 主播入口放在首屏最上面：想看现场、想核对记录，第一眼就能出去
      // 直播间块用直播封面，主页块用主播头像，不再额外写一行说明
      '<div class="hero-links">' +
        '<a class="hl live" href="https://live.bilibili.com/22748536" target="_blank" rel="noopener">' +
          '<img class="thumb" src="brand/live-cover.jpg" alt="" width="116" height="65" decoding="async">' +
          `<span class="hl-cap"><b><i class="hl-dot" aria-hidden="true"></i>${ui('直播间')}</b>` +
            '<em>live.bilibili.com/22748536</em></span>' +
          '<i class="hl-arrow" aria-hidden="true">↗</i></a>' +
        '<a class="hl" href="https://space.bilibili.com/2094031249" target="_blank" rel="noopener"' +
          ' title="' + esc(D.meta.streamer) + ` ${ui('· B 站主页')}">` +
          '<img class="thumb round" src="brand/face.jpg" alt="' + esc(D.meta.streamer) + '"' +
          ' width="52" height="52" decoding="async">' +
          `<span class="hl-cap"><b>${ui('主页')}</b><em>space.bilibili.com/2094031249</em></span>` +
          '<i class="hl-arrow" aria-hidden="true">↗</i></a>' +
      '</div>' +
      '<div class="hero-copy">' +
        '<div class="kicker">LIVE TRANSCRIPT ARCHIVE</div>' +
        tr(
          '<h1><span class="accent">' + esc(D.meta.shortName || D.meta.streamer) + '</span><span class="thin">的</span>深夜<span class="thin">。</span></h1>' +
        '<p class="lead">' + D.meta.sessionCount + ' 场直播的逐字稿，从 <b>' + D.meta.firstDate + '</b> 到 <b>' + D.meta.lastDate +
        '</b>，共 ' + num(D.meta.total) + ' 条。内容包括夜间杂谈、SC 回应、问答与科普段落；' +
        '全部中日对照，可按场次浏览，也可全文检索。</p>',
          `<h1><span class="accent">火羽</span>の深夜。</h1><p class="lead">${D.meta.firstDate} から ${D.meta.lastDate} までの配信 ${D.meta.sessionCount} 枠、全 ${num(D.meta.total)} 行。深夜の雑談、SC へのお返事や質問コーナーを日中対訳で読めます。配信別の閲覧と全文検索に対応しています。</p>`,
          `<h1 class="en-home-title">Nights with <span class="accent">Hinome</span></h1><p class="lead">${D.meta.sessionCount} streams from ${D.meta.firstDate} to ${D.meta.lastDate}, with ${num(D.meta.total)} transcript lines. Browse late-night chats, Super Chat replies and Q&amp;A in Japanese and Chinese, or search the whole archive.</p>`) +
        '<div class="stats">' +
          '<div class="stat-row">' +
            '<div class="stat"><b>' + cv(D.meta.sessionCount) + `<i>${ui('场')}</i></b><span>${ui('直播记录')}</span></div>` +
            '<div class="stat"><b>' + cv(D.meta.total) + `<i>${ui('条')}</i></b><span>${ui('逐字记录')}</span></div>` +
            '<div class="stat"><b>' + cv(D.meta.quoteCount) + `<i>${ui('段')}</i></b><span>${ui('摘录段落')}</span></div>` +
            '<div class="stat"><b>' + cv(D.topics.length) + `<i>${ui('类')}</i></b><span>${ui('话题标签')}</span></div>` +
          '</div>' +
          overviewStats(cv) +
        '</div>' +
        overviewNote() +
        '<div class="hero-cta">' +
          `<a class="btn primary" href="#/quotes">${ui('读摘录 →')}</a>` +
          `<a class="btn" href="#/archive">${ui('进存档')}</a>` +
        '</div>' +
      '</div>' +

      // 首屏收在一段大引言上：一进来就能看到一句真正的原话
      (dq && dqText
        ? '<figure class="pull rv">' +
            '<blockquote>' + esc(dqText) + '</blockquote>' +
            '<figcaption>' +
              '<span' + tagStyle(dq.tag) + '>' + esc(dq.tag) + '</span>' +
              '<a href="#/archive/' + dq.s + '?t=' + encodeURIComponent(dq.t) + '">' +
                esc(dq.date.replace('-', '.')) + ' ' + esc(dq.t) + ` ${ui('回原稿 →')}</a>` +
              tr(
          '<em>从 ' + D.meta.quoteCount + ' 段摘录里随机一句</em>',
          `<em>全 ${D.meta.quoteCount} 件からランダムに表示</em>`,
          `<em>One of ${D.meta.quoteCount} excerpts</em>`) +
            '</figcaption>' +
          '</figure>'
        : '') +
    '</section>' +

    '<section class="sec rv">' +
      `<div class="sec-head"><h2><i>01</i>${ui('最近一场')}</h2><a class="more" href="#/archive/` + last.id + `">${ui('完整逐字稿 →')}</a></div>` +
      '<div class="latest">' +
        '<div class="latest-l">' +
          '<div class="date">' + esc(last.dateLong) + ' ' + esc(weekday(last.week)) + '</div>' +
          '<h3>' + esc(last.start) + ' — ' + esc(last.end) + '</h3>' +
          '<div class="sub">' + (last.dur >= 60 ? `${ui('约')} ` + (last.dur / 60).toFixed(1) + ` ${ui('小时')}` : `${ui('约')} ` + last.dur + ` ${ui('分钟')}`) +
            ' · ' + slotOf(last.start) + '</div>' +
          '<div class="nums">' +
            '<div><b>' + last.count + `</b><span>${ui('记录')}</span></div>` +
            '<div><b>' + Object.keys(last.topics).length + `</b><span>${ui('话题')}</span></div>` +
            '<div><b>' + last.segs.length + `</b><span>${ui('段落')}</span></div>` +
          '</div>' +
          '<a class="btn" href="#/archive/' + last.id + `">${ui('打开这一场')}</a>` +
        '</div>' +
        '<div class="latest-r">' +
          (mini
            ? `<div class="lr-head">${ui('这一场说了什么')}<em>${ui('点时间回到原稿')}</em></div>` + mini
            : `<div class="qmini"><p>${ui('这一场暂无摘录。')}</p></div>`) +
        '</div>' +
      '</div>' +
    '</section>' +

    '<section class="sec rv">' +
      `<div class="sec-head"><h2><i>02</i>${ui('日记')}</h2><a class="more" href="#/diary">${ui('全部日记 →')}</a></div>` +
      (latestDiary
        ? '<div class="dgrid">' + latestDiaryCard(latestDiary) +
            '<aside class="dside">' +
              `<div class="ds-head">${ui('更早的日记')}</div>` +
              (D.diary.slice(1, 6).map(function (d) {
                return '<a class="ds-item" href="' + diaryHref(d) + '">' +
                  '<em>' + esc(d.date.replace('-', '.')) + '</em>' +
                  '<b>' + esc(d.title) + '</b></a>';
              }).join('') || `<span class="ds-empty">${ui('这是第一篇。')}</span>`) +
              `<a class="ds-more" href="#/diary">${ui('全部')} ` + D.diary.length + ` ${ui('篇 →')}</a>` +
            '</aside>' +
          '</div>'
        : `<div class="empty">${ui('还没有日记。')}</div>`) +
    '</section>' +
    '<section class="sec rv">' +
      `<div class="sec-head"><h2>${ui('收录热力')}</h2><a class="more" href="#/archive">${ui('打开存档 →')}</a></div>` +
      heatmapHTML() +
    '</section>' +

    '<section class="sec rv" id="allSessions">' +
      `<div class="sec-head"><h2><i>03</i>${ui('全部场次')}</h2><a class="more" href="#/archive">${ui('存档 →')}</a></div>` +
      '<div class="sgrid">' + allSessions.slice(sfrom, sfrom + SPAGE).map(sessionCard).join('') + '</div>' +
      pagerHTML(state.spage, spages, allSessions.length, ui('场')) +
    '</section>';

  bindPager(function (n) { state.spage = n; renderHome(); }, 'allSessions');
  if (!state.counted) { countUp(); state.counted = true; }
  playReveal();

  setFoot();
}

function sessionCard(s) {
  // 按出现次数排序后再取前三，否则每张卡片都只会显示同一组「最早出现」的话题
  var top = Object.keys(s.topics)
    .sort(function (a, b) { return s.topics[b] - s.topics[a]; })
    .slice(0, 3).map(function (k) {
    return '<span style="color:' + tcolor(parseInt(k, 10)) + '">' + esc(tname(parseInt(k, 10))) + '</span>';
  }).join(' · ');
  return '<a class="qcard" href="#/archive/' + s.id + '">' +
    '<div class="tag">' + esc(s.date.replace('-', '.')) + ' ' + esc(weekday(s.week)) + slotBadge(s.start) + '</div>' +
    '<p class="zh">' + esc(s.start) + ' — ' + esc(s.end) + '</p>' +
    '<p class="note">' + top + '</p>' +
    // 这一场的话题走向：横轴是时长，颜色是当分钟的话题
    `<span class="hb" title="${ui('这一场的话题走向')}">` + stripHTML(s) + '</span>' +
    '<div class="meta"><span>' + s.count + ` ${ui('条 ·')} ` + s.dur + ` ${ui('分钟')}</span><span>${ui('阅读 →')}</span></div>` +
    '</a>';
}

export { renderHome };
