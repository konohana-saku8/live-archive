import { memories, accents, dynamicScenes, paintMemory } from './gate-memories.js';
// 参道两侧的参照物与草丛：画面都取自直播里聊过的东西。
// 每个物件以「底边中点为原点、向上为负 y、世界单位」绘制，按透视缩放后贴到地面上。
const TAU = Math.PI * 2;
const clamp = n => Math.max(0, Math.min(1, n));
function rgb(r, g, b, a = 1) {
  return 'rgba(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ',' + a + ')';
}
// 白天用原色；黄昏偏暖变暗；夜里收成月色下的冷灰紫。
function shade(env, c, a = 1) {
  const n = env.night || 0, d = Math.min(1, env.dusk || 0);
  const k = 1 - .48 * n - .16 * d;
  return rgb(c[0] * k + 24 * n + 38 * d, c[1] * k + 26 * n + 14 * d, c[2] * k + 42 * n + 4 * d, a);
}
function fr(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
function fe(c, x, y, rx, ry, col, rot = 0) {
  c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = col; c.fill();
}

const C = {
  vermilion: [180, 66, 54], vermilionD: [124, 44, 40], charcoal: [62, 50, 50],
  stone: [152, 142, 128], stoneL: [198, 188, 172], stoneD: [112, 104, 94],
  wood: [132, 96, 64], woodD: [88, 62, 44], woodL: [196, 160, 112],
  paper: [242, 232, 208], cream: [246, 238, 222], ink: [58, 46, 44],
  straw: [216, 190, 132], strawD: [162, 132, 82],
  pink: [238, 196, 180], pinkD: [214, 164, 150], snout: [226, 152, 148],
  snow: [244, 242, 236], snowD: [206, 210, 224],
  orange: [214, 132, 62], orangeL: [238, 176, 98], orangeD: [174, 98, 44],
  red: [190, 66, 56], redD: [132, 42, 38], redL: [216, 98, 80],
  green: [98, 124, 92], greenD: [66, 90, 74],
  yellow: [236, 204, 108], blue: [86, 110, 132],
  rust: [176, 104, 88], rustL: [208, 142, 120], rustD: [134, 76, 68],
  tomato: [222, 84, 58]
};

// 路旁的山茶在门前成对出现，鸟居只留给门后的湖面。
function camellia(c, env) {
  c.lineCap='round';
  c.strokeStyle=shade(env,C.woodD);
  for(const side of [-1,1]){
    c.lineWidth=.075;
    c.beginPath();c.moveTo(0,-.47);c.quadraticCurveTo(side*.45,-.93,side*.59,-1.45);c.stroke();
  }
  c.lineWidth=.15;
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-.12,-.81,.08,-1.8);c.stroke();
  for(let i=0;i<54;i++){
    const angle=i*2.4, r=Math.sqrt(i/54);
    const x=Math.cos(angle)*r*.88, y=Math.sin(angle)*r*.73-1.56;
    fe(c,x,y,.26,.123,shade(env,i%3?C.greenD:C.green),angle+.36);
  }
  for(const [x,y] of [[0,-1.91],[-.51,-1.68],[.57,-1.72],[.21,-1.2],[-.39,-1.07],[.35,-2.08]]){
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      fe(c,x+.071*Math.cos(a),y+.071*Math.sin(a),.092,.073,shade(env,i<3?C.red:C.redL),a);
    }
    fe(c,x,y,.052,.05,shade(env,C.yellow));
  }
}

