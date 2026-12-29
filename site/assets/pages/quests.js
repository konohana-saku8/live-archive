import { D } from '../core/data.js';
import { app, setFoot } from '../core/view.js';
import { tr, ui } from '../core/i18n.js';
import './quests.css';
import { origins } from './quest-origins.js';

const seaSources = [
  ['火羽ひのめ', 'FF11 配信ご視聴ありがとうございました！', 'X · 2026.12.26', 'https://x.com/hinomedayo/status/2136667413966204979'],
  ['FF11用語辞典', 'クラーケンクラブ', 'Kraken Club', 'https://wiki.ffo.jp/html/2825.html'],
  ['FF11用語辞典', '南海の魔神', 'Up in Arms', 'https://wiki.ffo.jp/html_2006/8733.html'],
  ['FF11用語辞典', 'ムーンオーブ', 'Moon Orb', 'https://wiki.ffo.jp/html/5101.html'],
  ['FF11用語辞典', '獣人印章', "Beastmen’s Seal", 'https://wiki.ffo.jp/html/530.html'],
  ['SQUARE ENIX', '2006.12.19 バージョンアップ', 'FINAL FANTASY XI · 2006.12.19', 'https://www.playonline.com/pcd/update/ff11/20061219j0YTK1/detail.html'],
  ['SQUARE ENIX', 'FINAL FANTASY XI Update', 'PlayOnline · 2006.12.20', 'https://www.playonline.com/ff11eu/polnews/news9328.shtml']
];
const name = () => ui('支线');

const compass = `<svg aria-hidden="true" viewBox="0 0 140 140" fill="none" stroke="currentColor">
  <circle cx="70" cy="70" r="58"/><circle cx="70" cy="70" r="51" stroke-dasharray="1 4.34" stroke-width="4"/>
  <path d="M70 1V20M70 120V139M1 70H20M120 70H139M28 28L112 112M28 112L112 28" opacity=".65"/>
  <path d="M70 19L78 62L121 70L78 78L70 121L62 78L19 70L62 62Z"/>
  <g transform="rotate(32 70 70)"><path d="M70 8L81 70 70 132 59 70Z" fill="#782339"/><path d="M70 8L81 70H59Z" fill="currentColor"/></g>
  <circle cx="70" cy="70" r="5" fill="#ffedb7"/></svg>`;

const keyArt = `<svg aria-hidden="true" viewBox="0 0 140 140" fill="none" stroke="currentColor">
  <circle cx="70" cy="70" r="59" stroke-dasharray="1 5.18" stroke-width="3"/>
  <circle cx="70" cy="70" r="53"/>
  <g transform="rotate(40 70 70)" stroke-width="3" stroke-linejoin="round">
    <path d="M66 61v57h8v-6h13v-7h-6v-5h6v-7H74V61Z"/>
    <path d="M70 64C39 64 43 35 57 35Q70 12 83 35C97 35 101 64 70 64Z"/>
    <path d="M70 35l7 10-7 10-7-10Z" fill="currentColor"/>
    <path d="M61 69h18m-18 5h18"/>
  </g>
  <path fill="currentColor" d="M43 32l2 9 8 2-8 2-2 9-2-9-8-2 8-2ZM103 80l2 7 6 2-6 2-2 7-2-7-6-2 6-2Z"/>
</svg>`;

const quests = [
  ...origins,
  {id:'002', relatedId:'001', title:'九十四把钥匙，和新年的约定', art:keyArt, content:festival, quote:'猜对了百分之九十九。',
    brief:'还差六把就能凑齐一百把。大小姐说的新年「福袋」，究竟要怎么开？'},
  {id:'001', relatedId:'002', title:'七亿吉尔的梦想', art:compass, content:sea, quote:'明年一定想和看直播的大家一起，亲眼看到海妖棍掉下来的那一刻！',
    brief:'一根单手棍，六十枚兽人印章。火羽为什么还想再去一次「南海」？'}
].map(q=>({topic:'FINAL FANTASY XI', date:'2026.12.26', ...q}));

function board() {
  return `<section class="quest-board">
    <div class="kicker">HINOME’S WORLD</div>
    <h1>${tr('大小姐的世界','ひのめの世界','Hinome’s World')}</h1>
    <p>${tr('从大小姐的只言片语，走进她喜欢的世界。','配信のひと言から、彼女の好きな世界へ。','Follow a passing remark into the worlds Hinome loves.')}</p>
    <div class="quest-grid">
      ${quests.map(({id,title,art,brief,topic,quote})=>`<a class="quest-ticket" href="#/quests/${id}">
        <div class="quest-art">${art}<small>${topic}</small></div>
        <div class="quest-brief" lang="zh-CN">
          <div class="quest-id">No. ${id}</div>
          <h2>${title}</h2>
          <p>${brief}</p>
        </div>
        <div class="quest-clip" lang="zh-CN">「${quote}」<span aria-hidden="true">↗</span></div>
      </a>`).join('')}
    </div>
  </section>`;
}

