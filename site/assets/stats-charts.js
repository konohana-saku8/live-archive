import { Chart, LinearScale, CategoryScale, LineController, LineElement, PointElement,
  BarController, BarElement, Legend, Tooltip } from 'chart.js';
import noUiSlider from 'nouislider';
import zoom from 'chartjs-plugin-zoom';
import { VennDiagramController, ArcSlice } from 'chartjs-chart-venn';
import 'katex/dist/katex.min.css';

// 公式 HTML 由 tools/render_formulas.mjs 在构建期预渲染，key 是 LaTeX 源码。
let formulaHtml = {};

Chart.register(LinearScale, CategoryScale, LineController, LineElement, PointElement,
  BarController, BarElement, Legend, Tooltip, zoom, VennDiagramController, ArcSlice);

const colors = ['#ffb084', '#7ed8c4', '#c4abf3', '#8abcdc'];
const ink = '#e7d9cc';
const grid = 'rgba(220,200,180,.13)';
const format = n => n == null ? '—' : n.toLocaleString('zh-CN', { maximumFractionDigits: 1 });
const ratio = (a, b) => b > 0 ? a / b : null;
const groups = ['上舰', 'SC', '礼物', '弹幕'];
const groupName = mask => groups.filter((_, i) => mask & (1 << i)).join(' ∩ ');

