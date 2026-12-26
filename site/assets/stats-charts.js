import { ui, tr } from './core/i18n.js';
import { Chart, LinearScale, CategoryScale, LineController, LineElement, PointElement,
  BarController, BarElement, Legend, Tooltip } from 'chart.js';
import noUiSlider from 'nouislider';
import zoom from 'chartjs-plugin-zoom';
import { VennDiagramController, ArcSlice } from 'chartjs-chart-venn';
import 'katex/dist/katex.min.css';

// 公式 HTML 由 tools/build/render_formulas.mjs 在构建期预渲染，key 是 LaTeX 源码。
let formulaHtml = {};

Chart.register(LinearScale, CategoryScale, LineController, LineElement, PointElement,
  BarController, BarElement, Legend, Tooltip, zoom, VennDiagramController, ArcSlice);

// 画在 canvas 上的颜色没法直接吃 CSS 变量：每次渲染前按当前主题读一次。
let colors = ['#ffb084', '#7ed8c4', '#c4abf3', '#8abcdc'];
let ink = '#e7d9cc';
let grid = 'rgba(220,200,180,.13)';
let axisColor = '#c4b3a7';
let crossLine = 'rgba(231,217,204,.5)';
let crossBg = '#382a23';
let crossBorder = '#655448';

function readThemeColors() {
  const cs = getComputedStyle(document.documentElement);
  const v = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
  colors = [v('--chart-1', '#ffb084'), v('--chart-2', '#7ed8c4'),
            v('--chart-3', '#c4abf3'), v('--chart-4', '#8abcdc')];
  ink = v('--chart-ink', '#e7d9cc');
  grid = v('--chart-grid', 'rgba(220,200,180,.13)');
  axisColor = v('--chart-axis', '#c4b3a7');
  crossLine = v('--chart-cross', 'rgba(231,217,204,.5)');
  crossBg = v('--chart-cross-bg', '#382a23');
  crossBorder = v('--chart-cross-border', '#655448');
}
const format = n => n == null ? '—' : n.toLocaleString('zh-CN', { maximumFractionDigits: 1 });
const pct = n => n == null ? '—' : n.toFixed(1) + '%';
const ratio = (a, b) => b > 0 ? a / b : null;

// 经验分布：pairs 为按取值升序的 [[值, 频数], ...]，给出 PMF / CDF / 分位数。
// 分位数取满足 F(k) ≥ q 的最小 k，用精确频数算，不受分桶宽度影响。
function empirical(pairs) {
  const rows = [...pairs].sort((a, b) => a[0] - b[0]);
  const total = rows.reduce((s, [, n]) => s + n, 0);
  let acc = 0;
  const cum = new Map();
  for (const [k, n] of rows) { acc += n; cum.set(k, acc); }
  const count = k => rows.find(p => p[0] === k)?.[1] || 0;
  const pmf = k => total ? 100 * count(k) / total : 0;
  // CDF 是阶梯函数：某个 k 没有样本时，累计占比应沿用不超过 k 的最后一个值。
  // 不能用 cum.get(k)（缺口处返回 0），否则累计曲线会在缺口突然掉到 0 再弹回。
  const cdf = k => {
    if (!total) return 0;
    let value = 0;
    for (const [kk] of rows) { if (kk > k) break; value = cum.get(kk); }
    return 100 * value / total;
  };
  const quantile = q => {
    if (!total) return null;
    for (const [k] of rows) if (cum.get(k) >= total * q / 100) return k;
    return rows.length ? rows[rows.length - 1][0] : null;
  };
  return { total, count, pmf, cdf, quantile };
}

// 核密度估计：高斯核，在给定的整数取值点上算密度，按样本总数归一化（全域面积约 1）。
// h 为带宽；离散数据若用 Silverman 小带宽会在整数间塌陷，故两张图统一用 1.6 起。
function kernelDensity(pairs, h, xs) {
  const total = pairs.reduce((s, [, n]) => s + n, 0);
  if (!total) return xs.map(() => 0);
  const phi = z => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  return xs.map(x => {
    let sum = 0;
    for (const [k, n] of pairs) {
      const z = (x - k) / h;
      if (Math.abs(z) < 5) sum += n * phi(z);
    }
    return sum / (total * h);
  });
}
const groups = [ui('上舰'), 'SC', ui('礼物'), ui('弹幕')];
const groupName = mask => groups.filter((_, i) => mask & (1 << i)).join(' ∩ ');

