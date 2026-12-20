import edition from '../../annual/manifest.json';
import { renderReport, offlineReport } from '../annual/report.js';
import preview from '../annual/preview.json';
import { app, onPageLeave, setFoot } from '../core/view.js';
import { num } from '../core/format.js';

const { year, through, sessions, files, index } = edition;
const total = files.reduce((sum, file) => sum + file.bytes, index.bytes);
const size = n => (n / 1e6).toFixed(2) + ' MB';

function reportView(report, anonymous) {
  const view = structuredClone(report);
  if (anonymous) {
    view.meta.uid = '********';
    view.meta.name = '某位观众';
    view.meta.names = [];
    view.fun.buddies.list.forEach(b => { b.name = '某位观众'; });
    if (view.fun.global.topUser) view.fun.global.topUser.name = '某位观众';
  }
  return view;
}

// 只在当前年度报告栏目内暂存一次查询。地址和浏览器存储都不写入 UID。
let current;
let draft = '';
let masked = false;

export function renderAnnual(detail) {
  onPageLeave(() => {
    if (location.hash.split('/')[1] !== 'annual') {
      current = undefined;
      draft = '';
      masked = false;
    }
  });
  if (detail === 'sample') return renderDetail(reportView(preview, true), 'preview');
  if (detail) {
    if (detail === current?.key) return renderDetail(current.view, current.filename);
    location.replace('#/annual');
    return;
  }
  app.innerHTML = `<section class="yr dwrap">
    <div class="hero hero-sm">
      <div class="hero-copy">
        <div class="kicker">ANNUAL REPORT · ${year}</div>
        <h1 class="dtitle-lg">与火羽的这一年</h1>
        <p class="lead">收录 ${num(sessions)} 场直播 · 数据截至 ${through.replaceAll('-', '.')}</p>
      </div>
    </div>
    <form class="yr-form" novalidate>
      <label for="annualUid">B 站 UID</label>
      <div class="yr-entry">
        <input id="annualUid" type="text" inputmode="numeric" autocomplete="off" spellcheck="false"
          placeholder="请输入纯数字 UID" aria-describedby="yr-size yr-status" required>
        <button class="btn primary" type="submit">生成我的年度报告</button>
      </div>
      <div class="yr-hint"><span id="yr-size">完整数据包 ${size(total)}</span>
        <button type="button" class="yr-link" id="yr-demo">查看示例报告</button></div>
      <label class="yr-mask"><input type="checkbox" id="yr-mask">匿名分享</label>
      <div id="yr-meter" hidden>
        <progress max="${total}" value="0" aria-label="年度数据下载进度"></progress>
        <div class="yr-hint"><span id="yr-amount"></span><button type="button" class="yr-link" id="yr-cancel">取消</button></div>
      </div>
      <div id="yr-status" role="status"></div>
      <small>先下载 ${size(index.bytes)} 索引，找到 UID 后再下载全年数据。查询和统计在浏览器内完成。匿名分享会隐藏昵称与 UID，仍保留弹幕原文、时间和消费统计，分享前请核对。</small>
    </form>
  </section>`;
  setFoot();
  const el = id => document.getElementById(id);
  const form = app.querySelector('.yr-form');
  const input = el('annualUid'), submit = form.querySelector('[type=submit]');
  const status = el('yr-status'), meter = el('yr-meter');
  const bar = meter.querySelector('progress'), amount = el('yr-amount');
  const mask = el('yr-mask'), demo = el('yr-demo'), cancel = el('yr-cancel');
  input.value = draft;
  mask.checked = masked;
  let worker;

  function stop() {
    worker?.terminate();
    worker = null;
    cancel.hidden = true;
    input.disabled = submit.disabled = demo.disabled = mask.disabled = false;
  }
  onPageLeave(stop);

  function openDetail(key) {
    draft = input.value;
    masked = mask.checked;
    location.hash = '/annual/' + key;
  }
  demo.onclick = () => openDetail('sample');
  input.oninput = () => {
    status.textContent = '';
    meter.hidden = true;
    input.removeAttribute('aria-invalid');
  };
  cancel.onclick = () => {
    stop();
    status.textContent = '已取消生成。';
  };
  function progress(n) {
    bar.value = n;
    amount.textContent = size(n) + ' / ' + size(total) + ' · ' + Math.floor(n / total * 100) + '%';
  }
  form.onsubmit = event => {
    event.preventDefault();
    if (worker) return;
    const uid = input.value.trim();
    meter.hidden = true;
    if (!/^[1-9]\d{0,19}$/.test(uid)) {
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      status.textContent = '请输入有效的纯数字 B 站 UID，不支持昵称。';
      return;
    }
    if (!globalThis.crypto?.subtle || !window.DecompressionStream || !window.TextDecoderStream || !window.Worker) {
      status.textContent = '请使用新版浏览器，通过 HTTPS 或 localhost 打开本站。';
      return;
    }
    try {
      worker = new Worker(new URL('../annual/worker.js', import.meta.url), { type: 'module' });
      input.disabled = submit.disabled = demo.disabled = mask.disabled = true;
      progress(0);
      cancel.hidden = meter.hidden = false;
      status.textContent = '正在下载并核对 UID 索引…';
      worker.onmessage = ({ data, target }) => {
        if (target !== worker) return;
        if (data.received != null) return progress(data.received);
        if (data.status) { status.textContent = data.status; return; }
        stop();
        if (data.report) {
          current = {
            key: 'report-' + Date.now().toString(36),
            view: reportView(data.report, mask.checked),
            filename: mask.checked ? 'anonymous' : data.report.meta.uid
          };
          openDetail(current.key);
        } else if (data.error === 'missing') {
          status.textContent = year + ' 年存档中没有这个 UID，已停止下载。';
        } else {
          status.textContent = data.error === 'integrity' ? '数据不完整，请刷新后重试。' : '数据加载失败，请检查网络后重试。';
        }
      };
      worker.onerror = () => { stop(); status.textContent = '年度报告计算失败，请刷新后重试。'; };
      worker.postMessage({ uid, edition, base: new URL('annual/', document.baseURI).href });
    } catch {
      stop();
      status.textContent = '无法启动年度报告，请刷新后重试。';
    }
  };
}