// 每张图口径说明：数据来源、符号化算法（KaTeX 排版）、边界条件。
// steps 的每项是 [名称, LaTeX 公式, 公式后的文字补充]；补充为空串则不渲染。
const META = {
  '互动观众规模': {
    source: 'live-capture 的 danmaku、sc_message、room_event（gift / guard）；按采集端记录的开播日归属自然日。',
    steps: [
      ['当日互动集合 A(d)', String.raw`A(d)=\{\,u \mid u \text{ 在 } d \text{ 日发过弹幕、SC、礼物或上舰}\,\}`, ''],
      ['每天互动 N(d)', String.raw`N(d)=\lvert A(d)\rvert`, ''],
      ['曾经互动 R(d)', String.raw`R(d)=\lvert A(d)\cap(\bigcup_{k<d}A(k))\rvert`, ''],
      ['首次记录 F(d)', String.raw`F(d)=\lvert A(d)\setminus(\bigcup_{k<d}A(k))\rvert`, '']
    ],
    note: '同一账号当天多种互动只计一次；「首次」以采集端已收录的最早日期为界，收录期之前的历史行为无法判定。'
  },
  '互动观众构成': {
    source: 'live-capture 的 danmaku、sc_message、room_event（gift / guard）账号集合；按采集端记录的场次归属，一场一根针。',
    steps: [
      ['本场互动 A(i)', String.raw`A(i)=\{\,u \mid u \text{ 在第 } i \text{ 场有互动}\,\}`, '按开播先后编号，一天多场各算各的'],
      ['新观众占比 P(i)', String.raw`P(i)=100\cdot\frac{\lvert A(i)\setminus H(i)\rvert}{\lvert A(i)\rvert}`, 'H(i) 为第 i 场之前所有场次出现过的账号集合'],
      ['回访占比 Q(i)', String.raw`Q(i)=100\cdot\frac{\lvert A(i)\cap H(i)\rvert}{\lvert A(i)\rvert}`, '即 100 − P(i)；含隔场回访与更早回访'],
      ['隔场留存 R(i)', String.raw`R(i)=100\cdot\frac{\lvert A(i)\cap A(i-1)\rvert}{\lvert A(i-1)\rvert}`, '仅当相邻两场均有采集记录时计算，同一天的两场也算相邻']
    ],
    note: '新观众必然随收录场数增加而减少：采集首场之前的历史互动无从得知，早期账号会被逐场计入 H(i)，因此 P(i) 下降既含真实趋势也含冷启动归零效应，不宜单独当作拉新能力解读。其余各图仍按自然日统计，只有本图按场次。'
  },
  '单场弹幕数分布': {
    source: 'live-capture 的 danmaku 表；按 (场次, uid) 统计每名账号在单场内的弹幕条数，全区间累计。',
    steps: [
      ['单场条数 n(u,i)', String.raw`n(u,i)=\bigl|\{\,m \mid m \text{ 为账号 } u \text{ 在第 } i \text{ 场发的弹幕}\,\}\bigr|`, ''],
      ['精确频数 c(n)', String.raw`c(n)=\bigl|\{\,(u,i) \mid n(u,i)=n\,\}\bigr|`, '同一账号在不同场各计一次，单位为「人·场」'],
      ['桶宽 w 的第 b 桶', String.raw`B(b;w)=[\,1+(b-1)w,\;\min(bw,N_{\max})\,]`, 'w 由滑块选定，取值 1 / 2 / 5 / 10 / 20 / 50 / 100'],
      ['每桶人·场 C(b;w)', String.raw`C(b;w)=\sum_{n\,\in\,B(b;w)}c(n)`, ''],
      ['累计人·场 F(b;w)', String.raw`F(b;w)=\sum_{j\,\le\,b}C(j;w)`, '']
    ],
    note: 'N_max 为全区间单场最高弹幕条数（本快照为 504 条），由极少数长尾记录贡献；桶宽越大曲线越平滑，桶宽为 1 时逐条精确显示。只统计落在采集窗口内、且有账号 id 的弹幕；入场不发弹幕的观众不会被计入，故分布只描述「发言者」的发言强度。'
  },
  '弹幕密度': {
    source: 'live-capture 的 danmaku 条数；分母取采集端场次记录的直播时长。',
    steps: [
      ['弹幕密度 D(d)', String.raw`D(d)=\frac{B(d)}{T(d)}`, 'B(d) 为 d 日弹幕条数，T(d) 为 d 日有记录场次的采集总时长（分钟）']
    ],
    note: '一天多场则时长累加；未收录的时段不计入分母。'
  },
  '直播时长': {
    source: 'live-capture 的场次记录（开播 / 下播事件或采集端场次接口）。',
    steps: [
      ['当日采集时长 T(d)', String.raw`T(d)=\sum_{i\in d} t(i),\qquad t(i)=\mathrm{end}(i)-\mathrm{start}(i)`, '单位分钟']
    ],
    note: '断流重连按各段实际记录时长计入；未收录的时段不计。'
  },
  '开播与动态时刻': {
    source: '开播时刻取存档场次的 start 字段，动态时刻取 dynamics.json 的 date / time；这两项不来自采集数据库。',
    steps: [
      ['开播时刻 S(d)', String.raw`S(d)=\min\{\,\mathrm{start}(i) \mid \text{第 } i \text{ 场属于 } d \text{ 日}\,\}`, ''],
      ['动态时刻 P(d)', String.raw`P(d)=\min\{\,\mathrm{time}(j) \mid \text{第 } j \text{ 条动态发布于 } d \text{ 日}\,\}`, '']
    ],
    note: '纵轴为当天 0 点起的小时，以 HH:MM 显示；一天多场或多条动态只取最早一条。'
  },
  '直播流水': {
    source: 'live-capture 的 sc_message.price，以及 room_event（gift / guard）的 price、gift_num、coin_type。',
    steps: [
      ['SC 金额 Msc(d)', String.raw`M_{\mathrm{sc}}(d)=\sum_i p(i)`, 'p(i) 为单条 SC 金额（元）'],
      ['礼物金额 Mgift(d)', String.raw`M_{\mathrm{gift}}(d)=\sum_j \bigl[\mathrm{price}(j)\times\mathrm{gift\_num}(j)/1000\bigr]`, '金瓜子折算，silver 不计'],
      ['舰长金额 Mguard(d)', String.raw`M_{\mathrm{guard}}(d)=\sum_k \bigl[\mathrm{price}(k)/1000\bigr]`, '含开通与续费'],
      ['总收入 M(d)', String.raw`M(d)=M_{\mathrm{sc}}(d)+M_{\mathrm{gift}}(d)+M_{\mathrm{guard}}(d)`, '']
    ],
    note: '金额单位为人民币元；悬停时括号内为该类记录条数（SC 条数 / 礼物条数 / 上舰事件数），不是人数。'
  },
  '四类互动人群的交集': {
    source: 'live-capture 的 danmaku、sc_message、room_event（gift / guard）；按当前时间范围取去重账号集合。',
    steps: [
      ['四类集合 U(c)', String.raw`U(c)=\{\,u \mid u \text{ 在区间内至少有一次 } c \text{ 类互动}\,\}`, 'c ∈ {上舰, SC, 礼物, 弹幕}'],
      ['互斥区域 v(M)', String.raw`v(M)=\bigl\lvert\{\,u \mid (\forall c\in M:\,u\in U(c))\wedge(\forall c\notin M:\,u\notin U(c))\,\}\bigr\rvert`, '记上舰=1、SC=2、礼物=4、弹幕=8；M ⊆ {1,2,4,8}'],
      ['分组展示', String.raw`u\in U(\text{弹幕})`, '按是否属于 U(弹幕) 分成两张三圆图；圆外区域为仅发弹幕者']
    ],
    note: '圆面积为示意，人数以区域标注为准；同一账号同类互动多次只计一次。'
  },
  '互动人群的参与场次': {
    source: 'live-capture 按场次窗口统计的四类互动账号；统计范围随时间轴选择变化。',
    steps: [
      ['单人场次数 f(u)', String.raw`f(u)=\bigl\lvert\{\,i \mid u \text{ 在第 } i \text{ 场有至少一项互动}\,\}\bigr\rvert`, ''],
      ['人数分布 n(k)', String.raw`n(k)=\bigl\lvert\{\,u \mid f(u)=k\,\}\bigr\rvert`, 'k = 1, 2, 3, …'],
      ['累计人数 C(k)', String.raw`C(k)=\sum_{j\leq k} n(j)`, '']
    ],
    note: '同场多种互动只计一次；只统计有互动行为的账号，没有入场数据，无法判断进场后是否退出。'
  }
};

