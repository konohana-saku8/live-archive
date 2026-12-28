import { ui, siteTitle } from './i18n.js';
import { renderQuests } from '../pages/quests.js';
import { renderExtras, renderDango, dangoTitle } from '../pages/extras.js';
import { renderGate } from '../pages/gate.js';
import { renderChristmas } from '../pages/christmas.js';
import { renderStats } from '../pages/stats.js';
import { D } from './data.js';
import { app, beginPage, quiet } from './view.js';
import { renderQuotes } from '../pages/quotes.js';
import { renderTimeline } from '../pages/timeline.js';
import { renderArchivePage } from '../pages/archive.js';
import { renderDiary } from '../pages/diary.js';
import { renderAbout } from '../pages/about.js';
import { renderHome } from '../pages/home.js';

/* ---------- router ---------- */
function parseHash() {
  var h = location.hash.replace(/^#\/?/, '');
  var parts = h.split('?');
  var seg = parts[0].split('/').filter(Boolean);
  var query = {};
  if (parts[1]) {
    parts[1].split('&').forEach(function (kv) {
      var p = kv.split('=');
      query[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
    });
  }
  return {
    view: seg[0] || 'home',
    // 第二段原样保留：存档用数字 id，日记用场次文件名（2026-11-11_0904）
    seg1: seg[1] != null ? decodeURIComponent(seg[1]) : null,
    sid: seg[1] != null ? parseInt(seg[1], 10) : null,
    q: query
  };
}

function setNav(view) {
  const navView = ['gate','christmas','dango'].includes(view) ? 'extras' : view;
  let pageTitle = '';
  document.querySelectorAll('.nav a').forEach(function (a) {
    const active = a.dataset.nav === navView;
    a.classList.toggle('on', active);
    if (active) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
    if (active && view !== 'home') pageTitle = (a.querySelector('span:not(.nav-new)') || a.firstChild).textContent.trim();
  });
  if (view === 'gate') pageTitle = '明日へ';
  if (view === 'dango') pageTitle = dangoTitle;
  if (view === 'christmas') pageTitle = ui('圣诞特辑');
  document.title = (pageTitle ? pageTitle + ' · ' : '') + siteTitle(D.meta.title);
  // 首页标记只作用于文案层样式；壁纸全站统一由加载时的随机脚本选定，
  // 圣诞专栏单独切到圣诞背景（由 body.is-christmas 覆盖 --scene）
  document.body.classList.toggle('is-home', view === 'home');
  document.body.classList.toggle('is-christmas', view === 'christmas');
}

function route() {
  beginPage();
  updateProgress();
  var r = parseHash();
  if (r.view === 'quotes') {
    setNav('quotes');
    // 整场视图已撤下，旧 ?scope=full 深链统一回全部
    renderQuotes(r.q);
  }
  // 旧 #/rhythm 链接回到摘录页
  else if (r.view === 'rhythm') {
    location.replace('#/quotes' +
      (r.q.focus ? '?focus=' + encodeURIComponent(r.q.focus) : ''));
    return;
  }
  else if (r.view === 'quests') { setNav('quests'); renderQuests(r.seg1); }
  else if (r.view === 'extras') { setNav('extras'); renderExtras(); }
  else if (r.view === 'dango') { setNav('dango'); renderDango(); }
  else if (r.view === 'gate') { setNav('gate'); renderGate(); }
  else if (r.view === 'timeline') { setNav('timeline'); renderTimeline(); }
  else if (r.view === 'stats') { setNav('stats'); renderStats(); }
  else if (r.view === 'christmas') { setNav('christmas'); renderChristmas(); }
  // 存档只有一个页面：日历选日 → 选场次 → 同页展开逐字稿
  else if (r.view === 'archive') {
    setNav('archive');
    renderArchivePage({
      month: r.q.m || '', day: r.q.d || '', sid: r.sid,
      jumpT: r.q.t, initialQ: r.q.q || ''
    });
  }
  else if (r.view === 'diary') { setNav('diary'); renderDiary(r.seg1); }
  // 旧链接引导到仍存在的栏目，别静悄悄回首页：
  // 动态并进日记，问答并进摘录，主题入口已撤掉。
  else if (r.view === 'dynamics') { location.replace('#/diary'); return; }
  else if (r.view === 'qa') { location.replace('#/quotes'); return; }
  else if (r.view === 'topics' || r.view === 'annual') { location.replace('#/'); return; }
  else if (r.view === 'about') { setNav('about'); renderAbout(); }
  else { setNav('home'); renderHome(); }
  window.scrollTo(0, 0);
  playPageIn();
  updateProgress();
}

// 换页时整块内容做一次极短的淡入（prefers-reduced-motion 下跳过）
function playPageIn() {
  if (quiet || !app.animate) return;
  app.classList.remove('page-in');
  void app.offsetWidth;                       // 强制回流，让动画能重新触发
  app.classList.add('page-in');
}

// 阅读进度条：整页滚动比例映射到顶端细线的宽度
var progEl = document.getElementById('readprog');
function updateProgress() {
  if (!progEl) return;
  var h = document.documentElement.scrollHeight - window.innerHeight;
  var p = h > 0 ? Math.min(1, Math.max(0, window.pageYOffset / h)) : 0;
  progEl.firstElementChild.style.transform = 'scaleX(' + p.toFixed(4) + ')';
  progEl.classList.toggle('on', window.pageYOffset > 40);
  // 页头在手机上是透明的，滚动后正文会从底下穿过，压深一层保住品牌名与按钮
  document.body.classList.toggle('is-scrolled', window.pageYOffset > 24);
}

// 上线日起展示 14 个自然日，按档案站的北京时间计算，不记录访客状态。
function markNewPages() {
  const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  for (const link of document.querySelectorAll('.nav a[data-added]')) {
    const days = (Date.parse(today) - Date.parse(link.dataset.added)) / 86400000;
    if (days >= 0 && days < 14) {
      const badge = document.createElement('span');
      badge.className = 'nav-new';
      badge.textContent = ui('新');
      link.append(badge);
    }
  }
}

function startRouter() {
  markNewPages();
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress, { passive: true });
  window.addEventListener('hashchange', route);

  window.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.metaKey || e.ctrlKey) return;
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (/INPUT|TEXTAREA/.test(tag)) return;
    var el = document.getElementById('q');
    if (el) { e.preventDefault(); el.focus(); }
  });
  route();
}

export { startRouter };
