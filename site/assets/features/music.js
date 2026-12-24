/* ---------- 背景音乐（含圣诞专栏特别曲） ----------
   本地音频 + 自建控件：默认不播放，音量默认很小（30%），可拖动调节。
   折叠状态、音量与循环记在 localStorage；播放状态不记忆，每次进站都是关闭。
   平时是左下角 compact 横条；进入圣诞专栏切到圣诞曲，显示专栏内嵌播放卡，
   左下角横条隐藏；离开专栏暂停并切回《また明日》。两套 UI 共用同一份状态与音频。 */
function initMusic() {
  var box = document.getElementById('bgm');
  var audio = document.getElementById('bgmAudio');
  if (!box || !audio) return;
  var TRACKS = {
    base: 'audio/mata-ashita.m4a',
    xmas: 'audio/starlight-celebration.m4a'
  };
  audio.src = TRACKS.base;   // preload=none，赋值本身不会发请求
  audio.dataset.track = 'base';
  function $(id) { return document.getElementById(id); }
  // 圣诞卡片随专栏渲染重建，每次现查元素，事件用 document 委托绑一次。
  function ui() {
    return {
      chip: $('bgmFold'), close: $('bgmClose'), panel: $('bgmPanel'),
      play: $('bgmPlay'), loop: $('bgmLoop'),
      bar: $('bgmBar'), vol: $('bgmVol'), volNum: $('bgmVolNum'),
      now: $('bgmNow'), dur: $('bgmDur'),
      xplay: $('xmasPlay'), xloop: $('xmasLoop'),
      xbar: $('xmasBar'), xvol: $('xmasVol'), xvolNum: $('xmasVolNum'),
      xnow: $('xmasNow'), xdur: $('xmasDur')
    };
  }
  var KEY = 'hibane-bgm-v1';
  var st = { collapsed: window.innerWidth < 720, vol: 30, loop: true };
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  if (saved && typeof saved === 'object') {
    if (typeof saved.collapsed === 'boolean') st.collapsed = saved.collapsed;
    if (typeof saved.vol === 'number') st.vol = Math.max(0, Math.min(100, Math.round(saved.vol)));
    if (typeof saved.loop === 'boolean') st.loop = saved.loop;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function fill(el, ratio) {
    if (el) el.style.setProperty('--p', (ratio * 100).toFixed(2) + '%');
  }
  function paint() {
    var u = ui();
    var playing = !audio.paused;
    box.classList.toggle('is-collapsed', st.collapsed);
    box.classList.toggle('is-playing', playing);
    var xcard = $('bgmXmas');
    if (xcard) xcard.classList.toggle('is-playing', playing);
    u.chip.setAttribute('aria-expanded', String(!st.collapsed));
    u.panel.setAttribute('aria-hidden', String(st.collapsed));
    if ('inert' in u.panel) u.panel.inert = st.collapsed;
    [u.play, u.xplay].forEach(function (b) {
      if (!b) return;
      b.setAttribute('aria-label', playing ? '暂停背景音乐' : '播放背景音乐');
      b.setAttribute('aria-pressed', String(playing));
    });
    [u.loop, u.xloop].forEach(function (b) {
      if (!b) return;
      b.classList.toggle('is-on', st.loop);
      b.setAttribute('aria-pressed', String(st.loop));
    });
    [u.vol, u.xvol].forEach(function (b) { if (b) b.value = st.vol; });
    if (u.volNum) u.volNum.textContent = st.vol;
    if (u.xvolNum) u.xvolNum.textContent = st.vol;
    fill(u.vol, st.vol / 100);
    fill(u.xvol, st.vol / 100);
    audio.loop = st.loop;
    audio.volume = st.vol / 100;
  }
  function tick() {
    var u = ui();
    var t = fmt(audio.currentTime);
    if (u.now) u.now.textContent = t;
    if (u.xnow) u.xnow.textContent = t;
    var d = audio.duration;
    if (d && isFinite(d)) {
      var ds = fmt(d), ratio = audio.currentTime / d, v = Math.round(ratio * 1000);
      if (u.dur) u.dur.textContent = ds;
      if (u.xdur) u.xdur.textContent = ds;
      [u.bar, u.xbar].forEach(function (b) {
        if (!b) return;
        b.value = v;
        fill(b, ratio);
      });
    }
  }
  function start() {
    var p = audio.play();
    if (p && p.catch) p.catch(function () {
      var u = ui();
      (u.xplay ? u.xplay : u.play).title = '浏览器拦下了播放，请再点一次';
    });
  }
  function togglePlay() {
    if (audio.paused) start(); else audio.pause();
    paint();
  }
  function toggleLoop() { st.loop = !st.loop; save(); paint(); }
  function setVol(v) { st.vol = Math.max(0, Math.min(100, Math.round(v))); save(); paint(); }
  function seek(r) {
    var d = audio.duration;
    if (!d || !isFinite(d)) return;
    audio.currentTime = r * d;
    var u = ui();
    [u.bar, u.xbar].forEach(function (b) { if (b) { b.value = Math.round(r * 1000); fill(b, r); } });
    var t = fmt(audio.currentTime);
    if (u.now) u.now.textContent = t;
    if (u.xnow) u.xnow.textContent = t;
  }
  function syncTrack() {
    var want = document.body.classList.contains('is-christmas') ? 'xmas' : 'base';
    // 离开圣诞专栏：暂停并切回原曲；进入：换成圣诞曲，均不自动播放。
    audio.pause();
    if (audio.dataset.track !== want) {
      audio.src = TRACKS[want];
      audio.dataset.track = want;
      audio.currentTime = 0;
    }
    var u = ui();
    if (u.now) u.now.textContent = '0:00';
    if (u.xnow) u.xnow.textContent = '0:00';
    if (u.dur) u.dur.textContent = '--:--';
    if (u.xdur) u.xdur.textContent = '--:--';
    [u.bar, u.xbar].forEach(function (b) { if (b) b.value = 0; fill(b, 0); });
    paint();
  }
  // 左下角悬浮条
  var chip = $('bgmFold'), close = $('bgmClose'), panel = $('bgmPanel');
  var play = $('bgmPlay'), loop = $('bgmLoop');
  var bar = $('bgmBar'), vol = $('bgmVol');
  chip.addEventListener('click', function () { st.collapsed = false; save(); paint(); });
  close.addEventListener('click', function () { st.collapsed = true; save(); paint(); });
  play.addEventListener('click', togglePlay);
  loop.addEventListener('click', toggleLoop);
  vol.addEventListener('input', function () { setVol(Number(vol.value)); });
  bar.addEventListener('input', function () { seek(Number(bar.value) / 1000); });
  // 圣诞专栏内嵌卡片：DOM 重建后仍生效
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b) return;
    if (b.id === 'xmasPlay') togglePlay();
    else if (b.id === 'xmasLoop') toggleLoop();
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'xmasVol') setVol(Number(t.value));
    else if (t.id === 'xmasBar') seek(Number(t.value) / 1000);
  });
  audio.addEventListener('timeupdate', tick);
  audio.addEventListener('loadedmetadata', tick);
  audio.addEventListener('play', paint);
  audio.addEventListener('pause', paint);
  window.addEventListener('hashchange', syncTrack);
  syncTrack();
  tick();
  fill(bar, 0);
}

export { initMusic };
