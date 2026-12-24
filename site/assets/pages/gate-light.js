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
    c.globalAlpha=focus*(1-smooth((beat-193)/4));
    c.shadowBlur=14;c.shadowColor='#ff812e';c.strokeStyle='#ffe09f';
    c.lineWidth=Math.max(1,width*.006);
    for(let i=0;i<3;i++){
      c.beginPath();c.arc(cx,cy,width*[.19,.295,.356][i],-Math.PI/2,-Math.PI/2+Math.PI*2*smooth((beat-182-i*2)/5));c.stroke();
    }
    // 山茶花心的四瓣红结与金铃在门缝亮起前显现。
    c.save();
    c.globalAlpha=smooth((beat-187)/2)*(1-smooth((beat-193)/1.5));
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
