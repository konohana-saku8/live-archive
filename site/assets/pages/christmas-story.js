import { ui } from '../core/i18n.js';
// 按场次日期与直播时间选录，末颗星为圣诞夜原话。
const nights = [
  ["11-12","01:03:27","おやすみまた","晚安，回头见！"],
  ["11-13","01:04:00","あったかくして寝て寝てね。おやすみお疲れ様でした","盖好被子好好睡哦。晚安，辛苦了。"],
  ["11-19","01:01:58","ゆっくり休みましょう。おやすみ、お疲れ様でした。","好好休息吧。晚安，辛苦了。"],
  ["11-25","01:01:56","ゆっくり休んでください じゃあねバイバイ","请好好休息，拜拜"],
  ["12-04","01:03:45","急いで寝ましょう。おやすみお疲れ様でした。","赶紧睡吧，晚安，辛苦了"],
  ["12-10","01:02:54","おやすみお疲れ様でした ばいばーい","晚安辛苦了拜拜"],
  ["12-16","01:01:48","おやすみまたねバイバイ みんなもゆっくり休んでください","晚安再见拜拜 大家也好好休息吧"],
  ["12-22","01:02:55","お疲れ様でした。おやすみ。","辛苦了。晚安。"],
  ["12-23","01:03:06","みんなもゆっくり休んでください お疲れ様でしたおやすみ","大家也好好休息 辛苦了晚安"],
  ["12-24","01:00:54","また明日っていうのをね 繋いでいけばいい","只要把“明天见”这句话接下去就好了"],
  ["12-25","01:03:38","おやすみまたねバイバイ","晚安，回头见，拜拜"]
];
import { esc } from '../core/format.js';

import { quoteRefs } from '../features/quote-refs.js';

// 每段按起止时间完整截取，保留同一秒内的多句原话。
const chapters = [
  [
    ['下周就是圣诞节了','00:21:25','00:21:39'],
    ['圣诞节有直播吗？','00:29:17','00:31:02'],
    ['商人的节日','00:31:07','00:34:09',4],
    ['肯德基炸陆行鸟','00:34:10','00:36:52',5],
    ['炸鸡要提前预约','00:37:26','00:39:02'],
    ['礼拜堂里的烛光','00:39:03','00:41:41',6],
    ['圣诞老人，去孩子们那里吧','00:41:49','00:42:15'],
    ['骑着小猪的圣诞老人','00:43:27','00:44:25'],
    ['比平时更正式的礼拜','00:45:19','00:45:50'],
    ['小豚奔向明天','01:00:14','01:01:13'],
  ],[
    ['今天是圣诞节的前一天','00:15:33','00:18:06',0],
    ['苹果的苹，平安的平','00:19:34','00:22:15'],
    ['这张背景，你还记得吗？','00:22:16','00:24:02',2],
    ['圣诞帽适合我吗？','00:24:03','00:27:50',5],
    ['明年的平安夜也请多关照','00:27:51','00:28:37',3],
    ['不用被约定绑住','00:31:23','00:32:10'],
    ['普通的一天','00:33:58','00:35:16'],
    ['希望明年也能笑着过平安夜','00:35:17','00:39:10'],
    ['已经在期待明年了？','00:39:11','00:41:18'],
    ['火鸡、炸鸡和苹果','00:41:19','00:43:00',7],
    ['礼物上要系铃铛吗？','00:46:02','00:47:19'],
    ['太阳、地球和伯利恒之星','00:47:20','00:49:50',9],
    ['不用为了我发誓','00:49:51','00:50:34',10],
    ['谁把草莓混进了苹果里？','00:50:35','00:54:24'],
    ['把一句句明天见攒起来','00:56:37','00:57:58'],
    ['是大家自己聚过来的','00:57:59','00:58:26',12],
    ['会说话的巨大苹果','00:58:27','01:00:42'],
    ['明天，还用这个圣诞背景','01:00:43','01:02:54',13],
  ],[
    ['圣诞树刷满屏的深夜开场','00:19:28','00:20:07',0],
    ['生日刚好撞上圣诞节','00:20:14','00:20:41',1],
    ['24、25日到的礼物，和明年也在这里的约定','00:23:10','00:23:32'],
    ['圣诞快乐，劳伦斯先生','00:23:36','00:24:26'],
    ['番茄、苹果，和不是祝日的圣诞','00:25:33','00:26:15'],
    ['8万人の中から見つけてくれて','00:27:44','00:28:08'],
    ['漆黑的礼拜堂，蜡烛与赞美歌','00:30:01','00:31:10',3],
    ['各年级的圣诞歌与 Ave Verum Corpus','00:31:14','00:32:28'],
    ['女子校的由来：传教士想让女孩也受教育','00:33:24','00:34:23',4],
    ['为什么进基督教女校：制服可爱','00:34:29','00:35:21'],
    ['线上圣诞派对与在抽卡里过圣诞','00:38:00','00:39:13',5],
    ['新年才有的空气','00:42:39','00:43:12',6],
    ['圣诞巫女','00:44:02','00:44:27',7],
    ['野猪很危险，猪其实很结实，还能拉雪橇','00:44:41','00:46:04'],
    ['圣诞老人只送有形之物','00:47:07','00:47:31'],
    ['能健康地迎来今天，本身就是礼物','00:48:53','00:49:24',9],
    ['没人记得给耶稣过生日','00:50:34','00:52:03'],
    ['织田信长的那一问','00:52:09','00:53:32',10],
    ['那还不如信佛教','00:53:39','00:54:14'],
    ['ちいかわ的圣诞树兔子','00:56:25','00:57:19',11],
    ['红色SC是圣诞的颜色','00:59:00','00:59:23',12],
    ['小豚时间与今年最后一周','01:02:10','01:03:27',13],
  ]
];
const dayTitles = ['圣诞前四天 · 礼拜堂的灯','平安夜 · 大家聚过来了','圣诞节 · 圣诞生日场'];
function makeLetter([title,start,end,paragraph], records, diary, quotes) {
  const lines = records.filter(r=>r.t>=start && r.t<=end);
  const blocks = [];
  if (paragraph===0) {
    for (const post of diary.dyn || []) {
      blocks.push({type:'post',label:'开播前动态 · '+post.time,jp:post.jp,zh:post.zh});
    }
  }
  if (paragraph!=null) blocks.push({type:'diary',label:'当晚日记',zh:diary.body[paragraph]});
  const seen = new Set();
  for (const line of lines) {
    for (const q of quotes) {
      if (q.t!==line.t || seen.has(q)) continue;
      seen.add(q);
      for (const ref of quoteRefs(q)) {
        blocks.push({type:'viewer',label:(ref.kind==='dm'?'弹幕':'SC')+' · '+(ref.name || '观众'),zh:ref.text});
      }
    }
    blocks.push({type:'speech',label:line.t,jp:line.jp,zh:line.zh});
  }
  const preview = lines.find(l=>l.zh?.length>=8 && l.zh.length<=26 && !l.zh.includes(title));
  return {title,date:diary.dateLong,preview:preview?.zh,blocks:paragraphs(blocks)};
}

