import { weekday, ui, tr } from '../core/i18n.js';
import { esc } from '../core/format.js';
import { D, loadDiaryBody } from '../core/data.js';
import { app, bindPager, failPage, loadingPage, pageTok, pagerHTML, setFoot } from '../core/view.js';
import { diaryHref, diaryInfo } from '../features/diary-card.js';

const state = { dpage: 1 };

var DPAGE = 4;     // 日记每页篇数

// 日记正文里的观众名只做轻排版：先转义整段，再把名单里的名字包成 .dname。
// SC 与弹幕分别用 .dname-sc / .dname-dm；旧日记没有分类，继续用中性 .dname。
function diaryText(text, d) {
  var s = esc(text);
  var byName = {};
  ((d && d.names) || []).forEach(function (n) { if (n) byName[n] = ['', '']; });
  ((d && d.scNames) || []).forEach(function (n) { if (n) byName[n] = [' dname-sc', 'SC']; });
  ((d && d.dmNames) || []).forEach(function (n) { if (n) byName[n] = [' dname-dm', ui('弹幕')]; });
  var names = Object.keys(byName);
  if (!names.length) return s;
  var used = [], spans = [];
  names.sort(function (a, b) { return b.length - a.length; }).forEach(function (name) {
    var needle = esc(name), mark = byName[name];
    if (!needle) return;
    var from = 0, idx;
    while ((idx = s.indexOf(needle, from)) !== -1) {
      var end = idx + needle.length;
      var overlap = used.some(function (r) { return idx < r[1] && end > r[0]; });
      if (!overlap) {
        spans.push([idx, end, needle, mark[0], mark[1]]);
        used.push([idx, end]);
      }
      from = idx + needle.length;
    }
  });
  spans.sort(function (a, b) { return a[0] - b[0]; });
  var out = '', pos = 0;
  spans.forEach(function (sp) {
    var title = sp[4] ? ' title="' + sp[4] + '"' : '';
    out += s.slice(pos, sp[0]) + '<span class="dname' + sp[3] + '"' + title + '>' + sp[2] + '</span>';
    pos = sp[1];
  });
  return out + s.slice(pos);
}

function renderDiary(key) {
  var list = D.diary || [];
  var one = key ? list.filter(function (d) { return d.key === key; })[0] : null;
  // 键对不上（旧链接、手改过的地址）就退回列表，别给一个空页面
  if (key && !one) { location.replace('#/diary'); return; }
  if (one) {
    // 正文在 diary/<key>.json：先上占位，取到再画详情
    if (!one.body) {
      var tok = pageTok;
      loadingPage('STREAM DIARY', ui('正在打开这一篇…'), ui('正文正在载入…'));
      loadDiaryBody(one).then(function () {
        if (tok === pageTok) renderDiaryPage(one);
      }).catch(function () {
        if (tok === pageTok) failPage(ui('这篇日记的正文没能加载，请刷新重试。'));
      });
      return;
    }
    renderDiaryPage(one); return;
  }

  var pages = Math.max(1, Math.ceil(list.length / DPAGE));
  if (state.dpage < 1 || state.dpage > pages) state.dpage = 1;
  var from = (state.dpage - 1) * DPAGE;
  var cur = list.slice(from, from + DPAGE);

  var html = cur.map(diaryEntry).join('');
  var btns = pagerHTML(state.dpage, pages, list.length, ui('篇'));

  app.innerHTML =
    '<section class="hero hero-sm">' +
      '<div class="hero-copy">' +
        '<div class="kicker">STREAM DIARY</div>' +
        tr(
          '<h1>今日<span class="thin">，</span>播了<span class="accent">什么</span></h1>' +
        '<p class="lead">按场次记录当晚的话题、观众来信与随口讲到的冷知识。共 ' +
        list.length + ' 篇。</p>',
          `<h1>今日の<span class="accent">配信</span></h1><p class="lead">配信の話題、視聴者からの便り、ちょっとした豆知識。全 ${list.length} 件。</p>`,
          `<h1>Stream <span class="accent">diary</span></h1><p class="lead">${list.length} entries covering the conversations, viewer messages and trivia from each stream.</p>`) +
      '</div>' +
    '</section>' +
    '<div class="dlist" id="dlist">' + (html || `<div class="empty">${ui('还没有日记。')}</div>`) + '</div>' +
    btns;

  bindPager(function (n) { state.dpage = n; renderDiary(); }, 'dlist');

  setFoot();
}

