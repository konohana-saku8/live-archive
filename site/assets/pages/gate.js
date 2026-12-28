import { ui, tr } from '../core/i18n.js';
import { orbit, embers, tolls, passageBurst } from './gate-light.js';
import { D, loadSession, loadQuotes } from '../core/data.js';
import { app, onPageLeave, pageTok, failPage } from '../core/view.js';
import './gate.css';

import { paintDusk, paintNight, paintFireflies, paintBranches, paintBeyondBase, paintBeyondLive, paintWeather } from './gate-world.js';
import { buildProps } from './gate-props.js';
import { wishes } from './gate-wishes.js';
import { regulars } from './gate-regulars.js';

const cues = [
  ['2026-11-05_0002','00:27:38'],  ['2026-12-19_0017','00:44:27'],
  ['2026-12-15_0017','00:33:09'],  ['2026-12-15_0017','00:33:14'],
  ['2026-11-07_0016','00:42:20'],  ['2026-11-11_0904','09:41:55'],
  ['2026-10-23_2358','00:36:25'],  ['2026-11-02_1815','19:05:34'],
  ['2026-11-04_0011','00:34:05'],  ['2026-11-30_0015','00:49:41'],
  ['2026-11-05_0002','00:14:25'],  ['2026-11-17_0014','00:43:47'],
  ['2026-11-08_0000','00:42:48'],  ['2026-12-03_0018','00:54:08'],
  ['2026-11-20_0013','00:58:02'],  ['2026-11-20_0013','00:53:42'],
  ['2026-11-20_0013','00:53:45'],  ['2026-11-20_0013','00:54:00'],
  ['2026-11-20_0013','01:00:06'],  ['2026-11-25_0016','00:46:29'],
  ['2026-11-08_0000','00:43:56'],  ['2026-11-08_0000','00:44:08'],
  ['2026-11-14_0013','00:41:14'],  ['2026-12-06_0016','00:22:17'],
  ['2026-11-08_0000','00:51:58'],  ['2026-12-21_0018','00:21:03'],
  ['2026-12-14_0017','00:23:56'],  ['2026-12-14_0017','00:24:18'],
  ['2026-11-05_0002','00:19:55'],  ['2026-12-14_0017','00:32:41'],
  ['2026-11-27_0015','00:20:47'],  ['2026-11-15_0015','01:02:39'],
  ['2026-12-12_0015','00:28:56'],  ['2026-12-12_0015','00:29:00'],
  ['2026-12-12_0015','00:41:13'],  ['2026-12-12_0015','00:41:32'],
  ['2026-12-15_0017','00:39:15'],  ['2026-12-15_0017','00:39:19'],
  ['2026-12-15_0017','00:24:57'],  ['2026-12-16_0016','00:52:36'],
  ['2026-12-16_0016','00:53:28'],  ['2026-12-23_0017','01:01:46'],
  ['2026-12-23_0017','01:01:50'],  ['2026-12-23_0017','01:00:56'],
  ['2026-12-02_0017','00:41:11'],  ['2026-11-29_0016','00:35:32'],
  ['2026-12-22_0015','00:24:38'],  ['2026-11-27_0015','00:44:26'],
  ['2026-11-29_0016','00:38:38'],  ['2026-12-02_0017','00:18:41'],
  ['2026-12-24_0015','00:50:00'],  ['2026-12-24_0015','00:50:25'],
  ['2026-11-24_0014','00:52:38'],  ['2026-12-24_0015','00:58:15'],
  ['2026-12-24_0015','00:28:14'],  ['2026-12-19_0017','00:55:56'],
  ['2026-12-05_0019','00:41:53'],  ['2026-12-19_0017','00:31:41'],
  ['2026-11-20_0013','01:01:09'],  ['2026-12-21_0018','00:45:29'],
  ['2026-11-20_0013','00:52:05'],  ['2026-12-14_0017','00:59:00'],
  ['2026-12-05_0019','00:57:09'],  ['2026-12-03_0018','00:41:06'],
  ['2026-12-08_0017','01:02:11'],  ['2026-12-16_0016','00:23:54'],
  ['2026-12-22_0015','00:45:46'],  ['2026-12-22_0015','00:47:17'],
  ['2026-12-23_0017','00:57:54'],  ['2026-12-23_0017','00:58:35'],
  ['2026-12-05_0019','00:35:12'],  ['2026-11-24_0014','00:24:55'],
  ['2026-12-19_0017','00:48:46'],  ['2026-12-19_0017','00:48:55'],
  ['2026-11-20_0013','01:01:41'],  ['2026-11-20_0013','00:44:09'],
  ['2026-11-09_0006','00:23:09'],  ['2026-11-24_0014','00:25:34'],
  ['2026-11-24_0014','00:26:15'],  ['2026-12-14_0017','00:40:12'],
  ['2026-12-24_0015','00:56:48'],  ['2026-12-24_0015','00:56:54'],
  ['2026-11-20_0013','00:55:23'],  ['2026-12-24_0015','00:38:06'],
  ['2026-12-24_0015','00:38:10'],  ['2026-11-26_0014','00:17:21'],
  ['2026-11-26_0014','00:17:37'],  ['2026-11-12_0014','00:20:17'],
  ['2026-11-10_0014','01:00:55'],  ['2026-12-18_0018','00:31:54'],
  ['2026-12-18_0018','00:33:33'],  ['2026-12-18_0018','00:20:01'],
  ['2026-11-27_0015','00:53:12'],  ['2026-11-24_0014','00:53:54'],
  ['2026-11-26_0014','00:19:34'],  ['2026-11-26_0014','00:20:07'],
  ['2026-11-26_0014','00:20:28'],  ['2026-12-20_0018','01:00:46'],
  ['2026-12-16_0016','01:00:52'],  ['2026-12-15_0017','01:01:50'],
  ['2026-12-15_0017','01:01:56']
];
// 片尾题字固定收在全片最后：不随上表顺序移动，也不按左右成对轮换。
const finalCue = ['2026-12-24_0015','01:00:54'];
// 分镜以原音轨秒数为单位，播放时按媒体实际时长缩放。
const scoreLength = 257.36;
const fmt = seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
const clamp = n => Math.max(0, Math.min(1,n));
const span = (n,a,b) => Math.max(a, Math.min(b,n));
function smooth(t) { t=clamp(t); return t*t*(3-2*t); }

