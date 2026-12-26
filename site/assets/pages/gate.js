import { ui } from '../core/i18n.js';
import { orbit, embers, tolls, passageBurst } from './gate-light.js';
import { D, loadSession, loadQuotes } from '../core/data.js';
import { app, onPageLeave, pageTok, failPage } from '../core/view.js';
import './gate.css';

import { ridge, paintDusk, paintNight, paintFireflies, paintBranches, paintBeyondBase, paintBeyondLive, paintWeather, openLeaves } from './gate-world.js';
import { buildProps, buildGrass, drawProp, drawGrass } from './gate-props.js';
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
      import('./gate-road.js').catch(()=>null)]);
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
    failPage('明日へ暂时无法打开，请刷新重试。');
    console.error(err);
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
    <header><a href="#/extras">${ui('‹　番外編')}</a><h1>明日へ</h1><span>HINOME</span></header>
    <div class="gate-dyn" aria-hidden="true"></div>
    <div class="gate-wishes" aria-hidden="true"></div>
    <div class="gate-chapter" aria-hidden="true"><b></b><small></small></div>
    <div class="gate-date" aria-hidden="true"></div>
    <div class="gate-title" aria-hidden="true"><p>明日へ</p><small>${dateSpan}</small></div>
    <div class="gate-lines"></div>
    <aside class="gate-memories" aria-label="${ui('路旁的回忆')}" hidden></aside>
    <div class="gate-controls">
      <button type="button" aria-label="${ui('暂停')}"></button>
      <input type="range" min="0" max="${duration}" step="any" value="0" aria-label="${ui('行进进度')}">
      <output></output>
      <button type="button" class="gate-sound" aria-label="${ui('静音')}" aria-pressed="false">${ui('有声')}</button>
      <p class="gate-track" title="${ui('背景音乐')}">♪ ${TRACK.title} · ${TRACK.artist}</p>
    </div>`;
  const canvas=scene.querySelector('canvas'), skyCtx=canvas.getContext('2d',{alpha:false});
  let road=null,ctx=skyCtx;
  // 12-24 声援里出现过的昵称（按首次出现排序）刻在路旁的石柱上。
  const engraveNames=[...new Set(wishes.map(w=>w.name))];
  try{ road=roadModule?.makeRoad(door,dayCount,engraveNames); }catch(err){console.warn(ui('切换至二维参道'),err);}
  const front=road?document.createElement('canvas'):null;
  const foreground=front?.getContext('2d');
  if(road){
    canvas.after(road.canvas,front);
    road.canvas.setAttribute('aria-hidden','true');
    front.setAttribute('aria-hidden','true');
    scene.classList.add('gate-3d');
  }
  const bar=scene.querySelector('input'), play=scene.querySelector('button'), clock=scene.querySelector('output');
  const shakeEls=[canvas];
  if(road)shakeEls.push(road.canvas);
  if(front)shakeEls.push(front);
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
  // 推门前围到门边的 12-24 声援：全部相关 SC 与七成多相关弹幕化作星屑，绕门流动、一颗颗收进门心。
  // 星点、十字星芒与拖尾画在一张叠加画布上，位置按音轨时间解析求值，暂停、倒拖、跳转都不会错位；
  // 文字只在各自行程的前段亮起，没轮到的标签保持隐藏，不在逐帧循环里占绘制。
  const wishLayer=scene.querySelector('.gate-wishes');
  const wishCanvas=document.createElement('canvas');
  wishCanvas.setAttribute('aria-hidden','true');
  wishLayer.append(wishCanvas);
  const wctx=wishCanvas.getContext('2d');
  const hash=i=>{const v=Math.sin(i*127.1+311.7)*43758.5453;return v-Math.floor(v);};
  const WISH_START=172,WISH_LAST=190.4,WISH_END=196.6;
  const WISH_STEP=(WISH_LAST-WISH_START)/Math.max(1,wishes.length-1);
  // 星点精灵：中心亮、外圈散开的柔光；SC 另带一枚十字星芒。
  const glowSprite=rgb=>{
    const c=document.createElement('canvas');c.width=c.height=48;
    const g=c.getContext('2d');
    const rg=g.createRadialGradient(24,24,0,24,24,24);
    rg.addColorStop(0,'rgba('+rgb+',1)');rg.addColorStop(.26,'rgba('+rgb+',.7)');
    rg.addColorStop(.58,'rgba('+rgb+',.2)');rg.addColorStop(1,'rgba('+rgb+',0)');
    g.fillStyle=rg;g.fillRect(0,0,48,48);
    return c;
  };
  const flareSprite=(()=>{
    const c=document.createElement('canvas');c.width=c.height=64;
    const g=c.getContext('2d');
    g.globalCompositeOperation='lighter';
    const rg=g.createRadialGradient(32,32,0,32,32,18);
    rg.addColorStop(0,'rgba(255,236,200,.85)');rg.addColorStop(1,'rgba(255,190,110,0)');
    g.fillStyle=rg;g.fillRect(0,0,64,64);
    for(const horiz of [1,0]){
      const lg=horiz?g.createLinearGradient(0,32,64,32):g.createLinearGradient(32,0,32,64);
      lg.addColorStop(0,'rgba(255,206,140,0)');lg.addColorStop(.5,'rgba(255,250,236,.95)');
      lg.addColorStop(1,'rgba(255,206,140,0)');
      g.fillStyle=lg;g.beginPath();
      if(horiz){g.moveTo(0,32);g.lineTo(32,30.6);g.lineTo(64,32);g.lineTo(32,33.4);}
      else{g.moveTo(32,0);g.lineTo(33.3,32);g.lineTo(32,64);g.lineTo(30.7,32);}
      g.closePath();g.fill();
    }
    return c;
  })();
  const SPRITES=[glowSprite('255,246,232'),glowSprite('255,224,170'),glowSprite('255,202,130'),glowSprite('206,228,255'),glowSprite('255,214,230')];
  const DM_SPRITE=[0,1,1,1,3,4,1,0];
  const wishNodes=wishes.map((w,i)=>{
    const isSc=w.kind==='sc';
    const el=document.createElement('span');
    el.className='gate-wish '+(isSc?'is-sc':'is-dm')+(w.zh?' has-zh':'');
    if(isSc){
      const label=document.createElement('b');
      label.textContent=w.name;
      el.append(label);
    }
    const body=document.createElement('span');
    body.className='gate-wish-body';
    const text=document.createElement('span');
    text.className='gate-wish-text';
    text.textContent=w.text;
    if(w.ja)text.lang='ja';
    body.append(text);
    if(w.zh){
      const zh=document.createElement('span');
      zh.className='gate-wish-zh';
      zh.textContent=w.zh;
      body.append(zh);
    }
    el.append(body);
    el.style.visibility='hidden';
    wishLayer.append(el);
    const h1=hash(i+1),h2=hash(i+7),h3=hash(i+13);
    return {
      el,sc:isSc,
      start:WISH_START+i*WISH_STEP,
      life:5.1+h2*1.5,
      rho0:0.62+h1*0.5,
      theta0:(i*2.3999632+h3*1.4)%(Math.PI*2),
      omega:0.34+h3*0.4,
      phase:h2*6.283,
      twinkle:1.6+h3*2.2,
      sprite:isSc?2:DM_SPRITE[i%8],
      size:isSc?2.3+h1*0.9:1.05+h1*0.8,
      text:isSc||hash(i+41)<0.26,
      label:0,
      on:false
    };
  });
  // 不承载文字的星尘：只在画布上绕门亮灭明灭，把旋涡填成一条星河。
  const DUST=Array.from({length:200},(_,k)=>{
    const a=hash(k+901),b=hash(k+917),c=hash(k+929),e=hash(k+941);
    return {rho:0.42+a*0.9,th:k*2.3999632+b*6.283,om:0.16+c*0.36,ph:b*6.283,tw:1.1+e*2.4,size:0.5+a*0.85,sprite:[0,1,1,3,4,0][k%6]};
  });
  let wishLayerOn=false;
  // 门前那一圈很淡的夜色只取决于门的大小：整张缓存的柔光图，逐帧按明暗调透明度贴上，不再每帧重建径向渐变。
  let scrimSprite=null,scrimKey='';
  function getScrimSprite(Rx,Ry){
    const key=Math.round(Rx)+':'+Math.round(Ry);
    if(key===scrimKey && scrimSprite)return scrimSprite;
    scrimKey=key;
    const W=144,H=Math.max(16,Math.round(W*Ry/Rx));
    const c=document.createElement('canvas');
    c.width=W;c.height=H;
    const g=c.getContext('2d');
    g.save();
    g.translate(W/2,H/2);g.scale(1,H/W);
    const rr=W/2;
    const sg=g.createRadialGradient(0,0,rr*.2,0,0,rr);
    sg.addColorStop(0,'rgba(10,10,30,0)');
    sg.addColorStop(.34,'rgba(10,10,30,.1)');
    sg.addColorStop(.66,'rgba(10,10,30,.36)');
    sg.addColorStop(.85,'rgba(10,10,30,.26)');
    sg.addColorStop(1,'rgba(10,10,30,0)');
    g.fillStyle=sg;
    g.beginPath();g.arc(0,0,rr,0,Math.PI*2);g.fill();
    g.restore();
    scrimSprite=c;
    return c;
  }
  const wp={x:0,y:0,r:0};
  function wishPos(n,a,beat,cx,cy,Rx,Ry,out){
    const p=a/n.life;
    const th=n.theta0+n.omega*a+0.85*Math.pow(p,2.3);
    const r=n.rho0*(1-Math.pow(p,2.15));
    out.x=cx+Rx*r*Math.cos(th)+Math.sin(beat*.83+n.phase)*2.4*r;
    out.y=cy+Ry*r*Math.sin(th)+Math.sin(beat*1.12+n.phase*1.3)*3*r;
    out.r=r;
    return out;
  }
  function updateWishes(beat,{x,base,height,w,h}){
    if(beat<WISH_START-.6 || beat>WISH_END){
      if(!wishLayerOn)return;
      wishLayerOn=false;
      wishLayer.style.visibility='hidden';
      for(const n of wishNodes){
        if(n.label||n.on){n.on=false;n.label=0;n.el.style.visibility='hidden';n.el.classList.remove('is-on');}
      }
      wctx.setTransform(1,0,0,1,0,0);
      wctx.clearRect(0,0,wishCanvas.width,wishCanvas.height);
      return;
    }
    if(!wishLayerOn){
      wishLayerOn=true;
      wishLayer.style.visibility='visible';
    }
    const portrait=w/h<1.16;
    const cx=x,cy=base-height*.52;
    const still=reduce.matches;
    // 旋涡贴着门的大小与外圈留白：宽屏绕门成横向椭圆，竖屏收窄成竖向椭圆。
    const doorW=5.8*f/stop*.6,doorH=5.8*f/stop;
    const Rx=portrait?Math.max(84,Math.min(w*.5-104,doorW*.5+34)):Math.min(w*.5-140,doorW*.5+span(w*.11,130,220));
    const Ry=portrait?Math.min(h*.3,doorH*.5+span(h*.06,40,70)):Math.min(h*.4,doorH*.5+span(h*.085,54,104));
    // 星点都是柔光，画布按 CSS 像素铺就够了，高分屏上由浏览器放大也看不出差别，却省下大半填充与上传像素。
    const ws=Math.min(dpr,1);
    const cw=Math.round(w*ws),ch=Math.round(h*ws);
    if(wishCanvas.width!==cw || wishCanvas.height!==ch){
      wishCanvas.width=cw;wishCanvas.height=ch;
    }
    wctx.setTransform(ws,0,0,ws,0,0);
    wctx.clearRect(0,0,w,h);
    // 白天也看得见星屑：先在门周围铺一圈很淡的夜色，像把一小片夜空拢到门前，再画流动的星。
    const scrimA=smooth((beat-WISH_START+.4)/1.4)*(1-smooth((beat-(WISH_LAST+2.4))/2.8));
    if(scrimA>.01){
      const rr=Rx*1.46, ry=Ry/Rx;
      wctx.globalAlpha=scrimA;
      wctx.drawImage(getScrimSprite(Rx,Ry),cx-rr,cy-rr*ry,rr*2,rr*2*ry);
      wctx.globalAlpha=1;
    }
    wctx.globalCompositeOperation='lighter';
    for(let i=0;i<wishNodes.length;i++){
      const n=wishNodes[i];
      const age=beat-n.start;
      const p=age/n.life;
      if(p<=0 || p>=1){
        if(n.on||n.label){n.on=false;n.label=0;n.el.style.visibility='hidden';n.el.classList.remove('is-on');}
        continue;
      }
      const alpha=smooth(age/.55)*(1-smooth((p-.8)/.2));
      const twk=still?1:.72+.28*Math.sin(beat*n.twinkle+n.phase*3.1);
      let px,py,rho;
      if(still){
        px=cx+Rx*n.rho0*Math.cos(n.theta0);
        py=cy+Ry*n.rho0*Math.sin(n.theta0);
        rho=n.rho0;
      }else{
        wishPos(n,age,beat,cx,cy,Rx,Ry,wp);
        px=wp.x;py=wp.y;rho=wp.r;
      }
      const rad=n.size*(1-.35*p*p)*(still?1:.82+.3*twk);
      if(alpha>.01){
        if(!still){
          // 拖尾：沿同一轨迹回看两个更早的时刻，越远越淡越小，连成一段流动的光弧。
          for(let k=1;k<=2;k++){
            const a2=age-k*.11;
            if(a2<=0)break;
            wishPos(n,a2,beat,cx,cy,Rx,Ry,wp);
            const tr=rad*(1.56-.18*k)*2;
            wctx.globalAlpha=alpha*twk*(1-k/3.7)*.66;
            wctx.drawImage(SPRITES[n.sprite],wp.x-tr,wp.y-tr,tr*2,tr*2);
          }
        }
        const sr=rad*5.2;
        wctx.globalAlpha=alpha*(n.sc?1:.92);
        wctx.drawImage(SPRITES[n.sprite],px-sr,py-sr,sr*2,sr*2);
        if(n.sc){
          const fr=rad*11;
          wctx.globalAlpha=alpha*(.55+.35*twk);
          wctx.drawImage(flareSprite,px-fr,py-fr,fr*2,fr*2);
        }
      }
      // 文字标签：SC 亮得久一些；弹幕只有一部分带着字，趁刚出发时像耳语一样闪一下。
      let la=0;
      if(n.text){
        const win1=n.sc?.46:(still?.14:.2);
        if(p>.02 && p<win1+.1){
          const out=n.sc?.1:.08;
          const tap=smooth((p-.02)/.05)*(1-smooth((p-win1)/out));
          la=alpha*tap*(n.sc?.92:.6);
        }
      }
      if(la>.02){
        if(!n.label){n.label=1;n.el.style.visibility='visible';n.el.classList.add('is-on');}
        n.el.style.opacity=la.toFixed(3);
        // 行字朝门外一侧放：上半圈的字在星上面，下半圈的字在星下面，尽量不挡门上的花纹。
        const oy=py<cy?('calc(-100% - '+(n.sc?7:5)+'px)'):(''+(n.sc?9:7)+'px');
        n.el.style.transform='translate3d('+px.toFixed(1)+'px,'+py.toFixed(1)+'px,0) translate(-50%,'+oy+')';
      }else if(n.label){
        n.label=0;n.el.style.visibility='hidden';n.el.classList.remove('is-on');
      }
      n.on=true;
    }
    // 星尘：跟着门心转，忽明忽暗，越往门前越密。
    for(let k=0;k<DUST.length;k++){
      const s=DUST[k];
      let px,py;
      if(still){
        px=cx+Rx*s.rho*Math.cos(s.th);
        py=cy+Ry*s.rho*Math.sin(s.th);
        wctx.globalAlpha=.5*scrimA;
      }else{
        const th=s.th+s.om*(beat-WISH_START);
        const rr=s.rho*(1+.05*Math.sin(beat*.6+s.ph)-.1*(beat-WISH_START)/24);
        px=cx+Rx*rr*Math.cos(th);
        py=cy+Ry*rr*Math.sin(th);
        const spark=Math.pow(.5+.5*Math.sin(beat*s.tw+s.ph*2.3),2);
        wctx.globalAlpha=scrimA*(.2+.5*spark);
      }
      const r=s.size*4.4;
      wctx.drawImage(SPRITES[s.sprite],px-r,py-r,r*2,r*2);
    }
    wctx.globalAlpha=1;
    wctx.globalCompositeOperation='source-over';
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
    const leaf=m===10?1:m===11?Math.max(0,1-(dd-1)/17):0;
    const rain=m===11?clamp((dd-2)/9)*(1-clamp((dd-22)/8))*.8:(m===12&&dd<=2?.16:0);
    let snow=0;
    if(m===11&&dd>=27) snow=.12;
    if(m===12) snow=clamp((dd-1)/11);
    if(m===12&&dd>=24) snow=1.2;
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
  let w=0,h=0,dpr=0,frame,lastFrame=0,elapsed=0,lastShake='';
  let duskCls=false,dawnCls=false;
  let running=false, silentFallback=false;
  let dust=[];
  // 只和画布尺寸有关的整屏内容预画成图层：天空、黄昏、夜空、门影、花枝。
  // 逐帧不再重画渐变和上百个星点，尺寸变了才重建。
  let skyLayer=null,duskLayer=null,nightLayer=null,doorLayer=null,branchLayer=null,beyondLayer=null;
  let stillSky=null, stillLight=null;
  let doorRefH=1, beyondT=-1, shownDay=-1, lakeBackground=-1;
  // 透视参数与沿路物件（石柱、参照物、草丛）随尺寸重建。
  let f=0,eye=1.84,stop=0,travel=0,worldItems=[],tufts=[];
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
    const horizon=h*(portrait ? .575 : .648);
    f=Math.min(w*1.12,h*1.05); eye=1.84;
    dateRowH=0; rollColsW=0; rollBand=0;
    stop=portrait ? Math.max(8.7,12.3*f/h,7.1*f/w) : Math.max(10.55,11.6*f/w);
    travel=roadModule?.journey??576;
    {
      const props=buildProps(days,stop,travel,roadModule?.glideDistance,portrait);
      prepareCaptions(props);
      tufts=buildGrass(f,stop,travel);
      if(road)road.setScenery(props,tufts);
      else{
        const items=props.map(p=>({z:p.z,kind:1,p}));
        for(let z=0;z<stop+travel+5;z+=4.2)items.push({z,kind:0});
        worldItems=items.sort((a,b)=>a.z-b.z);
      }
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
    // 黄昏与夜空
    duskLayer=makeLayer(w,h);
    { const g=duskLayer.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);paintDusk(g,w,h,horizon); }
    nightLayer=makeLayer(w,h);
    { const g=nightLayer.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);paintNight(g,w,h,horizon); }
    if(!road){
      // 门影：按最近处（最大）画一张带柔影的图层，逐帧按当前门高缩放贴上。
      const doorH=5.8*f/stop, doorW=doorH*.6, pad=30;
      doorRefH=doorH;
      doorLayer=makeLayer(doorW+pad*2,doorH+pad*2);
      {
        const g=doorLayer.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
        g.translate(pad,pad);
        g.shadowColor='#28181777';g.shadowBlur=16;
        g.drawImage(door,0,0,doorW,doorH);
      }
    }
    // 门内花枝
    branchLayer=makeLayer(w,h);
    {
      const g=branchLayer.getContext('2d');
      paintBranches(g,w,h,dpr);
    }
    // 门内世界底图：按缓动的进度分档重画，帧间复用
    beyondLayer=makeLayer(w,h);
    freeLayer(stillSky);stillSky=stillLight=null;
    beyondT=lakeBackground=-1;
  }
  function dropLayers(){
    for(const c of [skyLayer,duskLayer,nightLayer,doorLayer,branchLayer,beyondLayer,stillSky])freeLayer(c);
    skyLayer=duskLayer=nightLayer=doorLayer=branchLayer=beyondLayer=null;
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
    if(front){
      front.width=canvas.width;front.height=canvas.height;
      foreground.setTransform(dpr,0,0,dpr,0,0);
    }
    buildLayers();
    measureRoll();
    draw();
  }
  function line(c,x,y,X,Y,color,thickness=1) {
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);
    c.strokeStyle=color;c.lineWidth=thickness;c.stroke();
  }
  function drawBeyond(beat,full=false) {
    const ct=smooth((beat-194)/63);
    const qt=Math.round(ct*160)/160;
    // 穿门后保留静态底图，只有花瓣、星点与倒影在透明前景上逐帧更新。
    if(full && foreground){
      if(lakeBackground!==qt){
        paintBeyondBase(skyCtx,w,h,qt,branchLayer);
        lakeBackground=qt;
      }
      paintBeyondLive(foreground,w,h,beat,ct,dates);
      return;
    }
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
  function thresholdBloom(c,w,h,x,base,width,height,beat,glow){
    const cx=x, cy=base-height*.52, R=Math.min(Math.max(width,height)*.74,Math.max(w,h)*.95);
    c.save();c.globalCompositeOperation='lighter';
    const g=c.createRadialGradient(cx,cy,0,cx,cy,R);
    g.addColorStop(0,'rgba(255,238,204,'+(.24*glow).toFixed(3)+')');
    g.addColorStop(.42,'rgba(255,230,186,'+(.15*glow).toFixed(3)+')');
    g.addColorStop(.78,'rgba(255,223,176,'+(.045*glow).toFixed(3)+')');
    g.addColorStop(1,'rgba(255,220,170,0)');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<12;i++){
      const a=(i/12)*Math.PI*2+beat*.05+Math.sin(i*2.1)*.4;
      const spread=.024+.015*Math.sin(i*1.7+beat*.33);
      c.fillStyle='rgba(255,242,214,'+(.075*glow).toFixed(3)+')';
      c.beginPath();c.moveTo(cx,cy);
      c.lineTo(cx+Math.cos(a-spread)*R*1.9,cy+Math.sin(a-spread)*R*1.9);
      c.lineTo(cx+Math.cos(a+spread)*R*1.9,cy+Math.sin(a+spread)*R*1.9);
      c.closePath();c.fill();
    }
    c.restore();
  }
  function draw() {
    if(!w || !h)return;
    const beat=scoreLength*clamp(elapsed/duration);
    const t=clamp(beat/193), portrait=w/h<1.16;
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
    const opening=smooth((beat-193)/12), passage=smooth((beat-201)/13);
    // 门内光幕：开门后到跨过门槛前遮住门内湖景，走近时随门一起放大，最后几拍才散开。
    const glow=opening>0?1-smooth((beat-210.3)/3.3):0;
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
    if(road){
      road.canvas.style.visibility=passage>=1?'hidden':'visible';
      foreground.clearRect(0,0,w,h);
    }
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
    const meters=roadModule?roadModule.glideDistance(Math.min(beat,190)):travel*t;
    // 缓慢横移与升降独立于前进速度，在门前收回中轴。
    const float=reduce.matches?0:smooth(beat/9)*(1-smooth((beat-172)/15));
    const drift=float*(.22*Math.sin(beat*.17)+.09*Math.sin(beat*.29));
    const x=w/2+(road?0:drift*f*.08);
    const horizon=h*(portrait ? .575 : .648);
    const distance=stop+travel-meters-(road?(stop-.2)*passage:0);
    const lift=.44+.12*Math.sin(beat*.23)+.75*smooth((beat-146)/24);
    eye=1.84+float*lift+(road ? .96*smooth((3.6-distance)/3):0);
    const far=clamp((distance-stop)/travel);
    const scale=z=>f/(distance-z);
    const base=horizon+(eye-(road ? .96 : 0))*scale(0), height=5.8*scale(0), width=height*.6;
    const top=base-height;
    updateWishes(beat,{x,base,height,width,w,h});
    updateRoll(beat);
    // 走近后门变高，门上方留给日期与动态的空间变窄：这时收成小字并只留中文，尽量不压到门。
    const tight=top<230;
    if(dynEl.classList.contains('is-tight')!==tight)dynEl.classList.toggle('is-tight',tight);
    if (passage<1) {
    lakeBackground=-1;
    // 最后一夜，天体与镜头方向固定。门内仍然流动，门外复用同一张夜空。
    const hold=beat>=191 && beat<=206;
    let light;
    if(hold && stillSky && stillLight.reduced===reduce.matches){
      ctx.drawImage(stillSky,0,0,w,h);
      light=stillLight;
    }else{
      ctx.drawImage(skyLayer,0,0,w,h);
      // 先把黄昏 / 夜空叠到天空底上，再画地砖、圆环与石柱：日月与石柱留在同一个场景里。
      if(dusk>0){
        ctx.globalAlpha=dusk*.76;
        ctx.drawImage(duskLayer,0,0,w,h);
      }
      if(night>0){
        ctx.globalAlpha=night*.91;
        ctx.drawImage(nightLayer,0,0,w,h);
      }
      ctx.globalAlpha=1;
      const {az,alt}=orbit(ctx,w,h,horizon,reduce.matches ? .7 : phase,night,hold ? 191 : beat,reduce.matches);
      ctx.save();
      ridge(ctx,w,h,horizon+h*.03,h*.19,meters*.002,'#926a8160');
      ridge(ctx,w,h,horizon+h*.035,h*.125,2+meters*.003,'#5d475875');
      ctx.restore();
      light={az,alt,reduced:reduce.matches};
      if(hold){
        stillSky??=makeLayer(w,h);
        stillSky.getContext('2d').drawImage(canvas,0,0);
        stillLight=light;
      }
    }
    const {az,alt}=light;
    if(road){
      if(opening>0){
        ctx.save();ctx.beginPath();ctx.rect(x-width/2,top,width,height);ctx.clip();
        drawBeyond(beat);
        if(glow>.01)thresholdGlow(ctx,w,h,x,base,width,height,glow);
        ctx.restore();
      }
      const env={f,distance,x,horizon,eye,w,h,beat,night,dusk};
      road.draw({...env,drift,dpr,opening,az,alt,day:cycIndex});
      ctx=foreground;

    }else{
      // 同色细线合成一条路径一次描边，减少每帧的绘制调用。
      ctx.beginPath();
      for(let i=-18;i<=18;i++){
        ctx.moveTo(x,horizon);ctx.lineTo(x+i*1.9*(h-horizon)/eye,h);
      }
      ctx.strokeStyle='#66584b24';ctx.lineWidth=1;ctx.stroke();
      ctx.beginPath();
      for(let i=Math.max(-80,Math.floor((distance-95+80)/1.85)*1.85-80);i<distance-.12;i+=1.85){
        const y=horizon+eye*scale(i);
        if(y<h){ctx.moveTo(0,y);ctx.lineTo(w,y);}
      }
      ctx.strokeStyle='#66584b2a';ctx.lineWidth=.7;ctx.stroke();
      // 参道：路沿与石缝从脚下一直收束到门前，随镜头前移向镜头涌来，是看出「一直在前进」的主要线索。
      const gx=(wx,y)=>x+wx*(y-horizon)/eye;
      const hair=Math.max(1,h/720);
      if(1-night>.01){
        ctx.save();ctx.globalAlpha=1-night;
        ctx.fillStyle='rgba(255,247,236,.3)';
        ctx.beginPath();ctx.moveTo(x,horizon);ctx.lineTo(gx(2.5,h),h);ctx.lineTo(gx(-2.5,h),h);ctx.closePath();ctx.fill();
        ctx.fillStyle='rgba(204,186,164,.36)';
        for(const sd of [-1,1]){
          ctx.beginPath();ctx.moveTo(x,horizon);ctx.lineTo(gx(sd*2.74,h),h);ctx.lineTo(gx(sd*2.5,h),h);ctx.closePath();ctx.fill();
        }
        ctx.strokeStyle='rgba(114,94,76,.46)';ctx.lineWidth=hair;
        ctx.beginPath();
        for(const sd of [-1,1]){
          ctx.moveTo(x,horizon);ctx.lineTo(gx(sd*2.74,h),h);
          ctx.moveTo(x,horizon);ctx.lineTo(gx(sd*2.5,h),h);
        }
        ctx.stroke();
        ctx.strokeStyle='rgba(116,96,78,.3)';ctx.lineWidth=hair*.8;
        ctx.beginPath();
        for(let zz=Math.max(0,Math.floor((distance-90)/1.15)*1.15);zz<distance-.4;zz+=1.15){
          const y=horizon+eye*scale(zz);
          if(y>=h)break;
          const half=2.5*(y-horizon)/eye;
          ctx.moveTo(x-half,y);ctx.lineTo(x+half,y);
        }
        ctx.stroke();
        ctx.restore();
      }
      if(night>.02){
        ctx.save();ctx.globalAlpha=night*.91;
        ctx.fillStyle='rgba(230,222,255,.06)';
        ctx.beginPath();ctx.moveTo(x,horizon);ctx.lineTo(gx(2.5,h),h);ctx.lineTo(gx(-2.5,h),h);ctx.closePath();ctx.fill();
        ctx.strokeStyle='rgba(230,220,246,.2)';ctx.lineWidth=hair;
        ctx.beginPath();
        for(const sd of [-1,1]){
          ctx.moveTo(x,horizon);ctx.lineTo(gx(sd*2.74,h),h);
          ctx.moveTo(x,horizon);ctx.lineTo(gx(sd*2.5,h),h);
        }
        ctx.stroke();
        ctx.strokeStyle='rgba(230,220,246,.13)';ctx.lineWidth=hair*.8;
        ctx.beginPath();
        for(let zz=Math.max(0,Math.floor((distance-90)/1.15)*1.15);zz<distance-.4;zz+=1.15){
          const y=horizon+eye*scale(zz);
          if(y>=h)break;
          const half=2.5*(y-horizon)/eye;
          ctx.moveTo(x-half,y);ctx.lineTo(x+half,y);
        }
        ctx.stroke();
        ctx.restore();
      }
      // 地平线薄雾只在白天可见，进入黄昏与夜晚随天光淡出，免得洗白夜空。
      const mistA=clamp(1-night-dusk*.45);
      if(mistA>.01){
        const mist=ctx.createLinearGradient(0,horizon,0,horizon+h*.18);
        mist.addColorStop(0,'rgba(255,254,249,'+mistA+')');mist.addColorStop(1,'rgba(255,254,249,0)');
        ctx.fillStyle=mist;ctx.fillRect(0,horizon-2,w,h*.18);
      }
      // 水平圆环按角度投影到石面，前后两侧随镜头移动产生不同的视差。
      const floorPoint=(radius,angle)=>{
        const depth=radius*Math.sin(angle), s=scale(depth);
        return [x+radius*Math.cos(angle)*s,horizon+eye*s];
      };
      const ringW=Math.max(.7,width/400);
      ctx.save();ctx.globalAlpha=1-far*.6;
      for(const radius of [2.72,2.84,3.32,3.4]){
        ctx.beginPath();
        for(let j=0;j<=100;j++)ctx.lineTo(...floorPoint(radius,j*Math.PI/50));
        ctx.strokeStyle='#99663480';ctx.lineWidth=ringW;ctx.stroke();
      }
      ctx.beginPath();
      for(let j=0;j<96;j++){
        const angle=j*Math.PI/48;
        const a=floorPoint(2.86,angle), b=floorPoint(j%4===0?3.3:3.04,angle);
        ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
      }
      ctx.strokeStyle='#92633785';ctx.lineWidth=1;ctx.stroke();
      ctx.restore();
      // 石柱与沿路参照物放在一起按远近排序绘制：近的盖住远的。
      const env={f,distance,x,horizon,eye,w,h,beat,night,dusk};
      drawGrass(ctx,tufts,env);
      for(const item of worldItems){
        if(distance-item.z>95)continue;
        if(item.kind===1){
          drawProp(ctx,item.p,env);
          continue;
        }
        const z=item.z;
        if(z>=distance-1)continue;
        const s=scale(z), bottom=horizon+eye*s;
        const pillarA=.1+.24*clamp(s/130);
        for(const side of [-1,1]){
          const px=x+side*4.8*s, size=.34*s, ph=s*(3.7+Math.sin(z+side)*.8);
          if(px<-size || px>w+size) continue;
          ctx.globalAlpha=pillarA;
          const left=px-size/2;
          const stone=ctx.createLinearGradient(left,0,left+size,0);
          stone.addColorStop(0,'#97877a');stone.addColorStop(.25,'#e7ded1');
          stone.addColorStop(.55,'#b2a99a');stone.addColorStop(1,'#716353');
          ctx.fillStyle=stone;ctx.fillRect(left,bottom-ph,size,ph);
          ctx.fillStyle='#78634b';ctx.beginPath();
          for(const offset of [0,.13,.82,1.08]) ctx.rect(px-size*.66,bottom-size*offset,size*1.32,size*.095);
          for(const offset of [0,.2,.9]) ctx.rect(px-size*.66,bottom-ph+size*offset,size*1.32,size*.11);
          ctx.fill();
          ctx.beginPath();
          for(const dx of [-.32,-.16,0,.16,.32]){
            ctx.moveTo(px+dx*size,bottom-ph+size);ctx.lineTo(px+dx*size,bottom-size*1.15);
          }
          ctx.strokeStyle='#806849';ctx.lineWidth=Math.max(.5,.034*size);ctx.stroke();
          ctx.fillStyle='#846746';
          ctx.beginPath();ctx.moveTo(px,bottom-ph-size*.7);ctx.lineTo(px-size*.52,bottom-ph);
          ctx.lineTo(px+size*.52,bottom-ph);ctx.fill();
          ctx.globalAlpha=pillarA*.38;ctx.fillStyle=stone;
          ctx.fillRect(left,bottom,size,ph);
          ctx.globalAlpha=1;
        }
      }
      // 夜色里的萤光逐帧浮动，叠在场景之上。

      ctx.globalAlpha=1;
      // 阈石与门扉的倒影随着镜头同步移动。
      ctx.save();ctx.translate(x,base);ctx.scale(1,-1);ctx.globalAlpha=.13*(1-opening)*(1-far*.8);
      ctx.drawImage(door,-width/2,0,width,height);ctx.restore();
      for(let i=2;i>=0;i--){
        const s=scale(.36+i*.28), y=horizon+eye*s, half=s*(2.03+i*.15);
        ctx.fillStyle='#635b51';ctx.fillRect(x-half,y,half*2,.049*s);
        ctx.fillStyle='#aea796';ctx.fillRect(x-half,y-.045*s,half*2,.05*s);
      }
      // 门脚下的接触阴影：远处的门也稳稳立在地面上，而不是浮在屏幕前。
      ctx.save();ctx.translate(x,base);ctx.scale(1,.26);
      const cg=ctx.createRadialGradient(0,0,0,0,0,width*.62);
      cg.addColorStop(0,'rgba(44,32,28,'+(.3*(1-far*.75)*(1-night*.4)*(1-opening)).toFixed(3)+')');
      cg.addColorStop(1,'rgba(44,32,28,0)');
      ctx.fillStyle=cg;ctx.beginPath();ctx.arc(0,0,width*.62,0,Math.PI*2);ctx.fill();
      ctx.restore();
      const shine=smooth((t-.58)/.42);
      if(opening===0){
        const k=height/doorRefH, pad=30*k;
        // 越远越融进天光里（空气透视），走近才渐渐清晰。
        ctx.globalAlpha=1-far*.55;
        ctx.drawImage(doorLayer,x-width/2-pad,top-pad,width+pad*2,height+pad*2);
        ctx.globalAlpha=1;
        ctx.save();ctx.globalCompositeOperation='lighter';
        ctx.shadowColor='#ffae4b';ctx.shadowBlur=9+24*shine;
        line(ctx,x,top+.048*height,x,base-2,'rgba(255,201,110,'+((.25+shine*.7)*(1-far*.3)).toFixed(3)+')',width*(.003+shine*.009));
        ctx.restore();
      } else {
        const zoom=1+passage*(Math.max(w/width,h/height)*1.6-1);
        const dw=width*zoom, dh=height*zoom;
        const y=top+(height-dh)*.62;
        ctx.save();
        ctx.beginPath();ctx.rect(x-dw/2,y,dw,dh);ctx.clip();
        drawBeyond(beat);
        if(glow>.01)thresholdGlow(ctx,w,h,x,base,width,height,glow);
        ctx.restore();
        // 门框的高光勾出通道边缘，穿过时随镜头退出视野。
        const frame=Math.max(2,dw*.018);
        ctx.save();
        ctx.shadowColor='#ffe5a6';ctx.shadowBlur=20;
        ctx.strokeStyle='#f5cf83';ctx.lineWidth=frame*.55;
        ctx.strokeRect(x-dw/2,y,dw,dh);
        ctx.shadowBlur=0;ctx.strokeStyle='#271e1c';ctx.lineWidth=frame;
        ctx.strokeRect(x-dw/2-frame*.7,y-frame*.7,dw+frame*1.4,dh+frame*1.4);
        ctx.restore();
        openLeaves(ctx,door,x,y,dw,dh,opening);
      }
    }
    } else drawBeyond(beat,true);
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
    if(beat<190){
      const wm=seasonAt(cyclePos);
      const wf=smooth(beat/1.6)*(1-smooth((beat-177)/10));
      if(wf>.01 && (wm.leaf>.01 || wm.rain>.01 || wm.snow>.01)){
        paintWeather(ctx,{w,h,beat,leaf:wm.leaf*wf,rain:wm.rain*wf,snow:wm.snow*wf,night,reduce:reduce.matches});
      }
    }
    if(beat>193.3 && beat<202)passageBurst(ctx,{w,h,x,top,base,width,height,beat,reduce:reduce.matches});
    ctx.globalAlpha=ambient;
    if(ambient)for(const p of dust){
      const z=p.z-5;
      if(z>distance-.45)continue;
      const s=scale(z);
      const px=x+p.x*s+(road?drift*(scale(0)-s):0),py=horizon-(p.y-eye+.15*Math.sin(beat*.7+p.x))*s;
      if(px<0||px>w||py<0||py>h)continue;
      ctx.fillStyle=night>.5?'#ffe29fb0':p.x>0?'#b78543a0':'#a75b426f';
      ctx.beginPath();ctx.arc(px,py,Math.min(3,.012*s),0,Math.PI*2);ctx.fill();
    }
    ctx.globalAlpha=1;
    // 每组左右错开出现，竖屏轮换，宽屏可同时读到前后两组；
    // 最后一句不参与成对轮换，等所有卡片退场后以居中片尾字幕单独淡入并停留到结束。

    const stageOut=1-smooth((beat-(finStart-2.2))/1.4);
    if(beat>finStart-2.8){
      const card=cards[finIndex];
      if(card){
        const alpha=smooth((beat-(finStart-.6))/2.2);
        const visible=alpha>.008;
        if(card.hidden===visible)card.hidden=!visible;
        if(!visible){if(card.style.opacity!=='0')card.style.opacity='0';}
        else{
          const left='50%', top=h<540?'61%':h<670?'68%':'75%';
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
      const edge=portrait?12:(sp.inner||sp.atDoor?23:9);
      const leftPct=(sp.right?100-edge:edge)+'%';
      const topPct=(portrait?48:sp.inner?52:45)+'%';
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
      road?.pace(dt,elapsed);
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
    road?.dispose();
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
