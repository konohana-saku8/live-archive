import { ui } from '../core/i18n.js';
import { quoteRefs } from './quote-refs.js';
import { app } from '../core/view.js';
import { D } from '../core/data.js';

/* ---------- 金句卡片 ----------
   把一条摘录画成竖版 PNG：SC 引用、日文原句、译文、日期与话题。
   图片同源，画完直接下载；不做上传，也不需要服务端。 */
function wrapLines(ctx, text, maxW) {
  var out = [];
  String(text || '').split('\n').forEach(function (para) {
    var line = '';
    for (var i = 0; i < para.length; i++) {
      var test = line + para[i];
      if (line && ctx.measureText(test).width > maxW) { out.push(line); line = para[i]; }
      else line = test;
    }
    out.push(line);
  });
  return out.length ? out : [''];
}

/* 卡片底图跟着「当下屏幕上真正显示的那张背景」走：
   手机竖屏那张是把竖构图按 cover 铺满整屏，卡片也用它铺满整张；
   桌面用加载时随机选定的那张壁纸，横图只做顶部氛围带。
   取 computed backgroundImage 而不是 --scene / --u：浏览器已经把相对地址
   解析成绝对 URL，站点挂在 /live-archive/ 这种子路径下也不会拼错。 */
function bgUrlOf(el) {
  if (!el) return '';
  var v = getComputedStyle(el).backgroundImage || '';
  var mm = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(v);
  return mm ? mm[1] : '';
}

function pageBackdrop() {
  var mob = document.querySelector('.amb-mobile');
  if (mob && getComputedStyle(mob).display !== 'none') {
    var u = bgUrlOf(mob.querySelector('i'));
    if (u) return u;
  }
  return bgUrlOf(document.querySelector('.amb-scene'));
}

