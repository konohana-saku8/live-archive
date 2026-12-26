import { ui } from '../core/i18n.js';
/* ---------- 回到顶部 ----------
   滚过一屏才出现（首屏不占位），点击回顶；开关状态用 class + aria 同步，
   隐藏时不进 Tab 序列。滚动监听 passive，并合到一次 rAF 里处理。 */
function initBackToTop() {
  var btn = document.getElementById('toTop');
  if (!btn) return;
  var quiet = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var THRESHOLD = 480;
  var shown = false, ticking = false;

  function setShown(on) {
    if (on === shown) return;
    shown = on;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-hidden', String(!on));
    btn.tabIndex = on ? 0 : -1;
  }
  function update() {
    ticking = false;
    setShown((window.pageYOffset || document.documentElement.scrollTop) > THRESHOLD);
  }
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }, { passive: true });

  btn.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: quiet ? 'auto' : 'smooth' });
    btn.blur();   // 回顶后按钮会隐藏，焦点别留在看不见的元素上
  });

  update();
}

/* ---------- 窄屏导航抽屉 ----------
   920px 以下，标题栏那条横向栏目收进右侧抽屉：三杠按钮开合，点链接 / 点遮罩 /
   Esc / 换页都会关掉。宽屏下抽屉样式不生效，按钮也不显示，这套监听形同空转。
   桌面端不动：`#nav` 仍是标题栏里那排胶囊，只是窄屏时才变成 fixed 面板。 */
function initDrawer() {
  var btn = document.getElementById('navToggle');
  var nav = document.getElementById('nav');
  var mask = document.getElementById('navMask');
  if (!btn || !nav || !mask) return;
  var mq = window.matchMedia('(max-width:920px)');

  const group = nav.querySelector('.stream-group');
  const toggle = document.getElementById('streamToggle');
  const links = document.getElementById('streamLinks');
  function showStreams(open) {
    toggle.setAttribute('aria-expanded', String(open || mq.matches));
  }
  toggle.addEventListener('click', () => showStreams(toggle.getAttribute('aria-expanded') !== 'true'));
  toggle.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    showStreams(true);
    (links.querySelector('.on') || (event.key === 'ArrowDown' ? links.firstElementChild : links.lastElementChild)).focus();
  });
  links.addEventListener('keydown', event => {
    if (mq.matches || !['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const items = [...links.children];
    const i = items.indexOf(document.activeElement);
    const step = event.key === 'ArrowUp' ? -1 : 1;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length-1 : (i+step+items.length)%items.length;
    items[next].focus();
  });
  document.addEventListener('pointerdown', event => {
    if (!group.contains(event.target)) showStreams(false);
  });
  group.addEventListener('focusout', event => {
    if (!group.contains(event.relatedTarget)) showStreams(false);
  });
  showStreams(false);

  function set(open) {
    showStreams(false);
    var on = !!open && mq.matches;
    document.body.classList.toggle('nav-open', on);
    btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? ui('关闭栏目') : ui('打开栏目'));
    mask.hidden = !on;
  }
  function isOpen() { return document.body.classList.contains('nav-open'); }

  btn.addEventListener('click', function () { set(!isOpen()); });
  mask.addEventListener('click', function () { set(false); });
  nav.addEventListener('click', function (e) {
    if (e.target.closest('a')) set(false);
  });
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (isOpen()) {
      set(false);
      btn.focus();
    } else if (!mq.matches && toggle.getAttribute('aria-expanded') === 'true') {
      showStreams(false);
      toggle.focus();
    }
  });
  // 换一页就收起来：hashchange 在本模块路由之后触发，不会打断页面切换
  window.addEventListener('hashchange', function () { set(false); });
  if (mq.addEventListener) mq.addEventListener('change', function () { set(false); });
  else if (mq.addListener) mq.addListener(function () { set(false); });
}

export { initBackToTop, initDrawer };