export async function renderGate() {
  const token = pageTok;
  const sessions = new Map(D.sessions.map(s=>[s.key,s]));
  const bgm=document.getElementById('bgmAudio');
  bgm?.pause();
  app.innerHTML = '<section class="word-gate"><p>明日へ</p></section>';
  document.body.classList.add('view-gate');
  onPageLeave(()=>document.body.classList.remove('view-gate'));
  const door = new Image();
  door.src = new URL('brand/word-gate.svg',document.baseURI).href;
  try {
    const [quotes,,roadModule] = await Promise.all([loadQuotes(),door.decode(),
      import('./gate-road.js')]);
    if (token !== pageTok) return;
    const lines = await Promise.all(cues.concat([finalCue]).map(async ([key,t,n=0])=>{
      const session=sessions.get(key);
      if (!session) return null;
      const selected = !n && quotes.find(q=>q.s===session.id && q.lines?.some(l=>l.t===t));
      const row = selected ? selected.lines.find(l=>l.t===t)
        : (await loadSession(session.id)).filter(l=>l.t===t)[n];
      return row ? {...row,session} : null;
    }));
    if (token !== pageTok) return;
    if (!lines.some(Boolean)) throw Error('没有找到选句');
    // 每场开播日对应的 B 站动态（已挂在对应日记的 dyn 上），按日期去重、按时间排好。
    const dynByDate=new Map();
    for(const d of D.diary||[]){
      if(!d.dyn?.length)continue;
      const list=dynByDate.get(d.date)||[];
      for(const x of d.dyn){
        if(!list.some(y=>y.id===x.id)) list.push(x);
      }
      list.sort((a,b)=>(a.ts||0)-(b.ts||0));
      dynByDate.set(d.date,list);
    }
    const days=D.sessions.map(s=>({key:s.key,id:s.id,date:s.date,dateLong:s.dateLong,week:s.week,dyn:dynByDate.get(s.date)||[]}));
    startWalk(app.firstElementChild, door, lines, days, roadModule);
  } catch (err) {
    if (token !== pageTok) return;
    document.body.classList.remove('view-gate');
    const message=err.code==='NO_WEBGL2'
      ?tr('当前浏览器无法启动 WebGL 2。请在浏览器的系统设置中开启图形加速，重启浏览器后再试。','WebGL 2 を起動できません。ブラウザのグラフィックアクセラレーション設定をご確認ください。','WebGL 2 could not start. Check graphics acceleration or try a browser with WebGL 2 support.')
      :tr('明日へ加载失败，请重试。','明日へを読み込めませんでした。','Could not load 明日へ.');
    failPage(message+` <button type="button" class="gate-retry">${tr('重新加载','再読み込み','Reload')}</button>`);
    app.querySelector('.gate-retry').onclick=()=>location.reload();
    if(err.code!=='NO_WEBGL2')console.error(err);
  }
}