// 只合并相邻发言，观众引用、动态和日记始终留在原处。网页和长图共用同一份段落。
function paragraphs(blocks) {
  const result = [];
  let speech = [];
  function flush() {
    if (!speech.length) return;
    const start = speech[0].label, end = speech[speech.length-1].label;
    result.push({
      type:'speech', label:start===end ? start : start+' – '+end,
      jp:joinSpeech(speech,'jp'), zh:joinSpeech(speech,'zh')
    });
    speech = [];
  }
  for (const block of blocks) {
    if (block.type==='speech') speech.push(block);
    else { flush(); result.push(block); }
  }
  flush();
  return result;
}

function joinSpeech(lines, lang) {
  let text = '';
  for (const line of lines) {
    const part = line[lang]?.trim();
    if (!part) continue;
    if (text && !/[。！？!?、，,：:；;…～ー「『（]$/.test(text) && !/^[。！？!?、，,」』）]/.test(part)) {
      const end = lang==='jp' ? /(?:です|でした|ます|ました|だよ|だね|ですよね|ください)$/ : /[吧呢哦嘛啊呀啦哟吗]$/;
      text += end.test(text) ? '。' : (lang==='jp' ? '、' : '，');
    }
    text += part;
  }
  return text;
}

function letterHTML({title,date,blocks},index) {
  const number = String(index+1).padStart(2,'0');
  return `<article hidden class="letter tone-${index%3}" id="letter-${index+1}" tabindex="-1" aria-labelledby="cover-${index+1}">
    <div class="letter-return"><span>✦　Merry Christmas</span><button type="button" data-close>${ui('↑ 收起明信片')}</button></div>
    <header><div><small>POST CARD　/　${date}　·　NO. ${number}</small>
      <h3>${esc(title)}</h3></div>${postageHTML(title,date,index)}
    </header>
    ${blocks.map(b=>`<div class="letter-${b.type}">
      <small>${esc(b.label)}</small>
      <div>${b.jp?`<p lang="ja">${esc(b.jp)}</p>`:''}${b.zh?`<p>${esc(b.zh)}</p>`:''}</div>
    </div>`).join('')}
    <footer><button type="button" data-close>${ui('↑ 收起明信片')}</button><button type="button" data-save="${index}" aria-label="${ui('保存明信片：')}${esc(title)}">${ui('保存长图 ↓')}</button></footer>
  </article>`;
}

