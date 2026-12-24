// 门外的时间随存档的每一个日夜循环，最后停在夜里；门内的时间从破晓开始。
const ease = n => { const u=Math.max(0,Math.min(1,n)); return u*u*(3-2*u); };
function gradient(c,h,colors) {
  const g=c.createLinearGradient(0,0,0,h);
  for(const [p,color] of colors)g.addColorStop(p,color);
  c.fillStyle=g;
}
function disc(c,x,y,r,color) {
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
}
function light(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
// 按闪烁相位合批，星星共享路径，避免逐点创建颜色字符串。
function stars(c,w,h,s) {
  c.save();
  const opacity=c.globalAlpha;
  c.fillStyle='#ffecba';
  for(let group=0;group<6;group++){
    c.beginPath();
    for(let i=group+1;i<210;i+=6){
      const x=w*((i*.618034+s*.00024)%1), y=h*((i*i*.014183)%1);
      c.rect(x,y,i%9?1.2:2,i%9?1.2:2);
      if(!(i%17)){c.rect(x-3,y,7,.7);c.rect(x,y-3,.7,7);}
    }
    c.globalAlpha=opacity*(.48+.28*Math.sin(group+s*.9));
    c.fill();
  }
  c.restore();
}

// 黄昏与夜空各画成一张整屏图层，由 gate.js 在尺寸变化时调用一次；
// 播放时只按进度调整整张图的透明度，不再逐帧重画星月。
export function paintDusk(c,w,h,horizon) {
  c.save();
  gradient(c,h,[[0,'#8873ad'],[.35,'#ffaaa0'],[.62,'#ffdc95'],[1,'#a46465']]);
  c.fillRect(0,0,w,h);
  c.restore();
}
export function paintNight(c,w,h,horizon) {
  c.save();
  c.globalAlpha=.93;
  gradient(c,h,[[0,'#080e26'],[.46,'#22325b'],[.64,'#62465b'],[1,'#11142a']]);
  c.fillRect(0,0,w,h);
  c.globalAlpha=1;
  stars(c,w,horizon,0);
  light(c,w/2,horizon,h*.45,'#ffc78c68');
  c.restore();
}
export function paintFireflies(c,w,h,s) {
  c.save();
  c.fillStyle="#ffdf90aa";c.beginPath();
  for(let i=0;i<58;i++){
    const u=(i*.3721+s*.004)%1;
    const x=w*((i*.6317)%1),y=h*(1-u),r=1.1+.8*Math.sin(i);
    c.moveTo(x+r,y);c.arc(x,y,r,0,Math.PI*2);
  }
  c.fill();c.restore();
}

// 投影两扇门的垂直窄条，铰链固定在两侧，靠近镜头的门沿会自然变高。
export function openLeaves(c,image,x,y,w,h,p) {
  const angle=p*1.51;
  const edge=u=>1/(1+.28*u*Math.sin(angle));
  const pos=u=>w*.5*(1-u*Math.cos(angle))*edge(u);
  const n=Math.min(64,Math.max(12,Math.ceil(w/16)));
  for(const side of [-1,1]){
    c.save();c.translate(x,y+h*.63);c.scale(side,1);
    for(let i=0;i<n;i++){
      const u=i/n,v=(i+1)/n,hh=h*edge(u);
      const from=pos(v),width=pos(u)-from;
      if(width<=0 || from>c.canvas.width/2)continue;
      c.drawImage(image,image.naturalWidth*(1-v/2),0,image.naturalWidth/(2*n),image.naturalHeight,
        from,-hh*.63,width+.8,hh);
    }
    c.restore();
  }
}

export function ridge(c,w,h,base,amplitude,phase,color) {
  c.beginPath();c.moveTo(0,base);
  for(let i=0;i<=110;i++){
    const u=i/110;
    const profile=Math.abs(2*u-1)*.8+.23*Math.sin(13*u+phase)+.09*Math.cos(u*32+phase)+.03*Math.sin(94*u);
    c.lineTo(w*u,base-amplitude*profile);
  }
  c.lineTo(w,h);c.lineTo(0,h);c.fillStyle=color;c.fill();
}

function camellia(c,x,y,size,turn) {
  c.save();c.translate(x,y);c.rotate(turn);c.scale(size,size);
  for(let i=0;i<10;i++){
    c.rotate(2.4);
    c.fillStyle=i<5?'#91273a':'#df4b50';
    c.beginPath();c.ellipse(0,i<5?-.55:-.32,i<5?.57:.39,i<5?.66:.41,0,0,Math.PI*2);c.fill();
  }
  disc(c,0,0,.24,'#ffbf58');
  c.restore();
}

function branch(c,x,y,scale,side) {
  c.save();c.translate(x,y);c.scale(scale*side,scale);
  c.fillStyle='#402b39';c.beginPath();c.moveTo(-30,-36);
  c.bezierCurveTo(55,50,126,7,234,65);c.bezierCurveTo(143,28,56,85,-30,8);c.fill();
  for(let i=0;i<9;i++){
    const px=i*23,py=26+i*2+Math.sin(i*.9)*5;
    c.save();c.translate(px,py);c.rotate(i%2?.5:-.7);
    c.fillStyle=i%2?'#263e3b':'#34554b';
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(18,10,6,39);c.quadraticCurveTo(-13,15,0,0);c.fill();
    c.restore();
    if(i%3!==1)camellia(c,px,py+Math.sin(i*3.8)*16,10+6*Math.cos(i*2),i);
  }
  c.restore();
}

// 左右花枝的大小只随镜头缓变，按基准比例画成一张透明图层，逐帧缩放贴上去。
export function paintBranches(c,w,h,dpr) {
  const k=dpr*h/680;
  c.save();
  c.setTransform(dpr,0,0,dpr,0,0);
  branch(c,0,h*.09,k,1);
  branch(c,w,h*.1,k*.84,-1);
  c.restore();
}

// 门内的世界拆成「随 t 缓变的整屏底图」和「随 s 流动的点缀」两部分：
// 底图按量化后的 t 缓存成图层，逐帧只重画水面反光、花瓣和星点。
export function paintBeyondBase(c,w,h,t,branches) {
  const x=w*.5,y=h*.56,unit=Math.min(w,h);
  gradient(c,h,[[0,'#4e5884'],[.32,'#ebadc0'],[.56,'#ffdbad'],[1,'#5e506f']]);
  c.fillRect(0,0,w,h);
  c.save();
  c.globalAlpha=t;
  gradient(c,h,[[0,'#9ecbdc'],[.36,'#ffddd5'],[.56,'#fff1c6'],[1,'#ebaf98']]);
  c.fillRect(0,0,w,h);
  c.restore();
  const sun=y-h*(.04+.22*t);
  light(c,x,sun,h*.43,'#ffebaa');
  disc(c,x,sun,unit*.067,'#fffae5');
  ridge(c,w,h,y-.04*h,h*.21,3+t*.15,'#b68d9c');
  ridge(c,w,h,y-.018*h,h*.145,1+t*.35,'#865f79');
  ridge(c,w,h,y,h*.077,6+t*.5,'#583f5c');
  gradient(c,h,[[.56,'#ffcfac'],[.7,'#ca96a0'],[1,'#54496d']]);c.fillRect(0,y,w,h-y);
  // 远岸鸟居与水中倒影。
  function torii(reflection) {
    const size=unit*(.0013+t*.00065);
    c.save();c.translate(x,y+h*.047);c.scale(size,reflection?-size*.65:size);
    c.globalAlpha=reflection ? .21 : 1;
    for(const side of [-1,1]){
      c.save();c.scale(side,1);c.transform(1,0,-.07,1,0,0);
      c.fillStyle='#a33030';c.fillRect(42,-97,9,97);
      c.fillStyle='#442d39';c.fillRect(41,-20,11,20);
      c.restore();
    }
    c.fillStyle='#a83131';c.fillRect(-72,-73,144,6);c.fillRect(-81,-94,162,8);
    c.beginPath();c.moveTo(-92,-105);c.quadraticCurveTo(0,-91,92,-105);
    c.lineTo(81,-94);c.quadraticCurveTo(0,-85,-81,-94);c.fillStyle='#33283a';c.fill();
    c.fillStyle='#503133';c.fillRect(-6,-90,12,18);
    c.strokeStyle='#ffcf75';c.lineWidth=1;c.strokeRect(-5,-89,10,16);
    c.restore();
  }
  torii(true);torii(false);
  light(c,x,y,unit*.18,'#fff6bf66');
  if(branches)c.drawImage(branches,0,0,w,h);
}

export function paintBeyondLive(c,w,h,s,t) {
  const x=w*.5,y=h*.56,unit=Math.min(w,h);
  if(t<1){c.save();c.globalAlpha=1-t;stars(c,w,y,s);c.restore();}
  c.fillStyle='#fff4de48';c.beginPath();
  for(let i=0;i<14;i++){
    const u=(i*.723+s*.001)%1;
    const px=w*u,py=h*(.14+(i*.127)%.31),rx=w*(.045+i%4*.027);
    c.moveTo(px+rx,py);c.ellipse(px,py,rx,h*(.002+i%3*.003),-.03,0,Math.PI*2);
  }
  c.fill();
  for(let pass=0;pass<2;pass++){
    c.fillStyle=pass?'#fff3c594':'#ffead858';
    c.beginPath();
    for(let i=1;i<160;i++){
      const u=(i*.618)%1, py=y+(h-y)*u*u;
      const size=unit*(.01+.06*u);
      if(pass){
        const len=size*(.95+.55*Math.sin(i*7+s));
        c.rect(x-len/2+Math.sin(i+s*.8)*unit*.045,py,len,1.4);
      }else c.rect((Math.sin(i*632.7+s*.7)*.5+.5)*w,py,size,.8);
    }
    c.fill();
  }
  if(s>212 && s<246){
    c.save();
    for(let i=0;i<4;i++){
      const age=s-212-i*1.28;
      if(age<0)continue;
      const u=(age%5.12)/5.12;
      c.strokeStyle='rgba(255,242,201,'+(.62*Math.sin(u*Math.PI)*ease((246-s)/5))+')';
      c.beginPath();c.ellipse(x+(i%2?1:-1)*unit*.055,h*(.77+.12*u),unit*.43*u,unit*.062*u,0,0,Math.PI*2);c.stroke();
    }
    c.restore();
  }
  for(let pass=0;pass<2;pass++){
    c.fillStyle=pass?'#c83950ac':'#fff1dcdb';c.beginPath();
    for(let i=0;i<46;i++){
      if(Boolean(i%3)!==Boolean(pass))continue;
      const u=(i*.681+s*.042*(1+i%3*.2))%1;
      const px=w*((i*.713+u*.22)%1),py=h*u,a=s*1.7+i;
      c.moveTo(px+Math.cos(a)*unit*.007,py+Math.sin(a)*unit*.007);
      c.ellipse(px,py,unit*.007,unit*.0028,a,0,Math.PI*2);
    }
    c.fill();
  }
}

export function beyond(c,w,h,s,branches) {
  const t=ease((s-194)/63);
  c.save();
  paintBeyondBase(c,w,h,t,branches);
  paintBeyondLive(c,w,h,s,t);
  c.restore();
}