function makeQuoteCard(q, btn) {
  var W = 720, PAD = 64, TW = W - PAD * 2;
  var JP_FONT = '600 35px "Yu Gothic", "Noto Sans JP", "Microsoft YaHei", sans-serif';
  var ZH_FONT = '400 26px "Noto Sans JP", "Microsoft YaHei", sans-serif';
  var m = document.createElement('canvas').getContext('2d');
  // 卡片按「一条逐字稿 = 一段原文 + 一段译文」排，原文和译文交替，不再整块分开。
  var lines = (q.lines && q.lines.length) ? q.lines : [{ jp: q.jp || '', zh: q.zh || '' }];
  var entries = lines.map(function (l) {
    m.font = JP_FONT;
    var jp = wrapLines(m, l.jp || '', TW);
    m.font = ZH_FONT;
    var zh = wrapLines(m, l.zh || '', TW);
    return { jp: jp, zh: zh, hasZh: !!(l.zh && String(l.zh).trim()) };
  });
  // 引用可能有多条（SC 与弹幕混排），按顺序逐块排，块高按实际折行累加
  m.font = '400 22px "Microsoft YaHei", sans-serif';
  var refBlocks = quoteRefs(q).map(function (r) {
    return { r: r, lines: wrapLines(m, r.text || '', TW - 28) };
  });
  var refH = refBlocks.reduce(function (n, b) { return n + 78 + b.lines.length * 36; }, 0);
  // 高度按实际排版累加，不设 2400 上限：长摘录整段输出，宁可图长也不截断。
  var bodyH = 0;
  entries.forEach(function (e) {
    bodyH += e.jp.length * 53;
    if (e.hasZh) bodyH += 6 + e.zh.length * 40;
    bodyH += 26;
  });
  var H = Math.max(760, 148 + refH + bodyH + 120);

  var c = document.createElement('canvas');
  c.width = W; c.height = H;
  var x = c.getContext('2d');
  function fill() {
    var g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#20140f'); g.addColorStop(1, '#0e0a09');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // 左侧一道火色竖线，和站内的强调色保持一致
    x.fillStyle = '#ff7a45'; x.fillRect(0, 0, 7, H);
  }
  function content() {
    x.textBaseline = 'top';
    x.fillStyle = '#ff9a6a';
    x.font = '600 19px "Microsoft YaHei", sans-serif';
    x.fillText(D.meta.title, PAD, 62);
    x.fillStyle = '#d2c7be';
    x.font = '500 18px "Microsoft YaHei", sans-serif';
    x.fillText(q.date.replace('-', '.') + '  ' + q.t + '   ·   ' + q.tag, PAD, 94);

    var y = 148;
    refBlocks.forEach(function (b) {
      var isDm = b.r.kind === 'dm';
      x.fillStyle = isDm ? 'rgba(150,195,240,.055)' : 'rgba(255,255,255,.045)';
      x.fillRect(PAD - 18, y - 16, TW + 36, b.lines.length * 36 + 66);
      x.fillStyle = isDm ? '#8fbde4' : '#79a9d6';
      x.font = '600 19px "Microsoft YaHei", sans-serif';
      x.fillText((isDm ? ui('弹幕') : 'SC') + (b.r.name ? ' · ' + b.r.name : ''), PAD, y);
      y += 32;
      x.fillStyle = '#c9c3be';
      x.font = '400 22px "Microsoft YaHei", sans-serif';
      b.lines.forEach(function (line) { x.fillText(line, PAD, y); y += 36; });
      y += 46;
    });
    entries.forEach(function (e) {
      x.fillStyle = '#f5efe9';
      x.font = JP_FONT;
      e.jp.forEach(function (line) { x.fillText(line, PAD, y); y += 53; });
      if (e.hasZh) {
        y += 6;
        x.fillStyle = '#aaa09a';
        x.font = ZH_FONT;
        e.zh.forEach(function (line) { x.fillText(line, PAD, y); y += 40; });
      }
      y += 26;
    });

    x.fillStyle = '#5f5752';
    x.font = '400 17px "Microsoft YaHei", sans-serif';
    x.fillText('非官方粉丝整理 · 著作权归主播及原权利人所有', PAD, H - 58);
  }
  function save() {
    try {
      c.toBlob(function (blob) {
        if (!blob) { btn.textContent = ui('失败'); return; }
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = '火羽ひのめ-' + q.date + '-' + q.t.replace(/:/g, '') + '.png';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        btn.textContent = ui('已保存');
        setTimeout(function () { btn.textContent = ui('卡片'); }, 1600);
      }, 'image/png');
    } catch (err) {
      btn.textContent = ui('失败');
      setTimeout(function () { btn.textContent = ui('卡片'); }, 1600);
    }
  }
  fill();
  var img = new Image();
  img.onload = function () {
    // 手机端那张是竖构图，比例和卡片一致：按 cover 铺满整张卡，不留横图的顶带。
    if (img.height > img.width) {
      var s = Math.max(W / img.width, H / img.height);
      var dw = Math.round(img.width * s), dh = Math.round(img.height * s);
      // 和页面上 .amb-mobile i 那层 brightness(.62) saturate(.92) 对齐，
      // 免得卡片里那张图比屏幕上看到的亮一大截。老 Safari 不认 ctx.filter，
      // 下面的暗层要能单独撑住可读性。
      x.globalAlpha = 0.66;
      if ('filter' in x) x.filter = 'brightness(.58) saturate(.9)';
      x.drawImage(img, Math.round((W - dw) / 2), Math.round((H - dh) / 2), dw, dh);
      if ('filter' in x) x.filter = 'none';
      x.globalAlpha = 1;
      // 铺满整张卡后，光靠透明度过不干净，整体压一层，顶部再重一档
      x.fillStyle = 'rgba(10,7,6,.46)';
      x.fillRect(0, 0, W, H);
      var headTop = x.createLinearGradient(0, 0, 0, 400);
      headTop.addColorStop(0, 'rgba(10,7,6,.6)');
      headTop.addColorStop(1, 'rgba(10,7,6,0)');
      x.fillStyle = headTop;
      x.fillRect(0, 0, W, 400);
      // 底部也收一点，版权那行不至于贴在图最亮的地方
      var footBot = x.createLinearGradient(0, H - 300, 0, H);
      footBot.addColorStop(0, 'rgba(10,7,6,0)');
      footBot.addColorStop(1, 'rgba(10,7,6,.72)');
      x.fillStyle = footBot;
      x.fillRect(0, H - 300, W, 300);
      content(); save();
      return;
    }
    // 其余宽度是 16:9 横图，卡片是竖版：按宽度等比缩放、顶部对齐。
    // 直接用 drawImage(img, 0, 0, W, H) 铺满会把横图横向挤扁。
    var ih = Math.round(W * img.height / img.width);
    // 短摘录的卡片只有 760 高，整张横图铺上去会占掉一半版心、抢正文，
    // 所以图最多占卡片高度的 46%，多出来的部分从下往上裁掉。
    var showH = Math.min(ih, Math.round(H * 0.46));
    var layer = document.createElement('canvas');
    layer.width = W; layer.height = showH;
    var lx = layer.getContext('2d');
    // 底图用首页那张暮色红叶神社，和站内视觉同一套。图本身偏暗，
    // 叠得太淡等于没图，这里给到 .52 并靠下方的淡出把文字区让出来。
    lx.globalAlpha = 0.52;
    lx.drawImage(img, 0, 0, W, ih);
    lx.globalAlpha = 1;
    // 整体薄压一层，保证压在图上那几段正文也有足够对比
    lx.fillStyle = 'rgba(10,7,6,.2)';
    lx.fillRect(0, 0, W, showH);
    // 顶部再压重一点：站名与日期那两行小字正落在图上最亮的地方
    var topFade = lx.createLinearGradient(0, 0, 0, Math.min(260, showH));
    topFade.addColorStop(0, 'rgba(10,7,6,.86)');
    topFade.addColorStop(.45, 'rgba(10,7,6,.5)');
    topFade.addColorStop(1, 'rgba(10,7,6,0)');
    lx.fillStyle = topFade;
    lx.fillRect(0, 0, W, Math.min(260, showH));
    // 头部两行小字（站名 / 日期·标签）落在图上最亮的位置，
    // 再补一层短渐变把这一条压住，标题正文不受影响。
    var headShade = lx.createLinearGradient(0, 0, 0, 150);
    headShade.addColorStop(0, 'rgba(10,7,6,.3)');
    headShade.addColorStop(1, 'rgba(10,7,6,0)');
    lx.fillStyle = headShade;
    lx.fillRect(0, 0, W, Math.min(150, showH));
    // 下沿淡出到透明，叠在卡片底色上不会留一条硬边
    lx.globalCompositeOperation = 'destination-out';
    var fadeH = Math.min(230, showH);
    var fade = lx.createLinearGradient(0, showH - fadeH, 0, showH);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, 'rgba(0,0,0,1)');
    lx.fillStyle = fade;
    lx.fillRect(0, showH - fadeH, W, fadeH);
    x.drawImage(layer, 0, 0);
    content(); save();
  };
  img.onerror = function () { content(); save(); };
  img.src = pageBackdrop();
}