// 石灯笼：火袋的纸窗白天素净，入夜点亮。
function lantern(c, env) {
  const st = shade(env, C.stone), sl = shade(env, C.stoneL), sd = shade(env, C.stoneD);
  const n = env.night || 0, d = Math.min(1, env.dusk || 0);
  fr(c, -.44, -.15, .88, .15, sd);
  fr(c, -.36, -.25, .72, .11, st);
  fr(c, -.15, -1.02, .3, .78, st);
  fr(c, -.15, -1.02, .09, .78, sl);
  fr(c, -.36, -1.13, .72, .12, sd);
  fr(c, -.3, -1.62, .6, .5, st);
  fr(c, -.3, -1.62, .08, .5, sl);
  // 火袋纸窗
  c.fillStyle = rgb(255, 216 + 14 * n, 148 + 30 * n, .55 + .35 * n);
  c.fillRect(-.17, -1.5, .15, .27);
  c.fillRect(.03, -1.5, .15, .27);
  c.strokeStyle = sd; c.lineWidth = .05;
  c.strokeRect(-.2, -1.53, .4, .33);
  // 屋顶与宝珠
  c.fillStyle = sd;
  c.beginPath(); c.moveTo(-.58, -1.6); c.quadraticCurveTo(-.22, -1.84, 0, -1.96);
  c.quadraticCurveTo(.22, -1.84, .58, -1.6); c.closePath(); c.fill();
  c.fillStyle = st;
  c.beginPath(); c.moveTo(-.46, -1.64); c.quadraticCurveTo(-.18, -1.84, 0, -1.9);
  c.quadraticCurveTo(.18, -1.84, .46, -1.64); c.lineTo(.4, -1.6); c.lineTo(-.4, -1.6); c.closePath(); c.fill();
  fe(c, 0, -1.99, .075, .075, sd);
  if (env.px > 30) fe(c, -.3, -.1, .14, .03, shade(env, C.green, .5));
  const glow = .22 * d + .52 * n;
  if (glow > .04) {
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(0, -1.38, 0, 0, -1.38, 1.6);
    g.addColorStop(0, rgb(255, 196, 104, glow));
    g.addColorStop(.4, rgb(255, 168, 86, glow * .35));
    g.addColorStop(1, rgb(255, 160, 80, 0));
    c.fillStyle = g; c.beginPath(); c.arc(0, -1.38, 1.6, 0, TAU); c.fill();
    c.restore();
  }
}

// 绘马架：挂满写着心愿的木牌。
function ema(c, env, p) {
  const w = shade(env, C.wood), wd = shade(env, C.woodD), ink = shade(env, C.ink);
  fr(c, -.62, -1.62, .1, 1.62, wd);
  fr(c, .52, -1.62, .1, 1.62, wd);
  c.fillStyle = shade(env, [96, 68, 50]);
  c.beginPath(); c.moveTo(-.8, -1.58); c.lineTo(0, -1.9); c.lineTo(.8, -1.58);
  c.lineTo(.74, -1.5); c.lineTo(0, -1.78); c.lineTo(-.74, -1.5); c.closePath(); c.fill();
  fr(c, -.66, -1.36, 1.32, .08, w);
  fr(c, -.66, -.96, 1.32, .07, w);
  const sway = Math.sin((env.beat || 0) * 1.2 + (p ? p.z : 0)) * .03;
  const papers = [
    [[240, 222, 182], [224, 194, 146], [246, 232, 200], [234, 206, 162], [242, 226, 190]],
    [[228, 200, 154], [244, 228, 194], [238, 216, 174], [246, 234, 206], [222, 190, 142]]
  ];
  for (let row = 0; row < 2; row++) {
    const top = row ? -.96 : -1.36;
    for (let i = 0; i < 5; i++) {
      const cx = -.43 + i * .215 + (row ? .06 : 0);
      const wgt = .18 + (i % 2) * .018;
      c.save();
      c.translate(cx, top);
      c.rotate(sway * (i % 2 ? -1 : 1) * (row ? .7 : 1));
      c.strokeStyle = wd; c.lineWidth = .014;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, .065); c.stroke();
      c.translate(0, .06);
      c.fillStyle = shade(env, papers[row][i]);
      c.beginPath(); c.moveTo(-wgt / 2, 0); c.lineTo(wgt / 2, 0); c.lineTo(wgt / 2, .16);
      c.lineTo(0, .22); c.lineTo(-wgt / 2, .16); c.closePath(); c.fill();
      if (env.px > 28) {
        c.strokeStyle = ink; c.lineWidth = .012; c.globalAlpha *= .6;
        c.beginPath();
        c.moveTo(-wgt * .26, .055); c.lineTo(wgt * .22, .055);
        c.moveTo(-wgt * .2, .105); c.lineTo(wgt * .14, .105);
        c.moveTo(-wgt * .24, .15); c.lineTo(wgt * .08, .15);
        c.stroke();
      }
      c.restore();
    }
  }
}

