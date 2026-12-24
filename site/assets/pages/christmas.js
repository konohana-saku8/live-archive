import { D, loadDiaryBody, loadQuotes, loadSession } from '../core/data.js';
import { app, pageTok, setFoot } from '../core/view.js';
import { renderLetters } from './christmas-story.js';

const keys = ['2026-12-20_0018','2026-12-24_0015'];

export function renderChristmas() {
  const tok = pageTok;
  app.innerHTML = `<section class="hero hero-sm christmas-preview">
    <div class="hero-copy">
      <div class="kicker">CHRISTMAS 2026　·　圣诞特辑</div>
      <h1>把<span class="accent">明天见</span>攒成永远</h1>
      <p class="lead">また明日を、ひとつずつ。</p>
      <p>这个平安夜，火羽说，不用许下永远的誓言。</p>
      <div class="xmas-bgm" id="bgmXmas" aria-label="圣诞特别背景音乐">
        <div class="xmas-bgm-head">
          <span class="music-stamp" aria-hidden="true"><span class="player-bell"></span></span>
          <div class="xmas-bgm-meta">
            <small>BEFORE METEOR</small>
            <strong>星芒祭 <span lang="en">Starlight Celebration</span></strong>
            <em>植松伸夫 &amp; 成田勤</em>
          </div>
        </div>
        <div class="xmas-bgm-row">
          <button class="xmas-bgm-play" id="xmasPlay" type="button" aria-label="播放背景音乐" aria-pressed="false"><span class="bgm-ico" aria-hidden="true"></span></button>
          <div class="xmas-bgm-seek">
            <input class="bgm-bar" id="xmasBar" type="range" min="0" max="1000" step="1" value="0" aria-label="播放进度">
          </div>
          <span class="bgm-time"><span id="xmasNow">0:00</span> / <span id="xmasDur">--:--</span></span>
          <button class="bgm-loop is-on" id="xmasLoop" type="button" aria-pressed="true" title="循环播放"><span aria-hidden="true">&#8635;</span></button>
          <input class="bgm-volume" id="xmasVol" type="range" min="0" max="100" step="1" value="30" aria-label="背景音乐音量">
          <span class="bgm-vol-num" id="xmasVolNum">30</span>
        </div>
      </div>
    </div>
  </section>
  <section class="xmas-body">
    <p role="status">正在展开两夜的圣诞来信…</p>
  </section>`;
  setFoot();
  const body = app.querySelector('.xmas-body');
  const sessions = keys.map(key=>D.sessions.findIndex(s=>s.key===key));
  const diaries = keys.map(key=>D.diary.find(d=>d.key===key));
  Promise.all([loadQuotes(), ...sessions.map(id=>loadSession(id)), ...diaries.map(d=>loadDiaryBody(d))])
    .then(([quotes, r20, r24, d20, d24])=>{
      if (tok !== pageTok) return;
      renderLetters(body, quotes, [r20,r24], [d20,d24]);
    }).catch(error=>{
      if (tok !== pageTok) return;
      console.error(error);
      body.textContent = '圣诞来信未能完整载入，请刷新页面重试。';
    });
}
