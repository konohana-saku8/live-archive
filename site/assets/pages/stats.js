import { D } from '../core/data.js';
import { app, failPage, loadingPage, onPageLeave, pageTok, setFoot } from '../core/view.js';
import { esc } from '../core/format.js';

/* ---------- 场次统计 ---------- */
var ST = { data: null, inflight: null };

function loadStats() {
  if (ST.data) return Promise.resolve(ST.data);
  if (ST.inflight) return ST.inflight;
  ST.inflight = fetch('stats.json?v=' + encodeURIComponent(D.meta.statsVer || ''))
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (data) {
      if (!Array.isArray(data.sessions)) throw new Error('统计文件缺少场次');
      ST.data = data;
      return data;
    }).finally(function () { ST.inflight = null; });
  return ST.inflight;
}

function renderStats() {
  var tok = pageTok;
  loadingPage('STREAM DATA', '数据趋势', '正在载入场次统计…');
  Promise.all([
    loadStats(),
    import('../stats-charts.js'),
    fetch('formula-html.json?v=' + encodeURIComponent(D.meta.statsVer || ''))
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
  ]).then(function (result) {
    if (tok !== pageTok) return;
    onPageLeave(result[1].renderCharts(app, result[0], result[2]));
    setFoot();
  }).catch(function (err) {
    if (tok === pageTok) failPage('统计图表载入失败：' + esc(err.message || err));
  });
}

export { renderStats };
