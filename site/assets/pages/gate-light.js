const clamp=x=>Math.max(0,Math.min(1,x));
function smooth(x){x=clamp(x);return x*x*(3-2*x);}

export function orbit(c,w,h,horizon,phase,night,beat,reduce){
  const moon=phase>=.43;
  const p=moon?(phase-.43)/.57:phase/.43;
  const angle=p*Math.PI;
  const az=-Math.cos(angle),alt=Math.sin(angle);
  const x=w*(.5+.36*az),y=horizon-(horizon-.105*h)*alt;
  const r=Math.min(w,h)*(moon?.032:.044);
  c.save();
  c.globalAlpha=smooth(alt*6);
  const glow=c.createRadialGradient(x,y,0,x,y,r*5);
  glow.addColorStop(0,moon?'#ebebffac':'#fff2afd9');
  glow.addColorStop(1,'#fffbd900');
  c.fillStyle=glow;c.fillRect(x-r*5,y-r*5,r*10,r*10);
  c.fillStyle=moon?'#fff3d8':'#fff9cf';
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  if(moon){
    c.fillStyle='#243157';
    c.beginPath();c.arc(x+r*.42,y-r*.32,r*.93,0,Math.PI*2);c.fill();
  }
  c.restore();
  if(!reduce && beat>135 && beat<176){
    c.save();
    c.translate(w*.5,horizon);
    c.rotate(beat*.048);
    c.globalAlpha=night*smooth((beat-135)/26)*(1-smooth((beat-160)/16))*.58;
    c.strokeStyle='#ffe5af';
    c.beginPath();
    for(let i=0;i<148;i++){
      const a=i*4.26;
      c.moveTo(Math.cos(a)*h*(.18+i*.006),Math.sin(a)*h*(.18+i*.006));
      c.arc(0,0,h*(.18+i*.006),a,a+.004+(i%7)*.002);
    }
    c.stroke();c.restore();
  }
  return {az,alt};
}

// 光晕共用同一张小纹理。粒子位置只取决于音轨时间，拖动进度时不会跳变。
let glowSprite;
function glow(c,x,y,r,opacity){
  if(opacity<=0)return;
  if(!glowSprite){
    glowSprite=document.createElement('canvas');
    glowSprite.width=glowSprite.height=96;
    const g=glowSprite.getContext('2d');
    const gradient=g.createRadialGradient(48,48,0,48,48,48);
    gradient.addColorStop(0,'#fffdea');
    gradient.addColorStop(.12,'#ffedb5');
    gradient.addColorStop(.23,'#ffd17888');
    gradient.addColorStop(.45,'#ffae5033');
    gradient.addColorStop(1,'#ff892000');
    g.fillStyle=gradient;
    g.fillRect(0,0,96,96);
  }
  c.globalAlpha=opacity;
  c.drawImage(glowSprite,x-r,y-r,r*2,r*2);
}

const sparks=Array.from({length:32},(_,i)=>{
  const seed=k=>Math.abs(Math.sin(i*78.23+k*31.71)*4321.89)%1;
  return {
    angle:seed(1)*Math.PI*2, speed:.13+seed(2)*.13,
    phase:seed(3), size:.004+seed(4)**2*.014,
    bend:(seed(5)-.5)*1.4, radius:.5+seed(6)*.5
  };
});

