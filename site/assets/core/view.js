import { ui } from './i18n.js';
import { D } from './data.js';
import { num } from './format.js';

var app = document.getElementById('app');

// 异步页面完成后，若已经换页就不再落地（见各 render 里的 tok 判断）
var pageTok = 0;

// 异步页面的占位：标题骨架 + 一行说明，数据到了再整页重画
function loadingPage(kicker, title, note) {
  app.innerHTML =
    '<section class="hero hero-sm"><div class="hero-copy">' +
      '<div class="kicker">' + kicker + '</div><h1>' + title + '</h1>' +
      '<p class="lead">' + (note || ui('正在载入…')) + '</p>' +
    '</div></section>' +
    `<div class="td-loading">${ui('正在载入…')}</div>`;
  setFoot();
}

// 懒加载失败时的兜底文案，避免停在占位页
function failPage(text) {
  app.innerHTML = '<div class="empty">' + text + '</div>';
  setFoot();
}

// 页面自己登记需要释放的资源，路由无需了解具体组件。
const cleanups = new Set();
function onPageLeave(cleanup) {
  if (cleanup) cleanups.add(cleanup);
}

function topPad() {
  var top = document.querySelector('.top');
  return (top ? top.offsetHeight : 62) + 20;
}

/* 页脚元信息：built 是这次构建的时刻（由 tools/build/build.py 写入），generated 是
   数据截止到的那一场结束时间。两者都有就都显示——只写「更新于」容易让人以为
   那一分钟刚开过播。 */
function setFoot() {
  var m = D.meta;
  var text = `${ui('更新于')} ` + (m.built || m.generated);
  if (m.built && m.generated && m.built !== m.generated) {
    text += ` ${ui('· 数据截至')} ` + m.generated;
  }
  document.getElementById('footMeta').textContent = text;
}

/* ---------- 进场：淡入与数字滚动 ---------- */
var quiet = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var canObserve = typeof IntersectionObserver === 'function';
var revealIO = null;

// 给带 .rv 的元素在进入视口时补 .in（CSS 里负责淡入上移）
function playReveal() {
  var els = app.querySelectorAll('.rv');
  if (quiet || !canObserve) {
    for (var i = 0; i < els.length; i++) els[i].classList.add('in');
    return;
  }
  if (revealIO) revealIO.disconnect();
  revealIO = new IntersectionObserver(function (list) {
    list.forEach(function (en) {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      revealIO.unobserve(en.target);
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
  for (var j = 0; j < els.length; j++) revealIO.observe(els[j]);
}

// 统计数字从 0 滚到目标值；翻页重渲染时不重复播
function countUp() {
  var els = app.querySelectorAll('.cv');
  for (var i = 0; i < els.length; i++) {
    (function (el) {
      var raw = el.getAttribute('data-n') || '';
      var dec = raw.indexOf('.') >= 0;
      var to = parseFloat(raw) || 0;
      var show = function (v) { return dec ? v.toFixed(1) : num(Math.round(v)); };
      if (quiet) { el.textContent = show(to); return; }
      var t0 = 0;
      function step(ts) {
        if (!t0) t0 = ts;
        var p = Math.min(1, (ts - t0) / 850);
        var k = 1 - Math.pow(1 - p, 3);          // easeOutCubic
        el.textContent = show(to * k);
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    })(els[i]);
  }
}

// 页码条：第 n 页 / 共 m 页 · 共 total 条
function pagerHTML(page, pages, total, unit) {
  if (pages <= 1) return '';
  var nums = [];
  for (var i = 1; i <= pages; i++) {
    nums.push('<button data-p="' + i + '"' + (i === page ? ' class="on"' : '') + '>' + i + '</button>');
  }
  return '<div class="pager">' +
    '<button data-p="' + (page - 1) + '"' + (page === 1 ? ' disabled' : '') + `>${ui('← 上一页')}</button>` +
    nums.join('') +
    '<button data-p="' + (page + 1) + '"' + (page === pages ? ' disabled' : '') + `>${ui('下一页 →')}</button>` +
    `<span class="pinfo">${ui('第')} ` + page + ' / ' + pages + ` ${ui('页 · 共')} ` + total + ' ' + unit + '</span>' +
  '</div>';
}

// 绑定翻页后回到锚点，避免重新渲染把用户甩回页顶
function bindPager(onPick, anchorId) {
  var pager = app.querySelector('.pager');
  if (!pager) return;
  pager.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || b.disabled) return;
    var n = parseInt(b.getAttribute('data-p'), 10);
    if (!n) return;
    onPick(n);
    var el = document.getElementById(anchorId);
    if (!el) return;
    var y = el.getBoundingClientRect().top + window.pageYOffset - 110;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  });
}

function beginPage() {
  pageTok++;
  for (const cleanup of cleanups) cleanup();
  cleanups.clear();
}

export { app, beginPage, bindPager, countUp, failPage, onPageLeave, loadingPage, pageTok, pagerHTML, playReveal, quiet, setFoot, topPad };