// 菰樽：神社里常见的草包酒樽，白纸签上写着「酒」。
function sake(c, env) {
  const st = shade(env, C.straw), sd = shade(env, C.strawD), paper = shade(env, C.paper), ink = shade(env, C.ink);
  c.fillStyle = st;
  c.beginPath(); c.moveTo(-.46, 0); c.quadraticCurveTo(-.52, -.45, -.44, -.9);
  c.lineTo(.16, -.9); c.quadraticCurveTo(.24, -.45, .18, 0); c.closePath(); c.fill();
  c.strokeStyle = sd; c.lineWidth = .045;
  c.beginPath();
  for (const y of [-.73, -.47, -.2]) { c.moveTo(-.47, y); c.quadraticCurveTo(-.14, y + .05, .19, y); }
  c.stroke();
  c.lineWidth = .025;
  c.beginPath(); c.moveTo(-.25, -.88); c.lineTo(-.17, -.02); c.stroke();
  fe(c, -.14, -.9, .3, .06, sd);
  fr(c, -.32, -.72, .37, .42, paper);
  c.strokeStyle = ink; c.lineWidth = .032; c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-.265, -.67); c.lineTo(-.245, -.64);
  c.moveTo(-.27, -.58); c.lineTo(-.25, -.55);
  c.moveTo(-.26, -.47); c.lineTo(-.235, -.42);
  c.moveTo(-.21, -.66); c.lineTo(0, -.66); c.moveTo(-.19, -.66); c.lineTo(-.19, -.36);
  c.moveTo(-.02, -.66); c.lineTo(-.02, -.36); c.moveTo(-.19, -.36); c.lineTo(-.02, -.36);
  c.moveTo(-.15, -.56); c.lineTo(-.06, -.56); c.moveTo(-.105, -.66); c.lineTo(-.105, -.5);
  c.moveTo(-.17, -.47); c.lineTo(-.04, -.47);
  c.stroke();
  // 旁边的小樽
  c.fillStyle = shade(env, C.strawD);
  c.beginPath(); c.moveTo(.28, 0); c.quadraticCurveTo(.24, -.3, .32, -.58); c.lineTo(.66, -.58);
  c.quadraticCurveTo(.74, -.3, .7, 0); c.closePath(); c.fill();
  c.fillStyle = st;
  c.beginPath(); c.moveTo(.31, 0); c.quadraticCurveTo(.28, -.3, .35, -.58); c.lineTo(.56, -.58);
  c.quadraticCurveTo(.63, -.3, .6, 0); c.closePath(); c.fill();
  fe(c, .48, -.58, .19, .045, sd);
  fr(c, .38, -.42, .2, .22, paper);
  c.strokeStyle = ink; c.lineWidth = .025;
  c.beginPath(); c.moveTo(.44, -.36); c.lineTo(.52, -.36); c.moveTo(.48, -.36); c.lineTo(.48, -.26);
  c.moveTo(.42, -.26); c.lineTo(.54, -.26); c.stroke();
}

// 焚き火：「配信像篝火」——石圈里一堆柴，焰苗和火星轻轻跳动。
function campfire(c, env) {
  const beat = env.beat || 0, n = env.night || 0, d = Math.min(1, env.dusk || 0);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU;
    fe(c, Math.cos(a) * .5, Math.sin(a) * .15 - .035, .15, .085,
      shade(env, i % 2 ? [154, 146, 134] : [114, 106, 98]));
  }
  c.strokeStyle = shade(env, [90, 58, 40]); c.lineWidth = .115; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-.32, -.1); c.lineTo(.28, -.24); c.moveTo(-.26, -.24); c.lineTo(.32, -.09); c.stroke();
  fe(c, 0, -.15, .18, .07, rgb(255, 132, 52, .8));
  const sw = Math.sin(beat * 4.3) * .06, fl = 1 + .1 * Math.sin(beat * 6.7) + .05 * Math.sin(beat * 11.1 + 1.3);
  c.fillStyle = rgb(255, 142, 52, .92);
  c.beginPath(); c.moveTo(-.2, -.16);
  c.quadraticCurveTo(-.24, -.48, sw, -.82 * fl);
  c.quadraticCurveTo(.17, -.5, .2, -.16);
  c.quadraticCurveTo(0, -.06, -.2, -.16); c.fill();
  c.fillStyle = rgb(255, 198, 92, .96);
  c.beginPath(); c.moveTo(-.13, -.15);
  c.quadraticCurveTo(-.15, -.38, sw * 1.2, -.56 * fl);
  c.quadraticCurveTo(.11, -.36, .12, -.15);
  c.quadraticCurveTo(0, -.08, -.13, -.15); c.fill();
  fe(c, 0, -.22, .065, .12, rgb(255, 240, 188, .95));
  for (let i = 0; i < 4; i++) {
    const u = (beat * .3 + i * .29) % 1;
    const r = .022 * (1 - u * .5);
    fe(c, Math.sin(i * 7.3 + beat * 1.7) * .2 + sw, -.4 - u * .72, r, r, rgb(255, 190, 104, (1 - u) * .85));
  }
  const glow = .2 + .34 * d + .42 * n;
  c.save(); c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(0, -.32, 0, 0, -.32, 2.3);
  g.addColorStop(0, rgb(255, 170, 84, glow * .8));
  g.addColorStop(.38, rgb(255, 138, 70, glow * .3));
  g.addColorStop(1, rgb(255, 120, 60, 0));
  c.fillStyle = g; c.beginPath(); c.arc(0, -.32, 2.3, 0, TAU); c.fill();
  c.restore();
}