function startWalk(scene,door,lines,days,roadModule) {
  const TRACK={title:'LET IT OUT (instrumental)',artist:'福原美穂'};
  let duration=scoreLength;
  const dayCount=days.length||1;
  // 门外按存档场次循环日夜：共有 dayCount 次日落与日出，最后停在第 dayCount 次夜里，等推门后迎向门内破晓。
  const cycleCount=Math.max(.7,dayCount-1+.7);
  // 卷首小字：存档覆盖的起止日期与场次数。
  const dateSpan=(days[0]?.dateLong||'2026.10.23')+' — '+(days[dayCount-1]?.dateLong||'2026.12.25').slice(5)+'　·　'+dayCount+` ${ui('场')}`;
  scene.innerHTML = `
    <canvas aria-hidden="true"></canvas>
    <header><a href="#/extras">${ui('‹　番外')}</a><h1>明日へ</h1><span>HINOME</span></header>
    <div class="gate-dyn" aria-hidden="true"></div>
    <div class="gate-chapter" aria-hidden="true"><b></b><small></small></div>
    <div class="gate-date" aria-hidden="true"></div>
    <div class="gate-title" aria-hidden="true"><p>明日へ</p><small>${dateSpan}</small></div>
    <div class="gate-lines"></div>
    <div class="gate-continued" lang="en" hidden>To be continued…</div>
    <aside class="gate-memories" aria-label="${ui('路旁的回忆')}" hidden></aside>
    <div class="gate-controls">
      <button type="button" aria-label="${ui('暂停')}"></button>
      <input type="range" min="0" max="${duration}" step="any" value="0" aria-label="${ui('行进进度')}">
      <output></output>
      <button type="button" class="gate-sound" aria-label="${ui('静音')}" aria-pressed="false">${ui('有声')}</button>
      <p class="gate-track" title="${ui('背景音乐')}">♪ ${TRACK.title} · ${TRACK.artist}</p>
    </div>`;
  const canvas=scene.querySelector('canvas'), skyCtx=canvas.getContext('2d',{alpha:false});
  let ctx=skyCtx;
  const road=roadModule.makeRoad(door,dayCount,[...new Set(wishes.map(w=>w.name))]);
  const front=document.createElement('canvas'), foreground=front.getContext('2d');
  canvas.after(road.canvas,front);
  road.canvas.setAttribute('aria-hidden','true');
  front.setAttribute('aria-hidden','true');
  scene.classList.add('gate-3d');
  const bar=scene.querySelector('input'), play=scene.querySelector('button'), clock=scene.querySelector('output');
  const shakeEls=[canvas,road.canvas,front];
  const continued=scene.querySelector('.gate-continued');
  const captions=scene.querySelector('.gate-memories');
  const bySlot=new Map();
  let activeSlot=-1;
  function prepareCaptions(props){
    activeSlot=-1;
    bySlot.clear();
    captions.replaceChildren();
    for(const {caption,side} of props){
      if(!caption)continue;
      const {slot,date,time,name,line,source,url}=caption;
      const link=document.createElement(source||url?'a':'span');
      link.className='gate-memory';
      if(url){link.href=url;link.target='_blank';link.rel='noopener noreferrer';}
      else if(source)link.href='#/archive/'+source.id+'?t='+encodeURIComponent(time);
      link.title=date.replace('-','.')+' · '+(url?ui('动态　打开原动态'):time+`　${ui('回到原稿')}`);
      const label=document.createElement('b');
      label.textContent=side<0?'‹ '+name:name+' ›';
      link.append(label,document.createTextNode(line));
      if(!bySlot.has(slot))bySlot.set(slot,[]);
      bySlot.get(slot).push({link,side});
    }
  }
  function showCaptions(position){
    const slot=Math.floor(position);
    if(activeSlot!==slot){
      activeSlot=slot;
      const entries=bySlot.get(slot)??[];
      captions.hidden=!entries.length;
      captions.replaceChildren(...entries.sort((a,b)=>a.side-b.side).map(e=>e.link));
    }
    if(!captions.hidden){
      const phase=position-slot;
      captions.style.opacity=reduce.matches?1:smooth(Math.min(phase,1-phase)*9);
    }
  }
  const music = new Audio();
  music.preload='metadata';
  music.volume=0.35;
  const sound=scene.querySelector('.gate-sound'), dynEl=scene.querySelector('.gate-dyn');
  // 门前四次钟声：WebAudio 合成的轻钟，时间点与画面上四圈声波对齐；暂停、跳转或结束时收声。
  let ac=null,bellBus=null,bellNodes=[];
  const BELLS=[[160.6,220],[163.5,196],[166.1,220],[168.6,174.6]];
  const bellLevel=()=>music.muted?0:.11;
  function ensureBellBus(){
    const C=window.AudioContext||window.webkitAudioContext;
    if(!bellBus && C){
      ac=new C();
      bellBus=ac.createGain();
      bellBus.gain.value=0;
      bellBus.connect(ac.destination);
    }
    if(ac?.state==='suspended') ac.resume().catch(()=>{});
    return bellBus;
  }
  function stopBells(){
    for(const n of bellNodes){try{n.stop();}catch{}try{n.disconnect();}catch{}}
    bellNodes=[];
  }
  function ringBell(at,freq,gain){
    const o=ac.createOscillator(),g=ac.createGain(),o2=ac.createOscillator(),g2=ac.createGain();
    o.type='sine';o.frequency.value=freq;
    o2.type='sine';o2.frequency.value=freq*2.74;
    const dur=2.8;
    g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(gain,at+.014);
    g.gain.exponentialRampToValueAtTime(.0006,at+dur);
    g2.gain.setValueAtTime(0,at);g2.gain.linearRampToValueAtTime(gain*.2,at+.01);
    g2.gain.exponentialRampToValueAtTime(.0004,at+dur*.42);
    o.connect(g).connect(bellBus);o2.connect(g2).connect(bellBus);
    o.start(at);o2.start(at);o.stop(at+dur+.05);o2.stop(at+dur*.5+.05);
    bellNodes.push(o,o2);
  }
  function scheduleBells(from){
    stopBells();
    if(silentFallback || !running) return;
    const bus=ensureBellBus();
    if(!bus) return;
    bus.gain.value=bellLevel();
    const t0=ac.currentTime+.03;
    for(const [t,f] of BELLS){
      if(t<from-.03) continue;
      ringBell(t0+Math.max(0,t-from),f,.8);
    }
  }
  sound.onclick=()=>{
    music.muted=!music.muted;
    if(bellBus) bellBus.gain.value=bellLevel();
    sound.textContent=music.muted?ui('静音'):ui('有声');
    sound.setAttribute('aria-pressed',String(music.muted));
    sound.setAttribute('aria-label',music.muted?ui('开启声音'):ui('静音'));
  };
  const finIndex=lines.length-1;
  const doorPair=Math.floor(cues.findIndex(([key,time])=>key==='2026-12-24_0015' && time==='00:56:48')/2);
  const tailPairs=Math.ceil(finIndex/2)-doorPair-1;
  const cards=lines.map((row,i)=>{
    if(!row)return null;
    const session=row.session;
    const link=document.createElement('a');
    link.href='#/archive/'+session.id+'?t='+encodeURIComponent(row.t);
    link.innerHTML='<small></small><strong></strong><span lang="ja"></span>';
    link.children[0].textContent=session.date.replace('-','.')+' · '+row.t;
    link.title=session.dateLong+'　'+row.t+`　${ui('回到原稿')}`;
    link.children[1].textContent=row.zh;
    link.children[2].textContent=row.jp;
    if(i===finIndex){
      link.classList.add('gate-fin');
      // 片尾句初始就隐藏，等到尾声再由 draw() 单独淡入。
      link.hidden=true;
      link.style.opacity='0';
    }
    scene.querySelector('.gate-lines').append(link);
    return link;
  });
  // 片尾谢幕：进湖并等水灯亮起后，一路陪着的回访常客像直播间的弹幕栏一样，
  // 在画面中央排成一条窄栏从水面下滚上去，在片尾题字浮现前收住，把画面交还给鸟居与最后那句话。
  const finStart=scoreLength-10;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const preInterval=189/doorPair, postInterval=(finStart-198)/tailPairs;
  // 卡片里不变的项（起始时刻、基础寿命、光锋能量、左右与内外位置）只算一次，逐帧只推进度与透明度。
  const cardSpecs=cards.map((card,i)=>{
    if(!card || i===finIndex)return null;
    const pair=Math.floor(i/2), right=i%2, inner=pair%2;
    // 留出独立的开门段落，前后仍按原顺序逐组过渡。
    const atDoor=pair===doorPair;
    const start=pair<doorPair ? pair*preInterval : atDoor ? 189 : 198+(pair-doorPair-1)*postInterval;
    // 入场按音轨时间求值，暂停、倒拖、跳转时光锋与字列不会错位。
    const energy=(.4+.25*smooth((start-16)/7)+.35*smooth((start-125)/48))*(1-.67*smooth((start-194)/19));
    return {
      card,i,pair,right,inner,atDoor,start,energy,
      baseLife:atDoor ? 9 : (pair<doorPair ? preInterval : postInterval),
      sweep:i>=2 && !reduce.matches,
      leftPct:'',topPct:'',strike:false
    };
  });
  const ROLL_START=218.8, ROLL_DONE=finStart-.9;
  const rollEl=document.createElement('div');
  rollEl.className='gate-roll';
  rollEl.setAttribute('aria-hidden','true');
  const rollVeil=document.createElement('i');
  rollVeil.className='gate-roll-veil';
  const rollHead=document.createElement('div');
  rollHead.className='gate-roll-head';
  const rollTitle=document.createElement('b');
  rollTitle.textContent='ずっといっしょ';
  rollHead.append(rollTitle);
  const rollCols=document.createElement('div');
  rollCols.className='gate-roll-cols';
  rollEl.append(rollVeil,rollHead,rollCols);
  scene.append(rollEl);
  let rollBand=0, rollColsW=0, rollColsData=[];
  let rollOn=false, rollCover=0;
  // 只把落在滚窗附近的几十行常客留在 DOM 里，滚动时循环复用这些行：
  // 每列不再是上千行的长图层，移动与重绘都只涉及一小块，片尾不再因整列文字拖慢帧率。
  function fillRollSlot(el,data,idx){
    if(idx>=data.total){
      if(el._i!==-1){el._i=-1;el.textContent='';el.style.visibility='hidden';}
      return;
    }
    if(el._i===idx)return;
    el._i=idx;
    el.textContent=data.names[idx];
    el.style.fontSize=(data.baseFont*data.scales[idx]).toFixed(2)+'px';
    el.style.visibility='';
  }
  function syncRoll(data,k0){
    const kids=data.list.children;
    if(k0<data.k0 || k0-data.k0>data.count){
      for(let r=0;r<data.count;r++)fillRollSlot(kids[r],data,k0+r);
    }else if(k0>data.k0){
      // 往前滚时把离开顶部的行整行挪到底部换上新名字，其余行在文档流里自然上移。
      for(let s=data.k0;s<k0;s++){
        const el=data.list.firstElementChild;
        data.list.append(el);
        fillRollSlot(el,data,s+data.count);
      }
    }
    data.k0=k0;
  }
  // 列数随宽度走：窄屏收窄列宽、少排几列，名字不至于被截得太短；名字按行轮流分到各列。
  function buildRoll(){
    const cw=rollCols.clientWidth;
    if(!cw)return;
    if(cw===rollColsW && rollColsData.length)return;
    rollColsW=cw;
    // 居中一条窄长栏：不再铺满整屏，列数收少一点，名字依然按行轮流分到各列。
    const portrait=matchMedia('(max-aspect-ratio:29/25)').matches;
    const n=Math.max(portrait?3:4, Math.min(portrait?4:5, Math.round(cw/(portrait?85:130))));
    rollCols.replaceChildren();
    rollColsData=[];
    const gap=portrait?7:14;
    const colW=Math.max(46,(cw-gap*(n-1))/n);
    const basePx=portrait?10.8:13.6;
    const fit=Math.max(4,Math.floor(colW/(basePx*1.06)));
    // 样字量出当前断点下的实际字号与行高，后面所有行都按这个固定行高排列。
    const probe=document.createElement('span');
    probe.className='gate-roll-name';probe.textContent='国';
    probe.style.cssText='position:absolute;visibility:hidden;pointer-events:none';
    rollCols.append(probe);
    const cs=getComputedStyle(probe);
    const baseFont=parseFloat(cs.fontSize)||basePx;
    const rowH=parseFloat(cs.lineHeight)||baseFont*1.8;
    probe.remove();
    rollBand=rollCols.clientHeight;
    const count=Math.max(1,Math.ceil(rollBand/rowH)+4);
    for(let j=0;j<n;j++){
      const names=[],scales=[];
      for(let i=j;i<regulars.length;i+=n){
        const nm=regulars[i];
        const len=Array.from(nm).length;
        names.push(nm);
        scales.push(len>fit?Math.max(.56,fit/len):1);
      }
      const col=document.createElement('div');
      col.className='gate-roll-col';
      const list=document.createElement('div');
      list.className='gate-roll-list';
      const rows=Math.min(count,names.length);
      for(let r=0;r<rows;r++){
        const el=document.createElement('span');
        el.className='gate-roll-name';
        el.style.height=rowH+'px';el.style.lineHeight=rowH+'px';
        list.append(el);
      }
      col.append(list);
      rollCols.append(col);
      rollColsData.push({
        col,list,names,scales,total:names.length,count:rows,rowH,
        off:(((j*3)%5)/5)*rollBand*.2,baseFont,k0:0,lastT:''
      });
      const data=rollColsData[rollColsData.length-1];
      for(let r=0;r<rows;r++)fillRollSlot(list.children[r],data,r);
    }
  }
  function measureRoll(){
    if(!scene.isConnected)return;
    buildRoll();
  }
  function updateRoll(beat){
    const alpha=smooth((beat-ROLL_START)/1.5)*(1-smooth((beat-(finStart-2.2))/1.4));
    rollCover=alpha;
    if(alpha<=.004){
      if(rollOn){rollOn=false;rollEl.style.visibility='hidden';rollEl.style.opacity='0';}
      return;
    }
    if(!rollBand || !rollColsData.length)measureRoll();
    if(!rollBand || !rollColsData.length)return;
    if(!rollOn){rollOn=true;rollEl.style.visibility='visible';}
    const p=clamp((beat-ROLL_START)/Math.max(.1,ROLL_DONE-ROLL_START));
    for(const data of rollColsData){
      const off=data.off, H=data.total*data.rowH;
      const y=(rollBand+off)-(rollBand+off+H)*p;
      let k0=Math.floor(-y/data.rowH)-1;
      const maxK=Math.max(0,data.total-data.count);
      k0=k0<0?0:k0>maxK?maxK:k0;
      if(k0!==data.k0)syncRoll(data,k0);
      const tf='translate3d(0,'+(y+k0*data.rowH).toFixed(1)+'px,0)';
      if(tf!==data.lastT){data.lastT=tf;data.list.style.transform=tf;}
    }
    rollEl.style.opacity=alpha.toFixed(3);
  }
  const dates=days.map(d=>d.date);
  const titleEl=scene.querySelector('.gate-title');
  const chapterEl=scene.querySelector('.gate-chapter');
  const chapterB=chapterEl.querySelector('b'), chapterS=chapterEl.querySelector('small');
  // 路途中常驻的日期轮：像密码锁一样，翻到下一天时各位数字从上往下滚进窗里。
  const dateEl=scene.querySelector('.gate-date');
  const dateYear=document.createElement('span'); dateYear.className='gate-date-year';
  dateYear.textContent=(days[0]?.dateLong||'2026').slice(0,4);
  const dateWheels=document.createElement('span'); dateWheels.className='gate-date-wheels';
  const dateWeek=document.createElement('span'); dateWeek.className='gate-date-week';
  const dateStrips=[], dateWheelEls=[];
  for(let k=0;k<4;k++){
    if(k===2){const dot=document.createElement('i');dot.className='gate-date-dot';dot.textContent='.';dateWheels.append(dot);}
    const wheel=document.createElement('span'); wheel.className='gate-date-wheel';
    const strip=document.createElement('span'); strip.className='gate-date-strip';
    // 数字在竖条里从上到下递减排列，条子往下走时新数字就从窗顶滚进来。
    for(let r=0;r<20;r++){const row=document.createElement('i');row.textContent=String((10-(r%10))%10);strip.append(row);}
    wheel.append(strip); dateWheels.append(wheel);
    dateWheelEls.push(wheel); dateStrips.push(strip);
  }
  dateEl.append(dateYear,dateWheels,dateWeek);
  // 每一位数字轮每换一天向前转到下个数字：遇 9 进 0 时滚满一圈，永远是往下转。
  const dateDigits=days.map(d=>[+d.date[0],+d.date[1],+d.date[3],+d.date[4]]);
  const dateTurns=[[],[],[],[]];
  for(let k=0;k<4;k++){
    let p=dateDigits[0]?dateDigits[0][k]:0;
    dateTurns[k].push(p);
    for(let i=1;i<dayCount;i++){
      p+=(dateDigits[i][k]-dateDigits[i-1][k]+10)%10;
      dateTurns[k].push(p);
    }
  }
  let dateRowH=0, dateShownDay=-1, lastDateT=['','','',''];
  function updateDate(beat,dayIndex){
    if(!dateRowH){
      const row=dateStrips[0].firstElementChild;
      dateRowH=row?.getBoundingClientRect().height||dateWheelEls[0].clientHeight;
      if(!dateRowH)return;
    }
    if(dateShownDay!==dayIndex){
      dateShownDay=dayIndex;
      dateWeek.textContent=days[dayIndex]?.week||'';
    }
    for(let k=0;k<4;k++){
      let p=dateTurns[k][dayIndex]??0;
      if(dayIndex>0){
        const prev=dateTurns[k][dayIndex-1], delta=p-prev;
        if(delta>0){
          const at=dayIndex/cycleCount*191;
          const dur=.4+Math.min(.6,delta*.075);
          const u=(beat-at)/dur;
          if(u<1) p=prev+delta*smooth(u);
        }
      }
      const tf=((p%10)-10).toFixed(3);
      if(tf!==lastDateT[k]){
        lastDateT[k]=tf;
        dateStrips[k].style.transform='translate3d(0,'+(parseFloat(tf)*dateRowH).toFixed(2)+'px,0)';
      }
    }
  }
  // 月份换幕：在存档场次跨月的地方浮现月份题字，把匀速轮转切成几段。
  const monthLabel={'10':['十月','OCTOBER 2026'],'11':['十一月','NOVEMBER 2026'],'12':['十二月','DECEMBER 2026']};
  const chapters=[];
  for(let i=1;i<dayCount;i++){
    const prev=days[i-1].date.slice(0,2), cur=days[i].date.slice(0,2);
    if(prev===cur) continue;
    const at=i/cycleCount*191;
    const lab=monthLabel[cur];
    if(lab && at>7.4 && at<178) chapters.push({at,month:lab[0],en:lab[1]});
  }
  // 每一场的季候：十月落叶、十一月细雨、十二月雪，平安夜与圣诞夜雪最密。
  const season=days.map(d=>{
    const m=+d.date.slice(0,2), dd=+d.date.slice(3,5);
    const leaf=m===10?1:m===11?1-smooth((dd-1)/15):0;
    const rain=m===11?smooth((dd-1)/10)*(1-.76*smooth((dd-22)/8))
      :m===12?.24*(1-smooth(dd/5)):0;
    const snow=m===11?.26*smooth((dd-24)/6):m===12?.26+.74*smooth(dd/14)+.2*smooth((dd-21)/3):0;
    return {leaf,rain,snow};
  });
  function seasonAt(pos){
    const i=Math.max(0,Math.min(dayCount-1,Math.floor(pos)));
    const j=Math.min(dayCount-1,i+1), r=clamp(pos-i);
    const a=season[i], b=season[j];
    return {leaf:a.leaf+(b.leaf-a.leaf)*r, rain:a.rain+(b.rain-a.rain)*r, snow:a.snow+(b.snow-a.snow)*r};
  }
  // 卷首与月份题字共用同一段淡入淡出；题字出现时先收起门上的动态，保持画面干净。
  function activeChapter(b){
    for(const c of chapters){
      const age=b-c.at;
      if(age>-.45 && age<2.5) return c;
    }
    return null;
  }
  function titleCover(b){
    if(b<6.4) return smooth(b/.9)*(1-smooth((b-4.3)/2));
    const c=activeChapter(b);
    if(!c) return 0;
    const age=b-c.at;
    return smooth((age+.45)/.55)*(1-smooth((age-1.75)/.7));
  }
  let w=0,h=0,dpr=0,fdpr=1,frame,lastFrame=0,elapsed=0,lastShake='';
  let duskCls=false,dawnCls=false;
  let running=false, silentFallback=false;
  let dust=[];
  // 只和画布尺寸有关的整屏内容预画成图层：天空、黄昏、夜空、门影、花枝。
  // 逐帧不再重画渐变和上百个星点，尺寸变了才重建。
  let skyLayer=null,duskLayer=null,nightLayer=null,haloLayer=null,branchLayer=null,beyondLayer=null;
  let stillSky=null, stillLight=null;
  let beyondT=-1, shownDay=-1;
  // 透视参数与沿路物件（石柱、参照物）随尺寸重建。
  let f=0,eye=1.84,stop=0,travel=0;
  // 开播通知固定以「…配信する！」开头，给门上的动态只留后面的正文；超长的动态（万艦公告）
  // 只取前两段，余下用省略号，避免把门挡住。
  function dynBody(jp, zh){
    let j=jp, z=zh;
    const head=jp.split('\n',1)[0];
    if(/配信する[！!]?\s*$/.test(head) && jp.includes('\n')){
      j=jp.replace(/^[^\n]*\n+/, '');
      const zhHead=zh.split('\n',1)[0];
      if(/开播|直播/.test(zhHead) && zhHead.length<=16 && zh.includes('\n'))
        z=zh.replace(/^[^\n]*\n+/, '');
    }
    const clip=(t)=>{const lines=t.split('\n').filter(Boolean);return lines.length>3?lines.slice(0,3).join('\n')+'…':t;};
    return [j.length>160?clip(j):j, z.length>130?clip(z):z];
  }
  function renderDay(i){
    if(i===shownDay)return;
    shownDay=i;
    dynEl.textContent='';
    const day=days[i];
    if(!day || !day.dyn.length)return;
    const head=document.createElement('div');
    head.className='gate-dyn-date';
    head.textContent=day.dateLong+' · '+day.week;
    dynEl.append(head);
    let chars=0;
    for(const x of day.dyn){
      const [jpText,zhText]=dynBody(x.jp||'',x.zh||'');
      chars+=jpText.length+zhText.length;
      const item=document.createElement('div');
      item.className='gate-dyn-item';
      const jp=document.createElement('p');
      jp.className='jp';jp.lang='ja';jp.textContent=jpText;
      item.append(jp);
      if(zhText){
        const zh=document.createElement('p');
        zh.className='zh';zh.textContent=zhText;
        item.append(zh);
      }
      dynEl.append(item);
    }
    dynEl.classList.toggle('is-dense', chars>150 || day.dyn.length>1);
  }
  function makeLayer(cw,ch){
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(cw*dpr));c.height=Math.max(1,Math.round(ch*dpr));
    return c;
  }
  function freeLayer(c){ if(c){c.width=0;c.height=0;} }
  function buildLayers(){
    const portrait=w/h<1.16;
    const horizon=h*.54;
    f=Math.min(w*1.12,h*1.05); eye=1.84;
    dateRowH=0; rollColsW=0; rollBand=0;
    stop=portrait ? Math.max(8.7,12.3*f/h,7.1*f/w) : Math.max(10.55,11.6*f/w);
    travel=roadModule.journey;
    {
      const props=buildProps(days,stop,travel,roadModule.glideDistance,portrait);
      prepareCaptions(props);
      road.setScenery(props);
      dust=Array.from({length:130},(_,i)=>({
        x:Math.sin(i*365.15)*9,y:Math.cos(i*31.53)*5+3,z:((i*7.31)%(stop+travel+14))-4
      }));
    }
    // 天空与暖光
    skyLayer=makeLayer(w,h);
    {
      const g=skyLayer.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
      const sky=g.createLinearGradient(0,0,0,h);
      sky.addColorStop(0,'#a7bede');sky.addColorStop(.32,'#f5f2e9');
      sky.addColorStop(.59,'#fffdf6');sky.addColorStop(.72,'#eae8df');sky.addColorStop(1,'#bdbbb5');
      g.fillStyle=sky;g.fillRect(0,0,w,h);
      const glow=g.createRadialGradient(w/2,horizon,0,w/2,horizon,w*.57);
      glow.addColorStop(0,'#fff9e4');glow.addColorStop(1,'#fff9e400');
      g.fillStyle=glow;g.fillRect(0,0,w,h);
    }
    // 远端天光沿中轴向上散开：整屏径向渐变预画成图层，逐帧只按夜色调透明度贴上。
    haloLayer=makeLayer(w,h);
    {
      const g=haloLayer.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
      const halo=g.createRadialGradient(w/2,horizon,0,w/2,horizon,h*.58);
      halo.addColorStop(0,'#fffce9');halo.addColorStop(.32,'#ffedc460');halo.addColorStop(1,'#fff3d800');
      g.fillStyle=halo;g.fillRect(0,0,w,h);
    }
    // 黄昏与夜空
    duskLayer=makeLayer(w,h);
    { const g=duskLayer.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);paintDusk(g,w,h,horizon); }
    nightLayer=makeLayer(w,h);
    { const g=nightLayer.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);paintNight(g,w,h,horizon); }
    // 门内花枝
    branchLayer=makeLayer(w,h);
    {
      const g=branchLayer.getContext('2d');
      paintBranches(g,w,h,dpr);
    }
    // 门内世界底图：按缓动的进度分档重画，帧间复用
    beyondLayer=makeLayer(w,h);
    freeLayer(stillSky);stillSky=stillLight=null;
    beyondT=-1;
  }
  function dropLayers(){
    for(const c of [skyLayer,duskLayer,nightLayer,haloLayer,branchLayer,beyondLayer,stillSky])freeLayer(c);
    skyLayer=duskLayer=nightLayer=haloLayer=branchLayer=beyondLayer=null;
  }
  function resize() {
    if(!scene.isConnected)return;
    const nw=scene.clientWidth, nh=scene.clientHeight;
    if(!nw || !nh)return;
    // 高分屏封顶 1.4 倍、最长边约 1600 像素：整屏渐变与叠层不再随 4K 屏幕平方膨胀。
    const ndpr=Math.min(devicePixelRatio || 1,1.4,1600/Math.max(nw,nh));
    if(w===nw && h===nh && dpr===ndpr)return;
    w=nw;h=nh;dpr=ndpr;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    skyCtx.setTransform(dpr,0,0,dpr,0,0);
    // 前景层只有光晕、火屑、雨雪与星尘，按 1 倍 CSS 像素、最长边 1280 封顶，高分屏不再随整屏放大。
    fdpr=Math.min(dpr,1,1280/Math.max(w,h));
    front.width=Math.max(1,Math.round(w*fdpr));front.height=Math.max(1,Math.round(h*fdpr));
    foreground.setTransform(fdpr,0,0,fdpr,0,0);
    buildLayers();
    measureRoll();
    draw();
  }
  function drawBeyond(beat) {
    const ct=smooth((beat-194)/63);
    const qt=Math.round(ct*160)/160;
    // 湖水、倒影与灯笼留在崖岸后面，避免叠到人物身上。
    if(qt!==beyondT){
      beyondT=qt;
      const g=beyondLayer.getContext('2d');
      g.setTransform(dpr,0,0,dpr,0,0);
      g.globalAlpha=1;
      paintBeyondBase(g,w,h,qt,branchLayer);
    }
    ctx.drawImage(beyondLayer,0,0,w,h);
    paintBeyondLive(ctx,w,h,beat,ct,dates);
  }
  // 门刚打开到跨过门槛之前，门内只该是一片暖光：湖面、鸟居与日出都看不真切，走进去才显出来。
  // 光幕画在三维门扇下面，门扇和门框会自然遮出光从门缝里涌出来的形状；靠近时光晕跟着门一起放大。
  function thresholdGlow(c,w,h,x,base,width,height,glow){
    // 门还完整在画面里时光晕跟着门走；门推近到铺满画面后固定在屏幕中央，保持「越走越亮」。
    const far=height<h*1.05;
    const cx=far?x:w*.5, cy=far?base-height*.5:h*.52;
    const R=far?Math.max(width,height)*1.25:Math.max(w,h)*1.6;
    const g=c.createRadialGradient(cx,cy,0,cx,cy,R);
    g.addColorStop(0,'rgba(255,254,250,'+(.992*glow).toFixed(3)+')');
    g.addColorStop(.22,'rgba(255,250,236,'+(.99*glow).toFixed(3)+')');
    g.addColorStop(.38,'rgba(255,241,212,'+(.975*glow).toFixed(3)+')');
    g.addColorStop(.5,'rgba(255,229,190,'+(.95*glow).toFixed(3)+')');
    g.addColorStop(.62,'rgba(255,219,168,'+(.82*glow).toFixed(3)+')');
    g.addColorStop(.78,'rgba(255,211,154,'+(.4*glow).toFixed(3)+')');
    g.addColorStop(.9,'rgba(255,206,146,'+(.12*glow).toFixed(3)+')');
    g.addColorStop(1,'rgba(255,204,140,0)');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    const core=c.createRadialGradient(cx,cy,0,cx,cy,R*.5);
    core.addColorStop(0,'rgba(255,255,252,'+(.92*glow).toFixed(3)+')');
    core.addColorStop(.5,'rgba(255,253,244,'+(.5*glow).toFixed(3)+')');
    core.addColorStop(1,'rgba(255,250,236,0)');
    c.fillStyle=core;c.fillRect(0,0,w,h);
  }
  // 溢出到门扇和石阶上的柔光与缓慢转动的光丝，让门里像有光涌出来。
  // 门内涌出的光晕缓存成一张径向渐变贴图：各色标透明度都按 glow 线性缩放，逐帧只改 globalAlpha 贴上。
  let bloomSprite=null;
  function getBloomSprite(){
    if(bloomSprite)return bloomSprite;
    const S=256,c=document.createElement('canvas');
    c.width=c.height=S;
    const g=c.getContext('2d');
    g.setTransform(S/2,0,0,S/2,S/2,S/2);
    const rg=g.createRadialGradient(0,0,0,0,0,1);
    rg.addColorStop(0,'rgba(255,238,204,.24)');
    rg.addColorStop(.42,'rgba(255,230,186,.15)');
    rg.addColorStop(.78,'rgba(255,223,176,.045)');
    rg.addColorStop(1,'rgba(255,220,170,0)');
    g.fillStyle=rg;g.fillRect(-1,-1,2,2);
    bloomSprite=c;
    return c;
  }
  function thresholdBloom(c,w,h,x,base,width,height,beat,glow){
    const cx=x, cy=base-height*.52, R=Math.min(Math.max(width,height)*.74,Math.max(w,h)*.95);
    c.save();c.globalCompositeOperation='lighter';
    c.globalAlpha=glow;
    c.drawImage(getBloomSprite(),cx-R,cy-R,R*2,R*2);
    c.globalAlpha=1;
    // 12 道旋转光丝共用同一透明度，合成一条路径一次填充。
    c.fillStyle='rgba(255,242,214,'+(.075*glow).toFixed(3)+')';
    c.beginPath();
    for(let i=0;i<12;i++){
      const a=(i/12)*Math.PI*2+beat*.05+Math.sin(i*2.1)*.4;
      const spread=.024+.015*Math.sin(i*1.7+beat*.33);
      c.moveTo(cx,cy);
      c.lineTo(cx+Math.cos(a-spread)*R*1.9,cy+Math.sin(a-spread)*R*1.9);
      c.lineTo(cx+Math.cos(a+spread)*R*1.9,cy+Math.sin(a+spread)*R*1.9);
      c.closePath();
    }
    c.fill();
    c.restore();
  }
  function draw() {
    if(!w || !h)return;
    const beat=scoreLength*clamp(elapsed/duration);
    const portrait=w/h<1.16;
    // 推门瞬间的轻震：只晃画布图层，题字与界面保持不动。
    {
      let sx=0,sy=0;
      if(!reduce.matches && beat>193.35 && beat<197.6){
        const a=Math.pow(1-clamp((beat-193.35)/4.25),2.1)*span(w*.006,3,9);
        sx=(Math.sin(beat*171.3)+.55*Math.sin(beat*307.1))*a;
        sy=(Math.cos(beat*149.7)+.55*Math.sin(beat*271.9))*a*.82;
      }
      const tf=sx||sy?('translate3d('+sx.toFixed(2)+'px,'+sy.toFixed(2)+'px,0)'):'';
      if(tf!==lastShake){
        lastShake=tf;
        for(const el of shakeEls)el.style.transform=tf;
      }
    }
    const opening=smooth((beat-193)/12);
    // 人物先过门，光晕提前收束，留出镜头同行的视线。
    const glow=opening>0?1-smooth((beat-200)/5.8):0;
    const cyclePos=Math.min(1,beat/191)*cycleCount, cycIndex=Math.min(dayCount-1,Math.floor(cyclePos));
    // 最后一对物件停在台阶前，镜头减速之前先经过它们。
    const lead=(portrait?1.55:.8)*smooth((beat-178)/2);
    showCaptions(beat<189?(beat+lead)/191*cycleCount:dayCount);
    const phase=beat>=191 ? .7 : cyclePos-Math.floor(cyclePos);
    const sunset=smooth((phase-.22)/.19)*(1-smooth((phase-.44)/.15));
    const sunrise=smooth((phase-.87)/.13)+1-smooth(phase/.13);
    const dusk=reduce.matches ? .3 : sunset+sunrise;
    let night=smooth((phase-.34)/.19)*(1-smooth((phase-.83)/.17));
    if(reduce.matches)night=1;
    if(beat>=191)night=1-smooth((beat-206)/6);
    ctx=skyCtx;
    foreground.clearRect(0,0,w,h);
    // 每一夜对应存档里的一天：日期与当天的动态只在夜里显现，白天隐藏。
    if(night>0){
      renderDay(cycIndex);
      const dawnOut=beat>=193?1-smooth((beat-193)/3.2):1;
      const dayAlpha=(reduce.matches?1:smooth((night-.35)/.32))*dawnOut*(1-.94*titleCover(beat));
      dynEl.style.opacity=dayAlpha.toFixed(3);
      dynEl.style.visibility=dayAlpha>.01?'visible':'hidden';
    } else if(dynEl.style.visibility!=='hidden'){
      dynEl.style.opacity='0';
      dynEl.style.visibility='hidden';
    }
    // 文字随昼夜同步换色（CSS 过渡柔化），进门后由破晓主题接管；状态没变就不碰根节点属性。
    {
      const wantDusk=night>.51 && beat<212, wantDawn=beat>=212;
      if(wantDusk!==duskCls){duskCls=wantDusk;scene.classList.toggle('after-dusk',wantDusk);}
      if(wantDawn!==dawnCls){dawnCls=wantDawn;scene.classList.toggle('gate-dawn',wantDawn);}
    }
    // 卷首题字与月份换幕：按音轨时间淡入淡出。
    {
      const cover=titleCover(beat);
      const ta=beat<6.4?cover:0;
      if(ta>.01){
        if(titleEl.style.visibility!=='visible')titleEl.style.visibility='visible';
        titleEl.style.opacity=ta.toFixed(3);
      }else if(titleEl.style.visibility!=='hidden'){
        titleEl.style.opacity='0';titleEl.style.visibility='hidden';
      }
      const ch=beat>=6.4?activeChapter(beat):null;
      if(ch && cover>.01){
        if(chapterB.textContent!==ch.month){chapterB.textContent=ch.month;chapterS.textContent=ch.en;}
        if(chapterEl.style.visibility!=='visible')chapterEl.style.visibility='visible';
        chapterEl.style.opacity=cover.toFixed(3);
      }else if(chapterEl.style.visibility!=='hidden'){
        chapterEl.style.opacity='0';chapterEl.style.visibility='hidden';
      }
    }
    // 路途中常驻的日期锁：卷首与每月换幕时让位给题字；靠近石门、愿望弹幕开始浮起时（172 拍）淡出。
    {
      const tc=titleCover(beat);
      const da=smooth((beat-5.4)/1.2)*(1-smooth(tc/.36))*(1-smooth((beat-170.5)/3));
      if(da>.01){
        if(dateEl.style.visibility!=='visible')dateEl.style.visibility='visible';
        dateEl.style.opacity=da.toFixed(3);
        updateDate(beat,cycIndex);
      }else if(dateEl.style.visibility!=='hidden'){
        dateEl.style.opacity='0';dateEl.style.visibility='hidden';
      }
    }
    const meters=roadModule.glideDistance(Math.min(beat,190));
    // 缓慢横移与升降独立于前进速度，在门前收回中轴。
    const float=reduce.matches?0:smooth(beat/9)*(1-smooth((beat-172)/15));
    const path=beat>=201?roadModule.gatePath(beat,stop,w,h,f,reduce.matches):null;
    const drift=path?.drift??float*(.43*Math.sin(beat*.17)+.19*Math.sin(beat*.29));
    const x=w/2;
    const horizon=path?.horizon??h*.54;
    const distance=path?.distance??stop+travel-meters;
    eye=path?.eye??1.57+float*(.05*Math.sin(beat*.23)+.045*smooth((beat-146)/24));
    const scale=z=>f/Math.max(.1,distance-z);
    const base=horizon+(eye-.96)*scale(0), height=5.8*scale(0), width=height*.6;
    const top=base-height;
    updateRoll(beat);
    // 走近后门变高，门上方留给日期与动态的空间变窄：这时收成小字并只留中文，尽量不压到门。
    const tight=top<230;
    if(dynEl.classList.contains('is-tight')!==tight)dynEl.classList.toggle('is-tight',tight);
    let az=0,alt=0;
    // 天色、地面与空中的天气共用场次进度。到门前时让季节色淡出。
    const wm=seasonAt(cyclePos);
    const weatherFade=1-smooth((beat-177)/12);
    const leaf=wm.leaf*weatherFade,rain=wm.rain*weatherFade,snow=wm.snow*weatherFade;
    if (distance>.1) {
    // 最后一夜，天体与镜头方向固定。门内仍然流动，门外复用同一张夜空。
    const hold=beat>=191 && beat<=206;
    let light;
    if(hold && stillSky && stillLight.reduced===reduce.matches){
      ctx.drawImage(stillSky,0,0,w,h);
      light=stillLight;
    }else{
      ctx.drawImage(skyLayer,0,0,w,h);
      // 先把黄昏 / 夜空叠到天空底上，再画地坪与石柱：日月与石柱留在同一个场景里。
      if(dusk>0){
        ctx.globalAlpha=dusk*.76;
        ctx.drawImage(duskLayer,0,0,w,h);
      }
      if(night>0){
        ctx.globalAlpha=night*.91;
        ctx.drawImage(nightLayer,0,0,w,h);
      }
      if(weatherFade>0){
        ctx.save();
        for(const [weight,tint] of [[leaf*.28,'#ffa84a'],[rain*.53,'#536c89'],[snow*.4,'#b4dafa']]){
          if(weight<.01)continue;
          ctx.globalAlpha=weight*(1-night*.62);
          ctx.fillStyle=tint;ctx.fillRect(0,0,w,horizon+1);
        }
        ctx.restore();
      }
      ctx.globalAlpha=1;
      const {az,alt}=orbit(ctx,w,h,horizon,reduce.matches ? .7 : phase,night,hold ? 191 : beat,reduce.matches);
      ctx.save();
      // 远端的天光沿中轴向上散开（预画图层）。
      ctx.globalAlpha=.86-.58*night;
      ctx.drawImage(haloLayer,0,0,w,h);
      ctx.restore();
      light={az,alt,reduced:reduce.matches};
      if(hold){
        stillSky??=makeLayer(w,h);
        stillSky.getContext('2d').drawImage(canvas,0,0);
        stillLight=light;
      }
    }
    ({az,alt}=light);
    // 镜面地坪下透出天空。开门的光幕单独绘制，避免复制到天际线上方。
    ctx.save();
    ctx.translate(0,2*horizon);ctx.scale(1,-1);
    ctx.drawImage(canvas,0,0,w,horizon*dpr,0,0,w,horizon);
    ctx.restore();
    if(opening>0){
      ctx.save();ctx.beginPath();ctx.rect(x-width/2,top,width,height);ctx.clip();
      drawBeyond(beat);
      if(glow>.01)thresholdGlow(ctx,w,h,x,base,width,height,glow);
      ctx.restore();
    }
    } else drawBeyond(beat);
    const lake=path?.lake??0;
    road.draw({f:path?.focal??f,distance,path,x,horizon,eye,w,h,beat,
      leaf,rain,snow,
      night:night*(1-lake)+.16*lake,dusk:dusk*(1-lake)+.23*lake,
      drift,dpr,opening,az,alt,day:cycIndex,reduce:reduce.matches});
    ctx=foreground;
    if(glow>.01)thresholdBloom(ctx,w,h,x,base,width,height,beat,glow);
    const interval=beat<198 ? 189/doorPair : (scoreLength-10-198)/tailPairs;
    const ambient=1-smooth((beat-151)/19);
    if(ambient && night>0){
      ctx.globalAlpha=ambient*night;
      paintFireflies(ctx,w,h,beat);
      ctx.globalAlpha=1;
    }
    if(beat<214)embers(ctx,{w,h,x,base,width,height,beat,reduce:reduce.matches,interval});
    if(beat>158 && beat<173)tolls(ctx,{w,h,x,base,width,height,beat,reduce:reduce.matches});
    // 沿路季候：雨雪落叶叠在场景之上，随日期由秋入冬；推门前收住，把画面让给星屑。
    if(weatherFade>0){
      const wf=smooth(beat/1.6);
      paintWeather(ctx,{w,h,beat,leaf:leaf*wf,rain:rain*wf,snow:snow*wf,night,reduce:reduce.matches});
    }
    if(beat>193.3 && beat<202)passageBurst(ctx,{w,h,x,top,base,width,height,beat,reduce:reduce.matches});
    ctx.globalAlpha=ambient;
    if(ambient){
      // 路面尘埃按两种颜色合批：各自只设一次样式、发一次填充。
      const nightDust=night>.5;
      let fill='';
      const flushDust=()=>{if(fill){ctx.fillStyle=fill;ctx.fill();fill='';}};
      for(const p of dust){
        const z=p.z-5;
        if(z>distance-.45)continue;
        const s=scale(z);
        const px=x+p.x*s+drift*(scale(0)-s),py=horizon-(p.y-eye+.15*Math.sin(beat*.7+p.x))*s;
        if(px<0||px>w||py<0||py>h)continue;
        const color=nightDust?'#ffe29fb0':p.x>0?'#b78543a0':'#a75b426f';
        if(color!==fill){flushDust();fill=color;ctx.fillStyle=color;ctx.beginPath();}
        const r=Math.min(3,.012*s);
        ctx.moveTo(px+r,py);ctx.arc(px,py,r,0,Math.PI*2);
      }
      flushDust();
    }
    ctx.globalAlpha=1;
    // 每组左右错开出现，竖屏轮换，宽屏可同时读到前后两组；
    // 最后一句退场后保留湖景和未完待续。
    continued.hidden=beat<scoreLength-3.7;
    if(!continued.hidden)continued.style.opacity=smooth((beat-scoreLength+3.7)/1.3);

    const stageOut=1-smooth((beat-(finStart-2.2))/1.4);
    if(beat>finStart-2.8){
      const card=cards[finIndex];
      if(card){
        const alpha=smooth((beat-(finStart-.6))/2.2)*(1-smooth((beat-scoreLength+5)/1.3));
        const visible=alpha>.008;
        if(card.hidden===visible)card.hidden=!visible;
        if(!visible){if(card.style.opacity!=='0')card.style.opacity='0';}
        else{
          const left=portrait?'50%':'36%', top=portrait?'41%':h<540?'65%':'71%';
          if(card._left!==left){card._left=left;card.style.left=left;}
          if(card._top!==top){card._top=top;card.style.top=top;}
          card.style.opacity=alpha;
          card.style.transform='translate(-50%,-50%) scale('+(.96+.04*alpha)+')';
        }
      }
    }else if(cards[finIndex] && !cards[finIndex].hidden){
      cards[finIndex].hidden=true;cards[finIndex].style.opacity='0';
    }
    const fadeY=portrait?.85:1.5;
    for(const sp of cardSpecs){
      if(!sp)continue;
      const {card}=sp;
      const age=beat-sp.start-sp.right*1.2;
      const life=sp.atDoor ? 9 : sp.baseLife*(portrait ? 1 : 1.72);
      const sweep=sp.sweep;
      const enter=sp.i<2 ? 1 : smooth(age/(sweep ? .16 : .9));
      const exit=(1-smooth((age-life+fadeY)/fadeY))*stageOut*(sp.pair<doorPair ? 1-smooth((beat-188)/1.4) : 1);
      const alpha=enter*exit;
      const visible=alpha>.008;
      if(card.hidden===visible)card.hidden=!visible;
      if(!visible)continue;
      const u=reduce.matches ? .5 : clamp(age/life);
      const shore=beat>=212;
      const edge=shore ? (portrait?10:sp.inner?16:6) : portrait?12:(sp.inner||sp.atDoor?23:9);
      const leftPct=(sp.right?100-edge:edge)+'%';
      const topPct=(shore&&portrait?34:portrait?48:sp.inner?52:45)+'%';
      if(sp.leftPct!==leftPct){sp.leftPct=leftPct;card.style.left=leftPct;}
      if(sp.topPct!==topPct){sp.topPct=topPct;card.style.top=topPct;}
      const driftX=(sp.right?-1:1)*(1-u)*2;
      card.style.opacity=alpha;
      const progress=sweep ? clamp(age/(.82-.28*sp.energy)) : 1;
      let kick=0;
      if(progress<1){
        const reveal=1-(1-clamp(progress/.9))**2;
        kick=(1-progress)**3-.11*Math.sin(progress*Math.PI)**3;
        if(!sp.strike){sp.strike=true;card.classList.add('gate-strike');}
        const cut=(Math.round((reveal*120-10)*10)/10)+'%';
        const flare=String(Math.round((.52+.48*sp.energy)*(1-smooth((progress-.56)/.4))*100)/100);
        if(sp.cut!==cut){sp.cut=cut;card.style.setProperty('--cut',cut);}
        if(sp.flare!==flare){sp.flare=flare;card.style.setProperty('--flare',flare);}
      }else if(sp.strike){
        sp.strike=false;card.classList.remove('gate-strike');
        card.style.removeProperty('--cut');card.style.removeProperty('--flare');
      }
      const push=kick*sp.energy;
      const zoom=.95+u*.06+.29*push;
      card.style.transform='translate(-50%,-50%) translate('+(driftX+(sp.right?1:-1)*push*4)+'vw,'+(-push*12)+'vh) scale('+zoom+')';
    }
    bar.value=elapsed;
    const timeText=fmt(elapsed)+' / '+fmt(duration);
    if(clock.textContent!==timeText){
      bar.setAttribute('aria-valuetext',fmt(elapsed));
      clock.textContent=timeText;
    }
  }

  function tick(now) {
    if(!scene.isConnected || !running)return;
    const dt=Math.min(.25,Math.max(0,(now-lastFrame)/1000));
    lastFrame=now;
    const nextTime=Math.min(duration,silentFallback ? elapsed+dt : music.currentTime);
    if(nextTime!==elapsed){
      road.pace(dt,elapsed);
      elapsed=nextTime;
      draw();
    }
    if(silentFallback && elapsed>=duration){setRunning(false);return;}
    frame=requestAnimationFrame(tick);
  }
  function canSeekAudio(t){
    if(t<=.05)return true;
    try{
      if(music.readyState<1)return true;
      const ranges=music.seekable;
      for(let i=0;i<ranges.length;i++){
        if(t>=ranges.start(i) && t<=ranges.end(i)-.05)return true;
      }
      return false;
    }catch{return true;}
  }
  function dropAudio(){
    silentFallback=true;
    stopBells();
    music.pause();
    sound.textContent=ui('无音轨');sound.disabled=true;
  }
  function setRunning(next) {
    cancelAnimationFrame(frame);
    running=next;
    if(running && elapsed>=duration)elapsed=0;
    if(running && !silentFallback && !canSeekAudio(elapsed)) dropAudio();
    if(running){
      lastFrame=performance.now();
      if(!silentFallback){
        try{music.currentTime=elapsed;}catch{}
        music.play().catch(err=>{
          if(!running || err.name==='AbortError')return;
          if(err.name==='NotAllowedError'){setRunning(false);return;}
          dropAudio();
        });
      }
      frame=requestAnimationFrame(tick);
      scheduleBells(elapsed);
    } else {
      stopBells();
      music.pause();
    }
    play.textContent=running?ui('暂停'):elapsed>=duration?ui('重播'):elapsed?ui('继续'):ui('启程');
    play.setAttribute('aria-label',play.textContent);
  }
  music.ondurationchange=()=>{
    if(!Number.isFinite(music.duration) || music.duration<=0)return;
    if(duration>0) elapsed=clamp(elapsed/duration)*music.duration;
    duration=music.duration;
    bar.max=duration;
    draw();
  };
  music.src='audio/hinome-tomorrow.m4a';
  music.onended=()=>{elapsed=duration;setRunning(false);draw();};
  play.onclick=()=>setRunning(!running);
  bar.oninput=()=>{elapsed=Number(bar.value);setRunning(false);draw();};
  function key(e){
    if(document.querySelector('#noticeDlg:not([hidden]), #searchDlg:not([hidden])'))return;
    if(e.key==='Escape')location.hash='#/extras';
    if(e.code==='Space' && !e.repeat && !e.target.closest('input,button,a')){
      e.preventDefault();setRunning(!running);
    }
  }
  function release(){
    setRunning(false);
    try{stopBells();if(ac)ac.close();}catch{}
    music.ondurationchange=music.onended=null;music.removeAttribute('src');music.load();
    window.removeEventListener('keydown',key);
    window.removeEventListener('resize',resize);
    ro.disconnect();
    road.dispose();
    dropLayers();
    canvas.width=0;canvas.height=0;
    scene.innerHTML='';
  }
  const ro=new ResizeObserver(resize);
  window.addEventListener('keydown',key);
  window.addEventListener('resize',resize);
  ro.observe(scene);
  onPageLeave(release);
  resize();setRunning(false);
}
