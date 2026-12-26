import { app, setFoot } from '../core/view.js';
import { tr } from '../core/i18n.js';
import './quests.css';

const sources = [
  ['火羽ひのめ', 'FF11 配信ご視聴ありがとうございました！', 'X · 2026.12.26', 'https://x.com/hinomedayo/status/2136667413966204979'],
  ['FF11用語辞典', 'クラーケンクラブ', 'Kraken Club', 'https://wiki.ffo.jp/html/2825.html'],
  ['FF11用語辞典', '南海の魔神', 'Up in Arms', 'https://wiki.ffo.jp/html_2006/8733.html'],
  ['FF11用語辞典', 'ムーンオーブ', 'Moon Orb', 'https://wiki.ffo.jp/html/5101.html'],
  ['FF11用語辞典', '獣人印章', "Beastmen’s Seal", 'https://wiki.ffo.jp/html/530.html'],
  ['SQUARE ENIX', '2006.12.19 バージョンアップ', 'FINAL FANTASY XI · 2006.12.19', 'https://www.playonline.com/pcd/update/ff11/20061219j0YTK1/detail.html'],
  ['SQUARE ENIX', 'FINAL FANTASY XI Update', 'PlayOnline · 2006.12.20', 'https://www.playonline.com/ff11eu/polnews/news9328.shtml']
];
const name = () => tr('支线任务','サブクエスト','Side quests');
const title = '七亿吉尔的梦想';
const route = '#/quests/001';
const compass = `<svg aria-hidden="true" viewBox="0 0 140 140" fill="none" stroke="currentColor">
  <circle cx="70" cy="70" r="58"/><circle cx="70" cy="70" r="51" stroke-dasharray="1 4.34" stroke-width="4"/>
  <path d="M70 1V20M70 120V139M1 70H20M120 70H139M28 28L112 112M28 112L112 28" opacity=".65"/>
  <path d="M70 19L78 62L121 70L78 78L70 121L62 78L19 70L62 62Z"/>
  <g transform="rotate(32 70 70)"><path d="M70 8L81 70 70 132 59 70Z" fill="#782339"/><path d="M70 8L81 70H59Z" fill="currentColor"/></g>
  <circle cx="70" cy="70" r="5" fill="#ffedb7"/></svg>`;

function board() {
  return `<section class="quest-board">
    <div class="kicker">SIDE QUESTS</div>
    <h1>${name()}</h1>
    <p>${tr('从大小姐的只言片语，走进她喜欢的世界。','配信のひと言から、彼女の好きな世界へ。','Follow a passing remark into the worlds Hinome loves.')}</p>
    <a class="quest-ticket" href="${route}">
      <div class="quest-art">${compass}<small>FINAL FANTASY XI</small></div>
      <div class="quest-brief">
        <div class="quest-id">QUEST 001 <time>2026.12.26</time></div>
        <h2 lang="zh-CN">${title}</h2>
        <p lang="zh-CN">一根单手棍，六十枚兽人印章。火羽为什么还想再去一次「南海」？</p>
        <strong>${tr('查看任务','クエストを読む','Read quest')}　→</strong>
      </div>
    </a>
  </section>`;
}