// 小豚：跑向明天的那只粉色小猪，系着蓝领巾。
function piglet(c, env) {
  const body = shade(env, C.pink), bd = shade(env, C.pinkD), sn = shade(env, C.snout), ink = shade(env, C.ink);
  const beat = env.beat || 0;
  for (const [lx, lw] of [[-.3, .14], [-.04, .14], [.14, .14], [.28, .12]]) fr(c, lx, -.2, lw, .2, bd);
  c.strokeStyle = bd; c.lineWidth = .045; c.lineCap = 'round';
  c.beginPath(); c.arc(-.48, -.5 + Math.sin(beat * 2.2) * .015, .085, -.6, 3.2); c.stroke();
  fe(c, -.06, -.45, .44, .3, body);
  fe(c, -.04, -.33, .34, .12, bd);
  fe(c, -.04, -.42, .37, .22, body);
  fe(c, .36, -.5, .26, .23, body);
  c.save(); c.translate(.27, -.68); c.rotate(-.2 + Math.sin(beat * 3.1) * .06);
  c.fillStyle = bd; c.beginPath(); c.moveTo(-.02, 0); c.quadraticCurveTo(.02, -.19, .12, -.16);
  c.quadraticCurveTo(.16, -.07, .13, .02); c.closePath(); c.fill(); c.restore();
  fe(c, .58, -.45, .115, .09, sn);
  c.fillStyle = ink;
  c.beginPath(); c.arc(.56, -.45, .018, 0, TAU); c.arc(.615, -.45, .018, 0, TAU); c.fill();
  c.beginPath(); c.arc(.44, -.56, .023, 0, TAU); c.fill();
  fe(c, .37, -.43, .06, .035, rgb(226, 130, 122, .32));
  c.fillStyle = shade(env, C.blue);
  c.beginPath(); c.moveTo(.2, -.34); c.lineTo(.4, -.3); c.lineTo(.3, -.14); c.closePath(); c.fill();
}

// 雪人：五十厘米高的雪人，胡萝卜鼻、红围巾、头上扣着小桶。
function snowman(c, env) {
  const snow = shade(env, C.snow), sd = shade(env, C.snowD), ink = shade(env, C.ink);
  const red = shade(env, C.red), green = shade(env, C.greenD);
  const ball = (cx, cy, r) => {
    c.fillStyle = snow; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill();
    c.fillStyle = sd; c.beginPath();
    c.arc(cx, cy, r, .08 * Math.PI, .92 * Math.PI);
    c.arc(cx, cy, r * .72, .92 * Math.PI, .08 * Math.PI, true);
    c.closePath(); c.fill();
  };
  ball(0, -.34, .34); ball(0, -.73, .25); ball(0, -1.0, .18);
  c.strokeStyle = ink; c.lineWidth = .026; c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-.22, -.74); c.lineTo(-.56, -.88); c.moveTo(-.44, -.83); c.lineTo(-.5, -.96);
  c.moveTo(.22, -.72); c.lineTo(.56, -.82); c.moveTo(.45, -.78); c.lineTo(.5, -.9);
  c.stroke();
  c.fillStyle = ink;
  for (const by of [-.64, -.73, -.82]) { c.beginPath(); c.arc(0, by, .022, 0, TAU); c.fill(); }
  c.beginPath(); c.arc(-.065, -1.04, .02, 0, TAU); c.arc(.065, -1.04, .02, 0, TAU); c.fill();
  c.fillStyle = shade(env, C.orange);
  c.beginPath(); c.moveTo(-.01, -1.0); c.lineTo(.2, -.97); c.lineTo(-.01, -.94); c.closePath(); c.fill();
  c.fillStyle = red;
  c.fillRect(-.18, -.88, .36, .075);
  c.fillRect(.07, -.83, .085, .25);
  c.strokeStyle = shade(env, C.redD); c.lineWidth = .018;
  c.beginPath(); c.moveTo(.11, -.75); c.lineTo(.11, -.58); c.stroke();
  c.save(); c.translate(0, -1.18); c.rotate(-.12);
  c.fillStyle = green;
  c.beginPath(); c.moveTo(-.17, .1); c.lineTo(.17, .1); c.lineTo(.12, -.12); c.lineTo(-.12, -.12); c.closePath(); c.fill();
  fe(c, -.03, -.07, .13, .03, shade(env, [130, 154, 132]));
  c.restore();
}

