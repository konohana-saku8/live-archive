/* ---------- 氛围视差 / 伪 3D（性能版） ----------
   鼠标位置经一阶低通后，每帧只写几个 fixed 层的 inline transform：
   · 不写 :root 自定义属性 —— 那会让整棵文档树每帧重新计算样式；
   · 光晕用位移而不是改渐变中心 —— 后者每帧都要重绘整屏渐变；
   · 卡片倾斜每 6 帧更新一次（自带 .22s transition，肉眼无差别）；
   · 变换只落在 will-change:transform 的合成层上，不触发布局与重绘。
   精确指针 + 未开启「减少动态效果」时才运行，鼠标停下即停 rAF。 */
function initAmbient() {
  var mq = window.matchMedia ? window.matchMedia.bind(window) : null;
  var reduce = mq && mq('(prefers-reduced-motion: reduce)').matches;
  var fine = mq && mq('(hover: hover) and (pointer: fine)').matches;
  if (reduce || !fine) return;

  var amb = document.querySelector('.ambient');
  if (!amb) return;
  var scene = amb.querySelector('.amb-scene');
  var light = amb.querySelector('.amb-light');
  var embers = amb.querySelector('.amb-embers');

  // 首页卡片由 hash 路由动态渲染，DOM 换掉后要重新抓引用
  var cards = [];
  function collect() {
    cards = [];
    var a = document.querySelector('.hero-links');
    var b = document.querySelector('.hs-tilt');
    if (a) cards.push({ el: a, k: -0.3 });
    if (b) cards.push({ el: b, k: -0.45 });
  }
  collect();
  var appEl = document.getElementById('app');
  if (appEl && window.MutationObserver) {
    new MutationObserver(collect).observe(appEl, { childList: true });
  } else {
    window.addEventListener('hashchange', collect);
  }

  var W = window.innerWidth, H = window.innerHeight;
  window.addEventListener('resize', function () {
    W = window.innerWidth; H = window.innerHeight;
  }, { passive: true });

  // 亮色主题用平铺云纹当底，背景不参与透视/旋转/位移，保持纯平面
  function isPink() {
    return document.documentElement.getAttribute('data-theme') === 'pink';
  }
  window.addEventListener('themechange', function () {
    if (isPink()) scene.style.transform = '';
  });

  var tx = 0, ty = 0, cx = 0, cy = 0, raf = 0, tick = 0;
  function f(n) { return n.toFixed(2); }

  function apply() {
    var dx = -cx * 16, dy = -cy * 11, rx = -cy * 2.6, ry = cx * 3.4;
    if (isPink()) {
      scene.style.transform = '';
    } else {
      scene.style.transform =
        'perspective(1100px) rotateX(' + f(rx * 0.55) + 'deg) rotateY(' + f(ry * 0.55) + 'deg) ' +
        'translate3d(' + f(dx) + 'px,' + f(dy) + 'px,0) scale(1.08)';
    }
    embers.style.transform = 'translate3d(' + f(dx * 3) + 'px,' + f(dy * 2) + 'px,0)';
    light.style.transform = 'translate3d(' + f(cx * 0.48 * W) + 'px,' + f(cy * 0.42 * H) + 'px,0)';

    // 卡片降频：约 100ms 一次，中间由 CSS transition 补齐
    if (++tick % 6 === 0) {
      for (var i = 0; i < cards.length; i++) {
        cards[i].el.style.transform =
          'perspective(900px) rotateX(' + f(rx * cards[i].k) + 'deg) rotateY(' + f(ry * cards[i].k) + 'deg)';
      }
    }
  }
  function frame() {
    cx += (tx - cx) * 0.13;
    cy += (ty - cy) * 0.13;
    apply();
    if (Math.abs(tx - cx) > 0.005 || Math.abs(ty - cy) > 0.005) raf = requestAnimationFrame(frame);
    else raf = 0;
  }
  window.addEventListener('pointermove', function (e) {
    tx = (e.clientX / W - 0.5) * 2;
    ty = (e.clientY / H - 0.5) * 2;
    if (!raf) raf = requestAnimationFrame(frame);
  }, { passive: true });
}

export { initAmbient };