// 每张图口径说明：数据来源、符号化算法（KaTeX 排版）、边界条件。
// steps 的每项是 [名称, LaTeX 公式, 公式后的文字补充]；补充为空串则不渲染。
const META = {
  '互动观众规模': {
    source: 'live-capture 的 danmaku、sc_message、room_event（gift / guard）；按采集端记录的场次归属，一场一根针。',
    steps: [
      ['本场互动集合 A(i)', String.raw`A(i)=\{\,u \mid u \text{ 在第 } i \text{ 场发过弹幕、SC、礼物或上舰}\,\}`, '按开播先后编号，一天多场各算各的'],
      ['本场互动 N(i)', String.raw`N(i)=\lvert A(i)\rvert`, ''],
      ['曾经互动 R(i)', String.raw`R(i)=\lvert A(i)\cap(\bigcup_{k<i}A(k))\rvert`, ''],
      ['首次记录 F(i)', String.raw`F(i)=\lvert A(i)\setminus(\bigcup_{k<i}A(k))\rvert`, '']
    ],
    note: '同一账号同场多种互动只计一次；「首次」以采集端已收录的首场为界，收录期之前的历史行为无法判定。'
  },
  '四类互动人数': {
    source: 'live-capture 的 danmaku、sc_message、room_event（gift / guard），历史场次由 hinome-events 补足；按当前场次取去重账号数。',
    steps: [
      ['单类人数 n_c(i)', String.raw`n_c(i)=\bigl\lvert\{\,u \mid u \text{ 在第 } i \text{ 场有 } c \text{ 类互动}\,\}\bigr\rvert`, 'c ∈ {弹幕, SC, 礼物, 上舰}'],
      ['去重口径', String.raw`u \in U(c) \iff \exists m \in c`, '同一账号同场同类多次只计一次；跨类分别计入各自曲线']
    ],
    note: '四类曲线互不相加：同一人可同时出现在多条线上。上舰人数只含有上舰事件的场次；历史补足场次的采集口径与近期不同，早期数值偏低属正常。'
  },
  '互动观众构成': {
    source: 'live-capture 的 danmaku、sc_message、room_event（gift / guard）账号集合；按采集端记录的场次归属，一场一根针。',
    steps: [
      ['本场互动 A(i)', String.raw`A(i)=\{\,u \mid u \text{ 在第 } i \text{ 场有互动}\,\}`, '按开播先后编号，一天多场各算各的'],
      ['新观众占比 P(i)', String.raw`P(i)=100\cdot\frac{\lvert A(i)\setminus H(i)\rvert}{\lvert A(i)\rvert}`, 'H(i) 为第 i 场之前所有场次出现过的账号集合'],
      ['回访占比 Q(i)', String.raw`Q(i)=100\cdot\frac{\lvert A(i)\cap H(i)\rvert}{\lvert A(i)\rvert}`, '即 100 − P(i)；含隔场回访与更早回访'],
      ['隔场留存 R(i)', String.raw`R(i)=100\cdot\frac{\lvert A(i)\cap A(i-1)\rvert}{\lvert A(i-1)\rvert}`, '仅当相邻两场均有采集记录时计算，同一天的两场也算相邻']
    ],
    note: '新观众必然随收录场数增加而减少：采集首场之前的历史互动无从得知，早期账号会被逐场计入 H(i)，因此 P(i) 下降既含真实趋势也含冷启动归零效应，不宜单独当作拉新能力解读。'
  },
  '单场弹幕数分布': {
    source: 'live-capture 的 danmaku 表；按 (场次, uid) 统计每名账号在单场内的弹幕条数，全区间累计。画高斯核概率密度曲线，叠加经验累积分布函数（CDF）。',
    steps: [
      ['单场条数 n(u,i)', String.raw`n(u,i)=\bigl|\{\,m \mid m \text{ 为账号 } u \text{ 在第 } i \text{ 场发的弹幕}\,\}\bigr|`, ''],
      ['精确频数 c(n)', String.raw`c(n)=\bigl|\{\,(u,i) \mid n(u,i)=n\,\}\bigr|`, '同一账号在不同场各计一次，单位为「人·场」'],
      ['总数 N', String.raw`N=\sum_n c(n)`, '全区间人·场数，密度按它归一化'],
      ['概率密度 f(x)', String.raw`f(x)=\frac{1}{Nh}\sum_n c(n)\,\varphi\!\left(\frac{x-n}{h}\right)`, String.raw`\varphi 为标准正态核，h 为带宽（滑块可调）；全域 \int f(x)\,dx\approx 1`],
      ['累计占比 F(k)', String.raw`F(k)=\frac{1}{N}\sum_{n\le k}c(n)`, '经验 CDF，由精确频数算、不受带宽影响；读占比看右轴'],
      ['分位数 x_q', String.raw`x_q=\min\{\,k \mid F(k)\ge q\,\}`, 'q = 50% / 80% / 90%，摘要里给出']
    ],
    note: '纵轴为概率密度、不是概率：单点高度不代表「百分之几」，要看区间面积或右轴累计曲线。密度按全量归一化，横轴只画 1–60 条（覆盖 99.5% 人·场），更长尾不显示。带宽由滑块调整，越大越平滑；离散数据用 Silverman 小带宽会在整数间塌陷，因此带宽下限约 1。只统计落在采集窗口内、且有账号 id 的弹幕；入场不发弹幕的观众不会被计入，故分布只描述「发言者」的发言强度。'
  },
  '弹幕密度': {
    source: 'live-capture 的 danmaku 条数；分母取采集端场次记录的直播时长。',
    steps: [
      ['弹幕密度 D(i)', String.raw`D(i)=\frac{B(i)}{T(i)}`, 'B(i) 为第 i 场弹幕条数，T(i) 为该场采集时长（分钟）']
    ],
    note: '以单场为单位；未收录的时段不计入分母。'
  },
  '直播时长': {
    source: 'live-capture 的场次记录（开播 / 下播事件或采集端场次接口）。',
    steps: [
      ['单场采集时长 T(i)', String.raw`T(i)=\mathrm{end}(i)-\mathrm{start}(i)`, '单位分钟；断流重连按各段实际记录时长累加']
    ],
    note: '未收录的时段不计。虚线为当前所选区间的平均时长。'
  },
  '开播与动态时刻': {
    source: '开播时刻取存档场次的 start 字段，动态时刻取 dynamics.json 的 date / time；这两项不来自采集数据库。',
    steps: [
      ['开播时刻 S(i)', String.raw`S(i)=\mathrm{start}(i)`, '第 i 场的开播时刻'],
      ['动态时刻 P(i)', String.raw`P(i)=\max\{\,\mathrm{time}(j) \mid \text{第 } j \text{ 条动态发布于第 } i \text{ 场开播当日且早于开播}\,\}`, '']
    ],
    note: '只统计 0 点开播的场次（白天突击场不画，避免纵轴被拉高让零点附近的波动看不清）。纵轴为当天 0 点起的小时，以 HH:MM 显示；一场的动态取开播前最近的一条预告，没有则不画。虚线为当前所选区间的平均时刻（缺测不计入）。'
  },
  '直播流水': {
    source: 'live-capture 的 sc_message.price，以及 room_event（gift / guard）的 price、gift_num、coin_type。',
    steps: [
      ['SC 金额 Msc(i)', String.raw`M_{\mathrm{sc}}(i)=\sum_j p(j)`, 'p(j) 为本场单条 SC 金额（元）'],
      ['礼物金额 Mgift(i)', String.raw`M_{\mathrm{gift}}(i)=\sum_j \bigl[\mathrm{price}(j)\times\mathrm{gift\_num}(j)/1000\bigr]`, '金瓜子折算，silver 不计'],
      ['舰长金额 Mguard(i)', String.raw`M_{\mathrm{guard}}(i)=\sum_k \bigl[\mathrm{price}(k)/1000\bigr]`, '含开通与续费'],
      ['总收入 M(i)', String.raw`M(i)=M_{\mathrm{sc}}(i)+M_{\mathrm{gift}}(i)+M_{\mathrm{guard}}(i)`, '']
    ],
    note: '金额单位为人民币元；悬停时括号内为该类记录条数（SC 条数 / 礼物条数 / 上舰事件数），不是人数。'
  },
  '四类互动人群的交集': {
    source: 'live-capture 的 danmaku、sc_message、room_event（gift / guard）；按当前场次范围取去重账号集合。',
    steps: [
      ['四类集合 U(c)', String.raw`U(c)=\{\,u \mid u \text{ 在区间内至少有一次 } c \text{ 类互动}\,\}`, 'c ∈ {上舰, SC, 礼物, 弹幕}'],
      ['互斥区域 v(M)', String.raw`v(M)=\bigl\lvert\{\,u \mid (\forall c\in M:\,u\in U(c))\wedge(\forall c\notin M:\,u\notin U(c))\,\}\bigr\rvert`, '记上舰=1、SC=2、礼物=4、弹幕=8；M ⊆ {1,2,4,8}'],
      ['单图展示', String.raw`M\subseteq\{1,2,4,8\}`, '四张圆一次画全 15 个互斥区域；区域人数以标注为准']
    ],
    note: '圆面积为示意，人数以区域标注为准；同一账号同类互动多次只计一次。'
  },
  '互动人群的参与场次': {
    source: 'live-capture 按场次窗口统计的四类互动账号；统计范围随场次轴选择变化。画高斯核概率密度曲线，叠加经验累积分布函数（CDF）。',
    steps: [
      ['单人场次数 f(u)', String.raw`f(u)=\bigl\lvert\{\,i \mid u \text{ 在第 } i \text{ 场有至少一项互动}\,\}\bigr\rvert`, ''],
      ['人数分布 n(k)', String.raw`n(k)=\bigl\lvert\{\,u \mid f(u)=k\,\}\bigr\rvert`, 'k = 1, 2, 3, …'],
      ['概率密度 g(k)', String.raw`g(k)=\frac{1}{Mh}\sum_{j} n(j)\,\varphi\!\left(\frac{k-j}{h}\right)`, String.raw`M=\sum_j n(j)，\varphi 为标准正态核，此处固定带宽 h=1.6`],
      ['累计占比 F(k)', String.raw`F(k)=\frac{1}{M}\sum_{j\leq k}n(j)`, '经验 CDF，由精确频数算；读占比看右轴'],
      ['分位数 x_q', String.raw`x_q=\min\{\,k \mid F(k)\geq q\,\}`, 'q = 50% / 80%，取累计占比首次达到该值的场数']
    ],
    note: '纵轴为概率密度、不是概率：单点高度不代表「百分之几」，要看区间面积或右轴累计曲线。只统计有互动行为的账号，没有入场数据，无法判断进场后是否退出；同场多种互动只计一次。分布形状不随选区规模变化，切选区只看结构；绝对人数在摘要文案中保留。'
  }
};

