import { weekday, ui, tr } from '../core/i18n.js';
import { D, cachedSession, loadSession, lookupRecords, quotesReady } from '../core/data.js';
import { onPageLeave, setFoot, topPad } from '../core/view.js';
import { esc, mark, sess, slotBadge, tcolor, tname } from '../core/format.js';

const state = { q: '', hideEmpty: false };

/* ---------- 逐字稿区块：由存档页就地渲染进 #transcriptBox ---------- */
// 换场次是异步的：分片还没到时可能已经点到另一场，用令牌只让最后一次的回调落地
var trSeq = 0;
function invalidateTranscript() { trSeq++; }

function paintTranscript(sid, jumpT, initialQ) {
  if (sid == null || !D.sessions[sid]) return;
  var my = ++trSeq;
  onPageLeave(invalidateTranscript);
  // 换场次时清掉上一场的检索词与筛选，别把旧状态带过来
  state.q = initialQ || '';
  state.hideEmpty = false;
  var cur = sess(sid);
  var startH = parseInt(cur.start.split(':')[0], 10);

  // 本场高频词要等逐字稿分片到位才算得出来：先占位，加载完再填（见 paintHotWords）
  var kwNav = '<div class="kw-slot"></div>';

  // 跨零点场次：把 00:xx 视为 24:xx，保证时间比较正确。
  // 秒要算进去——只比到分钟的话，00:49:43 会落到 00:49:00 那条，前后差出十几行。
  function absMin(hms) {
    var p = hms.split(':');
    var m = parseInt(p[0], 10) * 60 + parseInt(p[1], 10) + (parseInt(p[2], 10) || 0) / 60;
    if (startH >= 12 && m < 12 * 60) m += 1440;
    return m;
  }

  // 摘录里记的时间，常常落在「那句话被识别切断的前半句」上：比如 01:09:00 只有
  // 「初めてビリビリと歴史。」，真正那句要到 13 秒后的下一行才有。只按时间落位，
  // 人看到的就是一句对不上的话，会以为跳错了。所以带 ?t= 时先按时间定个大概位置，
  // 再在这一小段里找正文最贴近摘录的那一行。
  function quoteAt(t) {
    // 摘录可能还没载入（首屏不再带全量）：这时只按时间落位，不阻塞跳转
    if (!quotesReady()) return null;
    for (var i = 0; i < D.quotes.length; i++) {
      if (D.quotes[i].s === sid && D.quotes[i].t === t) return D.quotes[i];
    }
    return null;
  }
  function normJP(s) {
    return s.replace(/[^\w\u3040-\u30ff\u4e00-\u9fff]/g, '');
  }
  function grams(s) {
    var g = {}, i;
    for (i = 0; i < s.length - 1; i++) g[s.slice(i, i + 2)] = 1;
    return g;
  }
  function dice(a, b) {
    var ka = Object.keys(a), kb = Object.keys(b), hit = 0, i;
    for (i = 0; i < ka.length; i++) if (b[ka[i]]) hit++;
    return (ka.length && kb.length) ? 2 * hit / (ka.length + kb.length) : 0;
  }
  // 取摘录正文的第一句（跳过开头的观众提问）当比对键
  function quoteKey(q) {
    if (!q) return '';
    var lines = q.jp.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i].replace(/^[\s—]+/, '').trim();
      if (!l || l.charAt(0) === '「') continue;
      var k = normJP(l);
      if (k.length >= 8) return k.slice(0, 40);
    }
    return '';
  }

  function jump(t, flash) {
    var rows = document.querySelectorAll('#trlist .tr');
    var want = absMin(t), start = -1;
    for (var i = 0; i < rows.length; i++) {
      if (absMin(rows[i].getAttribute('data-t')) >= want) { start = i; break; }
    }
    if (start < 0) return;

    var idx = start;
    var key = quoteKey(quoteAt(t));
    if (key) {
      var qg = grams(key);
      var rowGrams = function (i) { return grams(normJP(rows[i].querySelector('.jp').textContent)); };
      var base = dice(qg, rowGrams(start)), best = 0, scored = [];
      // 窗口卡在前后各 60 行（约一分钟），防止被同一段话说两遍的别处带走
      var from = Math.max(0, start - 60), to = Math.min(rows.length, start + 61);
      for (var j = from; j < to; j++) {
        var sc = dice(qg, rowGrams(j));
        scored.push([sc, j]);
        if (sc > best) best = sc;
      }
      // 阈值兜底：没明显更贴近就仍按时间落位；够像时取最早的命中行
      // （一句话常被切成好几条，落在第一条才像「从这里开始」）
      if (best >= 0.45 && best - base >= 0.12) {
        for (var k = 0; k < scored.length; k++) {
          if (scored[k][0] >= best * 0.85) { idx = scored[k][1]; break; }
        }
      }
    }

    var target = rows[idx];
    // 深链常常要跨几万像素，平滑滚动太久还会被后续布局打断，这里直接落位
    var y = target.getBoundingClientRect().top + window.pageYOffset - topPad();
    window.scrollTo({ top: Math.max(0, y), behavior: 'auto' });
    if (flash) {
      target.classList.add('hit');
      setTimeout(function () { target.classList.remove('hit'); }, 3000);
    }
  }

  var hm = cur.start.split(':');
  var baseMin = parseInt(hm[0], 10) * 60 + parseInt(hm[1], 10);
  var ribbon = cur.ribbon.map(function (t, i) {
    var c = t < 0 ? '#241f1b' : tcolor(t);
    var abs = (baseMin + i) % 1440;
    var clock = String(Math.floor(abs / 60)).padStart(2, '0') + ':' + String(abs % 60).padStart(2, '0');
    return '<i style="background:' + c + '" data-t="' + clock + ':00" role="button" tabindex="0" title="' + clock +
      ' · ' + (t < 0 ? ui('无记录') : esc(tname(t))) + `" aria-label="${ui('跳到')} ` + clock +
      ' · ' + (t < 0 ? ui('无记录') : esc(tname(t))) + '"></i>';
  }).join('');

  var legendSet = {};
  cur.ribbon.forEach(function (t) { if (t >= 0) legendSet[t] = 1; });
  var legend = Object.keys(legendSet).map(function (k) {
    var i = parseInt(k, 10);
    return '<span><i style="background:' + tcolor(i) + '"></i>' + esc(tname(i)) + '</span>';
  }).join('');

  var toc = cur.segs.map(function (g) {
    return '<button data-jump="' + esc(g.time.split('-')[0]) + '"><i style="background:' + tcolor(g.topic) +
      '"></i>' + esc(tname(g.topic)) + '<em>' + esc(g.time) + '</em></button>';
  }).join('');

  var topT = Object.keys(cur.topics)
    .sort(function (a, b) { return cur.topics[b] - cur.topics[a]; })
    .slice(0, 4).map(function (k) {
    var i = parseInt(k, 10);
    return '<span><b style="color:' + tcolor(i) + '">' + esc(tname(i)) + '</b> ' + cur.topics[k] + '</span>';
  }).join('');

  var qn = cur.qn || 0;   // 构建期算好的摘录条数，不用拉 quotes.json

  document.getElementById('transcriptBox').innerHTML =
    '<section class="arch-single">' +
      `<button class="cal-backtop" type="button" data-backtop="1">${ui('↑ 回到日历')}</button>` +
      '<div class="shead">' +
        '<h2>' + esc(cur.date.replace('-', '.')) + ' <small>' + esc(weekday(cur.week)) + '</small>' + slotBadge(cur.start) + '</h2>' +
        '<div class="meta"><span><b>' + esc(cur.start) + ' – ' + esc(cur.end) + '</b></span>' +
          '<span><b>' + cur.count + `</b> ${ui('条记录')}</span><span>${ui('约')} <b>` + cur.dur + `</b> ${ui('分钟')}</span>` +
          (qn ? '<span><b>' + qn + `</b> ${ui('段摘录')}</span>` : '') +
          '<span>' + topT + '</span></div>' +
      '</div>' +
      tr(
          '<div class="arch-note">以下是<b>机器识别 + 机器翻译</b>的记录；11 月 16 日起的场次已逐条人工校对，更早场次未经校对。' +
        '只作检索用——引用前请回原直播核对。</div>',
          `<div class="arch-note">自動文字起こし・機械翻訳です。11月16日以降の配信は校正済みです。引用の際は元の配信をご確認ください。</div>`,
          `<div class="arch-note">Automated transcription and translation. Streams from November 16 onward were reviewed line by line. Check the original before quoting.</div>`) +
      '<div class="ribbon-wrap"><div class="ribbon" id="ribbon">' + ribbon + '</div>' +
        '<div class="ribbon-legend">' + legend + '</div></div>' +
      (toc ? '<div class="toc">' + toc + '</div>' : '') +
      kwNav +
      '<div class="tools">' +
        `<label class="search"><span class="ico">⌕</span><input id="q" placeholder="${ui('搜索这一场，或直接全库检索…')}" autocomplete="off"></label>` +
        `<label class="toggle"><input type="checkbox" id="hideEmpty">${ui('只看译文')}</label>` +
      '</div>' +
      '<div class="count" id="count"></div>' +
      '<div class="trlist" id="trlist"></div>' +
    '</section>';

  var box = document.getElementById('transcriptBox');
  var input = document.getElementById('q');
  // 全站搜索的「查看全部逐字稿」会带上 ?q=；state.q 已在函数开头设好
  if (initialQ) input.value = initialQ;
  input.addEventListener('input', function () {
    state.q = input.value.trim();
    renderList(sid, my);
  });
  document.getElementById('hideEmpty').addEventListener('change', function (e) {
    state.hideEmpty = e.target.checked;
    renderList(sid, my);
  });
  // 本场高频词由 paintHotWords 在分片到位后渲染，点击处理也绑在那里
  box.querySelector('[data-backtop]').addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  var tocEl = box.querySelector('.toc');
  if (tocEl) tocEl.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) jump(b.getAttribute('data-jump'));
  });

  // ribbon 里的小色块可点：跳到对应分钟
  box.querySelectorAll('.ribbon i[data-t]').forEach(function (i) {
    i.addEventListener('click', function () { jump(i.getAttribute('data-t')); });
    i.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(i.getAttribute('data-t')); }
    });
  });

  // 逐字稿与高频词都依赖分片：骨架先上，数据到了再填
  loadSession(sid).then(function (rows) {
    if (my !== trSeq) return;   // 已经切到别的场次，这次结果作废
    paintHotWords(box.querySelector('.kw-slot'), rows, jump);
    renderList(sid, my);
    if (jumpT) {
      // route() 末尾还会把页面滚到顶上，所以等它执行完（下一帧）再落位
      requestAnimationFrame(function () { jump(jumpT, true); });
      // 直接从外部链接打开时，浏览器可能在 load 之后再校正一次滚动位置，这里补一次
      window.addEventListener('load', function () {
        var hit = document.querySelector('#trlist .tr.hit');
        if (!hit) return;
        var y = hit.getBoundingClientRect().top + window.pageYOffset - topPad();
        if (Math.abs(window.pageYOffset - y) > 120) jump(jumpT, false);
      }, { once: true });
    }
  }).catch(function () {
    if (my !== trSeq) return;
    var cnt = document.getElementById('count');
    if (cnt) cnt.textContent = ui('逐字稿加载失败');
    var list = document.getElementById('trlist');
    if (list) list.innerHTML = `<div class="empty">${ui('这一场的逐字稿没能加载，请刷新重试。')}</div>`;
  });
  setFoot();
}