// 按弹幕行为分成两组，三圆图中七个区域都能保持精确含义。
const circleMasks = [1, 2, 4, 3, 5, 6, 7];
const regionColors = ['#dc986e', '#b49ad9', '#69bcae', '#d4a3b1', '#a1b28d', '#94acc7', '#dbc8b3'];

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
      c.ctx.strokeStyle = 'rgba(231,217,204,.5)';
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
          c.ctx.fillStyle = '#382a23';
          c.ctx.fillRect(bx, by, w, 18);
          c.ctx.strokeStyle = '#655448';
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

function tickIndexes(count) {
  const step = Math.max(1, Math.ceil(count / 14));
  const out = [];
  for (let i = 0; i < count; i += step) out.push(i);
  if (out[out.length - 1] !== count - 1) out.push(count - 1);
  return out;
}

function circleDiagram(parent, hasChat) {
  const figure = element('figure', parent, null, 'st-circle-figure');
  const title = hasChat ? '发过弹幕' : '未发弹幕';
  element('figcaption', figure, title);
  const chart = new Chart(canvas(figure, title + '观众中的上舰、SC、礼物交集'), {
    type: 'venn', data: { labels: circleMasks.map(groupName), datasets: [{
      data: circleMasks.map(mask => ({ sets: groups.filter((_, i) => mask & (1 << i)), value: 0 })),
      backgroundColor: regionColors.map(color => color + 'a6'), borderColor: '#342e30', borderWidth: 1.5
    }] },
    options: { responsive: true, maintainAspectRatio: false, animation: false,
      layout: { padding: 18 }, plugins: { legend: { display: false } },
      scales: { x: { ticks: { color: ink, font: { size: 13, weight: 600 } } },
        y: { ticks: { color: ink } } } }
  });
  const note = element('p', figure, '', 'st-circle-note');
  return {
    destroy: () => chart.destroy(),
    update(counts) {
      const ds = chart.data.datasets[0];
      const base = hasChat ? 8 : 0;
      circleMasks.forEach((mask, i) => { ds.data[i].value = counts[mask | base]; });
      const total = counts.reduce((sum, n, mask) => sum + (Boolean(mask & 8) === hasChat ? n : 0), 0);
      note.textContent = hasChat ? '仅发弹幕（圆外） ' + format(counts[8]) + ' 人 · 本组共 ' + format(total) + ' 人' :
        '本组共 ' + format(total) + ' 人';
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
      x: { ticks: { color: ink, maxTicksLimit: 14, maxRotation: 0 }, grid: { display: false } },
      y: { display: !compact, beginAtZero: true, max: unit === '%' ? 100 : undefined,
        title: { display: true, text: unit, align: 'end', color: '#c4b3a7' },
        border: { display: false }, ticks: { color: '#c4b3a7', maxTicksLimit: 5, padding: 6,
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
            const extra = (unit === '元' && meta && meta[2] && day)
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
    plugins: [makeCrosshair(() => hoverIndex, i => days[i]?.key)]
  });
  installLegendHighlight(chart);
  const controls = element('div', panel, null, 'st-window');
  const readout = element('output', controls, '', 'st-selected-dates');
  const reset = element('button', controls, '重置范围');
  const track = element('div', panel, null, 'st-timeline');
  const preview = new Chart(canvas(track, title + ' · 完整时间轴', true), {
    type: 'line', data: { labels, datasets: datasets.map(d => ({ ...d, pointRadius: 0, borderWidth: 1.5 })) },
    options: { responsive: true, maintainAspectRatio: false, animation: false, events: [],
      scales: { x: { display: false, offset: true }, y: { display: false, beginAtZero: true } },
      plugins: { legend: { display: false }, tooltip: { enabled: false } } }
  });
  const rail = element('div', track, null, 'st-rail');
  const slider = noUiSlider.create(rail, {
    start: [0, days.length], range: { min: 0, max: days.length }, margin: 1, step: 1,
    connect: true, behaviour: 'tap-drag', animate: false, keyboardSupport: true,
    handleAttributes: [{ 'aria-label': title + '开始' + (axis.step || '日') }, { 'aria-label': title + '结束' + (axis.step || '日') }]
  });
  const ticks = element('div', panel, null, 'st-ticks');
  const coverage = element('p', panel, '', 'st-range-note');
  function paintTicks(slice) {
    ticks.replaceChildren();
    tickIndexes(slice.length).forEach(i => element('span', ticks, axisLabel(slice[i])));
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
    readout.textContent = days[start].key + ' 至 ' + days[end].key;
    reset.disabled = start === 0 && end === days.length - 1;
    datasets.forEach((_, i) => preview.setDatasetVisibility(i, !chart || chart.isDatasetVisible(i)));
    preview.update('none');
    const slice = days.slice(start, end + 1);
    const covered = slice.reduce((a, d) => a + d.covered, 0);
    coverage.textContent = axis.range ? axis.range(slice) :
      slice.length + ' 天 · 采集端收录 ' + slice.reduce((a, d) => a + d.count, 0) + ' 场直播';
    paintTicks(slice);
    if (onRange) onRange(slice, covered);
  }
  reset.onclick = () => setRange(0, days.length - 1);
  return { update, destroy() { slider.destroy(); preview.destroy(); chart?.destroy(); } };
}

export function renderCharts(app, data, formulas = {}) {
  formulaHtml = formulas;
  app.replaceChildren();
  if (!data.sessions.length || !data.extra?.days?.length) {
    element('p', app, '暂无趋势统计。');
    return;
  }
  const days = data.extra.days;
  const fans = data.extra.fans;
  const page = element('section', app, null, 'st-page');
  const header = element('header', page, null, 'st-head');
  const source = element('div', header, null, 'st-source');
  const label = element('strong', source, '数据来源 · ');
  const repo = element('a', label, 'live-capture');
  repo.href = 'https://github.com/konohana-saku8/live-capture';
  repo.target = '_blank';
  repo.rel = 'noopener noreferrer';
  element('span', source, '火羽ひのめ直播间 22748536');
  element('time', source, '快照更新于 ' + data.updated);
  element('p', source, '统计来自采集端记录；受网络波动影响，部分弹幕、SC 或事件可能在采集过程中丢失。', 'st-source-note');
  element('h1', header, '直播数据趋势');
  element('p', header, data.sessions[0].dateLong + ' — ' +
    (data.sessions.at(-1).endDate || data.sessions.at(-1).key.slice(0, 10)).replaceAll('-', '.') +
    '　·　采集端收录 ' + data.sessions.length + ' 场直播');
  element('p', header, '按天统计，「互动观众构成」按场次统计（一天多场分别计入）。拖动时间轴调整范围，点击图例筛选曲线；在图上移动会画出一根竖线标出日期或场次，各曲线在该点的数值显示在上方图例中。', 'st-guide');
  const layout = element('div', page, null, 'st-charts');
  const charts = [];
  const dispose = () => charts.forEach(chart => chart.destroy());
  function panel(title) {
    const p = element('article', layout, null, 'st-panel');
    element('h2', p, title);
    const meta = META[title];
    if (meta) {
      const details = element('details', p, null, 'st-meta');
      element('summary', details, '数据来源与算法');
      const source = element('p', details, null, 'st-meta-source');
      element('strong', source, '数据来源 · ');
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
    const time = timeline(p, rows || days, series, unit, false, null, fmt, axis);
    charts.push(time);
    time.update();
  }
  try {
    trend('互动观众规模', '人', [
      ['每天互动', d => d.covered ? d.fans?.active : null],
      ['曾经互动', d => d.covered ? d.fans?.returning : null],
      ['首次记录', d => d.covered ? d.fans?.first : null]
    ]);
    // 本图按场次：每场一根针，一天多场不合并；其余趋势图仍按自然日。
    const sessions = data.sessions;
    const sessionFans = fans?.sessions || [];
    const sessionRows = sessions.map((s, i) => ({
      key: s.date + ' ' + s.start,
      fans: sessionFans[i] || {},
      covered: 1,
      count: 1
    }));
    const sessionAxis = {
      label: d => d.key,
      step: '场',
      range: slice => slice.length + ' 场直播 · 第 ' +
        (sessionRows.indexOf(slice[0]) + 1) + '—' + (sessionRows.indexOf(slice.at(-1)) + 1) + ' 场'
    };
    trend('互动观众构成', '%', [
      ['新观众占比', d => d.fans?.active ? ratio(100 * d.fans.first, d.fans.active) : null],
      ['回访占比', d => d.fans?.active ? ratio(100 * d.fans.returning, d.fans.active) : null],
      ['隔场留存', d => d.fans ? ratio(100 * d.fans.retained, d.fans.previous) : null]
    ], format, sessionRows, sessionAxis);
    trend('弹幕密度', '条 / 分钟', [
      ['每分钟弹幕', d => ratio(d.dm, d.minutes)]
    ]);
    trend('直播时长', '分钟', [
      ['当天时长', d => d.covered ? Math.round(d.minutes) : null]
    ]);
    trend('开播与动态时刻', '', [
      ['开播', d => d.startHour],
      ['动态', d => d.dynHour]
    ], hourLabel);
    trend('直播流水', '元', [
      ['总收入', d => d.covered ? d.scAmt + d.giftAmt + d.guardAmt : null],
      ['SC', d => d.covered ? d.scAmt : null, 'scCount'],
      ['礼物', d => d.covered ? d.giftAmt : null, 'giftCount'],
      ['舰长', d => d.covered ? d.guardAmt : null, 'guardCount']
    ]);
    if (data.extra.dmDist) {
      // 精确频数 [[条数 n, 人·场数], ...]；按滑块选定的桶宽实时聚合。
      const exact = data.extra.dmDist;
      const maxN = data.extra.dmDistMax || (exact.length ? exact[exact.length - 1][0] : 0);
      const total = exact.reduce((sum, [, count]) => sum + count, 0);
      const widths = [1, 2, 5, 10, 20, 50, 100];
      let widthIdx = 2; // 默认桶宽 5 条
      const p = panel('单场弹幕数分布');
      const summary = element('p', p, '', 'st-summary');
      let barHover = null;
      const chart = new Chart(canvas(p, '单场弹幕数分布'), {
        type: 'bar',
        data: { labels: [], datasets: [
          { type: 'bar', label: '每桶人·场', data: [], backgroundColor: colors[0],
            borderColor: colors[0], borderRadius: 3, maxBarThickness: 48 },
          { type: 'line', label: '累计人·场', data: [], yAxisID: 'y1', borderColor: colors[1],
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
            x: { title: { display: true, text: '单场弹幕条数', color: ink },
              ticks: { color: ink, maxTicksLimit: 16, maxRotation: 0 } },
            y: { beginAtZero: true, title: { display: true, text: '每桶人·场', color: '#c4b3a7' },
              ticks: { color: '#c4b3a7', callback: v => format(v) }, grid: { color: grid } },
            y1: { position: 'right', beginAtZero: true, grid: { display: false },
              ticks: { color: '#c4b3a7', callback: v => format(v) } }
          },
          plugins: {
            legend: { display: true, align: 'end', padding: { top: 6, bottom: 18 }, labels: {
              color: ink, usePointStyle: true, pointStyle: 'line', boxWidth: 14,
              generateLabels(c) {
                const items = Legend.defaults.labels.generateLabels.call(this, c);
                if (barHover == null) return items;
                items.forEach((item, i) => {
                  const v = c.data.datasets[i]?.data[barHover];
                  if (v != null) item.text += ' · ' + format(v) + ' 人·场';
                });
                return items;
              }
            } },
            tooltip: { enabled: false }
          }
        },
        plugins: [makeCrosshair(() => barHover, i => chart.data.labels[i] + ' 条')]
      });
      installLegendHighlight(chart);
      charts.push(chart);

      // 单滑块调桶宽；重算分桶、柱、累计折线与汇总文案。
      const controls = element('div', p, null, 'st-window');
      const readout = element('output', controls, '', 'st-selected-dates');
      const track = element('div', p, null, 'st-timeline');
      const rail = element('div', track, null, 'st-rail');
      const slider = noUiSlider.create(rail, {
        start: widthIdx, range: { min: 0, max: widths.length - 1 }, margin: 1, step: 1,
        connect: [true, false], behaviour: 'tap-drag', animate: false, keyboardSupport: true,
        handleAttributes: [{ 'aria-label': '单场弹幕数分桶宽度' }]
      });
      function rebucket() {
        const w = widths[widthIdx];
        const byCount = new Map(exact);
        const labels = [], bars = [], cumulative = [];
        let acc = 0;
        for (let lo = 1; lo <= maxN; lo += w) {
          const hi = Math.min(lo + w - 1, maxN);
          labels.push(lo === hi ? String(lo) : lo + (w === 1 ? '' : '–' + hi));
          let n = 0;
          for (let k = lo; k <= hi; k++) n += byCount.get(k) || 0;
          bars.push(n);
          acc += n;
          cumulative.push(acc);
        }
        chart.data.labels = labels;
        chart.data.datasets[0].data = bars;
        chart.data.datasets[1].data = cumulative;
        barHover = null;
        const handle = slider.getOrigins()[0].querySelector('[role="slider"]');
        if (handle) handle.setAttribute('aria-valuetext', '每桶 ' + w + ' 条');
        readout.textContent = '每桶 ' + w + ' 条 · 共 ' + labels.length + ' 桶';
        const one = byCount.get(1) || 0;
        summary.textContent = '共 ' + format(total) + ' 人·场；单场最高 ' + format(maxN) +
          ' 条，其中 ' + format(one) + ' 人·场只发了 1 条（' + (100 * one / total).toFixed(1) +
          '%）。拖动下方滑块调整每桶条数。';
        chart.update('none');
      }
      slider.on('slide', (_, handleIndex, values) => {
        const idx = Math.round(values[0]);
        if (idx !== widthIdx) { widthIdx = idx; rebucket(); }
      });
      rebucket();

      // 挂进统一销毁流程：离开统计页时连同滑块一起销毁。
      charts.push({ destroy: () => slider.destroy() });
    }
    if (fans) {
      for (const kind of ['frequency', 'venn']) {
        const isVenn = kind === 'venn';
        const p = panel(isVenn ? '四类互动人群的交集' : '互动人群的参与场次');
        p.classList.add(isVenn ? 'st-overlap-panel' : 'st-frequency-panel');
        const pair = isVenn ? element('div', p, null, 'st-circle-pair') : null;
        const diagrams = isVenn ? [circleDiagram(pair, false), circleDiagram(pair, true)] : [];
        charts.push(...diagrams);
        let barHover = null;
        const chart = isVenn ? null : new Chart(canvas(p, '参与场次精确分布'), {
          type: 'bar',
          data: { labels: [], datasets: [
            { type: 'bar', label: '人数', data: [], backgroundColor: colors[1], borderColor: colors[1], borderRadius: 3 },
            { type: 'line', label: '累计人数', data: [], yAxisID: 'y1', borderColor: colors[0],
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
              x: { title: { display: true, text: '参与场数', color: ink }, ticks: { color: ink } },
              y: { beginAtZero: true, ticks: { color: ink }, grid: { color: grid } },
              y1: { position: 'right', beginAtZero: true, grid: { display: false }, ticks: { color: '#c4b3a7' } }
            },
            plugins: {
              legend: { display: true, align: 'end', padding: { top: 6, bottom: 18 }, labels: {
                color: ink, usePointStyle: true, pointStyle: 'line', boxWidth: 14,
                generateLabels(c) {
                  const items = Legend.defaults.labels.generateLabels.call(this, c);
                  if (barHover == null) return items;
                  items.forEach((item, i) => {
                    const v = c.data.datasets[i]?.data[barHover];
                    if (v != null) item.text += ' · ' + format(v) + ' 人';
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
        const time = timeline(p, days, [['每天互动人数', d => d.covered ? d.fans?.active : null]], '人', true,
          (slice, covered) => {
            const range = fans.ranges[slice[0].key + '/' + slice.at(-1).key];
            if (!range) { summary.textContent = '该范围缺少聚合数据。'; return; }
            if (isVenn) {
              diagrams.forEach(diagram => diagram.update(range.exclusive));
              const people = range.exclusive.reduce((total, n) => total + n, 0);
              summary.textContent = '所选时段共有 ' + format(people) + ' 人参与过这四类互动中的至少一项，其中 ' +
                format(range.exclusive[15]) + ' 人四项都参与过。';
            } else {
              const max = range.frequency.reduce((m, [k]) => Math.max(m, k), 0);
              const labels = Array.from({ length: max }, (_, i) => String(i + 1));
              const byCount = new Map(range.frequency);
              const bars = labels.map(label => byCount.get(Number(label)) || 0);
              let total = 0;
              const cumulative = bars.map(n => (total += n));
              barHover = null;
              chart.data.labels = labels;
              chart.data.datasets[0].data = bars;
              chart.data.datasets[1].data = cumulative;
              const people = range.frequency.reduce((n, [, v]) => n + v, 0);
              const once = byCount.get(1) || 0;
              summary.textContent = covered ? '所选时段共有 ' + format(people) +
                ' 个有互动账号，覆盖 ' + covered + ' 场有记录的直播；其中 ' +
                format(once) + ' 人只参与过 1 场。' : '所选时段暂无采集记录。';
              chart.update('none');
            }
          });
        charts.push(time);
        time.update();
      }
    }
    return dispose;
  } catch (error) {
    dispose();
    throw error;
  }
}
