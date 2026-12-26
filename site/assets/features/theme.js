import { ui } from '../core/i18n.js';
/* 主题切换：经典暗色（classic）与直播间云纹亮色（pink，默认）。
   两套样式都在 assets/style.css 里，按 html[data-theme] 作用域生效；
   选择写进 localStorage，首屏由 index.html <head> 里的内联脚本先定好。 */
var KEY = 'la_theme';
var root = document.documentElement;
var SCENES = ['scene-girls', 'home-autumn', 'scene-crab-sunrise'];
var MOBILES = ['sunset', 'moonlit', 'window', 'teatime'];

function current() {
  return root.getAttribute('data-theme') === 'classic' ? 'classic' : 'pink';
}

function applyStyles(theme) {
  var pink = theme === 'pink';
  root.setAttribute('data-theme', pink ? 'pink' : 'classic');
  var meta = document.getElementById('themeColorMeta');
  if (meta) meta.setAttribute('content', pink ? '#fff0ed' : '#100b09');
}

// 切回经典主题时重选一张随机壁纸与手机竖图，和刷新页面时的行为一致。
function pickClassicBackdrop() {
  var url = new URL('brand/' + SCENES[Math.floor(Math.random() * SCENES.length)] + '.webp', document.baseURI).href;
  root.style.setProperty('--scene', 'url("' + url + '")');
  var el = document.querySelector('.amb-mobile i');
  if (el) el.setAttribute('data-bg', MOBILES[Math.floor(Math.random() * MOBILES.length)]);
}

function syncButton(theme) {
  var btn = document.getElementById('themeToggle');
  if (!btn) return;
  var pink = theme === 'pink';
  var label = pink ? ui('切换到经典暗色主题') : ui('切换到云纹亮色主题');
  btn.title = label;
  btn.setAttribute('aria-label', label);
  btn.setAttribute('aria-pressed', pink ? 'true' : 'false');
  btn.classList.toggle('is-pink', pink);
}

function initTheme() {
  syncButton(current());
  var btn = document.getElementById('themeToggle');
  if (!btn) return;
  btn.addEventListener('click', function () {
    var next = current() === 'pink' ? 'classic' : 'pink';
    try { localStorage.setItem(KEY, next); } catch (e) {}
    applyStyles(next);
    if (next === 'classic') pickClassicBackdrop();
    else root.style.removeProperty('--scene');
    syncButton(next);
    document.dispatchEvent(new CustomEvent('themechange', { detail: { theme: next } }));
  });
}

export { initTheme, current as currentTheme };