// 邮票线描。按内容选用烛火、铃铛、星星等图案。
const stamps = {
  tree:'M32 6 19 24h7L14 37h9L10 51h44L41 37h9L38 24h7Z M32 51v7 M24 58h16 M22 32q8 7 21 2 M19 43q11 6 25 1',
  bell:'M15 42q5-4 5-15a12 12 0 0 1 24 0q0 11 5 15l3 4H12Z M26 47a6 6 0 0 0 12 0 M29 15v-4a3 3 0 0 1 6 0v4 M18 41h28 M26 28q0-5 4-6',
  star:'M32 4 37 25 54 13 42 28 60 32 42 36 54 51 37 39 32 60 27 39 10 51 22 36 4 32 22 28 10 13 27 25Z M32 16v32 M16 32h32',
  candle:'M23 28h18v24H23Z M32 28v-5 M32 23Q20 19 34 5q-1 4 3 9 4 7-5 9Z M23 32q4-3 7 2t6-1l5-1 M14 52h36l-6 5H20Z M15 17h-5m9-7-4-4m34 11h5m-9-7 4-4',
  gift:'M11 23h42v10H11Z M15 33v20h34V33 M28 23v30m8-30v30 M32 23C7 22 14 1 26 13L32 23C57 22 50 1 38 13Z',
  apple:'M32 21C12 8 4 32 19 51q5 6 13 2 8 4 13-2C60 32 52 8 32 21Z M32 21q0-10-5-14 M33 16Q35 5 48 6 45 18 33 16Z M18 33q0-6 5-7'
};

function postageHTML(title,date,index) {
  const stamp = /苹果|草莓/.test(title) ? 'apple' : /礼拜|烛光/.test(title) ? 'candle'
    : /铃铛/.test(title) ? 'bell' : /星|明天见/.test(title) ? 'star'
    : ['tree','bell','star','gift','candle'][index%5];
  return `<span class="postage" aria-hidden="true">
      <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${stamps[stamp]}"/></svg>
      <span>HINOME</span>
    </span>
    <span class="postmark" aria-hidden="true">✦<br>${esc(date.slice(-5))}<br>❄</span>`;
}

function coverHTML(letter,index,time) {
  const title = letter.title;
  const n = index+1;
  return `<button type="button" class="postcard tone-${index%3}" id="cover-${n}" aria-controls="letter-${n}" aria-expanded="false">
    ${postageHTML(title,letter.date,index)}
    <small>POST CARD　/　${String(n).padStart(2,'0')}</small>
    <strong>${esc(title)}</strong>
    <span class="post-preview">
      <span class="post-line">${letter.preview ? '「'+esc(letter.preview)+'」' : 'Merry Christmas!'}</span>
    <span class="post-time">${time}</span>
    <svg class="village" aria-hidden="true" viewBox="0 0 440 80" preserveAspectRatio="none">
      <path fill="currentColor" opacity=".2" d="M0 66Q80 20 204 52T440 19V80H0Z"/>
      <path fill="currentColor" opacity=".44" d="M0 65Q94 80 218 47T440 54V80H0Z"/>
      <g fill="currentColor"><path d="M312 64V40L333 22L354 40V64ZM371 70V50L389 35L407 50V70Z"/>
        <path d="M241 66l12-20h-6l12-21 12 21h-6l12 20ZM272 65l14-25h-7l14-28 14 28h-7l14 25ZM400 68l15-25h-7l14-27 14 27h-7l11 25Z"/></g>
      <path fill="#ffdf91" d="M320 43h8v10h-8zM337 43h8v10h-8zM384 51h8v9h-8z"/>
      <path fill="none" stroke="#fffdf4" stroke-width="4" d="M307 42l26-22 26 22m8 9 22-18 22 18"/>
      <path fill="#fffdf4" d="M0 64Q80 48 190 61T320 60T440 65V80H0Z"/>
    </svg>
    </span>
  </button>`;
}

function nightHTML([date,time,jp,zh]) {
  return `<blockquote>
    <small>${date.replace('-','.')}　·　${time}</small>
    <p lang="ja">${esc(jp)}</p><p>${esc(zh)}</p>
  </blockquote>`;
}