export function embers(c,{w,h,x,base,width,height,beat,reduce,interval}){
  const focus=smooth((beat-176)/15);
  const cx=x,cy=base-height*.522;
  const unit=Math.min(w,h);
  c.save();
  if(!reduce && beat>152 && beat<188){
    const strength=smooth((beat-152)/14)*(1-smooth((beat-180)/8));
    const reach=Math.min(w*.215,unit*.34);
    c.globalCompositeOperation='lighter';
    for(const spark of sparks){
      const u=(spark.phase+beat*spark.speed)%1;
      const radius=reach*spark.radius*(1-u*u);
      const angle=spark.angle+spark.bend*u;
      const px=cx+Math.cos(angle)*radius;
      const py=cy+Math.sin(angle)*radius*.84+radius*.22;
      const alpha=strength*smooth(u/.25)*(1-smooth((u-.82)/.18));
      glow(c,px,py,unit*spark.size,alpha*.84);
    }
    c.globalCompositeOperation='source-over';
  }
  // 散光消退后，门心接过亮度，再由原来的门纹逐圈点亮。
  if(beat>176 && beat<193){
    const light=smooth((beat-176)/9)*(1-smooth((beat-185)/8));
    glow(c,cx,cy,width*.37,light*.46);
  }
  if(!reduce && beat<164){
    // 从交替消退的两列引文向门心汇聚。
    for(let i=0;i<36;i++){
      const side=i%2, portrait=w/h<1.16;
      const age=(beat-side*1.2)/interval-(portrait?1:1.72)+.2;
      const pair=Math.floor(age);
      const u=(age-pair)*1.7-i*.008;
      if(pair<0||u<=0||u>=1)continue;
      const edge=portrait?.12:pair%2?.23:.09;
      const from=w*(side?1-edge:edge);
      c.globalAlpha=Math.sin(u*Math.PI)*.86*(1-smooth((beat-150)/14));
      c.fillStyle=i%3?'#fff2bb':'#ff8241';
      c.beginPath();c.arc(from+(cx-from)*u,cy+(h*(.25+(i*.373)%.48)-cy)*(1-u)-h*.13*Math.sin(u*Math.PI),1+i%3*.6,0,Math.PI*2);c.fill();
    }
  }
  if(focus && beat<197){
    const ringA=focus*(1-smooth((beat-193)/4));
    if(ringA>.004){
      // 门纹光环分两层描边代替 shadowBlur：大画布上逐帧重算模糊远贵于多描一遍同样路径。
      c.globalAlpha=ringA;
      c.strokeStyle='rgba(255,129,46,.34)';
      for(const glowPass of [1,0]){
        c.lineWidth=glowPass?Math.max(5,width*.028):Math.max(1,width*.006);
        if(!glowPass)c.strokeStyle='#ffe09f';
        for(let i=0;i<3;i++){
          const end=-Math.PI/2+Math.PI*2*smooth((beat-182-i*2)/5);
          if(end<=-Math.PI/2+.0001)continue;
          c.beginPath();c.arc(cx,cy,width*[.19,.295,.356][i],-Math.PI/2,end);c.stroke();
        }
      }
    }
    // 山茶花心的四瓣红结与金铃在门缝亮起前显现。
    c.save();
    c.globalAlpha=smooth((beat-187)/2)*(1-smooth((beat-193)/1.5));
    c.shadowBlur=14;c.shadowColor='#ff812e';c.strokeStyle='#ffe09f';
    c.lineWidth=Math.max(1,width*.006);
    c.translate(cx,cy);
    c.scale(width/600,width/600);
    c.lineWidth=2.5;
    c.fillStyle='#af2434';
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      c.beginPath();c.moveTo(0,0);c.lineTo(59,-32);c.lineTo(54,4);c.lineTo(0,8);
      c.moveTo(4,0);c.lineTo(52,31);c.lineTo(33,33);c.lineTo(26,48);c.closePath();
      c.fill();c.stroke();c.restore();
    }
    c.fillStyle='#ffce66';
    c.beginPath();c.arc(0,12,19,0,Math.PI*2);c.fill();c.stroke();
    c.strokeStyle='#854516';c.lineWidth=4;
    c.beginPath();c.moveTo(-18,11);c.quadraticCurveTo(0,6,18,11);c.moveTo(0,18);c.lineTo(0,31);c.stroke();
    c.restore();
    const len=height*.47*smooth((beat-187)/5);
    c.fillStyle='#fff1c3';c.fillRect(cx-width*.006,cy-len,width*.012,len*2);
  }
  c.restore();
  if(!reduce){
    const bloom=.42*Math.exp(-((beat-194)**2)/2)+.88*Math.exp(-((beat-210)**2)/6);
    if(bloom>.005){c.fillStyle='rgba(255,242,203,'+bloom+')';c.fillRect(0,0,w,h);}
  }
}