// 平安夜的苹果（旁边还有一只番茄）。
function apples(c, env) {
  const wd = shade(env, C.woodD), w = shade(env, C.wood), wl = shade(env, C.woodL);
  const ap = shade(env, C.red), apl = shade(env, C.redL), leaf = shade(env, C.greenD);
  const list = [[-.32, -.46, .15], [-.04, -.5, .16], [.25, -.46, .15], [-.18, -.37, .14], [.1, -.38, .15], [.36, -.34, .12]];
  for (const [ax, ay, ar] of list) {
    fe(c, ax, ay, ar, ar * .95, ap);
    fe(c, ax - ar * .34, ay - ar * .3, ar * .34, ar * .24, apl, -.6);
    c.fillStyle = leaf; c.fillRect(ax - .012, ay - ar - .04, .024, .055);
  }
  fr(c, -.54, -.32, 1.08, .32, w);
  fr(c, -.54, -.22, 1.08, .035, wd);
  fr(c, -.54, -.1, 1.08, .03, wd);
  fr(c, -.56, -.34, .07, .34, wd);
  fr(c, .49, -.34, .07, .34, wd);
  fr(c, -.5, -.32, 1.0, .03, wl);
  fe(c, .64, -.12, .115, .105, shade(env, C.tomato));
  fe(c, .61, -.16, .04, .03, shade(env, [246, 160, 128], .7), -.5);
  c.fillStyle = leaf;
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU - .4;
    c.beginPath(); c.moveTo(.64, -.22);
    c.lineTo(.64 + Math.cos(a) * .07, -.22 + Math.sin(a) * .045 - .01);
    c.closePath(); c.fill();
  }
}

// 红色邮筒：特典一箱箱寄出去的地方。
function postbox(c, env) {
  const red = shade(env, C.red), rd = shade(env, C.redD), rl = shade(env, C.redL);
  const base = shade(env, C.stone), ink = shade(env, C.ink), paper = shade(env, C.paper);
  fr(c, -.34, -.12, .68, .12, base);
  c.fillStyle = red;
  c.beginPath(); c.moveTo(-.28, 0); c.lineTo(-.28, -1.08);
  c.quadraticCurveTo(-.28, -1.32, 0, -1.32); c.quadraticCurveTo(.28, -1.32, .28, -1.08);
  c.lineTo(.28, 0); c.closePath(); c.fill();
  fr(c, -.24, -1.0, .065, .84, rl);
  fr(c, .2, -1.0, .08, .84, rd);
  fr(c, -.32, -1.17, .64, .07, rd);
  fr(c, -.2, -.98, .4, .085, rd);
  fr(c, -.16, -.915, .32, .05, ink);
  c.save(); c.translate(.02, -.9); c.rotate(-.2);
  c.fillStyle = paper; c.fillRect(0, -.13, .2, .13);
  c.strokeStyle = shade(env, [170, 158, 140]); c.lineWidth = .015;
  c.beginPath(); c.moveTo(.02, -.1); c.lineTo(.1, -.045); c.lineTo(.18, -.1); c.stroke();
  c.restore();
  fr(c, -.14, -.74, .28, .2, paper);
  c.strokeStyle = shade(env, [120, 106, 94]); c.lineWidth = .018;
  c.beginPath(); c.moveTo(-.09, -.68); c.lineTo(.09, -.68);
  c.moveTo(-.09, -.62); c.lineTo(.04, -.62); c.moveTo(-.09, -.585); c.lineTo(.07, -.585);
  c.stroke();
}