// 页内引用使用按钮，避免改写站点的 hash 路由。文末条目直接链接原资料。
function cite(...numbers) {
  return numbers.map(n=>`<sup><button type="button" data-cite="${n}" aria-label="${tr('查看来源','出典を見る','View source')} ${n}">[${n}]</button></sup>`).join('');
}
function story() {
  return `<article class="quest-story">
    <a href="#/quests">←　${name()}</a>
    <header class="quest-cover">
      <div class="quest-id">QUEST 001　 /　 FINAL FANTASY XI</div>
      <h1 lang="zh-CN">${title}</h1><time>2026.12.26</time>${compass}
    </header>
    <div class="quest-prose" lang="zh-CN">
      <p>火羽在直播结束后写了四行字。第一行道谢，第二行说这次又没掉，第三行已经约好了明年。最后一行，是她给自己留的任务。${cite(1)}</p>
      <blockquote class="quest-post">
        <div lang="ja">FF11配信ご視聴ありがとうございました！<br>さすがに7億ギルで取引される超激レアアイテム、簡単には出てくれない<br>来年こそ視聴者の皆さんとクラクラドロップの瞬間を見たい！<br>来年の南海チャレンジのためにまた獣人印章集めておきます！</div>
        <div class="quest-translation" lang="zh-CN"><span>中文译文</span>谢谢大家来看 FF11 的直播！<br>不愧是交易价高达七亿吉尔的超稀有道具，果然没那么容易掉啊。<br>明年一定想和看直播的大家一起，亲眼看到海妖棍掉下来的那一刻！<br>为了明年再战「南海」，我会提前把兽人印章攒起来的！</div>
        <footer><a href="${sources[0][3]}" target="_blank" rel="noopener">火羽ひのめ　@hinomedayo ↗</a></footer>
      </blockquote>
      <h2>七亿吉尔，买的是什么？</h2>
      <p>「クラクラ」是玩家给「クラーケンクラブ」（Kraken Club，本文译作「海妖棍」）起的简称。这是一根 63 级就能装备的单手棍。翻开它的属性栏，最惹眼的只有一行小字——「時々2-8回攻撃」。平常挥一下的工夫，这根棍子有时能连打两到八下。${cite(2)}</p>
      <p>吉尔是《最终幻想 XI》里的货币。七亿是火羽在这条动态里提到的交易价，原帖没有指明服务器和成交时间。她想和大家一起见证的，是打完一场仗，战利品里恰好出现那一行名字。${cite(1)}</p>
      <h2>下一趟「南海」，从六十枚印章开始</h2>
      <p>「南海チャレンジ」指的是挑战战场「南海の魔神」。英文版叫 <i>Up in Arms</i>。进入战场后，最多三名玩家有十五分钟时间，对付一只名叫 Fe’e 的头足类怪物。赢了才有机会拿到那根棍子。${cite(2,3)}</p>
      <p>这根棍子最早由名叫 Lord of Onzozo 的怪物掉落。争抢它的玩家太多，引发了纠纷。2006 年 12 月 19 日，官方宣布把它从这只怪物的战利品里移除。第二天的更新公告补上了下落——它被放进了「南海の魔神」的奖励里。${cite(6,7)}</p>
      <p>再打一次，得先备好入场用的宝珠。玩家把六十枚兽人印章交给朱诺港的 Shami，换一颗月之宝珠，再带到「ワールンの祠」开启战斗。这就解释了她为什么在年末惦记着攒印章。${cite(3,4,5)}</p>
      <p>玩家资料里流传着几种不同的掉率说法，辞典也把这些数字列为传闻。能确定的是，交出去的六十枚印章，只换来一次机会。${cite(2,3,4)}</p>
      <p class="quest-ending">「明年一定想和看直播的大家一起，亲眼看到海妖棍掉下来的那一刻！」${cite(1)}</p>
    </div>
    <section class="quest-sources">
      <h2>${tr('参考资料','参考資料','References')}</h2>
      <ol>${sources.map(([author,label,detail,url],i)=>`<li id="source-${i+1}" tabindex="-1"><a href="${url}" target="_blank" rel="noopener">[${i+1}]　${author} · <span>${label}</span> ↗</a><small>${detail}</small></li>`).join('')}</ol>
      <button type="button" data-return hidden>↑ ${tr('返回引文','引用箇所に戻る','Back to citation')}</button>
    </section>
  </article>`;
}

export function renderQuests(id) {
  app.innerHTML = id === '001' ? story() : board();
  const article = app.querySelector('.quest-story');
  if (article) {
    document.title = title + ' · ' + document.title;
    const back = article.querySelector('[data-return]');
    let origin;
    article.addEventListener('click', e=>{
      const button = e.target.closest('[data-cite]');
      if (button) {
        origin = button;
        back.hidden = false;
        const item = article.querySelector('#source-' + button.dataset.cite);
        item.focus({preventScroll:true});
        item.scrollIntoView({block:'center'});
      } else if (e.target === back && origin) {
        origin.focus({preventScroll:true});
        origin.scrollIntoView({block:'center'});
      }
    });
  }
  setFoot();
}