// 页内引用使用按钮，避免改写站点的 hash 路由。文末条目直接链接原资料。
function cite(...numbers) {
  return numbers.map(n=>`<sup><button type="button" data-cite="${n}" aria-label="${tr('查看来源','出典を見る','View source')} ${n}">[${n}]</button></sup>`).join('');
}
function post(source, original, translation) {
  const [author,,detail,url] = source;
  return `<blockquote class="quest-post">
    <header><img src="brand/favicon.png" alt="" width="30" height="30"/>
      <a href="${url}" target="_blank" rel="noopener">${author} <small>@hinomedayo</small> ↗</a>
      <small>${detail}</small>
    </header>
    <div lang="ja">${original}</div>
    <div class="quest-translation" lang="zh-CN">${translation}</div>
  </blockquote>`;
}

function sea() {
  const sources = seaSources;
  return {sources, body:`
      <p>火羽在直播结束后写了四行字。第一行道谢，第二行说这次又没掉，第三行已经约好了明年。最后一行，是她给自己留的任务。${cite(1)}</p>
      ${post(sources[0], 'FF11配信ご視聴ありがとうございました！<br>さすがに7億ギルで取引される超激レアアイテム、簡単には出てくれない<br>来年こそ視聴者の皆さんとクラクラドロップの瞬間を見たい！<br>来年の南海チャレンジのためにまた獣人印章集めておきます！', '谢谢大家来看 FF11 的直播！<br>不愧是交易价高达七亿吉尔的超稀有道具，果然没那么容易掉啊。<br>明年一定想和看直播的大家一起，亲眼看到海妖棍掉下来的那一刻！<br>为了明年再战「南海」，我会提前把兽人印章攒起来的！'+cite(1))}
      <h2>七亿吉尔，买的是什么？</h2>
      <p>「クラクラ」是玩家给「クラーケンクラブ」（Kraken Club，本文译作「海妖棍」）起的简称。这是一根 63 级就能装备的单手棍。翻开它的属性栏，最惹眼的只有一行小字——「時々2-8回攻撃」。平常挥一下的工夫，这根棍子有时能连打两到八下。${cite(2)}</p>
      <p>吉尔是《最终幻想 XI》里的货币。七亿是火羽在这条动态里提到的交易价，原帖没有指明服务器和成交时间。她想和大家一起见证的，是打完一场仗，战利品里恰好出现那一行名字。${cite(1)}</p>
      <h2>下一趟「南海」，从六十枚印章开始</h2>
      <p>「南海チャレンジ」指的是挑战战场「南海の魔神」。英文版叫 <i>Up in Arms</i>。进入战场后，最多三名玩家有十五分钟时间，对付一只名叫 Fe’e 的头足类怪物。赢了才有机会拿到那根棍子。${cite(2,3)}</p>
      <p>这根棍子最早由名叫 Lord of Onzozo 的怪物掉落。争抢它的玩家太多，引发了纠纷。2006 年 12 月 19 日，官方宣布把它从这只怪物的战利品里移除。第二天的更新公告补上了下落——它被放进了「南海の魔神」的奖励里。${cite(6,7)}</p>
      <p>再打一次，得先备好入场用的宝珠。玩家把六十枚兽人印章交给朱诺港的 Shami，换一颗月之宝珠，再带到「ワールンの祠」开启战斗。这就解释了她为什么在年末惦记着攒印章。${cite(3,4,5)}</p>
      <p>玩家资料里流传着几种不同的掉率说法，辞典也把这些数字列为传闻。能确定的是，交出去的六十枚印章，只换来一次机会。${cite(2,3,4)}</p>
      <p class="quest-ending">「明年一定想和看直播的大家一起，亲眼看到海妖棍掉下来的那一刻！」${cite(1)}</p>
  `};
}