function initQuoteActions() {
  app.addEventListener('click', function (e) {
    var cardBtn = e.target.closest('.mkcard');
    if (cardBtn) {
      var cq = D.quotes.filter(function (x) { return x.id === cardBtn.getAttribute('data-card'); })[0];
      if (cq && cardBtn.textContent === ui('卡片')) makeQuoteCard(cq, cardBtn);
      return;
    }
    var btn = e.target.closest('.copy');
    if (!btn) return;
    var q = D.quotes.filter(function (x) { return x.id === btn.getAttribute('data-id'); })[0];
    if (!q) return;
    // 引用可能有多条（SC 与弹幕混排），按卡片上的顺序逐条带出
    var crefs = quoteRefs(q);
    var head = crefs.map(function (r) {
      return (r.kind === 'dm' ? '【弹幕】' : '【SC】') + '「' +
        (r.name ? r.name + '：' : '') + r.text + '」';
    }).join('\n') + (crefs.length ? '\n' : '');
    // 复制出去的正文和卡片上读到的顺序一致：一条原文跟一条译文交错，条目之间空一行。
    var rowLines = (q.lines && q.lines.length) ? q.lines : [{ jp: q.jp || '', zh: q.zh || '' }];
    var body = rowLines.map(function (l) {
      return l.jp + (l.zh ? '\n' + l.zh : '');
    }).join('\n\n');
    var text = head + body + '\n\n—— 直播时间 ' + q.date + ' ' + q.t;
    var done = function () { btn.textContent = ui('已复制'); setTimeout(function () { btn.textContent = ui('复制'); }, 1400); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, done);
    } else {
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (err) {}
      document.body.removeChild(ta); done();
    }
  });

}

export { initQuoteActions };