// 四类人群的四圆图：15 个互斥区域（上舰=1、SC=2、礼物=4、弹幕=8）。
// chartjs-chart-venn 的四圆布局固定：圆按「上舰(右上)、SC(右下)、弹幕(左下)、礼物(左上)」排列，
// 交集按「单集合 → 两两 → 三集合 → 全部」返回。数据必须按这个顺序传入，
// 只按 mask 1..15 顺序喂会让数字和集合标签整体错位。
const circleMasks = [1, 2, 8, 4, 3, 9, 5, 10, 6, 12, 11, 7, 13, 14, 15];
const regionColors = ['#dc986e', '#b49ad9', '#69bcae', '#d4a3b1', '#a1b28d', '#94acc7', '#dbc8b3',
  '#e0b48f', '#c7a9e6', '#86cbbf', '#e6b0c5', '#b1c39c', '#a4bdd6', '#e6d2c0', '#c9b8d4'];

function element(tag, parent, text, className) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  parent.append(el);
  return el;
}

function canvas(parent, title, compact = false) {
  const host = element('div', parent, null, compact ? 'st-nav-chart' : 'st-plot');
  const el = element('canvas', host);
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', title);
  return el;
}

// 图例悬停：对应曲线高亮，其余曲线变浅；移开后恢复。
function fadeColor(color, alpha) {
  if (typeof color !== 'string' || color.charAt(0) !== '#') return color;
  const h = color.slice(1);
  const hex = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}

function installLegendHighlight(chart) {
  if (!chart) return;
  const original = chart.data.datasets.map(ds => ({
    borderColor: ds.borderColor, backgroundColor: ds.backgroundColor,
    borderWidth: ds.borderWidth
  }));
  chart.options.plugins.legend.onHover = (event, item) => {
    if (!item || item.datasetIndex == null) return;
    chart.data.datasets.forEach((ds, i) => {
      const base = original[i];
      if (i === item.datasetIndex) {
        ds.borderColor = base.borderColor;
        ds.backgroundColor = base.backgroundColor;
        ds.borderWidth = (base.borderWidth || 2) + 1;
      } else {
        ds.borderColor = fadeColor(base.borderColor, .18);
        ds.backgroundColor = fadeColor(base.backgroundColor, .18);
        ds.borderWidth = 1;
      }
    });
    chart.update('none');
  };
  chart.options.plugins.legend.onLeave = () => {
    chart.data.datasets.forEach((ds, i) => Object.assign(ds, original[i]));
    chart.update('none');
  };
}

// 跟随悬停位置的竖直指示线；label 给定时在线顶标出当前索引对应的文字（折线用日期）。
function makeCrosshair(getIndex, label) {
  return {
    id: 'stCrosshair',
    afterDatasetsDraw(c) {
      const idx = getIndex();
      if (idx == null || !c.chartArea) return;
      const x = c.scales.x.getPixelForValue(idx);
      if (!isFinite(x) || x < c.chartArea.left || x > c.chartArea.right) return;
      c.ctx.save();
      c.ctx.beginPath();
      c.ctx.moveTo(x, c.chartArea.top);
      c.ctx.lineTo(x, c.chartArea.bottom);
      c.ctx.strokeStyle = crossLine;
      c.ctx.lineWidth = 1;
      c.ctx.setLineDash([4, 4]);
      c.ctx.stroke();
      c.ctx.setLineDash([]);
      if (label) {
        const text = label(idx);
        if (text) {
          c.ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
          const w = Math.ceil(c.ctx.measureText(text).width) + 14;
          const bx = Math.max(c.chartArea.left, Math.min(x - w / 2, c.chartArea.right - w));
          const by = c.chartArea.top + 2;
          c.ctx.fillStyle = crossBg;
          c.ctx.fillRect(bx, by, w, 18);
          c.ctx.strokeStyle = crossBorder;
          c.ctx.strokeRect(bx + .5, by + .5, w - 1, 17);
          c.ctx.fillStyle = ink;
          c.ctx.textBaseline = 'middle';
          c.ctx.fillText(text, bx + 7, by + 9.5);
        }
      }
      c.ctx.restore();
    }
  };
}