// 一摞书：纸质书、书签和写不完的字。
function books(c, env) {
  const stool = shade(env, C.wood), stoolD = shade(env, C.woodD);
  fr(c, -.32, -.42, .08, .42, stoolD);
  fr(c, .24, -.42, .08, .42, stoolD);
  fr(c, -.42, -.48, .84, .09, stool);
  fr(c, -.42, -.48, .84, .025, shade(env, C.woodL, .8));
  const stack = [
    [.66, [82, 108, 130], -.02, .11],
    [.6, [168, 88, 74], .03, .1],
    [.7, [214, 200, 170], -.01, .1],
    [.56, [108, 136, 108], .04, .095],
    [.64, [196, 152, 86], -.03, .1]
  ];
  let y = -.49;
  const page = shade(env, [236, 228, 210]);
  for (const [bw, col, off, bh] of stack) {
    const x0 = off - bw / 2;
    y -= bh;
    c.fillStyle = shade(env, col);
    c.fillRect(x0, y, bw, bh);
    c.fillStyle = shade(env, [col[0] * .78, col[1] * .78, col[2] * .78]);
    c.fillRect(x0, y + bh - .022, bw, .022);
    c.fillStyle = page;
    c.fillRect(x0 + bw - .055, y + .018, .045, bh - .036);
    if (env.px > 28) {
      c.fillStyle = shade(env, [246, 238, 218], .5);
      c.fillRect(x0 + .08, y + bh * .35, bw * .34, bh * .22);
    }
  }
  c.fillStyle = shade(env, C.red);
  c.beginPath(); c.moveTo(.2, y); c.lineTo(.265, y); c.lineTo(.265, y + .2);
  c.lineTo(.232, y + .16); c.lineTo(.2, y + .2); c.closePath(); c.fill();
}

// 南瓜与柚子：冬至那晚的南瓜、柚子澡。
function pumpkin(c, env) {
  const org = shade(env, C.orange), orgD = shade(env, C.orangeD), orgL = shade(env, C.orangeL);
  const stem = shade(env, C.greenD), yuzu = shade(env, C.yellow), leaf = shade(env, C.green);
  fe(c, -.14, -.24, .34, .25, org);
  c.strokeStyle = orgD; c.lineWidth = .022;
  for (const rx of [.11, .215]) { c.beginPath(); c.ellipse(-.14, -.24, rx, .24, 0, 0, TAU); c.stroke(); }
  fe(c, -.29, -.34, .1, .05, orgL, -.5);
  c.fillStyle = stem;
  c.beginPath(); c.moveTo(-.19, -.47); c.quadraticCurveTo(-.15, -.6, -.07, -.62);
  c.lineTo(-.04, -.58); c.quadraticCurveTo(-.1, -.55, -.11, -.46); c.closePath(); c.fill();
  fe(c, .4, -.15, .21, .155, orgL);
  c.strokeStyle = org; c.lineWidth = .016;
  c.beginPath(); c.ellipse(.4, -.15, .11, .15, 0, 0, TAU); c.stroke();
  c.fillStyle = stem; c.fillRect(.38, -.34, .04, .07);
  fe(c, .08, -.1, .105, .1, yuzu);
  fe(c, .045, -.13, .035, .026, shade(env, [248, 226, 140], .8), -.5);
  c.fillStyle = leaf;
  c.beginPath(); c.ellipse(.15, -.2, .075, .032, -.5, 0, TAU); c.fill();
}

