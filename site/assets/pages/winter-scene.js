// 场景只在尺寸变化时重绘。逐帧更新的只有灯光与雪花。
export function winterScene(stage, reduced) {
  const canvas = stage.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const landscape = document.createElement('canvas');
  const pen = landscape.getContext('2d');
  const palettes = [
    ['#fff0b0', '#ffb350', '#ff6340', '#ffe394'],
    ['#94f9ff', '#d0bcff', '#fafbff', '#7eb2ff'],
    ['#fa7891', '#ffb486', '#ffddd8', '#fff9c3']
  ];
  let width, height, scale, cx, ground, ratio, frame, paused = reduced;
  let palette = 0, time = 0, last = 0, seed;
  const lights = [], snow = [];
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const tau = Math.PI * 2;
  function circle(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath(); c.arc(x, y, r, 0, tau); c.fill();
  }
  function glow(c, x, y, r, color) {
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
    circle(c,x,y,r,g);
  }
  function polygon(points, color) {
    pen.fillStyle = color; pen.beginPath();
    for (const [x,y] of points) pen.lineTo(x,y);
    pen.closePath(); pen.fill();
  }
  function line(x,y,u,v,color,size) {
    pen.strokeStyle = color; pen.lineWidth = size;
    pen.beginPath(); pen.moveTo(x,y); pen.lineTo(u,v); pen.stroke();
  }
  function pine(x,y,h,color) {
    for (let j=0;j<5;j++) {
      const w = h*(.07+j*.03), end = y-h*(.57-j*.15);
      polygon([[x-w,end],[x,end-h*.42],[x+w,end],[x,end-h*.05]],color);
    }
  }
  function cabin(x,y,s) {
    pen.save(); pen.translate(x,y); pen.scale(s,s);
    pen.fillStyle='#442b2b'; pen.fillRect(-24,-29,48,30); pen.fillRect(11,-47,7,22);
    polygon([[-31,-26],[0,-54],[31,-26]],'#482d2c');
    line(-31,-26,0,-54,'#d3dfeb',5); line(0,-54,31,-26,'#f3dfce',5);
    for(const i of [-14,12]) {
      glow(pen,i,-14,24,'#ff933c99');
      pen.fillStyle='#ffcb78'; pen.fillRect(i-5,-20,10,12);
      line(i,-20,i,-8,'#834328',1); line(i-5,-14,i+5,-14,'#834328',1);
    }
    pen.restore();
  }
  function tree() {
    pen.save(); pen.translate(cx,ground); pen.scale(scale,scale);
    glow(pen,0,-176,236,'#e99c4850');
    pen.fillStyle='#492f25';pen.fillRect(-11,-80,22,80);
    // 每层松枝有独立的背光、针叶与积雪。
    for (let j=12;j>=0;j--) {
      const y = -385+j*26, w = 22+j*10.9;
      for (let i=0;i<70;i++) {
        const t = rand()*2-1, x = t*w;
        const tip = y+34+rand()*14-20*t*t;
        const shade = ['#0b2827','#103831','#16453b','#1d5343','#27614c'][i%5];
        polygon([[0,y-24],[x-10,tip-8],[x,tip],[x+10,tip-8]],shade);
        for(let n=0;n<10;n++) {
          const k = rand(), u = x*k, v = (y-24)*(1-k)+tip*k;
          line(u,v,u+Math.sign(t)*(4+rand()*10),v+4+rand()*8,i%2?'#62947d77':'#09352db0',1.4);
        }
        if(i>56 && rand()<.7) {
          for(let n=0;n<8;n++) circle(pen,x+n*1.8-7,tip-9+rand()*4,1+rand()*3,'#d4e5e5bb');
        }
      }
    }
    for(let j=0;j<6;j++) {
      const w=33+j*19, y=-340+j*54;
      let prev;
      for(let i=0;i<=12+j*4;i++) {
        const t=i/(12+j*4)*2-1, x=w*t, v=y+(1-t*t)*25+t*(j%2?14:-14);
        if(prev) line(...prev,x,v,'#bc924e',1.2);
        prev=[x,v]; lights.push([x,v,rand()*tau]);
      }
    }
    const ornaments = [];
    for(let i=0;i<120 && ornaments.length<36;i++) {
      const y=-315+rand()*275, x=(rand()*2-1)*(y+390)*.36, r=3+rand()*5;
      if (ornaments.some(([u,v]) => Math.hypot(x-u,y-v)<20)) continue;
      ornaments.push([x,y]);
      line(x,y-12,x,y,'#b6995c',.8);
      circle(pen,x,y,r+1,'#26191c88');
      circle(pen,x,y,r,['#d24232','#d7a349','#922937'][i%3]);
      circle(pen,x-r*.3,y-r*.4,r*.32,'#fff7cbbe');
    }
    glow(pen,0,-412,62,'#ffb846ae');
    polygon(Array.from({length:10},(_,i)=>{
      const a=i*tau/10, r=i%2?11:26;
      return [Math.sin(a)*r,-412-Math.cos(a)*r];
    }),'#ffdf84');
    for(const [x,y,w,h,color,ribbon] of [[-105,2,58,44,'#943328','#ffd790'],[-53,9,48,33,'#e6bb73','#a42d32'],[80,0,53,56,'#ba4837','#ffe3a3'],[30,14,66,40,'#8e2631','#ffb966']]) {
      pen.fillStyle=color;pen.fillRect(x-w/2,y-h,w,h);
      pen.fillStyle='#0003';pen.fillRect(x-w/2,y-h+7,w,4);
      pen.fillStyle=ribbon;pen.fillRect(x-4,y-h,8,h);
      pen.fillRect(x-w/2-2,y-h,w+4,4);
      for(const side of [-1,1]) {
        pen.beginPath();pen.ellipse(x+side*7,y-h-5,9,4,side*-.52,0,tau);
        pen.strokeStyle=ribbon;pen.lineWidth=2.5;pen.stroke();
      }
    }
    pen.restore();
  }
  function layout() {
    width=stage.clientWidth; height=stage.clientHeight;
    if(!width || !height) return;
    ratio=Math.min(window.devicePixelRatio||1,2);
    for(const c of [canvas,landscape]) {
      c.width=width*ratio; c.height=height*ratio;
      c.getContext('2d').scale(ratio,ratio);
    }
    seed=1225; lights.length=snow.length=0;
    const small=window.matchMedia('(max-width:761px)').matches;
    ground=height*.91; cx=width*(small ? .5 : .735);
    scale=Math.min((ground-(small?272:56))/440,width/(small?350:680));
    const sky=pen.createLinearGradient(0,0,0,height);
    ['#0b1729','#152e43','#644455','#e39162'].forEach((c,i)=>sky.addColorStop(i/3,c));
    pen.fillStyle=sky;pen.fillRect(0,0,width,height);
    for(let i=0;i<width*.33;i++) {
      circle(pen,rand()*width,rand()*height*.74,rand()*1.2+.2,'#ffeedba6');
    }
    const mx=width*.89, my=height*(small ? .37 : .17);
    glow(pen,mx,my,98,'#ffd59455'); circle(pen,mx,my,small?16:23,'#fff0c6');
    for(let j=0;j<3;j++) {
      const tint=['#344459','#1b3443','#102933'][j];
      for(let x=-12;x<width+22;x+=4+rand()*9) {
        const y=height*(.73+j*.06)+Math.sin(x/86+j)*19;
        pen.fillStyle=tint;pen.fillRect(x-8,y,21,height-y);
        pine(x,y+7,18+rand()*65,tint);
      }
    }
    for(const [x,s] of [[.07,.65],[.18,1],[.27,.62],[.94,.8]]) cabin(width*x,height*.85+5,s*(small ? .64 : 1));
    for(let i=0;i<3;i++) {
      pen.beginPath();pen.moveTo(0,height);
      for(let x=0;x<=width+5;x+=5) pen.lineTo(x,height*(.85+i*.045)+Math.sin(x/100+i*2)*10);
      pen.lineTo(width,height);pen.fillStyle=['#9baeba','#687f96','#344e67'][i];pen.fill();
    }
    if(!small) glow(pen,width*.18,height*.4,width*.48,'#07101adb');
    tree();
    for(let i=0;i<width*.22;i++) snow.push([rand()*width,rand()*height,rand()*1.9+.55,rand()*tau]);
    draw();
  }
  function draw() {
    ctx.drawImage(landscape,0,0,width,height);
    ctx.save();ctx.translate(cx,ground);ctx.scale(scale,scale);
    lights.forEach(([x,y,phase],i)=>{
      const color=palettes[palette][i%4];
      ctx.globalAlpha=.79+.21*Math.sin(time*2+phase);
      glow(ctx,x,y,13,color+'aa');circle(ctx,x,y,2.9,color);circle(ctx,x,y,1.4,'#fff6d8');
    });
    ctx.restore();
    for(const [x,y,r,p] of snow) {
      circle(ctx,x+11*Math.sin(time*.62+p),(y+time*(13+11*r))%(height+6)-3,r,'#fff9eac4');
    }
  }
  function tick(now) {
    if(now-last>=32) { time+=Math.min(80,now-last)/1000;last=now;draw(); }
    frame=requestAnimationFrame(tick);
  }
  function pause(value) {
    paused=value;cancelAnimationFrame(frame);
    if(!paused && !document.hidden) frame=requestAnimationFrame(tick);
  }
  const visible=()=>pause(paused);
  document.addEventListener('visibilitychange',visible);
  const resize=new ResizeObserver(layout);resize.observe(stage);
  return {
    change(){ palette=(palette+1)%palettes.length;draw(); },
    pause,
    dispose(){ resize.disconnect();cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',visible); }
  };
}