function renderDetail(report, filename) {
  app.innerHTML = `<article class="yr-result dwrap">
    <a class="back yr-back" id="yr-back" href="#/annual">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 12H4m7-7-7 7 7 7"/>
      </svg>
      返回年度报告
    </a>
    <div class="yr-sheet">
      <section class="hero hero-sm">
        <div class="hero-copy">
          <header>
            <div class="kicker">ANNUAL REPORT · ${year}</div>
            <h1 class="dtitle-lg">${filename === 'preview' ? '示例报告' : '年度报告'} · <span class="accent" id="keyword"></span></h1>
            <p class="lead" id="who"></p>
            <div class="dinfo dmeta-row" id="keys"></div>
          </header>
          <div class="hero-cta">
            <button class="btn" id="yr-copy">复制总结</button>
            <a class="btn primary" id="yr-save">下载 HTML</a>
          </div>
        </div>
      </section>
      <div id="yr-report"></div>
    </div>
    <div class="dlinks"><a href="#/annual">← 返回重新查询</a></div>
  </article>`;
  setFoot();
  const header = app.querySelector('.yr-result header');
  header.querySelector('#keyword').textContent = report.hero.keyword;
  header.querySelector('#who').textContent = '致 ' + (report.meta.name || report.meta.uid) + ' · UID ' + report.meta.uid;
  header.querySelector('#keys').textContent = report.hero.keywords.join(' · ');

  const root = app.querySelector('#yr-report').attachShadow({ mode: 'open' });
  renderReport(root, report);
  const html = offlineReport(root, header);
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  onPageLeave(() => URL.revokeObjectURL(url));
  const save = app.querySelector('#yr-save');
  save.href = url;
  save.download = year + '_' + filename + '.html';
  const copy = app.querySelector('#yr-copy'), copyBottom = root.getElementById('copyBtn');
  copy.onclick = copyBottom.onclick = async () => {
    try {
      await navigator.clipboard.writeText(report.shareText);
      copy.textContent = copyBottom.textContent = '已复制 ✓';
    } catch { copy.textContent = copyBottom.textContent = '请手动复制末尾文案'; }
  };
}
