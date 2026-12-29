import { ui, tr } from '../core/i18n.js';
/* ---------- 背景音乐（含圣诞专栏特别曲） ----------
   特辑自动播放仅限本页，手动播放可跨页继续。
   折叠状态、音量与循环记在 localStorage。 */
function initMusic() {
  var box = document.getElementById('bgm');
  var audio = document.getElementById('bgmAudio');
  if (!box || !audio) return;
  var TRACKS = {
    base: { src: 'audio/mata-ashita.m4a', name: 'また明日', artist: 'MATSU' },
    xmas: { src: 'audio/starlight-celebration.m4a', name: '星芒祭', artist: '植松伸夫 & 成田勤' }
  };
  var track = document.body.classList.contains('is-christmas') ? 'xmas' : 'base';
  var inChristmas = false;
  var autoPlaying = false;
  var retryOnClick = false;
  audio.src = TRACKS[track].src;
  audio.dataset.track = track;
  function $(id) { return document.getElementById(id); }
  // 圣诞卡片随专栏渲染重建，每次现查元素，事件用 document 委托绑一次。
  function controls() {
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
  var st = { collapsed: window.innerWidth < 720 || document.body.classList.contains('is-home'), vol: 30, loop: true };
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
    var u = controls();
    var playing = !audio.paused;
    box.classList.toggle('is-collapsed', st.collapsed);
    box.classList.toggle('is-playing', playing);
    var xcard = $('bgmXmas');
    if (xcard) xcard.classList.toggle('is-playing', playing && track === 'xmas');
    if (u.xbar) u.xbar.disabled = track !== 'xmas';
    var info = TRACKS[track];
    $('bgmName').textContent = info.name;
    $('bgmArtist').textContent = info.artist;
    $('bgmArtist').title = info.artist;
    var switchLabel = tr('切换到《','曲を変更「','Switch to “') + TRACKS[otherTrack()].name + tr('》','」','”');
    $('bgmSwitch').title = switchLabel;
    $('bgmSwitch').setAttribute('aria-label', switchLabel);
    u.chip.title = `${ui('展开播放器 ·')} ` + info.name;
    u.chip.setAttribute('aria-label', u.chip.title);
    u.chip.setAttribute('aria-expanded', String(!st.collapsed));
    u.panel.setAttribute('aria-hidden', String(st.collapsed));
    if ('inert' in u.panel) u.panel.inert = st.collapsed;
    [u.play, u.xplay].forEach(function (b) {
      if (!b) return;
      var active = playing && (b === u.play || track === 'xmas');
      b.setAttribute('aria-label', (active ? ui('暂停') : ui('播放')) + (b === u.play ? info.name : TRACKS.xmas.name));
      b.setAttribute('aria-pressed', String(active));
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
    var u = controls();
    function update(now, dur, bar, active) {
      if (!bar) return;
      var time = active ? audio.currentTime : 0;
      var duration = active && isFinite(audio.duration) ? audio.duration : 0;
      var ratio = duration ? time / duration : 0;
      now.textContent = fmt(time);
      dur.textContent = duration ? fmt(duration) : '--:--';
      bar.value = Math.round(ratio * 1000);
      fill(bar, ratio);
    }
    update(u.now, u.dur, u.bar, true);
    update(u.xnow, u.xdur, u.xbar, track === 'xmas');
  }
  function start(automatic = false, allowRetry = false) {
    autoPlaying = automatic;
    retryOnClick = false;
    var p = audio.play();
    if (p && p.catch) p.catch(function (error) {
      if (error.name === 'AbortError' || !audio.paused) return;
      if (allowRetry && autoPlaying && error.name === 'NotAllowedError' && inChristmas && track === 'xmas') {
        retryOnClick = true;
        paint();
        return;
      }
      var u = controls();
      u.play.title = ui('播放失败，请再点一次');
      if (u.xplay && track === 'xmas') u.xplay.title = u.play.title;
      paint();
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
    tick();
  }
  function otherTrack() { return track === 'base' ? 'xmas' : 'base'; }
  function selectTrack(next, playNow) {
    retryOnClick = false;
    track = next;
    audio.dataset.track = track;
    audio.src = TRACKS[track].src;
    audio.load();
    if (playNow) start();
    paint();
    tick();
  }
  function syncPage() {
    const wasChristmas = inChristmas;
    inChristmas = !!$('bgmXmas');
    if (wasChristmas && !inChristmas) {
      retryOnClick = false;
      if (autoPlaying) audio.pause();
      autoPlaying = false;
    }
    // 不打断用户手动播放的曲目，也不因页内跳转重新播放。
    if (inChristmas && !wasChristmas && audio.paused) {
      if (track !== 'xmas') selectTrack('xmas', false);
      start(true, true);
    }
    paint();
    tick();
  }
  // 直接打开链接时浏览器可能拦截有声播放，等用户点击正文后再试一次。
  document.addEventListener('click', function (e) {
    if (!retryOnClick || !audio.paused || e.target.closest('a, #bgm, #bgmXmas')) return;
    start(true);
  });
  // 左下角悬浮条
  var chip = $('bgmFold'), close = $('bgmClose'), panel = $('bgmPanel');
  var play = $('bgmPlay'), loop = $('bgmLoop');
  var bar = $('bgmBar'), vol = $('bgmVol');
  chip.addEventListener('click', function () { st.collapsed = false; save(); paint(); });
  close.addEventListener('click', function () { st.collapsed = true; save(); paint(); });
  play.addEventListener('click', togglePlay);
  $('bgmSwitch').addEventListener('click', function () {
    selectTrack(otherTrack(), !audio.paused);
  });
  loop.addEventListener('click', toggleLoop);
  vol.addEventListener('input', function () { setVol(Number(vol.value)); });
  bar.addEventListener('input', function () { seek(Number(bar.value) / 1000); });
  // 圣诞专栏内嵌卡片：DOM 重建后仍生效
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b) return;
    if (b.id === 'xmasPlay') {
      if (track === 'xmas') togglePlay();
      else selectTrack('xmas', true);
    }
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
  window.addEventListener('hashchange', syncPage);
  syncPage();
}

export { initMusic };