// 均值参考线：按当前所选区间算每条可见曲线的算术平均（空值不计），画横贯图区的虚线。
// 同图多条均值线靠得近时把标签错开，避免互相遮挡。
function averageLines(getRange, series, unit, fmt) {
  return {
    id: 'stAverageLines',
    afterDatasetsDraw(c) {
      if (!c.chartArea) return;
      const { start, end } = getRange();
      const placed = [];
      const avgWord = tr('平均', '平均', 'Avg');
      c.ctx.save();
      c.data.datasets.forEach((ds, i) => {
        if (!c.isDatasetVisible(i)) return;
        const vals = ds.data.slice(start, end + 1).filter(v => v != null && isFinite(v));
        if (!vals.length) return;
        const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
        const y = c.scales.y.getPixelForValue(avg);
        if (!isFinite(y) || y < c.chartArea.top || y > c.chartArea.bottom) return;
        c.ctx.strokeStyle = ds.borderColor;
        c.ctx.globalAlpha = .75;
        c.ctx.lineWidth = 1.25;
        c.ctx.setLineDash([5, 4]);
        c.ctx.beginPath();
        c.ctx.moveTo(c.chartArea.left, y);
        c.ctx.lineTo(c.chartArea.right, y);
        c.ctx.stroke();
        c.ctx.setLineDash([]);
        c.ctx.globalAlpha = 1;
        const text = (series.length > 1 ? ds.label + ' ' : '') + avgWord + ' ' + fmt(avg) + (unit ? ' ' + unit : '');
        c.ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
        const w = Math.ceil(c.ctx.measureText(text).width) + 12;
        const h = 18;
        const bx = c.chartArea.right - w - 4;
        const overlaps = by => placed.some(r => bx < r.x + r.w && bx + w > r.x && by < r.y + r.h && by + h > r.y);
        let by = y - h - 3;
        if (by < c.chartArea.top + 2) by = Math.min(c.chartArea.bottom - h - 2, y + 3);
        if (overlaps(by)) {
          by = Math.min(c.chartArea.bottom - h - 2, y + 3);
          if (overlaps(by)) by = Math.max(c.chartArea.top + 2, y - h - 3);
        }
        placed.push({ x: bx, y: by, w, h });
        c.ctx.fillStyle = crossBg;
        c.ctx.fillRect(bx, by, w, h);
        c.ctx.strokeStyle = crossBorder;
        c.ctx.strokeRect(bx + .5, by + .5, w - 1, h - 1);
        c.ctx.fillStyle = ds.borderColor;
        c.ctx.textBaseline = 'middle';
        c.ctx.fillText(text, bx + 6, by + h / 2 + .5);
      });
      c.ctx.restore();
    }
  };
}

// 按天显示刻度；数据量小，暂不做年/月/周聚合。
function scaleLabel(key) {
  return key.slice(5);
}

// 小数小时（0.25）→ '00:15'，用于时刻图的纵轴与图例数值。
function hourLabel(value) {
  if (value == null) return '—';
  const minutes = Math.round(value * 60);
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' +
    String(minutes % 60).padStart(2, '0');
}

// 保留首尾，按可用宽度均匀分配刻度，避免手机上日期和时间挤到一起。
function tickIndexes(count, width) {
  if (count < 2) return count ? [0] : [];
  const n = Math.min(count, 14, Math.max(2, Math.floor(width / 94)));
  return Array.from({length:n}, (_, i) => Math.round(i * (count - 1) / (n - 1)));
}

function circleDiagram(parent) {
  const figure = element('figure', parent, null, 'st-circle-figure');
  element('figcaption', figure, ui('四类互动人群的交集'));
  const chart = new Chart(canvas(figure, '上舰、SC、礼物、弹幕四类人群的交集'), {
    type: 'venn', data: { labels: circleMasks.map(groupName), datasets: [{
      data: circleMasks.map(mask => ({ sets: groups.filter((_, i) => mask & (1 << i)), value: 0 })),
      backgroundColor: regionColors.map(color => color + 'a6'), borderColor: '#342e30', borderWidth: 1.5
    }] },
    options: { responsive: true, maintainAspectRatio: false, animation: false,
      layout: { padding: 18 }, plugins: { legend: { display: false } },
      scales: { x: { ticks: { color: ink, font: { size: 12, weight: 600 } } },
        y: { ticks: { color: ink } } } }
  });
  const note = element('p', figure, '', 'st-circle-note');
  return {
    destroy: () => chart.destroy(),
    update(counts) {
      const ds = chart.data.datasets[0];
      circleMasks.forEach((mask, i) => { ds.data[i].value = counts[mask] || 0; });
      const total = counts.reduce((sum, n) => sum + n, 0);
      note.textContent = tr('圆外（本区间无任何互动）不计入；圆内共 ','期間中に交流した視聴者 ','Active viewers in this period · ') + format(total) + ` ${ui('人')}`;
      chart.update('none');
    }
  };
}