// 被炉：格子被里暖着一碟蜜柑和一杯热茶。
function kotatsu(c, env) {
  const quilt = shade(env, C.rust), ql = shade(env, C.rustL), qd = shade(env, C.rustD);
  const top = shade(env, C.woodL), topD = shade(env, C.wood);
  c.fillStyle = quilt;
  c.beginPath(); c.moveTo(-.54, -.36); c.lineTo(.54, -.36);
  c.lineTo(.7, -.02); c.quadraticCurveTo(.54, -.07, .4, 0);
  c.quadraticCurveTo(.2, -.05, 0, 0); c.quadraticCurveTo(-.22, -.05, -.4, 0);
  c.quadraticCurveTo(-.55, -.07, -.7, -.02); c.closePath(); c.fill();
  c.strokeStyle = ql; c.lineWidth = .03;
  c.beginPath(); c.moveTo(-.36, -.36); c.lineTo(-.45, -.01);
  c.moveTo(0, -.36); c.lineTo(0, 0);
  c.moveTo(.36, -.36); c.lineTo(.45, -.01); c.stroke();
  c.strokeStyle = qd; c.lineWidth = .022;
  c.beginPath(); c.moveTo(-.56, -.2); c.lineTo(.56, -.2); c.stroke();
  fr(c, -.54, -.42, 1.08, .075, topD);
  c.fillStyle = top;
  c.beginPath(); c.moveTo(-.56, -.42); c.lineTo(.56, -.42); c.lineTo(.48, -.49); c.lineTo(-.48, -.49); c.closePath(); c.fill();
  fe(c, -.18, -.5, .15, .035, shade(env, C.cream));
  fe(c, -.24, -.545, .07, .06, shade(env, [238, 152, 64]));
  fe(c, -.11, -.545, .07, .06, shade(env, [246, 170, 78]));
  c.fillStyle = shade(env, C.green);
  c.beginPath(); c.ellipse(-.09, -.6, .045, .02, -.4, 0, TAU); c.fill();
  fr(c, .16, -.63, .115, .14, shade(env, C.cream));
  c.strokeStyle = shade(env, [186, 176, 160]); c.lineWidth = .016;
  c.beginPath(); c.arc(.16, -.58, .05, .5 * Math.PI, 1.5 * Math.PI, false); c.stroke();
  const beat = env.beat || 0;
  c.save();
  c.strokeStyle = 'rgba(255,255,255,.34)'; c.lineWidth = .02;
  for (let i = 0; i < 2; i++) {
    const ph = (beat * .45 + i * .5) % 1;
    c.globalAlpha = (1 - ph) * .5;
    c.beginPath(); c.moveTo(.19 + i * .05, -.68 - ph * .02);
    c.quadraticCurveTo(.12 + Math.sin(ph * 6 + i) * .05, -.78 - ph * .1, .21, -.9 - ph * .08);
    c.stroke();
  }
  c.restore();
}

const ART = { camellia, lantern, ema, sake, campfire, piglet, snowman, apples, postbox, books, pumpkin, kotatsu };
// 每种物件的大致半宽（世界单位），用于屏幕外裁剪与地面阴影。
const HALF = { camellia: 1.2, lantern: .62, ema: .86, sake: .74, campfire: .7, piglet: .72, snowman: .64, apples: .78, postbox: .4, books: .5, pumpkin: .68, kotatsu: .78 };
// 内侧一排参照物离路中心线的距离：路沿（2.5）与石柱（4.8）之间。
const OFF = { camellia: 3.75, lantern: 3.25, ema: 3.55, sake: 3.42, campfire: 3.18, piglet: 3.12, snowman: 3.22, apples: 3.32, postbox: 3.32, books: 3.2, pumpkin: 3.12, kotatsu: 3.45 };

const hash = (i, k) => {
  const v = Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453;
  return v - Math.floor(v);
};

// 每个回忆只排一次。日期相同的两件放在路的两边，空出的路段留给景物。
export function buildProps(days, stop, travel, glideDistance, portrait) {
  const list=[];
  const maxZ=stop+travel;
  function put(type,side,z,caption){
    list.push({type,side,z,caption,off:OFF[type]??3.43});
  }
  for(const side of [-1,1]){
    put('camellia',side,4.6);
    put('lantern',side,6.2);
  }
  const slots=new Map();
  function describe([date,time,type,name,line,url]){
    // 同日有多场时按开播时刻选择，避免晚间场次与早场混淆。
    const hour=time.slice(0,2);
    const choices=days.filter(d=>d.date===date);
    const source=choices.find(d=>d.key.slice(11,13)===hour)??choices[0];
    return {date,time,type,name,line,source,url};
  }
  for(const memory of memories){
    const entry=describe(memory);
    const day=days.indexOf(entry.source);
    if(day<0)continue;
    if(!slots.has(day))slots.set(day,[]);
    slots.get(day).push(entry);
  }
  // B 站动态里提到的东西也排进当天的路段，与直播回忆共用同一条路。
  for(const scene of dynamicScenes){
    const entry=describe(scene);
    const day=days.indexOf(entry.source);
    if(day<0)continue;
    if(!slots.has(day))slots.set(day,[]);
    slots.get(day).push(entry);
  }
  const extras=accents.map(describe);
  let side=1;
  for(let i=0;i<days.length;i++){
    const time=191*(i+.45)/(days.length-.3);
    const depth=glideDistance?glideDistance(Math.min(190,time)):travel*time/193;
    // 竖屏视野窄，日期亮起时让物件仍然在两侧字幕以内。
    const z=maxZ-depth-(portrait?14:10);
    if(z<stop+1 && !slots.has(i))continue;
    const types=slots.get(i)??[];
    if(!types.length && i%3===0 && extras.length)types.push(extras.shift());
    for(const entry of types){
      put(entry.type,side,Math.max(stop+1,z),{...entry,slot:z<stop+1?days.length-3:i});
      side=-side;
    }
    // 花树、石灯、草丛作为路景，避开手绘主角。
    if(z>stop+1 && types.length<2 && i%2===0)put(i%6?'camellia':'lantern',types.length?side:-side,z+2);
  }
  return list.sort((a,b)=>a.z-b.z);
}