// 列表里的一条：日期 / 场次信息 / 标题 / 摘要，点整块进全文
function diaryEntry(d) {
  var sum = d.summary || '';
  return '<a class="dentry dmini" href="' + diaryHref(d) + '">' +
    '<div class="dhead">' +
      '<div class="ddate">' + esc(d.dateLong) + ' <em>' + esc(weekday(d.week)) + '</em></div>' +
      '<div class="dinfo">' + diaryInfo(d) + '</div>' +
    '</div>' +
    '<h3 class="dtitle">' + esc(d.title) + '</h3>' +
    (d.tagline ? '<div class="dtag">' + esc(d.tagline) + '</div>' : '') +
    '<p class="dsum">' + esc(sum) + '</p>' +
    `<div class="dlinks"><span class="dmore">${ui('读全文 →')}</span>` +
      '<span class="dcount">' + (d.n || 0) + ` ${ui('段')}</span></div>` +
  '</a>';
}

// 在纯文本上定位词条和引用锚点，再分别转义，避免观众名匹配到 HTML 属性。
// [HH:MM:SS] 在直播日记指向逐字稿，在纯动态日记指向原帖。同一时间同号。
function diaryBody(d) {
  const headings = d.headings || {};
  const heading = i => headings[i] ? '<h2>' + esc(headings[i]) + '</h2>' : '';
  if (d.s != null && d.key < '2026-12-26') return d.body.map((p,i) => heading(i) + '<p>' + diaryText(p,d) + '</p>').join('');
  const notes = d.glossary || [];
  const used = new Set();
  const refNo = {};
  let refCount = 0;
  d.body.forEach(p => {
    for (const m of p.matchAll(/\[(\d{2}:\d{2}:\d{2})\]/g)) {
      if (!refNo[m[1]]) refNo[m[1]] = ++refCount;
    }
  });
  return d.body.map((p, index) => {
    const parts = [];
    for (const m of p.matchAll(/\[(\d{2}:\d{2}:\d{2})\]/g)) {
      parts.push({start:m.index, end:m.index+m[0].length, time:m[1]});
    }
    notes.forEach(({term},i) => {
      if (used.has(i)) return;
      const start = p.indexOf(term);
      if (start >= 0) parts.push({start, end:start+term.length, i});
    });
    parts.sort((a,b) => a.start-b.start || b.end-a.end);
    let pos = 0, html = '', cards = '';
    for (const {start,end,time,i} of parts) {
      if (start < pos) continue;
      html += diaryText(p.slice(pos,start),d);
      if (time && d.s == null) {
        const post = d.dyn.find(x => x.refTime === time);
        const label = ui('查看原帖 ↗') + ' ' + time;
        html += `<a class="diary-ref" title="${label}" aria-label="${label}" href="${esc(post.url)}" target="_blank" rel="noopener noreferrer">${refNo[time]}</a>`;
      } else if (time) {
        const label = tr('查看逐字稿','文字起こしを見る','Open transcript');
        html += `<a class="diary-ref" title="${label} ${time}" aria-label="${label} ${time}" href="#/archive/${d.s}?t=${encodeURIComponent(time)}">${refNo[time]}</a>`;
      } else {
        used.add(i);
        const {term,text,source,url} = notes[i];
        const id = 'diary-note-' + i;
        html += `<button type="button" class="diary-term" aria-expanded="false" aria-controls="${id}">${esc(term)}</button>`;
        cards += `<aside class="diary-note" id="${id}" hidden><strong>${esc(term)}</strong>
          <div>${esc(text)}</div><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(source)} ↗</a></aside>`;
      }
      pos = end;
    }
    return heading(index) + '<p>' + html + diaryText(p.slice(pos),d) + '</p>' + cards;
  }).join('');
}

function xPost(post, label) {
  if (!post) return '';
  return `<section class="dyn-inline diary-x">
    <div class="di-head">
      <b>${label}</b><span>X · @hinomedayo · ${esc(post.time)}</span>
      <a class="dyn-src" href="${esc(post.url)}" target="_blank" rel="noopener noreferrer">${ui('查看原帖 ↗')}</a>
    </div>
    <div class="dyn-body">
      <p class="jp" lang="ja">${esc(post.jp)}</p>
      <p class="zh" lang="zh-CN">${esc(post.zh)}</p>
    </div>
  </section>`;
}