// 图上拖选、触摸缩放、键盘可操作的起止区间都只更新同一实例。
// axis 可选：按场次的图传 {label, range, step} 覆盖横轴刻度、区间文案与滑块步长名。
function timeline(panel, days, series, unit, compact, onRange, fmt = format, axis = {}) {
  const title = panel.querySelector('h2').textContent;
  let start = 0, end = days.length - 1;
  let hoverIndex = null;   // 最后指向的点；移开后保留，图例数值不清
  const axisLabel = axis.label || (d => scaleLabel(d.key));
  const labels = days.map(d => axisLabel(d));
  const options = {
    responsive: true, maintainAspectRatio: false, animation: false, color: ink,
    interaction: { mode: 'index', intersect: false },
    onHover(event, active) {
      if (!active.length) return;   // 移出图表：保留最后一次的数值与竖线
      const idx = active[0].index;
      if (idx !== hoverIndex) { hoverIndex = idx; chart?.update('none'); }
    },
    scales: {
      x: { ticks: { color: ink, maxTicksLimit: 14, autoSkipPadding: 18, maxRotation: 0 }, grid: { display: false } },
      y: { display: !compact, beginAtZero: true, max: unit === '%' ? 100 : undefined,
        title: { display: true, text: unit, align: 'end', color: axisColor },
        border: { display: false }, ticks: { color: axisColor, maxTicksLimit: 5, padding: 6,
          callback: fmt === format ? undefined : value => hourLabel(value) }, grid: { color: grid, drawTicks: false } }
    },
    plugins: {
      legend: { display: !compact, align: 'start', padding: { top: 6, bottom: 18 }, labels: { color: ink, usePointStyle: true, pointStyle: 'line', padding: 14, boxWidth: 14,
        generateLabels(c) {
          const items = Legend.defaults.labels.generateLabels.call(this, c);
          if (hoverIndex == null) return items;
          const day = days[hoverIndex];
          items.forEach((item, i) => {
            const meta = series[i];
            const v = c.data.datasets[i].data[hoverIndex];
            const extra = (unit === ui('元') && meta && meta[2] && day)
              ? ' ¥' + format(v) + '（' + format(day[meta[2]]) + '人）'
              : ' ' + fmt(v) + (unit ? ' ' + unit : '');
            item.text += extra;
          });
          return items;
        } },
        onClick(event, item, legend) {
          Legend.defaults.onClick.call(this, event, item, legend);
          update();
        } },
      tooltip: { enabled: false },
      zoom: { limits: { x: { min: 'original', max: 'original' } },
        zoom: { mode: 'x', drag: { enabled: true, threshold: 5, backgroundColor: '#ffad8040' },
          pinch: { enabled: true }, onZoomComplete: ({ chart }) => {
            start = Math.max(0, Math.round(chart.scales.x.min));
            end = Math.min(days.length - 1, Math.round(chart.scales.x.max));
            update();
          } } }
    }
  };
  const datasets = series.map(([name, get], i) => ({
    label: name, data: days.map(get), borderColor: colors[i], backgroundColor: colors[i],
    pointRadius: 0, pointHoverRadius: 5, pointHitRadius: 10, borderWidth: 2.5, spanGaps: true
  }));
  const chart = compact ? null : new Chart(canvas(panel, title), {
    type: 'line', options, data: { labels, datasets },
    plugins: [makeCrosshair(() => hoverIndex, i => days[i]?.key),
      ...(axis.avg ? [averageLines(() => ({ start, end }), series, unit, fmt)] : [])]
  });
  installLegendHighlight(chart);
  const controls = element('div', panel, null, 'st-window');
  const readout = element('output', controls, '', 'st-selected-dates');
  const reset = element('button', controls, ui('重置范围'));
  const track = element('div', panel, null, 'st-timeline');
  const ticks = element('div', panel, null, 'st-ticks');
  const preview = new Chart(canvas(track, title + ` ${ui('· 完整时间轴')}`, true), {
    type: 'line', data: { labels, datasets: datasets.map(d => ({ ...d, pointRadius: 0, borderWidth: 1.5 })) },
    options: { responsive: true, maintainAspectRatio: false, animation: false, events: [],
      onResize: (_, size) => paintTicks(days.slice(start, end + 1), size.width),
      scales: { x: { display: false, offset: true }, y: { display: false, beginAtZero: true } },
      plugins: { legend: { display: false }, tooltip: { enabled: false } } }
  });
  const rail = element('div', track, null, 'st-rail');
  const slider = noUiSlider.create(rail, {
    start: [0, days.length], range: { min: 0, max: days.length }, margin: 1, step: 1,
    connect: true, behaviour: 'tap-drag', animate: false, keyboardSupport: true,
    handleAttributes: [{ 'aria-label': title + ui('开始') + (axis.step || ui('日')) }, { 'aria-label': title + ui('结束') + (axis.step || ui('日')) }]
  });
  const coverage = element('p', panel, '', 'st-range-note');
  function paintTicks(slice, width = preview.width) {
    ticks.replaceChildren();
    tickIndexes(slice.length, width).forEach(i => element('span', ticks, axisLabel(slice[i])));
  }
  function setRange(a, b) {
    start = a;
    end = b;
    if (chart) chart.zoomScale('x', { min: a, max: b }, 'none');
    update();
  }
  slider.on('slide', (_, handle, values) => setRange(values[0], values[1] - 1));
  function update() {
    slider.set([start, end + 1], false);
    const handles = slider.getOrigins().map(o => o.querySelector('[role="slider"]'));
    handles[0].setAttribute('aria-valuetext', days[start].key);
    handles[1].setAttribute('aria-valuetext', days[end].key);
    readout.textContent = days[start].key + ` ${ui('至')} ` + days[end].key;
    reset.disabled = start === 0 && end === days.length - 1;
    datasets.forEach((_, i) => preview.setDatasetVisibility(i, !chart || chart.isDatasetVisible(i)));
    preview.update('none');
    const slice = days.slice(start, end + 1);
    const covered = slice.reduce((a, d) => a + d.covered, 0);
    coverage.textContent = axis.range ? axis.range(slice) :
      slice.length + ` ${ui('天 · 采集端收录')} ` + slice.reduce((a, d) => a + d.count, 0) + ` ${ui('场直播')}`;
    paintTicks(slice);
    if (onRange) onRange(slice, covered);
    if (chart) chart.update('none');
  }
  reset.onclick = () => setRange(0, days.length - 1);
  return { update, destroy() { slider.destroy(); preview.destroy(); chart?.destroy(); } };
}