// 推门前的四次钟声：每次钟响，从门心荡开三圈声波细环，门缝像呼吸一样透亮一下。
export const TOLLS=[160.6,163.5,166.1,168.6];
export function tolls(c,{w,h,x,base,width,height,beat,reduce}){
  if(reduce) return;
  if(beat<TOLLS[0] || beat>TOLLS[TOLLS.length-1]+3) return;
  const cx=x,cy=base-height*.522,unit=Math.min(w,h);
  c.save();
  c.globalCompositeOperation='lighter';
  const ringBase=Math.max(width*.5,unit*.075);
  for(let k=0;k<TOLLS.length;k++){
    const age=beat-TOLLS[k];
    if(age<0 || age>2.9) continue;
    const strength=.5+.16*k;
    for(let r=0;r<3;r++){
      const a=age-r*.26;
      if(a<=0) continue;
      const u=a/2.5;
      if(u>=1) continue;
      const rad=ringBase*(1+u*3.8);
      c.strokeStyle='rgba(255,228,178,'+(strength*.82*Math.pow(1-u,2.2)*smooth(a/.22)).toFixed(3)+')';
      c.lineWidth=Math.max(1.2,unit*.003*(1-u*.55));
      c.beginPath();c.ellipse(cx,cy,rad,rad*.86,0,0,Math.PI*2);c.stroke();
    }
    const pulse=Math.exp(-Math.pow(age/.55,2))*strength;
    const len=Math.max(height*.5,unit*.1);
    // 用两重描边做光晕，不用 shadowBlur（大画布上每帧重算模糊非常贵）。
    c.save();
    c.lineCap='round';
    c.beginPath();c.moveTo(cx,cy-len);c.lineTo(cx,cy+len);
    c.strokeStyle='rgba(255,196,120,'+(pulse*.34).toFixed(3)+')';
    c.lineWidth=Math.max(4,width*.045*pulse+unit*.006);
    c.stroke();
    c.strokeStyle='rgba(255,242,210,'+(pulse*1.05).toFixed(3)+')';
    c.lineWidth=Math.max(1.4,width*.016*pulse+unit*.0018);
    c.stroke();
    c.restore();
    const gr=Math.max(unit*.32,width*1.4);
    const g=c.createRadialGradient(cx,cy,0,cx,cy,gr);
    g.addColorStop(0,'rgba(255,238,198,'+(pulse*.72).toFixed(3)+')');
    g.addColorStop(.4,'rgba(255,190,110,'+(pulse*.32).toFixed(3)+')');
    g.addColorStop(1,'rgba(255,160,70,0)');
    c.fillStyle=g;c.fillRect(cx-gr,cy-gr,gr*2,gr*2);
  }
  c.restore();
}

