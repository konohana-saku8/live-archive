import { ui } from '../core/i18n.js';
import { D } from '../core/data.js';
import { app, failPage, loadingPage, onPageLeave, pageTok, setFoot } from '../core/view.js';
import { esc } from '../core/format.js';

/* ---------- 场次统计 ---------- */
var ST = { data: null, inflight: null, charts: null, formulas: null, cleanup: null };

// 图表颜色随主题变化：切主题时不重走路由，只把当前图表销毁后按新主题重画。
function mountCharts() {
  if (ST.cleanup) { var old = ST.cleanup; ST.cleanup = null; old(); }
  var dispose = ST.charts.renderCharts(app, ST.data, ST.formulas);
  var done = false;
  var wrapper = function () {
    if (done) return;
    done = true;
    if (ST.cleanup === wrapper) ST.cleanup = null;
    dispose();
  };
  ST.cleanup = wrapper;
  onPageLeave(wrapper);
}

document.addEventListener('themechange', function () {
  if (!ST.charts || !ST.data || !document.querySelector('.st-page')) return;
  var y = window.pageYOffset;
  mountCharts();
  window.scrollTo(0, y);
});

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
  loadingPage('STREAM DATA', ui('数据趋势'), ui('正在载入场次统计…'));
  Promise.all([
    loadStats(),
    import('../stats-charts.js'),
    fetch('formula-html.json?v=' + encodeURIComponent(D.meta.statsVer || ''))
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
  ]).then(function (result) {
    if (tok !== pageTok) return;
    ST.charts = result[1];
    ST.formulas = result[2];
    ST.data = result[0];
    mountCharts();
    setFoot();
  }).catch(function (err) {
    if (tok === pageTok) failPage(ui('统计图表载入失败：') + esc(err.message || err));
  });
}

export { renderStats };