export function renderCharts(app, data, formulas = {}) {
  readThemeColors();
  formulaHtml = formulas;
  app.replaceChildren();
  if (!data.sessions.length) {
    element('p', app, ui('暂无趋势统计。'));
    return;
  }
  const fans = data.extra.fans;
  const sessions = data.sessions;
  // 全部趋势图统一按场次：一场一个点，横轴标签带开播时刻（时间编号）。
  const sessionFans = fans?.sessions || [];
  const sessionRows = sessions.map((s, i) => ({
    key: s.date + ' ' + s.start, idx: i,
    covered: 1, count: 1, minutes: s.dur, dm: s.dm,
    scAmt: s.scAmt, giftAmt: s.giftAmt, guardAmt: s.guardAmt,
    scCount: s.sc, giftCount: s.gift, guardCount: s.events?.guard || 0,
    people: {dm: s.overlap?.dm?.n ?? null, sc: s.overlap?.sc?.n ?? null,
      gift: s.overlap?.gift?.n ?? null, guard: s.overlap?.guard?.n ?? null},
    startHour: s.startHour, dynHour: s.dynHour,
    fans: sessionFans[i] || {},
  }));
  const sessionAxis = {
    label: d => d.key,
    step: ui('场'),
    range: slice => slice.length + ` ${ui('场直播 · 第')} ` +
      (slice[0].idx + 1) + '—' + (slice.at(-1).idx + 1) + ` ${ui('场')}`
  };
  const page = element('section', app, null, 'st-page');
  const header = element('header', page, null, 'st-head');
  const source = element('div', header, null, 'st-source');
  const label = element('strong', source, `${ui('数据来源 ·')} `);
  const repo = element('a', label, 'live-capture');
  repo.href = 'https://github.com/konohana-saku8/live-capture';
  repo.target = '_blank';
  repo.rel = 'noopener noreferrer';
  element('span', source, ui('火羽ひのめ直播间 22748536'));
  element('time', source, `${ui('快照更新于')} ` + data.updated);
  element('p', source, ui('统计来自采集端记录；受网络波动影响，部分弹幕、SC 或事件可能在采集过程中丢失。'), 'st-source-note');
  element('h1', header, ui('直播数据趋势'));
  element('p', header, data.sessions[0].dateLong + ' — ' +
    (data.sessions.at(-1).endDate || data.sessions.at(-1).key.slice(0, 10)).replaceAll('-', '.') +
    `　${ui('·　采集端收录')} ` + data.sessions.length + ` ${ui('场直播')}`);
  element('p', header, ui('按场次统计，横轴带开播时刻，一天多场分别成点。拖动时间轴调整范围，点击图例筛选曲线；在图上移动会画出一根竖线标出该场，各曲线在该场的数值显示在上方图例中。'), 'st-guide');
  const layout = element('div', page, null, 'st-charts');
  const charts = [];
  const dispose = () => charts.forEach(chart => chart.destroy());
  function panel(title) {
    const p = element('article', layout, null, 'st-panel');
    element('h2', p, ui(title));
    const meta = META[title];
    if (meta) {
      const details = element('details', p, null, 'st-meta');
      element('summary', details, ui('数据来源与算法'));
      const source = element('p', details, null, 'st-meta-source');
      element('strong', source, `${ui('数据来源 ·')} `);
      source.append(document.createTextNode(meta.source));
      const list = element('dl', details, null, 'st-meta-list');
      meta.steps.forEach(([key, formula, suffix]) => {
        element('dt', list, key);
        const dd = element('dd', list);
        const html = formulaHtml[formula];
        if (html) dd.innerHTML = html;
        if (suffix) element('span', dd, suffix, 'st-eq-suffix');
      });
      element('p', details, meta.note, 'st-meta-note');
    }
    return p;
  }
  function trend(title, unit, series, fmt, rows, axis) {
    const p = panel(title);
    const time = timeline(p, rows || sessionRows, series, unit, false, null, fmt || format, axis || sessionAxis);
    charts.push(time);
    time.update();
  }
  try {
    trend('互动观众规模', ui('人'), [
      [ui('本场互动'), d => d.covered ? d.fans?.active : null],
      [ui('曾经互动'), d => d.covered ? d.fans?.returning : null],
      [ui('首次记录'), d => d.covered ? d.fans?.first : null]
    ]);
    trend('四类互动人数', ui('人'), [
      [ui('弹幕人数'), d => d.people?.dm],
      [ui('SC 人数'), d => d.people?.sc],
      [ui('礼物人数'), d => d.people?.gift],
      [ui('上舰人数'), d => d.people?.guard]
    ]);
    trend('互动观众构成', '%', [
      [ui('新观众占比'), d => d.fans?.active ? ratio(100 * d.fans.first, d.fans.active) : null],
      [ui('回访占比'), d => d.fans?.active ? ratio(100 * d.fans.returning, d.fans.active) : null],
      [ui('隔场留存'), d => d.fans ? ratio(100 * d.fans.retained, d.fans.previous) : null]
    ]);
    trend('弹幕密度', ui('条 / 分钟'), [
      [ui('每分钟弹幕'), d => ratio(d.dm, d.minutes)]
    ]);
    trend('直播时长', ui('分钟'), [
      [ui('本场时长'), d => d.covered ? Math.round(d.minutes) : null]
    ], format, sessionRows, { ...sessionAxis, avg: true });
    // 开播时刻只统计 0 点场：白天突击场（如 11-22 16:33）会把纵轴拉到十几小时，
    // 让 0 点场几分钟的波动全挤在底部。其余图仍含全部场次。
    const midnightRows = sessionRows.filter(d => d.startHour != null && d.startHour < 1);
    const midnightAxis = {
      ...sessionAxis,
      avg: true,
      range: slice => slice.length + tr(' 场 0 点直播 · ',' 深夜0時台の配信 · ',' midnight streams · ') +
        slice[0].key.slice(0, 5) + ` ${ui('至')} ` + slice.at(-1).key.slice(0, 5)
    };
    trend('开播与动态时刻', '', [
      [ui('开播'), d => d.startHour],
      [ui('动态'), d => d.dynHour]
    ], hourLabel, midnightRows, midnightAxis);
    trend('直播流水', ui('元'), [
      [ui('总收入'), d => d.covered ? d.scAmt + d.giftAmt + d.guardAmt : null],
      ['SC', d => d.covered ? d.scAmt : null, 'scCount'],
      [ui('礼物'), d => d.covered ? d.giftAmt : null, 'giftCount'],
      [ui('舰长'), d => d.covered ? d.guardAmt : null, 'guardCount']
    ]);
    if (data.extra.dmDist) {
      // 精确频数 [[条数 n, 人·场数], ...]；高斯核密度估计画概率密度曲线，叠加经验 CDF。
      const exact = data.extra.dmDist;
      const dist = empirical(exact);
      const maxN = data.extra.dmDistMax || (exact.length ? exact[exact.length - 1][0] : 0);
      const total = dist.total;
      const showMax = 60;  // 1–60 条覆盖 99.5% 人·场，更长尾不画（密度仍按全量归一化）
      const widths = [1, 2, 5, 10, 20, 50, 100];
      const bandwidths = widths.map(w => Math.max(1.0, w * 0.32)); // 桶宽档位映射到核带宽
      let widthIdx = 2; // 默认带宽约 1.6
      const p = panel('单场弹幕数分布');
      const summary = element('p', p, '', 'st-summary');
      let barHover = null;
      let curveDensity = [];  // 各点密度值，供图例悬停显示
      let curveCum = [];      // 各点累计占比
      const chart = new Chart(canvas(p, ui('单场弹幕数分布')), {
        type: 'line',
        data: { labels: [], datasets: [
          { label: ui('概率密度'), data: [], borderColor: colors[0], backgroundColor: 'rgba(255,176,132,.16)',
            borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, pointHitRadius: 10,
            fill: true, tension: .35, spanGaps: true },
          { label: ui('累计占比'), data: [], yAxisID: 'y1', borderColor: colors[1],
            backgroundColor: colors[1], borderWidth: 2, pointRadius: 0, pointHoverRadius: 5,
            pointHitRadius: 10, spanGaps: true }
        ] },
        options: { responsive: true, maintainAspectRatio: false, animation: false, color: ink,
          onHover(event, active) {
            if (!active.length) return;
            const idx = active[0].index;
            if (idx !== barHover) { barHover = idx; chart.update('none'); }
          },
          scales: {
            x: { title: { display: true, text: ui('单场弹幕条数'), color: ink },
              ticks: { color: ink, maxTicksLimit: 16, maxRotation: 0 } },
            y: { beginAtZero: true, title: { display: true, text: ui('概率密度'), color: axisColor },
              ticks: { color: axisColor, callback: v => (+v).toFixed(2) }, grid: { color: grid } },
            y1: { position: 'right', beginAtZero: true, max: 100, grid: { display: false },
              ticks: { color: axisColor, callback: v => v + '%' } }
          },
          plugins: {
            legend: { display: true, align: 'end', padding: { top: 6, bottom: 18 }, labels: {
              color: ink, usePointStyle: true, pointStyle: 'line', boxWidth: 14,
              generateLabels(c) {
                const items = Legend.defaults.labels.generateLabels.call(this, c);
                if (barHover == null) return items;
                items.forEach((item, i) => {
                  const v = c.data.datasets[i]?.data[barHover];
                  if (v == null) return;
                  item.text += ' · ' + (i === 0 ? (+v).toFixed(4) : pct(v));
                });
                return items;
              }
            } },
            tooltip: { enabled: false }
          }
        },
        plugins: [makeCrosshair(() => barHover, i => chart.data.labels[i] + ` ${ui('条')}`)]
      });
      installLegendHighlight(chart);
      charts.push(chart);

      // 滑块调核带宽；密度重算、CDF 与分位数不变。
      const controls = element('div', p, null, 'st-window');
      const readout = element('output', controls, '', 'st-selected-dates');
      const track = element('div', p, null, 'st-timeline');
      const rail = element('div', track, null, 'st-rail');
      const slider = noUiSlider.create(rail, {
        start: widthIdx, range: { min: 0, max: widths.length - 1 }, margin: 1, step: 1,
        connect: [true, false], behaviour: 'tap-drag', animate: false, keyboardSupport: true,
        handleAttributes: [{ 'aria-label': ui('核密度估计带宽') }]
      });
      function redraw() {
        const h = bandwidths[widthIdx];
        const labels = Array.from({ length: showMax }, (_, i) => String(i + 1));
        const xs = labels.map(Number);
        curveDensity = kernelDensity(exact, h, xs);
        curveCum = xs.map(x => dist.cdf(x));
        chart.data.labels = labels;
        chart.data.datasets[0].data = curveDensity;
        chart.data.datasets[1].data = curveCum;
        barHover = null;
        const handle = slider.getOrigins()[0].querySelector('[role="slider"]');
        if (handle) handle.setAttribute('aria-valuetext', `${ui('核带宽')} ` + h.toFixed(1));
        readout.textContent = `${ui('核带宽')} ` + h.toFixed(1) + ` ${ui('· 显示 1–')}` + showMax + ` ${ui('条')}`;
        const one = dist.count(1);
        summary.textContent = tr(
          `${ui('共')} ` + format(total) + ' 人·场；单场最高 ' + format(maxN) +
          ' 条，其中 ' + format(one) + ' 人·场只发了 1 条（' + pct(100 * one / total) +
          '）。半数在 ' + dist.quantile(50) + ' 条以内，八成不超过 ' + dist.quantile(80) +
          ' 条，九成不超过 ' + dist.quantile(90) + ' 条。曲线为概率密度（按全量归一化，全域面积约 1），' +
          '纵轴是密度值不是概率；占比看右轴累计曲线，悬停可看绝对数。横轴画到 ' + showMax +
          ' 条（覆盖 99.5%），更长尾不显示。拖动下方滑块调整带宽。',
          `全 ${format(total)} 人・配信、最多 ${format(maxN)} 件。1 件のみは ${format(one)} 人・配信（${pct(100*one/total)}）。中央値 ${dist.quantile(50)} 件、80% 点 ${dist.quantile(80)} 件、90% 点 ${dist.quantile(90)} 件。左軸は確率密度、右軸は累積比率。横軸は ${showMax} 件まで（99.5%）。スライダーで帯域幅を調整できます。`,
          `${format(total)} viewer-stream pairs. Maximum ${format(maxN)} messages. ${format(one)} pairs (${pct(100*one/total)}) had just one message. The 50th, 80th and 90th percentiles are ${dist.quantile(50)}, ${dist.quantile(80)} and ${dist.quantile(90)}. Read density on the left and cumulative share on the right. The chart covers 99.5% of records up to ${showMax} messages. Drag the slider to change bandwidth.`);
        chart.update('none');
      }
      slider.on('slide', (_, handleIndex, values) => {
        const idx = Math.round(values[0]);
        if (idx !== widthIdx) { widthIdx = idx; redraw(); }
      });
      redraw();

      // 挂进统一销毁流程：离开统计页时连同滑块一起销毁。
      charts.push({ destroy: () => slider.destroy() });
    }
    if (fans) {
      const rangeCharts = [];
      let observer;
      let disposed = false;
      async function loadRanges() {
        observer?.disconnect();
        try {
          const response = await fetch('stats-ranges.json?v=' + fans.rangesVer);
          if (!response.ok) throw new Error('HTTP ' + response.status);
          fans.sessionRanges = await response.json();
          if (!disposed) rangeCharts.forEach(({ time }) => time.update());
        } catch {
          if (!disposed) rangeCharts.forEach(({ summary }) => {
            summary.textContent = ui('区间统计载入失败，请重新打开数据页。');
          });
        }
      }
      if (fans.rangesVer && !fans.sessionRanges && 'IntersectionObserver' in window) {
        observer = new IntersectionObserver(entries => {
          if (entries.some(entry => entry.isIntersecting)) loadRanges();
        }, { rootMargin: '500px' });
      }
      charts.push({ destroy() { disposed = true; observer?.disconnect(); } });
      for (const kind of ['frequency', 'venn']) {
        const isVenn = kind === 'venn';
        const p = panel(isVenn ? ui('四类互动人群的交集') : ui('互动人群的参与场次'));
        p.classList.add(isVenn ? 'st-overlap-panel' : 'st-frequency-panel');
        const diagram = isVenn ? circleDiagram(p) : null;
        if (diagram) charts.push(diagram);
        let barHover = null;
        const chart = isVenn ? null : new Chart(canvas(p, ui('参与场次概率密度')), {
          type: 'line',
          data: { labels: [], datasets: [
            { label: ui('概率密度'), data: [], borderColor: colors[1], backgroundColor: 'rgba(126,216,196,.16)',
              borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, pointHitRadius: 10,
              fill: true, tension: .35, spanGaps: true },
            { label: ui('累计占比'), data: [], yAxisID: 'y1', borderColor: colors[0],
              backgroundColor: colors[0], borderWidth: 2, pointRadius: 0, pointHoverRadius: 5,
              pointHitRadius: 10, spanGaps: true }
          ] },
          options: { responsive: true, maintainAspectRatio: false, animation: false, color: ink,
            onHover(event, active) {
              if (!active.length) return;
              const idx = active[0].index;
              if (idx !== barHover) { barHover = idx; chart.update('none'); }
            },
            scales: {
              x: { title: { display: true, text: ui('参与场数'), color: ink }, ticks: { color: ink } },
              y: { beginAtZero: true, title: { display: true, text: ui('概率密度'), color: axisColor },
                ticks: { color: axisColor, callback: v => (+v).toFixed(2) }, grid: { color: grid } },
              y1: { position: 'right', beginAtZero: true, max: 100, grid: { display: false },
                ticks: { color: axisColor, callback: v => v + '%' } }
            },
            plugins: {
              legend: { display: true, align: 'end', padding: { top: 6, bottom: 18 }, labels: {
                color: ink, usePointStyle: true, pointStyle: 'line', boxWidth: 14,
                generateLabels(c) {
                  const items = Legend.defaults.labels.generateLabels.call(this, c);
                  if (barHover == null) return items;
                  items.forEach((item, i) => {
                    const v = c.data.datasets[i]?.data[barHover];
                    if (v != null) item.text += ' · ' + (i === 0 ? (+v).toFixed(4) : pct(v));
                  });
                  return items;
                }
              } },
              tooltip: { enabled: false }
            }
          },
          plugins: [makeCrosshair(() => barHover)]
        });
        installLegendHighlight(chart);
        if (chart) charts.push(chart);
        const summary = element('p', p, '', 'st-summary');
        const time = timeline(p, sessionRows, [[ui('本场互动人数'), d => d.covered ? d.fans?.active : null]], ui('人'), true,
          (slice, covered) => {
            if (fans.rangesVer && !fans.sessionRanges) {
              summary.textContent = ui('正在载入区间统计…');
              return;
            }
            const range = fans.sessionRanges?.[slice[0].idx + '/' + slice.at(-1).idx];
            if (!range) { summary.textContent = ui('该范围缺少聚合数据。'); return; }
            if (isVenn) {
              diagram.update(range.exclusive);
              const people = range.exclusive.reduce((total, n) => total + n, 0);
              summary.textContent = tr(
                '所选时段共有 ' + format(people) + ' 人参与过这四类互动中的至少一项，其中 ' +
                format(range.exclusive[15]) + ' 人四项都参与过。',
                `期間中、${format(people)} 人が少なくとも 1 種類、うち ${format(range.exclusive[15])} 人が全 4 種類に参加しました。`,
                `${format(people)} people participated in at least one category. ${format(range.exclusive[15])} participated in all four.`);
            } else {
              const pairs = range.frequency;
              const max = pairs.reduce((m, [k]) => Math.max(m, k), 0);
              const labels = Array.from({ length: max }, (_, i) => String(i + 1));
              const xs = labels.map(Number);
              const dist = empirical(pairs);
              const density = kernelDensity(pairs, 1.6, xs);
              const cumulative = xs.map(x => dist.cdf(x));
              barHover = null;
              chart.data.labels = labels;
              chart.data.datasets[0].data = density;
              chart.data.datasets[1].data = cumulative;
              const people = dist.total;
              const once = dist.count(1);
              summary.textContent = covered ? tr(
          '所选时段共有 ' + format(people) +
                ' 个有互动账号，覆盖 ' + covered + ' 场有记录的直播；其中 ' +
                format(once) + ' 人只参与过 1 场（' + pct(100 * once / people) +
                '）。半数只来过 ' + dist.quantile(50) + ' 场，八成不超过 ' +
                dist.quantile(80) + ' 场。曲线为概率密度（高斯核带宽 1.6，全域面积约 1），' +
                '纵轴是密度值不是概率；占比看右轴累计曲线。',
          `配信 ${covered} 枠、参加者 ${format(people)} 人。参加 1 回は ${format(once)} 人（${pct(100*once/people)}）。中央値は ${dist.quantile(50)} 回、80% 点は ${dist.quantile(80)} 回。左軸は確率密度、右軸は累積比率。`,
          `${format(people)} active viewers across ${covered} streams. ${format(once)} (${pct(100*once/people)}) joined only once. Median participation was ${dist.quantile(50)} streams and the 80th percentile was ${dist.quantile(80)}. Read density on the left and cumulative share on the right.`) : ui('所选时段暂无采集记录。');
              chart.update('none');
            }
          });
        charts.push(time);
        rangeCharts.push({ time, summary });
        observer?.observe(p);
        time.update();
      }
      if (!observer && fans.rangesVer && !fans.sessionRanges) loadRanges();
    }
    return dispose;
  } catch (error) {
    dispose();
    throw error;
  }
}
