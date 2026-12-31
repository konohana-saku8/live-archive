import { ui, tr, monthName, weekday } from '../core/i18n.js';
import { esc, num } from '../core/format.js';
import { byDay, dayKeys, pad2 } from '../core/calendar.js';
import { D } from '../core/data.js';
import { app, countUp, onPageLeave, setFoot } from '../core/view.js';
import { mountCountdown } from '../features/countdown.js';
import '../features/new-year/banner.css';
import { diaryHref } from '../features/diary-card.js';

let counted = false;

// 倒计时传入的是北京时间的日历日（以 UTC 零点表示），后台恢复时也会校准。
function updateNewYear(today) {
  const banner = app.querySelector('.new-year');
  if (today < Date.UTC(2026, 11, 31) || today >= Date.UTC(2027, 0, 5)) {
    banner?.remove();
    return;
  }
  if (banner) return;
  app.insertAdjacentHTML('afterbegin', `
    <aside class="new-year">
      <span>2027</span>
      <strong>${tr('大小姐新年快乐', 'お嬢様、あけましておめでとう！', 'Happy New Year, Hinome!')}</strong>
    </aside>`);
}

// 收录热力图：按周排列的方格，颜色深浅表示那天收录了几场。
// 主播几乎每天开播，这张图记的是整理进度，不是开播与否。
// 从第一场所在周画到最后一场所在周，列顶标月份，左侧标星期。
function heatmapHTML() {
  const keys = dayKeys;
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
    var month = w === 0 ? monthName(first.getMonth() + 1) : '';
    for (var p = 0; p < 7; p++) {
      var probe = new Date(weekStart);
      probe.setDate(weekStart.getDate() + p);
      if (probe <= last && probe.getDate() === 1) { month = monthName(probe.getMonth() + 1); break; }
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

  return `<section class="hm">
    <div class="home-head"><h2>${ui('收录日历')}</h2><a href="#/archive">${ui('打开存档 →')}</a></div>
    <div class="hm-body">
      <div class="hm-days">${[...'一二三四五六日'].map((d,i) => `<span>${i % 2 ? '' : weekday(d)}</span>`).join('')}</div>
      <div class="hm-main">
        <div class="hm-months">${months.join('')}</div>
        <div class="hm-grid">${cols.join('')}</div>
      </div>
    </div>
  </section>`;
}

// 环比统一比较最近两个采集日。
function overviewStats(cvFn) {
  var ov = D.meta.statsOverview;
  if (!ov || !ov.days) return '';
  function cell(n, unit, label, chg) {
    var p = chg || {t: '0.0%', d: 0};
    var cls = p.d > 0 ? ' up' : (p.d < 0 ? ' down' : '');
    return '<div class="stat"><b>' + cvFn(n) +
      (unit ? '<i>' + unit + '</i>' : '') + '</b><span>' + label +
      '</span><em class="' + cls + '">' + esc(p.t) + '</em></div>';
  }
  const date = s => esc(s.slice(5).replace('-', '.'));
  const messages = tr('条弹幕', '件のコメント', 'messages');
  const compare = tr('对比', '比較', 'vs.');
  return '<div class="stat-row">' +
    cell(ov.lastAud, ui('人'), ui('当日互动数'), ov.pctAud) +
    cell(ov.lastMin, ui('分钟'), ui('当日直播时长'), ov.pctMin) +
    cell(ov.dmDensity, ui('条/分钟'), ui('当日弹幕密度'), ov.pctDensity) +
    cell(ov.lastReturning, ui('人'), ui('当日回访观众'), ov.pctReturning) +
  `</div>
  <div class="stat-foot">
    <span>${date(ov.lastDate)} · ${num(ov.lastDm)} ${messages} · ${compare} ${date(ov.prevDate)}</span>
    <a href="#/stats">${ui('数据')} →</a>
  </div>`;
}

function latestSession() {
  const last = D.sessions.at(-1);
  if (!last) return '';
  // 同一天可能有两场，日记按场次匹配，避免挂到另一场直播上。
  const diary = D.diary.find(d => d.s === last.id);
  return `<section class="latest">
    <div class="home-head"><h2>${ui('最近一场')}</h2><a href="#/diary">${ui('全部日记 →')}</a></div>
    <div class="home-date">${esc(last.dateLong)} · ${esc(weekday(last.week))}</div>
    <h3>${diary ? esc(diary.title) : esc(last.start + ' – ' + last.end)}</h3>
    <div class="home-time">${diary ? esc(last.start + ' – ' + last.end) + ' · ' : ''}${last.dur} ${ui('分钟')}</div>
    <div class="home-actions">
      ${diary ? `<a href="${diaryHref(diary)}">${ui('日记')} →</a>` : ''}
      <a href="#/archive/${last.id}">${ui('逐字稿 →')}</a>
    </div>
  </section>`;
}

function renderHome() {
  const name = `<span class="accent" lang="ja">${esc(D.meta.shortName || D.meta.streamer)}</span>`;
  const title = tr(
    `${name}<span class="thin">的</span>深夜<span class="thin">。</span>`,
    `${name}の深夜。`,
    'Nights with <span class="accent">Hinome</span>'
  );

  // 首次进入时滚动数字，返回首页时直接显示结果。
  function cv(n) { return '<span class="cv" data-n="' + n + '">' + (counted ? num(n) : '0') + '</span>'; }

  app.innerHTML = `
    <section class="hero">
      <div class="hero-links">
        <a class="hl live" href="https://live.bilibili.com/22748536" target="_blank" rel="noopener">
          <img class="thumb" src="brand/live-cover.jpg" alt="" width="80" height="45" decoding="async">
          <span class="hl-cap"><b><i class="hl-dot" aria-hidden="true"></i>${ui('直播间')}</b></span>
          <i class="hl-arrow" aria-hidden="true">↗</i>
        </a>
        <a class="hl" href="https://space.bilibili.com/2094031249" target="_blank" rel="noopener"
          title="${esc(D.meta.streamer)} ${ui('· B 站主页')}">
          <img class="thumb round" src="brand/face.jpg" alt="" width="38" height="38" decoding="async">
          <span class="hl-cap"><b>${ui('主页')}</b></span>
          <i class="hl-arrow" aria-hidden="true">↗</i>
        </a>
      </div>
      <div class="hero-copy">
        <div class="kicker">LIVE TRANSCRIPT ARCHIVE</div>
        <h1>${title}</h1>
        <div class="hero-cta">
          <a class="btn primary" href="#/quotes">${ui('摘录')} →</a>
          <a class="btn" href="#/archive">${ui('存档')}</a>
        </div>
      </div>
      <div class="stats">
        <section class="milestones" aria-label="${tr('纪念日倒计时','記念日まで','Upcoming milestones')}"></section>
        <div class="stat-row totals">
          <div class="stat"><b>${cv(D.meta.sessionCount)}<i>${ui('场')}</i></b><span>${ui('直播记录')}</span></div>
          <div class="stat"><b>${cv(D.meta.total)}<i>${ui('条')}</i></b><span>${ui('逐字记录')}</span></div>
          <div class="stat"><b>${cv(D.meta.quoteCount)}<i>${ui('段')}</i></b><span>${ui('摘录段落')}</span></div>
          <div class="stat"><b>${cv(D.topics.length)}<i>${ui('类')}</i></b><span>${ui('话题标签')}</span></div>
        </div>
        ${overviewStats(cv)}
      </div>
    </section>
    <div class="home-recent">${latestSession()}${heatmapHTML()}</div>`;

  onPageLeave(mountCountdown(app.querySelector('.milestones'), updateNewYear));
  if (!counted) { countUp(); counted = true; }
  setFoot();
}

export { renderHome };
