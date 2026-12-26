import { ui, tr, monthName, weekday } from '../core/i18n.js';
import { byDay, dayKey, dayKeys, monthKeys, monthLabel, pad2 } from '../core/calendar.js';
import { D } from '../core/data.js';
import { esc, num, slotBadge, tcolor } from '../core/format.js';
import { paintTranscript } from '../features/transcript.js';
import { app, setFoot } from '../core/view.js';

/* ---------- 存档：年月日选择 → 当日场次 → 逐字稿，全在同一个页面 ----------
   顶部是标准的年 / 月 / 日下拉输入框，下面配一个紧凑的小月历做索引。
   选中日期才在右侧列出当天场次，再选一场就地把逐字稿渲染进同页下方。
   全程不换 hash、不跳路由；外部旧链接 #/archive/<sid> 仍作为「直接选中这一场」的深链。 */
function renderArchivePage(opts) {
  var month = monthKeys.indexOf(opts.month) >= 0 ? opts.month : monthKeys[monthKeys.length - 1];
  // ?d= 深链（首页热力图格子）只带日期不带月份：有这场就把日历翻到那天所在月，
  // 否则旧月份的格子会被锁在默认最新月上、跳过去一片空白。
  if (opts.day && byDay[opts.day] && monthKeys.indexOf(opts.day.slice(0, 7)) >= 0) {
    month = opts.day.slice(0, 7);
  }
  var day = (byDay[opts.day] && opts.day.slice(0, 7) === month) ? opts.day : '';
  var sid = (opts.sid != null && D.sessions[opts.sid]) ? opts.sid : null;
  if (sid != null) {                 // 深链直接打开某场：把日历翻到那一天
    day = dayKey(D.sessions[sid]);
    month = day.slice(0, 7);
  }

  var now = new Date();
  var today = now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());

  // 年份只取有场次的年份；月份列出 12 个月，暂无记录的月份禁用；
  // 日期列出当月每一天，只让有直播的日子可选，选项里直接带场数。
  var years = [];
  monthKeys.forEach(function (k) {
    var y = k.slice(0, 4);
    if (years.indexOf(y) < 0) years.push(y);
  });

  function countOf(k) {
    return D.sessions.filter(function (s) { return dayKey(s).slice(0, 7) === k; }).length;
  }
  function monthCount() { return countOf(month); }

  function yearOptions() {
    return years.map(function (y) {
      return '<option value="' + y + '"' + (month.slice(0, 4) === y ? ' selected' : '') +
             '>' + y + tr(' 年',' 年','') + '</option>';
    }).join('');
  }
  function monthOptions() {
    var out = '';
    for (var m = 1; m <= 12; m++) {
      var k = month.slice(0, 4) + '-' + pad2(m);
      var n = countOf(k);
      out += '<option value="' + pad2(m) + '"' + (+month.slice(5) === m ? ' selected' : '') +
             (n ? '' : ' disabled') + '>' + monthName(m) + (n ? ' · ' + n + ` ${ui('场')}` : ` ${ui('· 暂无')}`) + '</option>';
    }
    return out;
  }
  function dayOptions() {
    var p = month.split('-'), y = +p[0], m = +p[1];
    var days = new Date(y, m, 0).getDate();
    var out = '<option value=""' + (day ? '' : ' selected') + `>${ui('选择日期')}</option>`;
    for (var i = 1; i <= days; i++) {
      var k = month + '-' + pad2(i);
      var n = byDay[k] ? byDay[k].length : 0;
      out += '<option value="' + k + '"' + (day === k ? ' selected' : '') +
             (n ? '' : ' disabled') + '>' + i + tr(' 日',' 日','') + (n ? ' · ' + n + ` ${ui('场')}` : '') +
             (k === today ? ` ${ui('· 今天')}` : '') + '</option>';
    }
    return out;
  }

  function gridHTML() {
    var p = month.split('-'), y = +p[0], m = +p[1];
    var lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;   // 周一开头
    var days = new Date(y, m, 0).getDate();
    var cells = Math.ceil((lead + days) / 7) * 7;
    var out = '';
    for (var i = 0; i < cells; i++) {
      var n = i - lead + 1, inMonth = n >= 1 && n <= days;
      var key = inMonth ? month + '-' + pad2(n) : '';
      var k = key && byDay[key] ? byDay[key].length : 0;
      var cls = 'cal-cell' + (inMonth ? '' : ' cal-out') + (k ? ' has' : '') +
                (key && key === day ? ' sel' : '') + (key === today ? ' is-today' : '');
      out += '<div class="' + cls + '"' + (key ? ' data-day="' + key + '"' : '') +
             (k ? ' role="button" tabindex="0" aria-label="' + monthName(+key.slice(5, 7)) + ' ' +
               (+key.slice(8, 10)) + tr(' 日，',' 日、',', ') + k + ` ${ui('场')}"` : '') + '>' +
        '<span class="cal-n">' + (inMonth ? n : '') + '</span>' +
        (k ? '<span class="cal-mark"><i></i></span>' : '') +
      '</div>';
    }
    return out;
  }

  function pickerHTML() {
    var mi = monthKeys.indexOf(month);
    var prevM = monthKeys[mi - 1] || '', nextM = monthKeys[mi + 1] || '';
    return '<div class="cal-picker">' +
        '<div class="cal-selects">' +
          `<label class="cal-field"><span>${ui('年')}</span><select id="calYear" aria-label="${ui('选择年份')}">` + yearOptions() + '</select></label>' +
          `<label class="cal-field"><span>${ui('月')}</span><select id="calMonth" aria-label="${ui('选择月份')}">` + monthOptions() + '</select></label>' +
          `<label class="cal-field wide"><span>${ui('日')}</span><select id="calDay" aria-label="${ui('选择日期')}">` + dayOptions() + '</select></label>' +
        '</div>' +
        '<div class="cal-nav">' +
          '<button class="cal-arrow" type="button" data-goto="' + prevM + '"' +
            (prevM ? '' : ' disabled') + ` aria-label="${ui('上一场所在月')}">‹</button>` +
          '<h3>' + monthLabel(month) + '<em>' + monthCount() + ` ${ui('场')}</em></h3>` +
          '<button class="cal-arrow" type="button" data-goto="' + nextM + '"' +
            (nextM ? '' : ' disabled') + ` aria-label="${ui('下一场所在月')}">›</button>` +
        '</div>' +
        '<div class="cal-grid"><div class="cal-dow">' +
          Array.from('一二三四五六日',weekday).map(function (w, idx) {
            return '<span' + (idx >= 5 ? ' class="we"' : '') + '>' + w + '</span>';
          }).join('') +
        '</div><div class="cal-cells">' + gridHTML() + '</div></div>' +
        '<div class="cal-foot">' +
          `<span class="cal-legend"><i></i>${ui('有存档')}</span>` +
          `<button class="cal-jump" type="button" data-goto="latest">${ui('回到最新')}</button>` +
        '</div>' +
      '</div>';
  }

  function sessionCard(s) {
    var d = D.diary.filter(function (x) { return x.key === s.key; })[0];
    var qn = s.qn || 0;
    var mini = s.ribbon.slice(0, 48).map(function (t) {
      return '<i style="background:' + (t < 0 ? '#2a2521' : tcolor(t)) + '"></i>';
    }).join('');
    return '<button class="cs-card' + (s.id === sid ? ' on' : '') + '" type="button" data-sid="' + s.id + '">' +
      '<span class="cs-day">' + esc(s.date.replace('-', '.')) + '<em>' + esc(weekday(s.week)) + '</em>' + slotBadge(s.start) + '</span>' +
      '<span class="cs-main">' +
        '<span class="cs-time">' + esc(s.start) + ' – ' + esc(s.end) +
          '<span>' + s.dur + ` ${ui('分钟 ·')} ` + s.count + ` ${ui('条')}` + (qn ? ' · ' + qn + ` ${ui('段摘录')}` : '') + '</span></span>' +
        (d ? '<span class="cs-title">' + esc(d.title) + '</span>' +
             '<span class="cs-sub">' + esc(d.tagline || '') + '</span>' : '') +
        '<span class="cs-mini">' + mini + '</span>' +
      '</span>' +
      `<span class="cs-go">${ui('逐字稿 →')}</span>` +
    '</button>';
  }

  // 选中日期后，只列出这一天有几场；不选中时右侧留一个提示
  function paintDay() {
    var box = document.getElementById('dayPanel');
    if (!day) {
      box.innerHTML = `<div class="cal-empty"><p>${ui('选好年份、月份与日期，')}<br>${ui('这里会列出当天的直播场次。')}</p></div>`;
      return;
    }
    var list = byDay[day] || [];
    box.innerHTML =
      '<section class="cal-day-panel">' +
        '<div class="cal-day-head"><h3>' + monthName(+day.slice(5,7)) + ' ' + (+day.slice(8,10)) +
          tr(' 日',' 日','') + ' <small>' + esc(weekday(list[0]?.week || '')) + '</small></h3>' +
          '<span>' + list.length + ` ${ui('场')}</span></div>` +
        '<div class="cs-list">' + list.map(sessionCard).join('') + '</div>' +
      '</section>';
  }

  function setDay(k) {
    day = k || '';
    sid = null;
    document.getElementById('transcriptBox').innerHTML = '';
    document.querySelectorAll('.cal-cell.sel').forEach(function (c) { c.classList.remove('sel'); });
    if (day) {
      var cell = document.querySelector('.cal-cell[data-day="' + day + '"]');
      if (cell) cell.classList.add('sel');
    }
    var sel = document.getElementById('calDay');
    if (sel) sel.value = day;
    paintDay();
  }

  function chooseSession(id) {
    sid = id;
    paintDay();
    paintTranscript(sid, null, '');   // 后面那个函数声明会提升到这里
    var box = document.getElementById('transcriptBox');
    var y = box.getBoundingClientRect().top + window.pageYOffset - 90;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  }

  app.innerHTML =
    '<section class="cal">' +
      '<div class="cal-head">' +
        '<div class="kicker">ARCHIVE CALENDAR</div>' +
        `<h2 class="cal-title">${ui('存档日历')}</h2>` +
        tr(
          '<p class="cal-lead">自 ' + esc(D.meta.firstDate) + ' 起的直播逐字稿，按开播日归档。</p>',
          `<p class="cal-lead">${esc(D.meta.firstDate)} からの文字起こしを配信開始日別に収録。</p>`,
          `<p class="cal-lead">Transcripts since ${esc(D.meta.firstDate)}, grouped by stream start date.</p>`) +
        '<div class="cal-facts">' +
          '<span><b>' + D.sessions.length + `</b> ${ui('场')}</span>` +
          '<span><b>' + dayKeys.length + `</b> ${ui('天')}</span>` +
          '<span><b>' + num(D.meta.total) + `</b> ${ui('条记录')}</span>` +
        '</div>' +
      '</div>' +
      '<div class="cal-top">' +
        '<div id="calBody">' + pickerHTML() + '</div>' +
        '<div id="dayPanel"></div>' +
      '</div>' +
      '<div id="transcriptBox"></div>' +
    '</section>';

  function goMonth(g) {
    if (!g || g === month || monthKeys.indexOf(g) < 0) return;
    month = g; day = ''; sid = null;
    document.getElementById('transcriptBox').innerHTML = '';
    document.getElementById('calBody').innerHTML = pickerHTML();
    paintDay();
  }

  // 「回到最新」不能只翻月份：已经在最新月时 goMonth 会直接 return，
  // 而且翻月后 day 为空，右侧仍是空白。这里直接定位到最新一天的场次并展开最新一场。
  function latestSid() {
    var k = dayKeys[dayKeys.length - 1];
    var list = k ? (byDay[k] || []) : [];
    if (!list.length) return null;
    var s = list.reduce(function (a, b) { return b.start >= a.start ? b : a; }, list[0]);
    var id = D.sessions.indexOf(s);
    return id >= 0 ? id : null;
  }
  function goLatest() {
    var k = dayKeys[dayKeys.length - 1];
    if (!k) return;
    var lm = k.slice(0, 7);
    if (month !== lm) {
      month = lm; day = ''; sid = null;
      document.getElementById('transcriptBox').innerHTML = '';
      document.getElementById('calBody').innerHTML = pickerHTML();
    }
    setDay(k);
    var id = latestSid();
    if (id != null) chooseSession(id);
  }

  var calBody = document.getElementById('calBody');
  calBody.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-goto]');
    if (b && !b.disabled) {
      var g = b.getAttribute('data-goto');
      if (g === 'latest') goLatest();
      else goMonth(g);
      return;
    }
    var cell = e.target.closest('.cal-cell.has');
    if (cell) setDay(cell.getAttribute('data-day'));
  });
  calBody.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var cell = e.target.closest && e.target.closest('.cal-cell.has');
    if (!cell) return;
    e.preventDefault();
    setDay(cell.getAttribute('data-day'));
  });
  // 三个下拉都是页面内状态，换了年月只重绘选择器，不动 hash
  calBody.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'calYear') {
      var ys = monthKeys.filter(function (k) { return k.slice(0, 4) === t.value; });
      goMonth(ys[ys.length - 1]);
    } else if (t.id === 'calMonth') {
      goMonth(month.slice(0, 4) + '-' + t.value);
    } else if (t.id === 'calDay') {
      setDay(t.value);
    }
  });
  document.getElementById('dayPanel').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-sid]');
    if (b) chooseSession(parseInt(b.getAttribute('data-sid'), 10));
  });

  paintDay();
  if (sid != null) paintTranscript(sid, opts.jumpT, opts.initialQ);
  setFoot();
}

export { renderArchivePage };
