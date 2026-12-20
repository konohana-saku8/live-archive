import { D } from '../core/data.js';
import { app, setFoot } from '../core/view.js';
import { esc, num } from '../core/format.js';

/* ---------- about ---------- */
function renderAbout() {
  var diaryN = D.meta.diaryCount || (D.diary ? D.diary.length : 0);
  app.innerHTML =
    '<section class="about">' +
      '<div class="kicker">ABOUT THIS ARCHIVE</div>' +
      '<h2>关于<span class="accent">这份存档</span></h2>' +
      '<p class="about-lead">把 <b>' + esc(D.meta.streamer) + '</b> 直播里说过的话留下来：逐字稿、每场日记、' +
        '值得单独记下的段落。中日对照，按场次整理，可全文检索。</p>' +
      '<div class="facts">' +
        '<div><b>' + D.meta.sessionCount + '</b><span>场直播</span></div>' +
        '<div><b>' + num(D.meta.total) + '</b><span>条记录</span></div>' +
        '<div><b>' + D.meta.quoteCount + '</b><span>段摘录</span></div>' +
        '<div><b>' + diaryN + '</b><span>篇日记</span></div>' +
        '<div><b>' + (D.meta.dynamicCount || 0) + '</b><span>条动态</span></div>' +
        '<div class="range">' + D.meta.firstDate + ' — ' + D.meta.lastDate + '</div>' +
      '</div>' +

      '<div class="box"><h3>主播与直播</h3>' +
        '<p>主播 <b>' + esc(D.meta.streamer) + '</b>　B 站主页：' +
          '<a href="https://space.bilibili.com/2094031249" target="_blank" rel="noopener">space.bilibili.com/2094031249</a></p>' +
        '<p>直播间：' +
          '<a href="https://live.bilibili.com/22748536" target="_blank" rel="noopener">live.bilibili.com/22748536</a></p>' +
        '<p>本站是个人维护的非官方记录，与主播本人、B 站官方均无关。</p>' +
      '</div>' +

      '<div class="box"><h3>这里有什么</h3>' +
        '<p><b>逐字稿</b>　按场次排列的中日对照记录，可全文检索。</p>' +
        '<p><b>日记</b>　每场一篇，记当晚的话题、观众来信与随口讲到的小知识。</p>' +
        '<p><b>动态</b>　B 站公开动态的中日对照，附在各自那篇日记开头。</p>' +
        '<p><b>摘录</b>　从各场挑出的完整段落，保留中日原文与语境说明。</p>' +
      '</div>' +

      '<div class="box warn"><h3>引用前请留意</h3>' +
        '<p>逐字稿与译文由自动识别、自动翻译生成；11 月 16 日起的场次已逐条人工校对，更早场次尚未逐条校对，仍可能有误听、断句和专名偏差。' +
          '逐字稿适合当检索索引，不是可靠引文。</p>' +
        '<p>日记与摘录经人工整理，仍可能与原话有出入。要确认她到底说了什么，请回原直播核对。</p>' +
        '<p>直播内容的著作权归主播所有。若主播或相关权利人要求，本站会删除相应内容。</p>' +
      '</div>' +
    '</section>';
  setFoot();
}

export { renderAbout };