export function buildGrass(f, stop, travel) {
  const list = [];
  const maxZ = stop + travel + 6;
  // 草丛沿路撒得密一些，近处的草叶不断从脚边掠过，掠过速度一眼就看得出来。
  const count = Math.round(maxZ * 2.6);
  for (let i = 0; i < count; i++) {
    const r1 = hash(i, 3), r2 = hash(i, 4), r3 = hash(i, 5);
    const side = r2 < .5 ? -1 : 1;
    // 一部分贴着路沿，一部分散在路沿与石柱之间
    const off = r3 < .45 ? 2.78 + r3 * 1.1 : 3.4 + (r3 - .45) * 4.4;
    list.push({ z: 1.2 + r1 * (maxZ - 1.2), side, off, size: .2 + r1 * .3, hue: r3 > .46, ph: r1 * 6.3 });
  }
  return list;
}

// 3D 场景和无 WebGL 时的平面场景使用同一套手绘原稿。
export function paintProp(c,p,env) {
  c.save();
  if(ART[p.type])ART[p.type](c,env,p);
  else paintMemory(c,env,p.type);
  c.restore();
}

export function drawProp(c, p, env) {
  const depth = env.distance - p.z;
  if (depth < .5) return;
  const s = env.f / depth;
  const px = env.x + p.side * p.off * s;
  const base = env.horizon + env.eye * s;
  const half = (HALF[p.type]??1.18) * s;
  if (base - 2.8 * s > env.h || base + .5 * s < 0 || px + half < -30 || px - half > env.w + 30) return;
  // 远处的物件融进天光里，越近越清楚。
  const fade = 1 - .46 * clamp((depth - 16) / 56);
  c.save();
  c.translate(px, base);
  c.scale(s, s);
  c.globalAlpha = fade;
  const sw = (HALF[p.type]??1.18) * .78;
  c.fillStyle = shade(env, [54, 40, 36], .22 * (1 - (env.night || 0) * .45));
  c.beginPath(); c.ellipse(0, 0, sw, sw * .2, 0, 0, TAU); c.fill();
  const prevPx = env.px;
  env.px = s;
  paintProp(c,p,env);
  env.px = prevPx;
  c.restore();
}

export function drawGrass(c, tufts, env) {
  if (!tufts.length) return;
  const { f, distance, x, horizon, eye, w, h, beat, night, dusk } = env;
  if (!beat && beat !== 0) return;
  c.save(); c.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    c.beginPath();
    for (const t of tufts) {
      if ((t.hue ? 1 : 0) !== pass) continue;
      const depth = distance - t.z;
      if (depth < .45) continue;
      const s = f / depth;
      const px = x + t.side * t.off * s;
      const base = horizon + eye * s;
      const len = t.size * s;
      if (len < 1.6 || base > h + len || base < -len || px < -len * 1.4 || px > w + len * 1.4) continue;
      const sway = Math.sin(beat * 1.35 + t.ph) * len * .1 + Math.sin(beat * .6 + t.ph * 1.7) * len * .04;
      c.moveTo(px - len * .22, base);
      c.quadraticCurveTo(px - len * .3 + sway * .4, base - len * .58, px - len * .48 + sway, base - len);
      c.moveTo(px, base);
      c.quadraticCurveTo(px + sway * .3, base - len * .68, px + sway * .75, base - len * 1.12);
      c.moveTo(px + len * .2, base);
      c.quadraticCurveTo(px + len * .3 + sway * .4, base - len * .5, px + len * .5 + sway, base - len * .8);
    }
    const base = pass ? [108, 126, 100] : [146, 154, 120];
    const n = night || 0, d = Math.min(1, dusk || 0);
    const k = 1 - .44 * n - .14 * d;
    c.strokeStyle = rgb(base[0] * k + 24 * n + 34 * d, base[1] * k + 28 * n + 14 * d, base[2] * k + 46 * n + 4 * d, pass ? .62 : .54);
    c.lineWidth = Math.max(1, Math.min(2.2, h / 640));
    c.stroke();
  }
  c.restore();
}