// 本场高频词：只取日文里的汉字词与片假名，按出现次数排。
// 与预设话题不同，这里反映的是「这一场她反复在说什么」。
// 占位块本身变成 .kw-nav，点击跳它第一次出现的那一行。
var HOT_STOP = {};
('こと もの です ます した して する れる ない この その あと から まで でも だけ ' +
 '自分 今日 時間 人 今 思う いう できる くれる ある いる よう とき 本当 ちょっと ' +
 'そう あの これ それ どこ なん まだ また ここ けど いい ください').split(/\s+/)
  .forEach(function (w) { if (w) HOT_STOP[w] = 1; });

function paintHotWords(slot, rows, jump) {
  if (!slot || !rows) return;
  var wordN = {};
  rows.forEach(function (r) {
    var s = r.jp || '';
    (s.match(/[\u4e00-\u9fff]{2,4}/g) || []).forEach(function (w) {
      if (!HOT_STOP[w]) wordN[w] = (wordN[w] || 0) + 1;
    });
    (s.match(/[ァ-ヶー]{3,8}/g) || []).forEach(function (w) {
      if (!HOT_STOP[w]) wordN[w] = (wordN[w] || 0) + 1;
    });
  });
  var hot = Object.keys(wordN).filter(function (w) { return wordN[w] >= 3; })
    .sort(function (a, b) { return wordN[b] - wordN[a]; }).slice(0, 14);
  if (!hot.length) { slot.parentNode && slot.parentNode.removeChild(slot); return; }

  slot.className = 'kw-nav';
  slot.innerHTML = `<span class="kw-label">${ui('本场高频')}</span>` + hot.map(function (w) {
    return '<button class="kw" type="button" data-w="' + esc(w) + '">' + esc(w) +
      '<i>' + wordN[w] + '</i></button>';
  }).join('');
  slot.addEventListener('click', function (e) {
    var b = e.target.closest('.kw');
    if (!b) return;
    var w = b.getAttribute('data-w'), hit = null;
    for (var i = 0; i < rows.length; i++) {
      if ((rows[i].jp || '').indexOf(w) >= 0) { hit = rows[i]; break; }
    }
    if (!hit) return;
    slot.querySelectorAll('.kw').forEach(function (x) { x.classList.toggle('on', x === b); });
    jump(hit.t, true);
  });
}

