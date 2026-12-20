import { app, failPage, onPageLeave, loadingPage, pageTok, setFoot } from '../core/view.js';
import { D, loadQuotes, quotesReady } from '../core/data.js';
import { esc, num, qTags, slotBadge, tagStyle } from '../core/format.js';
import { quoteRef, quoteRefs } from '../features/quote-refs.js';

const state = { tag: '全部', qs: 'all', qShown: 0 };

var QBATCH = 12;   // 摘录每次渲染的条数

// 摘录页只有一个视图：人工挑的段落，全部从 quotes.json 来，
// 筛选、搜索、触底加载走同一条路径。
function renderQuotes(query) {
  state.tag = query.tag || '全部';
  state.qs = 'all';
  var tok = pageTok;
  if (!quotesReady()) {
    loadingPage('TRANSCRIPT EXCERPTS', '摘录', '正在载入摘录…');
    loadQuotes().then(function () {
      if (tok === pageTok) renderQuotes(query);
    }).catch(function () {
      if (tok === pageTok) failPage('摘录没能加载，请刷新重试。');
    });
    return;
  }

  window.addEventListener('scroll', showMoreOnScroll, { passive: true });
  onPageLeave(() => window.removeEventListener('scroll', showMoreOnScroll));
  var all = D.quotes;
  var focusId = query.focus || '';
  var focusQ = focusId ? all.filter(function (x) { return x.id === focusId; })[0] : null;
  if (focusQ) { state.tag = '全部'; state.qs = 'all'; }

  var tags = ['全部'];
  var counts = {};
  all.forEach(function (q) {
    qTags(q).forEach(function (t) {
      if (tags.indexOf(t) < 0) tags.push(t);
      counts[t] = (counts[t] || 0) + 1;
    });
  });
  tags = ['全部'].concat(tags.slice(1).sort(function (a, b) {
    return (counts[b] - counts[a]) || a.localeCompare(b, 'zh');
  }));
  var chips = tags.map(function (t) {
    var n = t === '全部' ? all.length : counts[t];
    return '<button class="chip' + (t === state.tag ? ' on' : '') + '" data-tag="' + esc(t) + '"' +
      (t === '全部' ? '' : tagStyle(t)) + '>' +
      esc(t) + '<span class="n">' + n + '</span></button>';
  }).join('');

  var sess = D.sessions.filter(function (s) {
    return all.some(function (q) { return q.s === s.id; });
  }).reverse();
  var schips = '<button class="chip' + (state.qs === 'all' ? ' on' : '') + '" data-s="all">全部<span class="n">' + all.length + '</span></button>' +
    sess.map(function (s) {
      var n = all.filter(function (q) { return q.s === s.id; }).length;
      return '<button class="chip' + (state.qs === String(s.id) ? ' on' : '') + '" data-s="' + esc(s.id) + '">' +
        esc(s.date.replace('-', '.')) + slotBadge(s.start) + '<span class="n">' + n + '</span></button>';
    }).join('');
  var extra = '<div class="filters" id="sfilters"><span class="flabel">场次</span>' + schips + '</div>';

  app.innerHTML =
    '<section class="hero hero-sm">' +
      '<div class="hero-copy">' +
        '<div class="kicker">TRANSCRIPT EXCERPTS</div>' +
        '<h1>摘录<span class="thin">，</span><span class="accent">' + all.length + '</span> 段</h1>' +
        '<p class="lead">从 ' + num(D.meta.total) + ' 条逐字稿里整理出的 ' + all.length +
          ' 段，中日对照，按话题分类。</p>' +
      '</div>' +
    '</section>' +
    '<div class="filters" id="filters">' + chips + '</div>' + extra +
    '<div class="qlist" id="qlist"></div>' +
    '<div class="qmore" id="qmore"><div id="qSentinel" class="qsentinel"></div></div>';
  document.getElementById('filters').addEventListener('click', function (e) {
    var b = e.target.closest('.chip');
    if (!b) return;
    state.tag = b.getAttribute('data-tag');
    document.querySelectorAll('#filters .chip').forEach(function (c) {
      c.classList.toggle('on', c.getAttribute('data-tag') === state.tag);
    });
    renderQuoteList(true);
  });
  var sfilters = document.getElementById('sfilters');
  if (sfilters) sfilters.addEventListener('click', function (e) {
    var b = e.target.closest('.chip');
    if (!b) return;
    state.qs = b.getAttribute('data-s');
    document.querySelectorAll('#sfilters .chip').forEach(function (c) { c.classList.toggle('on', c === b); });
    renderQuoteList(true);
  });
  renderQuoteList(true);
  if (focusQ) {
    state.qShown = Math.max(QBATCH, all.indexOf(focusQ) + 1);
    renderQuoteList(false);
    requestAnimationFrame(function () {
      var el = document.getElementById(focusId);
      if (el) { el.classList.add('hit'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    });
  }
  setFoot();
}

function refBlock(q) {
  return quoteRefs(q).map(function (r) {
    var dm = r.kind === 'dm';
    var price = r.price ? '<span class="qprice">¥' + r.price + '</span>' : '';
    return '<div class="qsc' + (dm ? ' qdm' : '') + '">' +
      '<b>' + esc(r.name || '观众') + price +
        (dm ? '<span class="qk">弹幕</span>' : '') + '</b>' +
      '<p>' + esc(r.text) + '</p>' +
    '</div>';
  }).join('');
}

function quoteCard(q) {
  // 一条摘录 = 讲同一件事的一组逐字稿条目，正文直接引用逐字稿，
  // 和档案页共用同一份数据。SC / 弹幕作为被引用评论放在块头，校勘说明放块尾。
  var ref = quoteRef(q);
  var sc = refBlock(q);
  var lines = q.lines || [{ t: q.t, jp: q.jp || '', zh: q.zh || '' }];
  var back = '#/archive/' + q.s + '?t=' + encodeURIComponent(q.t);
  var posts = lines.map(function (l) {
    var href = '#/archive/' + q.s + '?t=' + encodeURIComponent(l.t || q.t);
    return '<div class="qpost">' +
      '<a class="qt" href="' + href + '" title="在原稿中定位">' + esc(l.t) + '</a>' +
      '<div class="qpc">' +
        '<p class="jp">' + esc(l.jp) + '</p>' +
        (l.zh ? '<p class="zh">' + esc(l.zh) + '</p>' : '') +
      '</div>' +
    '</div>';
  }).join('');
  // 标题行：圆角标签 + 简短概括；日期放右端。每句自带时间戳，左侧不再重复一个。
  var head = '<div class="qhead">' +
    qTags(q).map(function (t) { return '<span class="tag"' + tagStyle(t) + '>' + esc(t) + '</span>'; }).join('') +
    '<h3 class="qtitle">' + esc(q.title || q.tag) + '</h3>' +
    '<a class="qdate" href="' + back + '">' + esc(q.date.replace('-', '.')) + '</a>' +
    '<div class="qacts">' +
      '<button class="copy" data-id="' + q.id + '">复制</button>' +
      '<button class="mkcard" data-card="' + q.id + '" title="生成图片卡片">卡片</button>' +
    '</div>' +
  '</div>';
  return '<article class="quote" id="' + q.id + '">' +
    head +
    '<div class="qbody">' +
      sc +
      '<div class="qthread' + (ref ? ' on' : '') + '">' + posts + '</div>' +
      (q.note ? '<p class="note">' + esc(q.note) + '</p>' : '') +
    '</div>' +
  '</article>';
}

// 触底自动加载：不用按钮，滚动到接近底部就再铺一批。
function showMoreOnScroll() {
  var list = state.qList || [];
  if (state.qShown >= list.length) return;
  var doc = document.documentElement;
  var bottom = (window.scrollY || doc.scrollTop || 0) + window.innerHeight;
  var height = Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0);
  if (bottom >= height - 400) {
    state.qShown += QBATCH;
    renderQuoteList(false);
  }
}

// reset=true 时回到第一批：切换筛选后从顶部重新铺，避免停在一个空的批次上
function renderQuoteList(reset) {
  if (reset) state.qShown = QBATCH;
  var all = D.quotes;
  var list = all.filter(function (q) {
    if (state.tag !== '全部' && qTags(q).indexOf(state.tag) < 0) return false;
    if (state.qs !== 'all' && String(q.s) !== state.qs) return false;
    return true;
  });
  state.qList = list;
  var shown = list.slice(0, state.qShown);
  var box = document.getElementById('qlist');
  var more = document.getElementById('qmore');
  if (!box || !more) return;
  box.innerHTML = shown.map(quoteCard).join('') ||
    '<div class="empty">这个筛选组合下还没有内容。</div>';
  more.innerHTML = '<span class="mhint">' +
    (list.length > state.qShown
      ? '已显示 ' + shown.length + ' / ' + list.length + ' 段 · 继续下滑自动加载'
      : '已全部显示 · 共 ' + list.length + ' 段') + '</span>' +
    '<div id="qSentinel" class="qsentinel"></div>';

}

export { renderQuotes };
