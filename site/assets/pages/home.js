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
      '" title="' + (b.tp < 0 ? '无记录' : esc(tname(b.tp))) + '"></i>';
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
      if (probe.getDate() === 1) { month = (probe.getMonth() + 1) + '月'; break; }
    }
    months.push('<span>' + month + '</span>');
    var days = [];
    for (var d = 0; d < 7; d++) {
      var dt = new Date(weekStart);
      dt.setDate(weekStart.getDate() + d);
      var key = dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
      var n = byDay[key] ? byDay[key].length : 0;
      var lv = n >= 2 ? 3 : n === 1 ? 2 : 0;
      var label = key + ' · ' + (n ? '收录 ' + n + ' 场' : '这天还没收录');
      days.push('<a class="hm-cell lv' + lv + '"' +
        (n ? ' href="#/archive?d=' + key + '"' : '') +
        ' title="' + label + '" aria-label="' + label + '"></a>');
    }
    cols.push('<div class="hm-col">' + days.join('') + '</div>');
  }
  var total = D.sessions.length;
  return '<div class="hm">' +
    '<div class="hm-head"><div><b>收录日历</b><span>' + keys[0].replaceAll('-', '.') + ' — ' +
      keys[keys.length - 1].replaceAll('-', '.') + ' · 共 ' + total + ' 场</span></div>' +
      '<div class="hm-legend"><i class="lv0"></i><i class="lv1"></i><i class="lv2"></i><i class="lv3"></i><span>少 → 多</span></div></div>' +
    '<div class="hm-body"><div class="hm-days"><span>一</span><span></span><span>三</span><span></span><span>五</span><span></span><span>日</span></div>' +
      '<div class="hm-main"><div class="hm-months">' + months.join('') + '</div>' +
        '<div class="hm-grid">' + cols.join('') + '</div></div></div>' +
  '</div>';
}

// 首屏指标栏第二行：采集端三项。不用累计量（只随采集天数涨），
// 主数值取按日均值，副行给最近一日相对前一日的增减；完整口径留在数据页。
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
    cell(ov.avgAud, '人', '日均互动数', ov.pctAud) +
    cell(ov.avgMin, '分钟', '日均直播时长', ov.pctMin) +
    cell(ov.dmDensity, '条/分钟', '弹幕密度', ov.pctDensity) +
    cell(ov.avgReturning, '人', '回访观众', ov.pctReturning) +
  '</div>';
}

