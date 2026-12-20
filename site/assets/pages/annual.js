import edition from '../../annual/manifest.json';
import template from '../annual/template.html?raw';
import preview from '../annual/preview.json';
import { app, onPageLeave, setFoot } from '../core/view.js';
import { num } from '../core/format.js';

const { year, through, sessions, files, index } = edition;
const total = files.reduce((sum, file) => sum + file.bytes, index.bytes);
const size = n => (n / 1e6).toFixed(2) + ' MB';

function renderDocument(report, anonymous) {
  const view = structuredClone(report);
  if (anonymous) {
    view.meta.uid = '********';
    view.meta.name = '某位观众';
    view.meta.names = [];
    view.fun.buddies.list.forEach(b => { b.name = '某位观众'; });
    if (view.fun.global.topUser) view.fun.global.topUser.name = '某位观众';
  }
  // Insert as data, never as markup or a replacement string with $-substitutions.
  const json = JSON.stringify(view).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e');
  return template.replace('__REPORT_DATA__', () => json);
}

export function renderAnnual() {
  app.innerHTML = `<section class="yr">
    <header>
      <div class="yr-year"><i></i>${year}<i></i></div>
      <h1>与火羽的这一年</h1>
      <p>收录 ${num(sessions)} 场直播 · 数据截至 ${through.replaceAll('-', '.')}</p>
    </header>
    <form class="yr-form" novalidate>
      <label for="annualUid">B 站 UID</label>
      <div class="yr-entry">
        <input id="annualUid" type="text" inputmode="numeric" autocomplete="off" spellcheck="false"
          placeholder="请输入纯数字 UID" aria-describedby="yr-size yr-status" required>
        <button class="btn primary" type="submit">生成我的年度报告</button>
      </div>
      <div class="yr-hint"><span id="yr-size">完整数据包 ${size(total)}</span>
        <button type="button" class="yr-link" id="yr-demo">查看示例报告 ↗</button></div>
      <label class="yr-mask"><input type="checkbox" id="yr-mask">匿名分享</label>
      <div id="yr-meter" hidden>
        <progress max="${total}" value="0" aria-label="年度数据下载进度"></progress>
        <div class="yr-hint"><span id="yr-amount"></span><button type="button" class="yr-link" id="yr-cancel">取消</button></div>
      </div>
      <div id="yr-status" role="status"></div>
      <small>先下载 ${size(index.bytes)} 索引，找到 UID 后再下载全年数据。查询和统计在浏览器内完成。匿名分享会隐藏昵称与 UID，仍保留弹幕原文、时间和消费统计，分享前请核对。</small>
    </form>
    <dialog class="yr-dialog" aria-label="火羽粉丝年度报告">
      <div class="yr-actions">
        <button type="button" id="yr-back">← 返回</button>
        <button type="button" id="yr-copy">复制总结</button>
        <a id="yr-save">下载 HTML</a>
      </div>
      <iframe title="年度报告正文" sandbox="allow-scripts"></iframe>
    </dialog>
  </section>`;
  setFoot();
  const el = id => document.getElementById(id);
  const form = app.querySelector('.yr-form');
  const input = el('annualUid'), submit = form.querySelector('[type=submit]');
  const status = el('yr-status'), meter = el('yr-meter');
  const bar = meter.querySelector('progress'), amount = el('yr-amount');
  const mask = el('yr-mask'), demo = el('yr-demo'), cancel = el('yr-cancel');
  const dialog = app.querySelector('.yr-dialog'), frame = dialog.querySelector('iframe');
  const save = el('yr-save'), copy = el('yr-copy');
  let worker, reportUrl;

  function release() {
    if (reportUrl) URL.revokeObjectURL(reportUrl);
    reportUrl = null;
    save.removeAttribute('href');
    copy.onclick = null;
    frame.removeAttribute('srcdoc');
  }
  function stop() {
    worker?.terminate();
    worker = null;
    cancel.hidden = true;
    input.disabled = submit.disabled = demo.disabled = mask.disabled = false;
  }
  function copyFromFrame(event) {
    if (dialog.open && event.source === frame.contentWindow && event.data === 'annual-copy') copy.click();
  }
  window.addEventListener('message', copyFromFrame);
  onPageLeave(() => {
    window.removeEventListener('message', copyFromFrame);
    stop();
    dialog.close();
    release();
  });
  el('yr-back').onclick = () => dialog.close();
  dialog.onclose = release;

  function show(report, sample = false) {
    const anonymous = sample || mask.checked;
    const html = renderDocument(report, anonymous);
    reportUrl = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    save.href = reportUrl;
    save.download = year + '_' + (sample ? 'preview' : anonymous ? 'anonymous' : report.meta.uid) + '.html';
    copy.textContent = '复制总结';
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(report.shareText);
        copy.textContent = '已复制 ✓';
        frame.contentWindow.postMessage('annual-copied', '*');
      } catch { copy.textContent = '请手动复制末尾文案'; }
    };
    frame.srcdoc = html;
    dialog.showModal();
  }
  demo.onclick = () => show(preview, true);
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
          status.textContent = '完整年度报告已生成。';
          show(data.report);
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