function rowHTML(r, q, showSession) {
  var s = sess(r.s);
  var prefix = showSession ? esc(s.date.replace('-', '.')) + ' ' : '';
  return '<div class="tr' + (r.zh ? '' : ' nozh') + '" data-t="' + esc(r.t) + '">' +
    '<div class="t">' + prefix + esc(r.t) + '</div>' +
    '<div class="dot" style="background:' + tcolor(r.tp) + '"></div>' +
    '<div><div class="jp">' + mark(r.jp, q) + '</div>' +
    (r.zh ? '<div class="zh">' + mark(r.zh, q) + '</div>' : '') + '</div>' +
  '</div>';
}

// sid 是本场；tok 是 paintTranscript 的竞态令牌（筛选/输入框的回调不传，取当前值）。
// 无检索词只渲染本场分片；有检索词是「全库检索」，那时才需要把全部分片拉齐。
function renderList(sid, tok) {
  var box = document.getElementById('trlist');
  var cnt = document.getElementById('count');
  if (!box || !cnt) return;
  if (tok != null && tok !== trSeq) return;
  var q = state.q;
  var here = cachedSession(sid);

  if (!q) {
    if (!here) {
      cnt.textContent = ui('正在加载…');
      box.innerHTML = `<div class="empty">${ui('正在加载本场逐字稿…')}</div>`;
      return;
    }
    var rows = here.filter(function (r) { return !state.hideEmpty || r.zh; });
    cnt.textContent = rows.length + ` ${ui('条')}` + (state.hideEmpty ? ui('（已隐藏无译文）') : '');
    box.innerHTML = rows.map(function (r) { return rowHTML(r, '', false); }).join('') ||
      `<div class="empty">${ui('没有符合条件的记录。')}</div>`;
    return;
  }

  var result = lookupRecords(q);
  if (!result.rows) {
    cnt.textContent = ui('正在检索逐字稿…');
    box.innerHTML = `<div class="empty">${ui('正在查找相关场次…')}</div>`;
    result.ready.then(function () {
      if (state.q === q && (tok == null || tok === trSeq)) renderList(sid, tok);
    });
    return;
  }

  var ql = q.toLowerCase();
  var hits = [];
  for (var i = result.rows.length - 1; i >= 0; i--) {   // 倒序：新场次先出
    var r = result.rows[i];
    if (state.hideEmpty && !r.zh) continue;
    if (r.jp.toLowerCase().indexOf(ql) >= 0 || (r.zh && r.zh.toLowerCase().indexOf(ql) >= 0)) {
      hits.push(r);
      if (hits.length >= 400) break;
    }
  }
  cnt.textContent = ui('全库检索「') + q + '」：' + hits.length + (hits.length >= 400 ? '+' : '') + ` ${ui('条')}`;
  if (result.incomplete) cnt.textContent += ui('（部分场次未载入）');
  box.innerHTML = hits.map(function (r) { return rowHTML(r, q, true); }).join('') ||
    `<div class="empty">${ui('没有找到包含「')}` + esc(q) + `${ui('」的记录。')}</div>`;
}

export { paintTranscript };
