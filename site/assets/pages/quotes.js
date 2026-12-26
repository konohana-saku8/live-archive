import { ui, tr, monthName } from '../core/i18n.js';
import { app, failPage, onPageLeave, loadingPage, pageTok, setFoot } from '../core/view.js';
import { D, loadQuotes, quotesReady } from '../core/data.js';
import { esc, num, qTags } from '../core/format.js';
import { quoteRefs } from '../features/quote-refs.js';

const state = { tag: '全部', qs: 'all', qShown: 0 };

var QBATCH = 12;   // 摘录每次渲染的条数

// 摘录页只有一个视图：人工挑的段落，全部从 quotes.json 来，
// 筛选、搜索、触底加载走同一条路径。
function renderQuotes(query) {
  state.tag = query.tag || '全部';
  state.qs = 'all';
  var tok = pageTok;
  if (!quotesReady()) {
    loadingPage('TRANSCRIPT EXCERPTS', ui('摘录'), ui('正在载入摘录…'));
    loadQuotes().then(function () {
      if (tok === pageTok) renderQuotes(query);
    }).catch(function () {
      if (tok === pageTok) failPage(ui('摘录没能加载，请刷新重试。'));
    });
    return;
  }

  // 场次编号按开播时间递增，场内时间为 HH:MM:SS。筛选和跳转共用倒序副本。
  const all = D.quotes.slice().sort((a, b) => b.s - a.s || b.t.localeCompare(a.t));
  state.all = all;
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
  const sessions = new Map();
  all.forEach(q=>sessions.set(q.s, (sessions.get(q.s) || 0) + 1));
  const months = new Map();
  const dateCounts = new Map();
  for (const session of D.sessions) {
    if (!sessions.has(session.id)) continue;
    const month = session.date.split('-')[0];
    if (!months.has(month)) months.set(month, []);
    months.get(month).push(session);
    dateCounts.set(session.date, (dateCounts.get(session.date) || 0) + 1);
  }
  function choice(field, value, label, description) {
    return `<button type="button" data-value="${esc(value)}" aria-pressed="${state[field] === value}"
      aria-label="${esc(description)}">${label}</button>`;
  }
  function monthRow([month, list]) {
    return `<div class="excerpt-month"><b>${monthName(month)}</b><div>${list.map(s=>{
      const time = dateCounts.get(s.date) > 1 ? `<small>${esc(s.start)}</small>` : '';
      return choice('qs', String(s.id), esc(s.date.slice(-2)) + time,
        `${s.date} ${s.start}，${sessions.get(s.id)} ${ui('段')}`);
    }).join('')}</div></div>`;
  }
  app.innerHTML = `
    <section class="excerpt-index">
      <h1>${ui('直播摘录')}</h1>
      <p>${tr(`从 ${num(D.meta.total)} 条逐字稿中选出 · 中日对照`,`全 ${num(D.meta.total)} 行からの抜粋 · 日中対訳`,`Selected from ${num(D.meta.total)} transcript lines · Japanese and Chinese`)}</p>
    </section>
    <div class="excerpt-filters">
      <section data-field="tag" aria-label="${ui('按话题筛选')}">
        <header><h2>${ui('话题索引')}</h2>${choice('tag','全部',ui('全部'),ui('全部话题'))}</header>
        <div class="excerpt-topics">${tags.slice(1).map(t=>
          choice('tag', t, esc(t)+'<small>'+counts[t]+'</small>', t+'，'+counts[t]+` ${ui('段')}`)
        ).join('')}</div>
      </section>
      <section data-field="qs" aria-label="${ui('按场次筛选')}">
        <header><h2>${ui('直播场次')}</h2>${choice('qs','all',ui('全部'),ui('全部场次'))}</header>
        ${Array.from(months, monthRow).join('')}
      </section>
    </div>
    <div class="excerpt-count" role="status"></div>
    <div class="qlist" id="qlist"></div>
    <div class="qmore" id="qmore"></div>`;
  app.querySelector('.excerpt-filters').addEventListener('click', event=>{
    const button = event.target.closest('button');
    if (!button) return;
    const group = button.closest('[data-field]');
    const field = group.dataset.field;
    if (button.dataset.value === state[field]) return;
    group.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
    button.setAttribute('aria-pressed','true');
    state[field] = button.dataset.value;
    renderQuoteList();
  });
  renderQuoteList(focusQ ? Math.max(QBATCH, all.indexOf(focusQ) + 1) : QBATCH);
  const observer = new IntersectionObserver(entries=>{
    if (entries.some(entry=>entry.isIntersecting) && tok === pageTok) appendQuotes(QBATCH);
  }, { rootMargin: '0px 0px 600px' });
  observer.observe(document.getElementById('qmore'));
  onPageLeave(()=>observer.disconnect());
  if (focusQ) {
    requestAnimationFrame(function () {
      var el = document.getElementById(focusId);
      if (el) { el.classList.add('hit'); el.scrollIntoView({ block: 'start', behavior: 'instant' }); }
    });
  }
  setFoot();
}