// 详情页：全文 + 场次信息 + 上下篇，正文按段落排
function renderDiaryPage(d) {
  var i = D.diary.indexOf(d);
  var newer = i > 0 ? D.diary[i - 1] : null;
  var older = i < D.diary.length - 1 ? D.diary[i + 1] : null;

  var body = diaryBody(d);
  const youtube = d.youtube;
  const replay = youtube
    ? ` · <a href="https://www.youtube.com/watch?v=${esc(youtube.videoId)}" target="_blank" rel="noopener noreferrer">${tr('YouTube 回放','YouTube アーカイブ','YouTube replay')} ↗</a>`
    : '';
  // 直播预告在正文前。纯动态日记先读正文，再看逐条原帖。
  const postsOnly = d.s == null;
  var dyns = d.dyn || [];
  const dynCaption = postsOnly ? 'Bilibili' : dyns.length + ' ' + ui('条 · 开播前后在 B 站发的');
  var dynBlock = dyns.length
    ? '<section class="dyn-inline">' +
        `<div class="di-head"><b>${ui('动态')}</b><span>${dynCaption}</span></div>` +
        dyns.map(function (x) {
          return '<article class="dyn-card">' +
            '<div class="dyn-side"><b>' + esc(x.time || '') + '</b><span>B 站</span></div>' +
            '<div class="dyn-body">' +
              '<p class="jp">' + esc(x.jp || '') + '</p>' +
              (x.zh ? '<p class="zh">' + esc(x.zh) + '</p>' : '') +
              ((x.pics && x.pics.length)
                ? '<div class="dyn-pics">' + x.pics.map(function (u) {
                    return '<img src="' + esc(u) + `" referrerpolicy="no-referrer" loading="lazy" alt="${ui('动态图片')}">`;
                  }).join('') + '</div>'
                : '') +
              (x.url
                ? '<div class="dyn-links"><a class="dyn-src" href="' + esc(x.url) +
                  `" target="_blank" rel="noopener">${ui('查看原帖 ↗')}</a></div>`
                : '') +
            '</div>' +
          '</article>';
        }).join('') +
      '</section>'
    : '';
  var nav =
    '<nav class="dnav">' +
      (older
        ? '<a class="dnav-i" href="' + diaryHref(older) + `"><em>${ui('更早一篇')}</em><b>` + esc(older.title) + '</b></a>'
        : '<span class="dnav-i dnav-off"></span>') +
      (newer
        ? '<a class="dnav-i dnav-r" href="' + diaryHref(newer) + `"><em>${ui('更新一篇')}</em><b>` + esc(newer.title) + '</b></a>'
        : '<span class="dnav-i dnav-off"></span>') +
    '</nav>';

  app.innerHTML =
    '<section class="hero hero-sm">' +
      '<div class="hero-copy dwrap">' +
        `<a class="back" href="#/diary">${ui('← 全部日记')}</a>` +
        (postsOnly ? '<div class="kicker">DIARY</div>' : '<div class="kicker">STREAM DIARY</div>') +
        '<h1 class="dtitle-lg">' + esc(d.title) + '</h1>' +
        (d.tagline ? '<p class="lead">' + esc(d.tagline) + '</p>' : '') +
        '<div class="dinfo dmeta-row"><span class="diary-stamp">' + esc(d.dateLong) + ' <em>' + esc(weekday(d.week)) + '</em></span> · ' + diaryInfo(d) + replay + '</div>' +
      '</div>' +
    '</section>' +
    (postsOnly ? '' : dynBlock) +
    xPost(youtube?.before, tr('开播前','配信前','Before the stream')) +
    '<article class="dfull">' +
      '<div class="dbody">' + body + '</div>' +
      '<div class="dlinks">' +
        (postsOnly ? '' : `<a href="#/archive/${d.s}">${ui('这一场的逐字稿 →')}</a>`) +
        `<a href="#/diary">${ui('全部日记')}</a>` +
      '</div>' +
    '</article>' +
    (postsOnly ? dynBlock : '') +
    xPost(youtube?.after, tr('下播后','配信後','After the stream')) +
    nav;

  app.querySelectorAll('.diary-term').forEach(button => {
    const note = document.getElementById(button.getAttribute('aria-controls'));
    button.addEventListener('click', () => {
      note.hidden = !note.hidden;
      button.setAttribute('aria-expanded', String(!note.hidden));
    });
  });

  setFoot();
}

export { renderDiary, diaryText };
