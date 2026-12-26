import { ui } from '../core/i18n.js';
import { D, loadDiaryBody, loadQuotes, loadSession } from '../core/data.js';
import { app, pageTok, setFoot } from '../core/view.js';
import { renderLetters } from './christmas-story.js';

const keys = ['2026-12-20_0018','2026-12-24_0015','2026-12-25_0019'];

export function renderChristmas() {
  const tok = pageTok;
  app.innerHTML = `<section class="hero hero-sm christmas-preview">
    <div class="hero-copy">
      <div class="kicker"><a href="#/extras">${ui('‹ 番外編')}</a>　·　CHRISTMAS 2026</div>
      <h1>把<span class="accent">明天见</span>攒成永远</h1>
      <p class="lead">また明日を、ひとつずつ。</p>
      <p>圣诞前四天的礼拜堂、平安夜那句不用发誓的约定，还有圣诞夜的生日与线上派对。</p>
      <div class="xmas-bgm" id="bgmXmas" aria-label="${ui('圣诞特别背景音乐')}">
        <div class="xmas-bgm-head">
          <span class="music-stamp" aria-hidden="true"><span class="player-bell"></span></span>
          <div class="xmas-bgm-meta">
            <small>BEFORE METEOR</small>
            <strong>星芒祭 <span lang="en">Starlight Celebration</span></strong>
            <em>植松伸夫 &amp; 成田勤</em>
          </div>
        </div>
        <div class="xmas-bgm-row">
          <button class="xmas-bgm-play" id="xmasPlay" type="button" aria-label="${ui('播放背景音乐')}" aria-pressed="false"><span class="bgm-ico" aria-hidden="true"></span></button>
          <div class="xmas-bgm-seek">
            <input class="bgm-bar" id="xmasBar" type="range" min="0" max="1000" step="1" value="0" aria-label="${ui('播放进度')}">
          </div>
          <span class="bgm-time"><span id="xmasNow">0:00</span> / <span id="xmasDur">--:--</span></span>
          <button class="bgm-loop is-on" id="xmasLoop" type="button" aria-pressed="true" title="${ui('循环播放')}"><span aria-hidden="true">&#8635;</span></button>
          <input class="bgm-volume" id="xmasVol" type="range" min="0" max="100" step="1" value="30" aria-label="${ui('背景音乐音量')}">
          <span class="bgm-vol-num" id="xmasVolNum">30</span>
        </div>
      </div>
    </div>
  </section>
  <section class="xmas-body">
    <p role="status">${ui('正在展开三夜的圣诞来信…')}</p>
  </section>`;
  setFoot();
  const body = app.querySelector('.xmas-body');
  const sessions = keys.map(key=>D.sessions.findIndex(s=>s.key===key));
  const diaries = keys.map(key=>D.diary.find(d=>d.key===key));
  Promise.all([loadQuotes(), ...sessions.map(id=>loadSession(id)), ...diaries.map(d=>loadDiaryBody(d))])
    .then(([quotes, ...rest])=>{
      if (tok !== pageTok) return;
      renderLetters(body, quotes, rest.slice(0, keys.length), rest.slice(keys.length));
    }).catch(error=>{
      if (tok !== pageTok) return;
      console.error(error);
      body.textContent = ui('圣诞来信未能完整载入，请刷新页面重试。');
    });
}
