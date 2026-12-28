import { ui, tr } from '../core/i18n.js';
import { app, setFoot, onPageLeave, pageTok } from '../core/view.js';
import cover from '../models/dango.webp';
import './dango.css';

export const dangoTitle=tr('火羽团子','ひのめ団子','Hinome Dango');

const sunrise = `
<svg viewBox="0 0 132 72" role="img" aria-hidden="true">
<defs>
<linearGradient id="hgSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2350"/><stop offset=".52" stop-color="#8c5a7e"/><stop offset=".78" stop-color="#f1b184"/><stop offset="1" stop-color="#f8d7ad"/></linearGradient>
<linearGradient id="hgWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e7a289"/><stop offset="1" stop-color="#6d4a70"/></linearGradient>
<radialGradient id="hgSun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff8e1"/><stop offset=".62" stop-color="#ffe1a6"/><stop offset="1" stop-color="#ffc07a" stop-opacity="0"/></radialGradient>
</defs>
<rect width="132" height="72" fill="url(#hgSky)"/>
<circle cx="78" cy="42" r="16" fill="url(#hgSun)"/>
<circle cx="78" cy="42" r="6.4" fill="#fff6dd"/>
<path d="M0 45 L18 35 L34 43 L52 33 L70 44 L88 36 L106 44 L120 39 L132 45 V52 H0Z" fill="#6b4a72" opacity=".8"/>
<rect y="46" width="132" height="26" fill="url(#hgWater)"/>
<g fill="#fff3d8" opacity=".55"><rect x="73" y="49" width="10" height="1.4" rx=".7"/><rect x="70" y="53" width="16" height="1.4" rx=".7"/><rect x="74" y="57" width="8" height="1.2" rx=".6"/><rect x="71" y="61" width="14" height="1.2" rx=".6"/><rect x="75" y="65" width="6" height="1" rx=".5"/></g>
<g fill="#a5311f"><rect x="52" y="24" width="3.2" height="24" rx="1"/><rect x="75" y="24" width="3.2" height="24" rx="1"/></g>
<path d="M46 20 Q65 15.5 84 20 L84 24 Q65 19.6 46 24 Z" fill="#d64a2f"/>
<rect x="49" y="27" width="32.4" height="2.8" rx="1.4" fill="#c43f27"/>
<rect x="62.2" y="22.2" width="5.6" height="5" rx=".8" fill="#f1c07a" stroke="#a5311f" stroke-width=".9"/>
<path d="M0 46 H132 V52 H0Z" fill="#3a2a4f" opacity=".25"/>
</svg>`;

export function extrasHTML(compact = false) {
  const heading = compact
    ? `<h2><a href="#/extras">${ui('番外')} <span aria-hidden="true">›</span></a></h2>`
    : `<h1>${ui('番外')}</h1>`;
  return `<section class="extras${compact ? ' extras-compact' : ''}">
    <div class="extras-heading">${heading}</div>
    <div class="extras-grid">
      <a class="extra-card extra-mail" href="#/christmas">
        <span class="extra-art" aria-hidden="true"><i>✦</i><i>❄</i><i>✧</i></span>
        <span class="extra-copy"><strong>${ui('圣诞特辑')}</strong><span>把「明天见」一句句攒下去</span>
          <small>${ui('读明信片　→')}</small></span>
      </a>
      <a class="extra-card extra-sky" href="#/gate">
        <span class="extra-art" aria-hidden="true">${sunrise}</span>
        <span class="extra-copy"><strong>明日へ</strong><span>走过每一夜，推开明天的门</span>
          <small>${ui('启程　→')}</small></span>
      </a>
      <a class="extra-card extra-dango" href="#/dango">
        <span class="extra-art"><img src="${cover}" alt=""></span>
        <span class="extra-copy"><strong>${dangoTitle}</strong>
          <span>${tr('戳一戳，看看谁在头顶','頭の上にいるのはだれ？','Who’s sitting on top?')}</span>
          <small>${tr('玩一玩　→','遊んでみる　→','Play　→')}</small></span>
      </a>
    </div>
  </section>`;
}

export function renderExtras() {
  app.innerHTML = extrasHTML();
  setFoot();
}

export async function renderDango(){
  const token=pageTok;
  const repo='https://github.com/konohana-saku8/hinome-dango';
  app.innerHTML=`<section class="dango">
    <a href="#/extras">‹　${ui('番外')}</a>
    <div class="dango-header">
      <h1>${dangoTitle}</h1>
      <div><a href="${repo}" target="_blank" rel="noopener">GitHub ↗</a>
        <a href="${repo}/releases/latest" target="_blank" rel="noopener">${tr('下载离线版','ダウンロード','Download')} ↓</a></div>
    </div>
    <div class="dango-box">
      <div class="dango-stage">
        <div class="dango-styles" role="group" aria-label="${tr('造型','衣装','Style')}" hidden></div>
        <div class="dango-view"><img src="${cover}" alt="${dangoTitle}"></div>
        <div class="dango-options"><button class="dango-pig" hidden></button></div>
        <p role="status">${ui('正在载入…')}</p>
      </div>
      <div class="dango-faces" role="group" aria-label="${tr('表情','表情','Expressions')}" hidden></div>
    </div>
  </section>`;
  setFoot();
  const box=app.querySelector('.dango-box');
  try{
    const {mountDango}=await import('./dango.js');
    if(token===pageTok)onPageLeave(mountDango(box));
  }catch(err){
    if(token!==pageTok)return;
    console.error(err);
    box.querySelector('p').textContent=tr('互动预览加载失败，请确认浏览器支持 WebGL 2 后刷新。','WebGL 2 を有効にして再読み込みしてください。','Enable WebGL 2 and reload to try the interactive preview.');
  }
}
