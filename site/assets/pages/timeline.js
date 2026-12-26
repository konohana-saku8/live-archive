import { ui, tr } from '../core/i18n.js';
import { app, failPage, loadingPage, pageTok, setFoot } from '../core/view.js';
import { D, loadQuotes, quotesReady } from '../core/data.js';
import { quoteRefs } from '../features/quote-refs.js';
import { esc, hmsSec } from '../core/format.js';

const state = { tlKind: 'all' };

/* ---------- 统一时间线 ----------
   日记、动态、摘录、问答按日期铺在一根竖轴上：想看「这段时间她经历了什么」，
   不用在几个栏目之间来回切。每条都带回到原页面的链接。 */
function renderTimeline() {
  var tok = pageTok;
  if (!quotesReady()) {   // 摘录 / 问答那两行来自 quotes.json；日记索引已在 data.js
    loadingPage('ONE CONTINUOUS THREAD', ui('时间线'), ui('正在载入摘录…'));
    loadQuotes().then(function () {
      if (tok === pageTok) renderTimeline();
    }).catch(function () {
      if (tok === pageTok) failPage(ui('时间线数据没能加载，请刷新重试。'));
    });
    return;
  }
  var kinds = [['all', ui('全部')], ['diary', ui('日记')], ['quote', ui('摘录')], ['qa', ui('问答')], ['dyn', ui('动态')]];
  var byDay = {};
  function push(date, item) {
    if (!date) return;
    var key = date.length > 5 ? date.slice(5) : date;
    (byDay[key] = byDay[key] || []).push(item);
  }
  D.diary.forEach(function (d) {
    push(d.date, { kind: 'diary', t: d.start, title: d.title, text: d.summary || '', key: d.key });
    (d.dyn || []).forEach(function (x) {
      push(d.date, { kind: 'dyn', t: x.time || '00:00', jp: x.jp || '', zh: x.zh || '', url: x.url });
    });
  });
  D.quotes.forEach(function (q) {
    var refs = quoteRefs(q);
    push(q.date, {
      kind: refs.length ? 'qa' : 'quote', t: q.t, jp: q.jp, zh: q.zh, tag: q.tag,
      id: q.id, refs: refs, s: q.s
    });
  });
  var days = Object.keys(byDay).sort().reverse();
  days.forEach(function (k) {
    byDay[k].sort(function (a, b) { return hmsSec(b.t) - hmsSec(a.t); });
  });

  var label = { diary: [ui('日记'), '✎'], quote: [ui('摘录'), '❝'], qa: [ui('问答'), '✦'], dyn: [ui('动态'), '◈'] };
  function clip(s, n) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n) + '…' : s;
  }
  function tlRow(it) {
    var m = label[it.kind];
    var body;
    if (it.kind === 'diary') {
      body = '<h4>' + esc(it.title) + '</h4><p class="tl-text">' + esc(clip(it.text, 150)) + '</p>';
    } else if (it.kind === 'dyn') {
      body = '<p class="tl-text">' + esc(clip(it.zh || it.jp, 180)) + '</p>';
    } else {
      var head = it.refs.map(function (r) {
        return '<div class="tl-q"><b>' + esc(r.name || ui('观众')) + '</b>' +
          '<span class="tl-dm">' + (r.kind === 'dm' ? ui('弹幕') : 'SC') + '</span>' +
          esc(clip(r.text, 90)) + '</div>';
      }).join('');
      body = head + '<p class="tl-jp">' + esc(clip(it.jp, 130)) + '</p>' +
        '<p class="tl-text">' + esc(clip(it.zh, 170)) + '</p>';
    }
    var href = it.kind === 'diary' ? '#/diary/' + encodeURIComponent(it.key)
      : it.kind === 'dyn' ? it.url
      : '#/quotes?focus=' + encodeURIComponent(it.id);
    var external = it.kind === 'dyn' ? ' target="_blank" rel="noopener"' : '';
    return '<article class="tl-row kind-' + it.kind + '">' +
      '<div class="tl-hour">' + esc(it.t) + '</div>' +
      '<div class="tl-node" aria-hidden="true"></div>' +
      '<div class="tl-card">' +
        '<div class="tl-kicker"><span>' + m[1] + ' ' + m[0] + '</span>' +
          (it.tag ? '<em>' + esc(it.tag) + '</em>' : '') +
          '<a href="' + href + '"' + external + `>${ui('查看 →')}</a></div>` +
        body +
      '</div>' +
    '</article>';
  }
  function paint() {
    var box = document.getElementById('tlDays');
    if (!box) return;
    var totalShown = 0, daysShown = 0;
    box.innerHTML = days.map(function (k) {
      var rows = byDay[k].filter(function (it) {
        return state.tlKind === 'all' || it.kind === state.tlKind;
      });
      if (!rows.length) return '';
      totalShown += rows.length;
      daysShown++;
      return '<section class="tl-day"><h3><b>' + esc(k.replace('-', '.')) + '</b>' +
        '<span>' + rows.length + ` ${ui('条')}</span></h3>` + rows.map(tlRow).join('') + '</section>';
    }).join('') || `<div class="empty">${ui('这个筛选下还没有内容。')}</div>`;
    var c = document.getElementById('tlCount');
    if (c) c.textContent = `${ui('共')} ` + totalShown + ` ${ui('条 ·')} ` + daysShown + ` ${ui('天')}`;
  }
  app.innerHTML =
    '<section class="hero hero-sm">' +
      '<div class="hero-copy">' +
        '<div class="kicker">ONE CONTINUOUS THREAD</div>' +
        `<h1>${ui('时间线')}<span class="thin">${tr('，',' · ',' · ')}</span><span class="accent">` + days.length + `</span> ${ui('天')}</h1>` +
        tr(
          '<p class="lead">日记、动态、摘录和问答按时间排在一起。' +
        '想找哪一天说过什么，顺着往下翻就行。</p>',
           '<p class="lead">日記、投稿、抜粋、質問と回答を時系列でたどれます。</p>' ,
           '<p class="lead">Browse diary entries, posts, excerpts and Q&amp;A in chronological order.</p>' ) +
      '</div>' +
    '</section>' +
    '<div class="filters" id="tlKinds">' + kinds.map(function (x) {
      return '<button class="chip' + (state.tlKind === x[0] ? ' on' : '') + '" data-k="' + x[0] + '">' +
        x[1] + '</button>';
    }).join('') + '</div>' +
    '<div class="tl-count" id="tlCount"></div>' +
    '<div class="tl-days" id="tlDays"></div>';
  document.getElementById('tlKinds').addEventListener('click', function (e) {
    var b = e.target.closest('.chip');
    if (!b) return;
    state.tlKind = b.getAttribute('data-k');
    document.querySelectorAll('#tlKinds .chip').forEach(function (c) {
      c.classList.toggle('on', c.getAttribute('data-k') === state.tlKind);
    });
    paint();
  });
  paint();
  setFoot();
}

export { renderTimeline };