export function renderLetters(root, quotes, records, diaries) {
  const letters = [];
  root.innerHTML = chapters.map((list,i)=>{
    const day = diaries[i];
    const selected = quotes.filter(q=>q.date===day.date && (q.s==null || q.s===day.s));
    // 每叠最多五张，均分余数，避免最后只剩一张。
    const stacks = Math.ceil(list.length / 5);
    const groups = Array.from({length:stacks}, (_, group)=>{
      const covers = [], panels = [];
      const start = Math.ceil(group * list.length / stacks);
      const end = Math.ceil((group+1) * list.length / stacks);
      for (const entry of list.slice(start,end)) {
        const letter = makeLetter(entry,records[i],day,selected);
        const index = letters.push(letter)-1;
        covers.push(coverHTML(letter,index,entry[1]));
        panels.push(letterHTML(letter,index));
      }
      return `<div class="post-stack">${covers.join('')}</div>${panels.join('')}`;
    });
    return `<section class="letters-day">
      <h2><small>${day.dateLong}</small>${dayTitles[i]}</h2>
      <div class="postcards">${groups.join('')}</div>
    </section>`;
  }).join('')+`<details class="letters-end">
    <summary>✦　尾声 · 十一个夜晚的晚安</summary>
    <div class="star-tree" aria-hidden="true">★<br>✦　✦<br>✦　✦　✦<br>✦　✦　✦　✦</div>
    <div class="night-letter">
      ${nights.map(nightHTML).join('')}
      <footer>
        <p>谢谢你们聚在这里。</p>
        <h3>ひのめ，晚安，明天见。</h3>
      </footer>
    </div>
  </details>`;

  let current;
  function toggle(cover) {
    const closing = current === cover;
    if (current) {
      current.setAttribute('aria-expanded','false');
      document.getElementById(current.getAttribute('aria-controls')).hidden = true;
    }
    current = closing ? null : cover;
    const panel = document.getElementById(cover.getAttribute('aria-controls'));
    cover.setAttribute('aria-expanded',String(!closing));
    panel.hidden = closing;
    const target = closing ? cover : panel;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:closing?'center':'start',behavior:'instant'});
  }
  const deepLink = Number(location.hash.split('/')[2]);
  const initial = root.querySelectorAll('.postcard')[deepLink-1];
  if (initial) toggle(initial);
  root.addEventListener('click',event=>{
    const cover = event.target.closest('.postcard');
    if (cover) toggle(cover);
    if (current && event.target.closest('[data-close]')) toggle(current);
    const button = event.target.closest('[data-save]');
    if (button) saveLetter(letters[Number(button.dataset.save)]);
  });
  root.addEventListener('keydown',event=>{
    if (event.key==='Escape' && current) toggle(current);
  });
}

// 导出只在保存时排版。长卡按总高度等比缩小，避免浏览器截掉尾部。
function saveLetter({title,date,blocks}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = size=>size+'px "Microsoft YaHei","Yu Gothic",sans-serif';
  const rows = [];
  let y = 70;
  function write(value,size,color) {
    if (!value) return;
    ctx.font = font(size);
    function add(text) {
      y += Math.ceil(size*1.5);
      rows.push({text,size,color,y});
    }
    for (const paragraph of value.split('\n')) {
      let row = '';
      for (const char of paragraph) {
        if (ctx.measureText(row+char).width>916) {
          add(row);
          row = '';
        }
        row += char;
      }
      if (row) add(row);
    }
  }
  write('✦　HINOME　/　'+date,30,'#ffda97');
  write(title,53,'#fff3dc');
  for (const b of blocks) {
    y += 30;
    write(b.label,28,'#efba83');
    write(b.jp,36,'#fff8ed');
    write(b.zh,36,b.type==='viewer'?'#ffc6bc':'#f4deac');
  }
  y += 40;
  write('Merry Christmas　·　火羽ひのめ',32,'#ffda97');
  const height = y+85;
  const scale = Math.min(1,15000/height);
  canvas.width = Math.ceil(1080*scale);
  canvas.height = Math.ceil(height*scale);
  ctx.scale(scale,scale);
  ctx.fillStyle = '#102e30';
  ctx.fillRect(0,0,1080,height);
  ctx.strokeStyle = '#dab673';
  ctx.strokeRect(32,32,1016,height-64);
  for (const row of rows) {
    ctx.fillStyle = row.color;
    ctx.font = font(row.size);
    ctx.fillText(row.text,82,row.y);
  }
  const link = document.createElement('a');
  link.href = canvas.toDataURL();
  link.download = date+'-'+title+'.png';
  link.click();
}