function refBlock(q) {
  return quoteRefs(q).map(function (r) {
    var dm = r.kind === 'dm';
    return '<div class="qsc' + (dm ? ' qdm' : '') + '">' +
      '<b><span class="qk">' + (dm ? ui('弹幕') : 'SC') + '</span>' + esc(r.name) + '</b>' +
      '<p>' + esc(r.text) + '</p>' +
    '</div>';
  }).join('');
}

function quoteCard(q) {
  // 一条摘录 = 讲同一件事的一组逐字稿条目，正文直接引用逐字稿，
  // 和档案页共用同一份数据。SC / 弹幕作为被引用评论放在块头，校勘说明放块尾。
  var sc = refBlock(q);
  var lines = q.lines || [{ t: q.t, jp: q.jp || '', zh: q.zh || '' }];
  var back = '#/archive/' + q.s + '?t=' + encodeURIComponent(q.t);
  var posts = lines.map(function (l) {
    var href = '#/archive/' + q.s + '?t=' + encodeURIComponent(l.t || q.t);
    return '<div class="qpost">' +
      '<a class="qt" href="' + href + `" title="${ui('在原稿中定位')}">` + esc(l.t) + '</a>' +
      '<div class="qpc">' +
        '<p class="jp" lang="ja">' + esc(l.jp) + '</p>' +
        (l.zh ? '<p class="zh">' + esc(l.zh) + '</p>' : '') +
      '</div>' +
    '</div>';
  }).join('');
  // 标题行：话题标签 + 简短概括；日期放右端。每句自带时间戳，左侧不再重复一个。
  var head = '<div class="qhead">' +
    qTags(q).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') +
    '<h3 class="qtitle">' + esc(q.title || q.tag) + '</h3>' +
    '<a class="qdate" href="' + back + '">' + esc(q.date.replace('-', '.')) + '</a>' +
    '<div class="qacts">' +
      '<button class="copy" data-id="' + q.id + `">${ui('复制')}</button>` +
      '<button class="mkcard" data-card="' + q.id + `" title="${ui('生成图片卡片')}">${ui('卡片')}</button>` +
    '</div>' +
  '</div>';
  return '<article class="quote" id="' + q.id + '">' +
    head +
    '<div class="qbody">' +
      sc +
      '<div class="qthread">' + posts + '</div>' +
      (q.note ? '<p class="note">' + esc(q.note) + '</p>' : '') +
    '</div>' +
  '</article>';
}

// 筛选时重建结果，触底时只追加下一批，保留已有节点和文字选区。
function renderQuoteList(limit = QBATCH) {
  state.qList = state.all.filter(q=>
    (state.tag === '全部' || qTags(q).includes(state.tag)) &&
    (state.qs === 'all' || String(q.s) === state.qs));
  state.qShown = 0;
  const session = state.qs === 'all' ? null : D.sessions[Number(state.qs)];
  app.querySelector('.excerpt-count').textContent = [
    state.tag !== '全部' && state.tag, session && session.date.replace('-', '.') + ' ' + session.start,
    `${ui('共')} ${state.qList.length} ${ui('段')}`
  ].filter(Boolean).join('　·　');
  const box = document.getElementById('qlist');
  box.replaceChildren();
  if (!state.qList.length) {
    box.innerHTML = `<div class="empty">${ui('这个筛选组合下还没有内容。')}</div>`;
    document.getElementById('qmore').replaceChildren();
    return;
  }
  appendQuotes(limit);
}

function appendQuotes(limit) {
  const list = state.qList;
  if (state.qShown >= list.length) return;
  const batch = list.slice(state.qShown, state.qShown + limit);
  document.getElementById('qlist').insertAdjacentHTML('beforeend', batch.map(quoteCard).join(''));
  state.qShown += batch.length;
  const hint = state.qShown < list.length
    ? `${ui('已显示')} ${state.qShown} / ${list.length} ${ui('段 · 继续下滑自动加载')}`
    : `${ui('已全部显示 · 共')} ${list.length} ${ui('段')}`;
  document.getElementById('qmore').innerHTML = `<span class="mhint">${hint}</span>`;
}

export { renderQuotes };