function festival() {
  const session = D.sessions.find(s=>s.key==='2026-12-26_0823');
  const transcript = (time, end, label) => ['火羽ひのめ', label, `直播逐字稿 · 2026.12.26 · ${time}–${end}`,
    session ? `#/archive/${session.id}?t=${encodeURIComponent(time)}` : '#/diary/2026-12-26_0823'];
  const sources = [
    transcript('10:55:06','10:56:43','猜猜新年要开什么福袋'),
    ['FF11用語辞典','SP','スペシャルダイヤル','https://wiki.ffo.jp/html/5032.html'],
    ['SQUARE ENIX','2025.12.10 バージョンアップ情報','FINAL FANTASY XI · フェスティバルダイヤル','https://forum.square-enix.com/ffxi/threads/63630-2025.12.10バージョンアップ情報?p=671642'],
    ['SQUARE ENIX','星芒祭','FINAL FANTASY XI · ダイヤルキー #FES','https://www.playonline.com/pcd2/topics/ff11/detail/40523/detail.html'],
    transcript('10:58:57','11:00:27','百连开与箱子里的装备'),
    transcript('11:02:24','11:02:38','大家也会好奇吧')
  ];
  return {sources, body:`
      <p>12 月 26 日上午，火羽给直播间出了一道谜题。她打算新年开一场「拆福袋」的直播。在《最终幻想 XI》里，提起福袋，大家会想到什么？${cite(1)}</p>
      <blockquote lang="ja">「九十九パーセント合ってます。」<footer lang="zh-CN">「猜对了百分之九十九。」${cite(1)}</footer></blockquote>
      <p>有人猜是 SP Key。地方猜对了，箱子也猜对了。剩下那百分之一，差在钥匙上。${cite(1,2,3)}</p>
      <h2>同一个箱子，两把钥匙</h2>
      <p>在瓦纳迪尔，哥布林看管着一种叫「ゴブリンの不思議箱」的神秘宝箱。交给它的钥匙不同，能开出来的东西也跟着变。SP Key 对应的是「スペシャルダイヤル」。火羽揭晓的谜底「フェスキー」，全名叫「ダイヤルキー #FES」，对应的是节庆专属的「フェスティバルダイヤル」。${cite(1,2,3,4)}</p>
      <p>这把钥匙给了冒险者一个平时得进战场才有的机会。站在哥布林面前，也有可能拿到高难度任务战场或召唤兽战场的战利品。${cite(3)}</p>
      <h2>第十次，箱子会变成彩虹色</h2>
      <p>用 FES Key 每开十次，宝箱就会变成彩虹色。这时，开出那两类战场奖励的概率会提高。照火羽的计划，一口气开上一百次，大家就能看到十次彩虹。${cite(3,5)}</p>
      <p>开箱可以一口气开，攒钥匙却得一天一天来。拿当时正在举行的圣诞活动「星芒祭」来说，先拿齐指定小游戏的常规奖励，再去通关，就能领到一把 FES Key。按现实世界的时间算，每天只能领一把。${cite(3,4)}</p>
      <h2>还差六把</h2>
      <p>那天早上，火羽数了数手里的钥匙，已经有九十四把了。她估摸着，等到新年活动，应该还能再拿几把。凑到一百把，就在直播里一起拆。${cite(1,5)}</p>
      <p>离开箱还有些日子，她已经开始猜里面装了什么。连「クレパスクラ」系列的装备也能开出来吗？她问完，又自己接了一句。${cite(5)}</p>
      <blockquote lang="ja">「全然わかんないよ。」<footer lang="zh-CN">「我也完全不知道啊。」${cite(5)}</footer></blockquote>
      <p>几分钟后，大小姐把这个问题又抛给了直播间。${cite(6)}</p>
      <p class="quest-ending">「大家也会好奇吧？用 FES Key，究竟能开出什么来。」${cite(6)}</p>
  `};
}

function story({id,title,art,content,topic,date,updated,relatedId}) {
  const {sources,body} = content(cite,post);
  const related = quests.find(q=>q.id===relatedId);
  return `<article class="quest-story">
    <a href="#/quests">←　${name()}</a>
    <header class="quest-cover">
      <div class="quest-id">No. ${id}　 /　 ${topic}</div>
      <h1 lang="zh-CN">${title}</h1><time>${date}</time>
      ${updated ? `<time> · ${tr('更新','更新','Updated')} ${updated}</time>` : ''}${art}
    </header>
    <div class="quest-prose" lang="zh-CN">
      ${body}
    </div>
    <section class="quest-sources">
      <h2>${tr('参考资料','参考資料','References')}</h2>
      <ol>${sources.map(([author,label,detail,url],i)=>`<li id="source-${i+1}" tabindex="-1"><a href="${url}" target="_blank" rel="noopener">[${i+1}]　${author} · <span>${label}</span> ↗</a><small>${detail}</small></li>`).join('')}</ol>
      <button type="button" data-return hidden>↑ ${tr('返回引文','引用箇所に戻る','Back to citation')}</button>
    </section>
    <a class="quest-related" href="#/quests/${related.id}">${tr('接着读','次に読む','Read next')} · No. ${related.id}　<span lang="zh-CN">${related.title}</span> →</a>
  </article>`;
}

export function renderQuests(id) {
  const quest = quests.find(q=>q.id===id);
  app.innerHTML = quest ? story(quest) : board();
  const article = app.querySelector('.quest-story');
  if (article) {
    document.title = quest.title + ' · ' + document.title;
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
