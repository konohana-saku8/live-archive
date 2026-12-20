/* ---------- 悬浮背景音乐 ----------
   本地音频 + 自建控件：默认不播放，音量默认很小（30%），可拖动调节。
   折叠状态、音量与循环记在 localStorage；播放状态不记忆，每次进站都是关闭。 */
function initMusic() {
  var box = document.getElementById('bgm');
  var audio = document.getElementById('bgmAudio');
  if (!box || !audio) return;
  audio.src = 'audio/mata-ashita.m4a';   // preload=none，赋值本身不会发请求
  function $(id) { return document.getElementById(id); }
  var chip = $('bgmFold'), close = $('bgmClose'), panel = $('bgmPanel');
  var play = $('bgmPlay'), loop = $('bgmLoop');
  var bar = $('bgmBar'), vol = $('bgmVol'), volNum = $('bgmVolNum'), now = $('bgmNow'), dur = $('bgmDur');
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
  function fill(el, ratio) { el.style.setProperty('--p', (ratio * 100).toFixed(2) + '%'); }
  function paint() {
    box.classList.toggle('is-collapsed', st.collapsed);
    box.classList.toggle('is-playing', !audio.paused);
    chip.setAttribute('aria-expanded', String(!st.collapsed));
    panel.setAttribute('aria-hidden', String(st.collapsed));
    if ('inert' in panel) panel.inert = st.collapsed;
    play.setAttribute('aria-label', audio.paused ? '播放背景音乐' : '暂停背景音乐');
    play.setAttribute('aria-pressed', String(!audio.paused));
    loop.classList.toggle('is-on', st.loop);
    loop.setAttribute('aria-pressed', String(st.loop));
    audio.loop = st.loop;
    audio.volume = st.vol / 100;
    vol.value = st.vol;
    volNum.textContent = st.vol;
    fill(vol, st.vol / 100);
  }
  function tick() {
    now.textContent = fmt(audio.currentTime);
    var d = audio.duration;
    if (d && isFinite(d)) {
      dur.textContent = fmt(d);
      bar.value = Math.round(audio.currentTime / d * 1000);
      fill(bar, audio.currentTime / d);
    }
  }
  function start() {
    var p = audio.play();
    if (p && p.catch) p.catch(function () { play.title = '浏览器拦下了播放，请再点一次'; });
  }
  chip.addEventListener('click', function () { st.collapsed = false; save(); paint(); });
  close.addEventListener('click', function () { st.collapsed = true; save(); paint(); });
  play.addEventListener('click', function () {
    if (audio.paused) start(); else audio.pause();
    paint();
  });
  loop.addEventListener('click', function () { st.loop = !st.loop; save(); paint(); });
  vol.addEventListener('input', function () { st.vol = Number(vol.value); save(); paint(); });
  bar.addEventListener('input', function () {
    var d = audio.duration;
    if (!d || !isFinite(d)) return;
    audio.currentTime = Number(bar.value) / 1000 * d;
    fill(bar, Number(bar.value) / 1000);
    now.textContent = fmt(audio.currentTime);
  });
  audio.addEventListener('timeupdate', tick);
  audio.addEventListener('loadedmetadata', tick);
  audio.addEventListener('play', paint);
  audio.addEventListener('pause', paint);
  paint();
  tick();
  fill(bar, 0);
}

export { initMusic };
