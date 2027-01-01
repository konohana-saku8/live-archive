import { ui, tr, siteTitle } from '../core/i18n.js';
import { D } from '../core/data.js';
import { app, setFoot, pageTok, loadingPage, failPage } from '../core/view.js';
import { esc, num } from '../core/format.js';
import './hinome-book.css';

/* ---------- about ---------- */
function renderAbout() {
  var diaryN = D.meta.diaryCount || (D.diary ? D.diary.length : 0);
  app.innerHTML = `
    <section class="about about-profile" aria-labelledby="hinome-title">
      <div class="kicker">${ui('01　／　角色设定')}</div>
      <div class="hinome-profile">
        <div>
          <h1 id="hinome-title">${esc(D.meta.streamer)}</h1>
          <p class="about-lead">《最终幻想 XIV》的<span class="accent">光之战士</span></p>
          <dl>
            <dt>${ui('日语名')}</dt><dd lang="ja">火羽ひのめ</dd>
            <dt>${ui('中文名')}</dt><dd>待定（出道时）</dd>
            <dt>${ui('生日')}</dt><dd><a href="#/about/book?p=3">${tr('10 月 12 日','10 月 12 日','October 12')}</a></dd>
            <dt>${ui('身高')}</dt><dd><a href="#/about/book?p=4">163 cm</a></dd>
            <dt>${ui('首次试播')}</dt><dd>2021 年 1 月 26 日</dd>
          </dl>
          <a class="hinome-book-link" href="#/about/book">${ui('大小姐的设定集')} <span aria-hidden="true">→</span></a>
        </div>
        <figure class="hinome-debut">
          <a href="brand/hinome-debut.png" target="_blank" rel="noopener" aria-label="${ui('查看火羽初代立绘原图')}">
            <img src="brand/hinome-debut.png" width="320" height="452" alt="火羽初代全身立绘，双马尾配红色花饰，身穿红金色花纹短裙与红靴">
          </a>
          <figcaption>${ui('初代立绘')}<small>${ui('图源 · 导游的 NGA 出道帖')}</small></figcaption>
        </figure>
      </div>
      <div class="hinome-origin">
        <h3>从「TT 式」到 B 站</h3>
        <p>那时，《最终幻想 XIV》国际服刚更新。高难副本 12S 里有一段需要全队配合走位，稍不留神就会损失不少输出。一位中国玩家在 B 站分享了<a href="https://b23.tv/16LWgH" target="_blank" rel="noopener">一套新打法</a>。很快，国际服的队伍招募里到处都写着「TT 式」「bilibili lion」「中国式」。</p>
        <p>火羽和野队靠这套打法过了 12S。她想向中国玩家道谢，就在 B 站私信了「导游」，请教怎么开直播。导游问她要不要也听听字幕组和收益的事，她说先试播，其他的以后再聊。</p>
        <blockquote>
          <p><b>火羽</b>我真的很希望来 bilibili 交朋友，认识中国的光之战士！</p>
          <p><b>导游</b>愿母水晶的加护保佑你！</p>
          <p><b>火羽</b>难道……导游桑也是光之战士吗！！！</p>
        </blockquote>
        <small>节选自 47svg 于 2021 年 1 月 26 日发布的 <a href="https://bbs.nga.cn/read.php?tid=25277396&amp;rand=57" target="_blank" rel="noopener">NGA 出道介绍帖 ↗</a></small>
      </div>
      <div class="hinome-links">
        <a href="https://space.bilibili.com/2094031249" target="_blank" rel="noopener">${ui('B 站主页 ↗')}</a>
        <a href="https://live.bilibili.com/22748536" target="_blank" rel="noopener">${ui('直播间 22748536 ↗')}</a>
      </div>
    </section>
    <section class="about about-archive" aria-labelledby="archive-title">
      <div class="kicker">02　／　ABOUT THIS ARCHIVE</div>
      <h2 id="archive-title">${tr('关于<span class="accent">本站</span>','このサイトについて','About this site')}</h2>
      <p class="about-lead">这里收藏了 ${esc(D.meta.streamer)} 的直播逐字稿、每场日记和摘录。中日对照，按场次整理，支持全文检索。</p>
      <p>本站由个人维护，与主播本人及哔哩哔哩官方无关。</p>` +
      '<div class="facts">' +
        '<div><b>' + D.meta.sessionCount + `</b><span>${ui('场直播')}</span></div>` +
        '<div><b>' + num(D.meta.total) + `</b><span>${ui('条记录')}</span></div>` +
        '<div><b>' + D.meta.quoteCount + `</b><span>${ui('段摘录')}</span></div>` +
        '<div><b>' + diaryN + `</b><span>${ui('篇日记')}</span></div>` +
        '<div><b>' + (D.meta.dynamicCount || 0) + `</b><span>${ui('条动态')}</span></div>` +
        '<div class="range">' + D.meta.firstDate + ' — ' + D.meta.lastDate + '</div>' +
      '</div>' +

      `<div class="box"><h3>${ui('这里有什么')}</h3>` +
        `<p><b>${ui('逐字稿')}</b>　按场次排列的中日对照记录，可全文检索。</p>` +
        `<p><b>${ui('日记')}</b>　每场一篇，记当晚的话题、观众来信与随口讲到的小知识。</p>` +
        `<p><b>${ui('动态')}</b>　B 站公开动态的中日对照，附在各自那篇日记开头。</p>` +
        `<p><b>${ui('摘录')}</b>　从各场挑出的完整段落，保留中日原文与语境说明。</p>` +
      '</div>' +

      `<div class="box warn"><h3>${ui('引用前请留意')}</h3>` +
        '<p>逐字稿与译文由自动识别、自动翻译生成。11 月 16 日起的场次已逐条人工校对，更早场次尚未逐条校对，仍可能有误听、断句和专名偏差。' +
          '逐字稿适合当检索索引，不是可靠引文。</p>' +
        '<p>日记与摘录经人工整理，仍可能与原话有出入。要确认她到底说了什么，请回原直播核对。</p>' +
        '<p>直播内容的著作权归主播所有。若主播或相关权利人要求，本站会删除相应内容。</p>' +
      '</div>' +
    '</section>';
  setFoot();
}

async function openBook(query) {
  const tok = pageTok;
  const title = ui('大小姐的设定集');
  document.title = title + ' · ' + siteTitle(D.meta.title);
  loadingPage('火羽ひのめ', title);
  try {
    const { renderBook } = await import('./hinome-book.js');
    if (tok === pageTok) renderBook(query);
  } catch (error) {
    console.error(error);
    if (tok === pageTok) failPage(tr('设定集没能加载，请刷新重试。','読み込めませんでした。再読み込みしてください。','Could not load the book. Please refresh.'));
  }
}

export { renderAbout, openBook };
