import { weekday, ui } from '../core/i18n.js';
import { D, diaryReady, loadAllDiary, loadQuotes, lookupRecords, quotesFailed, quotesReady } from '../core/data.js';
import { quoteRefs } from './quote-refs.js';
import { esc, qTags } from '../core/format.js';

// 全站搜索独立于 hash 路由。逐字稿先按索引筛场次，再在候选原文中匹配。
function initSearch() {
  var openBtn = document.getElementById('searchOpen');
  var dlg = document.getElementById('searchDlg');
  var mask = document.getElementById('searchMask');
  var input = document.getElementById('searchInput');
  var box = document.getElementById('searchResults');
  var cnt = document.getElementById('searchCount');
  var scope = document.getElementById('searchScope');
  if (!D || !openBtn || !dlg || !mask || !input || !box) return;

  var LIMIT = { rec: 8, quote: 6, diary: 5, session: 4, book: 5 };
  let searchBook, bookRequest;
  var items = [], sel = -1, timer = 0;

  function markEsc(s, q) {
    var out = '', lower = s.toLowerCase(), ql = q.toLowerCase(), p = 0, i;
    while (ql && (i = lower.indexOf(ql, p)) >= 0) {
      out += s.slice(p, i) + '<mark>' + s.slice(i, i + ql.length) + '</mark>';
      p = i + ql.length;
    }
    return out + s.slice(p);
  }
  function snip(text, q, len) {
    var s = String(text || '').replace(/\s+/g, ' ');
    var i = s.toLowerCase().indexOf(q.toLowerCase());
    if (i < 0) return s.slice(0, len);
    var from = Math.max(0, i - 22);
    return (from ? '…' : '') + s.slice(from, from + len) + (s.length > from + len ? '…' : '');
  }
  function has(text, term) { return String(text || '').toLowerCase().indexOf(term.toLowerCase()) >= 0; }
  function sessOf(i) { return D.sessions[i] || { date: '', dateLong: '', week: '' }; }
  function diaryExtras(d) {
    const parts = Object.values(d.headings || {});
    for (const post of [d.youtube?.before, d.youtube?.after]) {
      if (post) parts.push(post.jp, post.zh);
    }
    return parts;
  }

  // 搜索语法：tag:话题  date:11-24  sc:关键词  dm:关键词  jp:日文  zh:译文，
  // 可以混用，剩下的词仍按全文检索。没有前缀时行为和以前完全一样。
  function parseQuery(raw) {
    var f = { tag: '', date: '', sc: '', dm: '', jp: '', zh: '' }, words = [];
    String(raw || '').trim().split(/\s+/).forEach(function (tok) {
      var m = /^(tag|date|sc|dm|jp|zh):(.+)$/i.exec(tok);
      if (m) f[m[1].toLowerCase()] = m[2];
      else if (tok) words.push(tok);
    });
    return { f: f, text: words.join(' ') };
  }

  if (scope) {
    scope.textContent = D.meta.total.toLocaleString('en-US') + ` ${ui('条逐字稿 ·')} ` +
      D.meta.quoteCount + ` ${ui('段摘录 ·')} ` + D.meta.diaryCount + ` ${ui('篇日记')}`;
  }

  function collect(q, ctx) {
    ctx = ctx || parseQuery(q);
    var F = ctx.f, ql = ctx.text.toLowerCase(), term = ctx.text;
    var groups = [], recTotal = 0;
    var quoteOnly = !!(F.tag || F.sc || F.dm);   // tag / sc / dm 是摘录专属字段

    var recPending = false;
    if (!quoteOnly) {
      var recRows = [];
      var lookup = lookupRecords(ctx.text, F);
      var src = lookup.rows;
      // 分片没拉齐时先跳过逐字稿：摘录、日记、场次立刻出结果，正文等加载完再补
      if (!src) recPending = lookup.ready;
      else for (var i = src.length - 1; i >= 0; i--) {   // 新场次优先
        var r = src[i], s = sessOf(r.s);
        if (F.date && s.date.indexOf(F.date) < 0 && s.dateLong.indexOf(F.date) < 0) continue;
        if (F.jp && !has(r.jp, F.jp)) continue;
        if (F.zh && !has(r.zh, F.zh)) continue;
        if (ql && !has(r.jp, ql) && !has(r.zh, ql)) continue;
        recTotal++;
        if (recRows.length < LIMIT.rec) {
          // 命中日文就主显示日文，命中译文就主显示译文，避免高亮落在看不见的地方
          var main = has(r.zh, term) ? r.zh : (r.jp || r.zh || '');
          var sub = has(r.zh, term) ? (r.jp || '') : (r.zh || '');
          recRows.push({
            label: ui('逐字稿'), meta: s.date + ' ' + r.t,
            text: snip(main, term, 68), sub: sub ? snip(sub, term, 68) : '',
            href: '#/archive/' + r.s + '?t=' + encodeURIComponent(r.t)
          });
        }
      }
      if (recTotal) groups.push({ name: ui('逐字稿'), total: recTotal, rows: recRows });
    }

    var qRows = [], qTotal = 0, quotePending = false;
    // 摘录在 quotes.json：没取到就先跳过这一组，取到后重跑
    if (!quotesReady()) quotePending = !quotesFailed();
    else D.quotes.forEach(function (x) {
      var refs = quoteRefs(x);
      function matchesRef(r, query) { return has(r.name + ' ' + r.text, query); }
      var sc = F.sc && refs.find(r=>r.kind === 'sc' && matchesRef(r, F.sc));
      var dm = F.dm && refs.find(r=>r.kind === 'dm' && matchesRef(r, F.dm));
      if (F.tag && !qTags(x).some(function (t) { return t.toLowerCase().indexOf(F.tag.toLowerCase()) >= 0; })) return;
      if (F.date && x.date.indexOf(F.date) < 0) return;
      if ((F.sc && !sc) || (F.dm && !dm)) return;
      if (F.jp && !has(x.jp, F.jp)) return;
      if (F.zh && !has(x.zh, F.zh)) return;
      var match = ql && refs.find(r=>matchesRef(r, ql));
      if (ql && !match && !has(x.jp + ' ' + x.zh + ' ' + x.note + ' ' + qTags(x).join(' '), ql)) return;
      qTotal++;
      if (qRows.length < LIMIT.quote) {
        var qmain = has(x.zh, term) ? x.zh : (has(x.jp, term) ? x.jp : x.zh);
        var qsub = qmain === x.zh ? x.jp : x.zh;
        var ref = match || sc || dm;
        if (ref) {
          qsub = qmain;
          qmain = (ref.kind === 'dm' ? ui('弹幕') : 'SC') + ' · ' + (ref.name || ui('观众')) + '：' +
            snip(ref.text, match ? term : (ref === sc ? F.sc : F.dm), 54);
        }
        qRows.push({
          label: `${ui('摘录 ·')} ` + x.tag, meta: x.date + ' ' + x.t,
          text: ref ? qmain : snip(qmain, term, 68), sub: snip(qsub, term, 68),
          href: '#/quotes?focus=' + encodeURIComponent(x.id)
        });
      }
    });
    if (qTotal) groups.push({ name: ui('摘录'), total: qTotal, rows: qRows });

    let bookPending = false;
    if (!quoteOnly) {
      if (!bookRequest) {
        bookRequest = import('../pages/hinome-book.js').then(module => {
          searchBook = module.searchBook;
        }).catch(() => { searchBook = null; });
      }
      if (searchBook === undefined) bookPending = bookRequest;
      else if (searchBook) {
        const hits = searchBook(term, F);
        const name = ui('大小姐的设定集');
        if (!F.date && !F.jp && !F.zh && (ql === '设定集' || ql === '大小姐的设定集' || ql === name.toLowerCase())) {
          groups.push({ name, total: 1, rows: [{ label:'火羽ひのめ', meta:'', text:name, href:'#/about/book' }] });
        } else if (hits.length) {
          const rows = hits.slice(0, LIMIT.book).map(hit => ({
            label: hit.chapter, meta: hit.entry.date, href: hit.href,
            text: hit.entry.title, sub: snip(hit.snippet, term || F.jp || F.zh, 68)
          }));
          groups.push({ name, total:hits.length, rows });
        }
      }
    }

    var diaryPending = false;
    if (!quoteOnly && !F.jp && !F.zh) {
      // 正文在 diary/<key>.json：还没拉齐时先按标题 / 摘要出结果，正文到了再补
      if (!diaryReady()) diaryPending = true;
      var dRows = [], dTotal = 0;
      D.diary.forEach(function (d) {
        if (F.date && d.date.indexOf(F.date) < 0 && d.dateLong.indexOf(F.date) < 0) return;
        const extra = diaryExtras(d);
        if (ql && !has([d.title, d.tagline, d.summary, ...extra, ...(d.body || [])].join(' '), ql)) return;
        dTotal++;
        if (dRows.length < LIMIT.diary) dRows.push({
          label: ui('日记'), meta: d.dateLong + ' ' + weekday(d.week),
          text: snip(d.title + ' — ' + (d.summary || ''), term, 68),
          sub: term ? snip(extra.find(text => has(text, term)), term, 68) : '',
          href: '#/diary/' + encodeURIComponent(d.key)
        });
      });
      if (dTotal) groups.push({ name: ui('日记'), total: dTotal, rows: dRows });

      var sRows = [], sTotal = 0;
      D.sessions.forEach(function (s) {
        if (F.date && s.date.indexOf(F.date) < 0 && s.dateLong.indexOf(F.date) < 0) return;
        if (!F.date && !has(s.date + ' ' + s.dateLong + ' ' + weekday(s.week) + ' ' + s.start + ' ' + s.end, ql)) return;
        sTotal++;
        if (sRows.length < LIMIT.session) sRows.push({
          label: ui('场次'), meta: weekday(s.week),
          text: s.dateLong + ' · ' + s.start + ' – ' + s.end + ' · ' + s.count + ` ${ui('条记录')}`,
          sub: '', href: '#/archive/' + s.id
        });
      });
      if (sTotal) groups.push({ name: ui('场次'), total: sTotal, rows: sRows });
    }

    return {
      groups: groups, recTotal: recTotal, term: term, bookPending,
      incomplete: lookup && lookup.incomplete, recPending: recPending, quotePending: quotePending, diaryPending: diaryPending
    };
  }

  function render(q) {
    items = []; sel = -1;
    if (!q) {
      box.innerHTML = `<div class="sd-empty">${ui('输入关键词，检索逐字稿、摘录、设定集、日记与场次。')}</div>`;
      if (cnt) cnt.textContent = ui('输入关键词开始检索');
      return;
    }
    var ctx = parseQuery(q), res = collect(q, ctx), html = '', total = 0;
    res.groups.forEach(function (g) {
      total += g.total;
      html += '<div class="sd-group"><div class="sd-gtitle"><b>' + esc(g.name) + '</b>' +
        '<span>' + g.total + ` ${ui('条')}` + (g.total > g.rows.length ? ` ${ui('· 显示前')} ` + g.rows.length + ` ${ui('条')}` : '') + '</span></div>';
      g.rows.forEach(function (row) {
        var idx = items.length;
        items.push(row);
        html += '<button class="sd-item" data-i="' + idx + '" type="button">' +
          '<div class="si-top"><em>' + esc(row.label) + '</em>' + esc(row.meta) + '</div>' +
          '<div class="si-text">' + markEsc(esc(row.text), ctx.text) + '</div>' +
          (row.sub ? '<div class="si-sub">' + markEsc(esc(row.sub), ctx.text) + '</div>' : '') + '</button>';
      });
      html += '</div>';
    });
    if (res.recTotal > LIMIT.rec) {
      var k = items.length;
      items.push({ href: '#/archive/' + D.sessions[D.sessions.length - 1].id + '?q=' + encodeURIComponent(ctx.text) });
      html += '<div class="sd-group"><button class="sd-item" data-i="' + k + '" type="button">' +
        `<div class="si-text">${ui('在逐字稿里查看全部')} ` + res.recTotal + ` ${ui('条结果 →')}</div></button></div>`;
    }
    var pending = [];
    if (res.quotePending) pending.push(ui('摘录'));
    if (res.bookPending) pending.push(ui('大小姐的设定集'));
    if (res.diaryPending) pending.push(ui('日记正文'));
    if (res.recPending) pending.push(ui('逐字稿'));
    var hasPending = pending.length > 0;

    if (html) box.innerHTML = html;
    else if (!hasPending) box.innerHTML = `<div class="sd-empty">${ui('没有找到「')}` + esc(q) + '」。</div>';
    else box.innerHTML = '';
    if (cnt) cnt.textContent = `${ui('共')} ` + total + ` ${ui('条结果')}`;

    // 大块数据还在路上：先把已有的组摆出来，后台拉完再自动重跑一遍
    if (res.incomplete) box.insertAdjacentHTML('beforeend', `<div class="sd-note">${ui('部分场次未载入，结果可能不完整。')}</div>`);
    if (hasPending) {
      box.insertAdjacentHTML('beforeend',
        `<div class="sd-group"><div class="sd-note" id="sdProg">${ui('正在载入')}` +
          pending.join(' / ') + '…</div></div>');
      if (cnt) cnt.textContent = (total ? `${ui('已找到')} ` + total + ` ${ui('条，')}` : '') +
        pending.join('/') + ui('还在载入…');

      var jobs = [];
      if (res.quotePending) jobs.push(loadQuotes());
      if (res.bookPending) jobs.push(res.bookPending);
      if (res.diaryPending) jobs.push(loadAllDiary());
      if (res.recPending) jobs.push(res.recPending);
      // 单项失败不重试，避免反复渲染；成功的部分下一次渲染就会补进结果
      Promise.all(jobs.map(function (p) { return p.catch(function () {}); })).then(function () {
        if (!dlg.hidden && input.value.trim() === q) render(q);
      });
    }
  }

  function highlight() {
    var els = box.querySelectorAll('.sd-item');
    for (var i = 0; i < els.length; i++) els[i].classList.toggle('on', i === sel);
    if (sel >= 0 && els[sel]) els[sel].scrollIntoView({ block: 'nearest' });
  }
  function open() {
    dlg.hidden = false; mask.hidden = false;
    document.body.classList.add('search-open');
    input.value = ''; render('');
    setTimeout(function () { input.focus(); }, 0);
  }
  function close() {
    dlg.hidden = true; mask.hidden = true;
    document.body.classList.remove('search-open');
    input.blur();
  }
  function go(it) {
    close();
    location.hash = it.href;
  }

  openBtn.addEventListener('click', open);
  mask.addEventListener('click', close);
  var closeBtn = document.getElementById('searchClose');
  if (closeBtn) closeBtn.addEventListener('click', close);
  input.addEventListener('input', function () {
    clearTimeout(timer);
    var v = input.value.trim();
    timer = setTimeout(function () { render(v); }, 120);
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!items.length) return;
      sel = e.key === 'ArrowDown' ? (sel + 1) % items.length : (sel - 1 + items.length) % items.length;
      highlight();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      var it = items[sel >= 0 ? sel : 0];
      if (it) go(it);
    } else if (e.key === 'Escape') {
      close();
    }
  });
  box.addEventListener('click', function (e) {
    var b = e.target.closest('.sd-item');
    if (!b) return;
    var it = items[parseInt(b.getAttribute('data-i'), 10)];
    if (it) go(it);
  });
  window.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      dlg.hidden ? open() : close();
      return;
    }
    if (e.key === 'Escape' && !dlg.hidden) { close(); return; }
    if (e.key !== '/' || e.metaKey || e.ctrlKey || !dlg.hidden) return;
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (/INPUT|TEXTAREA/.test(tag)) return;
    if (document.getElementById('q')) return;   // 存档页有自己的搜索框
    e.preventDefault();
    open();
  });
}

export { initSearch };