function overviewNote() {
  var ov = D.meta.statsOverview;
  if (!ov || !ov.days) return '';
  function short(s) { return (s || '').slice(5).replace('-', '.'); }
  return '<p class="ov-note">按 ' + ov.days + ' 个采集日求均值（密度为弹幕数÷直播时长）；环比 ' +
    esc(short(ov.prevDate)) + ' → ' + esc(short(ov.lastDate)) +
    '。互动＝当日去重账号数；回访＝当日互动账号中此前也出现过的。</p>';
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
    `<a class="home-xmas" href="#/christmas">
      <span class="home-xmas-mail" aria-hidden="true"><i>✦</i><i>❄</i><i>✧</i></span>
      <span class="home-xmas-copy">
        <small>圣诞特辑　·　CHRISTMAS 2026</small>
        <strong>把明天见一句句攒下去</strong>
      </span>
      <span class="home-xmas-go">读圣诞明信片 <b aria-hidden="true">→</b></span>
    </a>` +
    '<a class="home-gate" href="#/gate">' +
      '<span class="home-gate-art" aria-hidden="true">' +
        '<svg viewBox="0 0 132 72" role="img" aria-hidden="true">' +
          '<defs>' +
            '<linearGradient id="hgSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2350"/><stop offset=".52" stop-color="#8c5a7e"/><stop offset=".78" stop-color="#f1b184"/><stop offset="1" stop-color="#f8d7ad"/></linearGradient>' +
            '<linearGradient id="hgWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e7a289"/><stop offset="1" stop-color="#6d4a70"/></linearGradient>' +
            '<radialGradient id="hgSun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff8e1"/><stop offset=".62" stop-color="#ffe1a6"/><stop offset="1" stop-color="#ffc07a" stop-opacity="0"/></radialGradient>' +
          '</defs>' +
          '<rect width="132" height="72" fill="url(#hgSky)"/>' +
          '<circle cx="78" cy="42" r="16" fill="url(#hgSun)"/>' +
          '<circle cx="78" cy="42" r="6.4" fill="#fff6dd"/>' +
          '<path d="M0 45 L18 35 L34 43 L52 33 L70 44 L88 36 L106 44 L120 39 L132 45 V52 H0Z" fill="#6b4a72" opacity=".8"/>' +
          '<rect y="46" width="132" height="26" fill="url(#hgWater)"/>' +
          '<g fill="#fff3d8" opacity=".55"><rect x="73" y="49" width="10" height="1.4" rx=".7"/><rect x="70" y="53" width="16" height="1.4" rx=".7"/><rect x="74" y="57" width="8" height="1.2" rx=".6"/><rect x="71" y="61" width="14" height="1.2" rx=".6"/><rect x="75" y="65" width="6" height="1" rx=".5"/></g>' +
          '<g fill="#a5311f"><rect x="52" y="24" width="3.2" height="24" rx="1"/><rect x="75" y="24" width="3.2" height="24" rx="1"/></g>' +
          '<path d="M46 20 Q65 15.5 84 20 L84 24 Q65 19.6 46 24 Z" fill="#d64a2f"/>' +
          '<rect x="49" y="27" width="32.4" height="2.8" rx="1.4" fill="#c43f27"/>' +
          '<rect x="62.2" y="22.2" width="5.6" height="5" rx=".8" fill="#f1c07a" stroke="#a5311f" stroke-width=".9"/>' +
          '<path d="M0 46 H132 V52 H0Z" fill="#3a2a4f" opacity=".25"/>' +
        '</svg>' +
      '</span>' +
      '<span class="home-gate-copy">' +
        '<small>明日へ　·　A JOURNEY TO TOMORROW</small>' +
        '<strong>走过每一夜，推开明天的门</strong>' +
      '</span>' +
      '<span class="home-gate-go">走进明日へ <b aria-hidden="true">→</b></span>' +
    '</a>' +

    '<section class="hero">' +
      // 主播入口放在首屏最上面：想看现场、想核对记录，第一眼就能出去
      // 直播间块用直播封面，主页块用主播头像，不再额外写一行说明
      '<div class="hero-links">' +
        '<a class="hl live" href="https://live.bilibili.com/22748536" target="_blank" rel="noopener">' +
          '<img class="thumb" src="brand/live-cover.jpg" alt="" width="116" height="65" decoding="async">' +
          '<span class="hl-cap"><b><i class="hl-dot" aria-hidden="true"></i>直播间</b>' +
            '<em>live.bilibili.com/22748536</em></span>' +
          '<i class="hl-arrow" aria-hidden="true">↗</i></a>' +
        '<a class="hl" href="https://space.bilibili.com/2094031249" target="_blank" rel="noopener"' +
          ' title="' + esc(D.meta.streamer) + ' · B 站主页">' +
          '<img class="thumb round" src="brand/face.jpg" alt="' + esc(D.meta.streamer) + '"' +
          ' width="52" height="52" decoding="async">' +
          '<span class="hl-cap"><b>主页</b><em>space.bilibili.com/2094031249</em></span>' +
          '<i class="hl-arrow" aria-hidden="true">↗</i></a>' +
      '</div>' +
      '<div class="hero-copy">' +
        '<div class="kicker">LIVE TRANSCRIPT ARCHIVE</div>' +
        '<h1><span class="accent">' + esc(D.meta.shortName || D.meta.streamer) + '</span><span class="thin">的</span>深夜<span class="thin">。</span></h1>' +
        '<p class="lead">' + D.meta.sessionCount + ' 场直播的逐字稿，从 <b>' + D.meta.firstDate + '</b> 到 <b>' + D.meta.lastDate +
        '</b>，共 ' + num(D.meta.total) + ' 条。内容包括夜间杂谈、SC 回应、问答与科普段落；' +
        '全部中日对照，可按场次浏览，也可全文检索。</p>' +
        '<div class="stats">' +
          '<div class="stat-row">' +
            '<div class="stat"><b>' + cv(D.meta.sessionCount) + '<i>场</i></b><span>直播记录</span></div>' +
            '<div class="stat"><b>' + cv(D.meta.total) + '<i>条</i></b><span>逐字记录</span></div>' +
            '<div class="stat"><b>' + cv(D.meta.quoteCount) + '<i>段</i></b><span>摘录段落</span></div>' +
            '<div class="stat"><b>' + cv(D.topics.length) + '<i>类</i></b><span>话题标签</span></div>' +
          '</div>' +
          overviewStats(cv) +
        '</div>' +
        overviewNote() +
        '<div class="hero-cta">' +
          '<a class="btn primary" href="#/quotes">读摘录 →</a>' +
          '<a class="btn" href="#/archive">进存档</a>' +
          '<a class="btn" href="#/gate">明日へ ◇</a>' +
        '</div>' +
      '</div>' +

      // 首屏收在一段大引言上：一进来就能看到一句真正的原话
      (dq && dqText
        ? '<figure class="pull rv">' +
            '<blockquote>' + esc(dqText) + '</blockquote>' +
            '<figcaption>' +
              '<span' + tagStyle(dq.tag) + '>' + esc(dq.tag) + '</span>' +
              '<a href="#/archive/' + dq.s + '?t=' + encodeURIComponent(dq.t) + '">' +
                esc(dq.date.replace('-', '.')) + ' ' + esc(dq.t) + ' 回原稿 →</a>' +
              '<em>从 ' + D.meta.quoteCount + ' 段摘录里随机一句</em>' +
            '</figcaption>' +
          '</figure>'
        : '') +
    '</section>' +

    '<section class="sec rv">' +
      '<div class="sec-head"><h2><i>01</i>最近一场</h2><a class="more" href="#/archive/' + last.id + '">完整逐字稿 →</a></div>' +
      '<div class="latest">' +
        '<div class="latest-l">' +
          '<div class="date">' + esc(last.dateLong) + ' ' + esc(last.week) + '</div>' +
          '<h3>' + esc(last.start) + ' — ' + esc(last.end) + '</h3>' +
          '<div class="sub">' + (last.dur >= 60 ? '约 ' + (last.dur / 60).toFixed(1) + ' 小时' : '约 ' + last.dur + ' 分钟') +
            ' · ' + slotOf(last.start) + '</div>' +
          '<div class="nums">' +
            '<div><b>' + last.count + '</b><span>记录</span></div>' +
            '<div><b>' + Object.keys(last.topics).length + '</b><span>话题</span></div>' +
            '<div><b>' + last.segs.length + '</b><span>段落</span></div>' +
          '</div>' +
          '<a class="btn" href="#/archive/' + last.id + '">打开这一场</a>' +
        '</div>' +
        '<div class="latest-r">' +
          (mini
            ? '<div class="lr-head">这一场说了什么<em>点时间回到原稿</em></div>' + mini
            : '<div class="qmini"><p>这一场暂无摘录。</p></div>') +
        '</div>' +
      '</div>' +
    '</section>' +

    '<section class="sec rv">' +
      '<div class="sec-head"><h2><i>02</i>日记</h2><a class="more" href="#/diary">全部日记 →</a></div>' +
      (latestDiary
        ? '<div class="dgrid">' + latestDiaryCard(latestDiary) +
            '<aside class="dside">' +
              '<div class="ds-head">更早的日记</div>' +
              (D.diary.slice(1, 6).map(function (d) {
                return '<a class="ds-item" href="' + diaryHref(d) + '">' +
                  '<em>' + esc(d.date.replace('-', '.')) + '</em>' +
                  '<b>' + esc(d.title) + '</b></a>';
              }).join('') || '<span class="ds-empty">这是第一篇。</span>') +
              '<a class="ds-more" href="#/diary">全部 ' + D.diary.length + ' 篇 →</a>' +
            '</aside>' +
          '</div>'
        : '<div class="empty">还没有日记。</div>') +
    '</section>' +
    '<section class="sec rv">' +
      '<div class="sec-head"><h2>收录热力</h2><a class="more" href="#/archive">打开存档 →</a></div>' +
      heatmapHTML() +
    '</section>' +

    '<section class="sec rv" id="allSessions">' +
      '<div class="sec-head"><h2><i>03</i>全部场次</h2><a class="more" href="#/archive">存档 →</a></div>' +
      '<div class="sgrid">' + allSessions.slice(sfrom, sfrom + SPAGE).map(sessionCard).join('') + '</div>' +
      pagerHTML(state.spage, spages, allSessions.length, '场') +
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
    '<div class="tag">' + esc(s.date.replace('-', '.')) + ' ' + esc(s.week) + slotBadge(s.start) + '</div>' +
    '<p class="zh">' + esc(s.start) + ' — ' + esc(s.end) + '</p>' +
    '<p class="note">' + top + '</p>' +
    // 这一场的话题走向：横轴是时长，颜色是当分钟的话题
    '<span class="hb" title="这一场的话题走向">' + stripHTML(s) + '</span>' +
    '<div class="meta"><span>' + s.count + ' 条 · ' + s.dur + ' 分钟</span><span>阅读 →</span></div>' +
    '</a>';
}

export { renderHome };