// 推门的一瞬：白光自门缝炸开，放射光束与光屑、花瓣被风卷向镜头，随后收住。
export const BURST_START=193.55;
export function passageBurst(c,{w,h,x,top,base,width,height,beat,reduce}){
  if(reduce) return;
  const age=beat-BURST_START;
  if(age<0 || age>7.5) return;
  const cx=x,cy=base-height*.522,unit=Math.min(w,h);
  const core=smooth(age/.32)*(1-smooth((age-1.1)/2.6));
  const rays=smooth(age/.42)*(1-smooth((age-1.9)/3.1));
  c.save();
  c.globalCompositeOperation='lighter';
  if(core>.005){
    const R=unit*(.24+.78*smooth(age/2.2));
    const g=c.createRadialGradient(cx,cy,0,cx,cy,R);
    g.addColorStop(0,'rgba(255,252,240,'+(core*.96).toFixed(3)+')');
    g.addColorStop(.3,'rgba(255,232,180,'+(core*.6).toFixed(3)+')');
    g.addColorStop(.68,'rgba(255,190,110,'+(core*.22).toFixed(3)+')');
    g.addColorStop(1,'rgba(255,170,80,0)');
    c.fillStyle=g;c.fillRect(cx-R,cy-R,R*2,R*2);
  }
  if(rays>.01){
    const reach=Math.max(w,h)*1.1;
    for(let i=0;i<28;i++){
      const h1=Math.abs(Math.sin(i*12.9898+4.1)*43758.5453)%1;
      const h2=Math.abs(Math.sin(i*78.233+7.7)*43758.5453)%1;
      const ang=i*2.3999632+h2*.5;
      const inner=width*(.1+.42*h1)*smooth(age/.5);
      const outer=inner+reach*(.35+.65*h2)*smooth(age/1.4);
      c.strokeStyle='rgba(255,238,198,'+(rays*(.12+.24*h2)).toFixed(3)+')';
      c.lineWidth=unit*(.0012+.0038*h1*h1);
      c.beginPath();c.moveTo(cx+Math.cos(ang)*inner,cy+Math.sin(ang)*inner*.92);
      c.lineTo(cx+Math.cos(ang)*outer,cy+Math.sin(ang)*outer*.92);c.stroke();
    }
  }
  // 光屑按颜色与透明度分档收集，再整批填充，减少逐粒子设置样式与提交路径的开销。
  const bucket={p:[[],[],[],[]],w:[[],[],[],[]],g:[[],[],[],[]]};
  for(let i=0;i<84;i++){
    const h1=Math.abs(Math.sin(i*12.9898+1.3)*43758.5453)%1;
    const h2=Math.abs(Math.sin(i*78.233+2.9)*43758.5453)%1;
    const h3=Math.abs(Math.sin(i*39.425+5.2)*43758.5453)%1;
    const u=(age-h1*1.1)/3.4;
    if(u<=0||u>=1) continue;
    const ang=i*2.3999632+h3*.7;
    const r0=width*(.12+.3*h2);
    const r=r0+unit*(.16+.72*h2)*Math.pow(u,1.35);
    const px=cx+Math.cos(ang)*r+Math.sin(age*2.1+i)*unit*.008;
    const py=cy+Math.sin(ang)*r*.86-unit*.03*u+Math.cos(age*1.7+i*1.3)*unit*.006;
    const a=(1-u)*(1-u)*(.55+.4*h3)*smooth(u/.08);
    const sz=unit*(.0022+.006*h3)*(1+u*1.5);
    const bi=Math.min(3,Math.floor(a*4));
    if(i%5===0) bucket.p[bi].push(px,py,sz*1.5,sz*.65,ang+age*1.4);
    else if(i%3) bucket.w[bi].push(px,py,sz);
    else bucket.g[bi].push(px,py,sz);
  }
  const flush=(buckets,color,petals)=>{
    for(let b=0;b<4;b++){
      const arr=buckets[b];
      if(!arr.length) continue;
      const k=petals?.85:1;
      c.fillStyle='rgba('+color+','+(((b+.5)/4)*k).toFixed(3)+')';
      c.beginPath();
      if(petals){
        for(let j=0;j<arr.length;j+=5){
          const rx=arr[j+2],ry=arr[j+3],ro=arr[j+4];
          c.moveTo(arr[j]+Math.cos(ro)*rx,arr[j+1]+Math.sin(ro)*rx);
          c.ellipse(arr[j],arr[j+1],rx,ry,ro,0,Math.PI*2);
        }
      }else{
        for(let j=0;j<arr.length;j+=3){
          c.moveTo(arr[j]+arr[j+2],arr[j+1]);
          c.arc(arr[j],arr[j+1],arr[j+2],0,Math.PI*2);
        }
      }
      c.fill();
    }
  };
  flush(bucket.p,'255,226,214',true);
  flush(bucket.w,'255,240,206',false);
  flush(bucket.g,'255,214,150',false);
  c.restore();
}
