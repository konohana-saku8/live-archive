import edition from '../../annual/manifest.json';
import { app, onPageLeave, setFoot } from '../core/view.js';
import { num } from '../core/format.js';

const { year, through, sessions, files } = edition;
const sizes = files.map(f => f.bytes);
const size = n => (n / 1000).toFixed(1) + ' KB';
const estimate = '预计下载 ' + (Math.min(...sizes) / 1000).toFixed(1) + '–' +
  size(Math.max(...sizes));
const uidPattern = /^[1-9]\d{0,19}$/;

async function digest(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('');
}

async function locate(uid) {
  const key = (await digest(new TextEncoder().encode(year + ':' + uid))).slice(0, 24);
  return { key, file: files[parseInt(key[0], 16)] };
}

async function download(file, signal, progress) {
  const response = await fetch('annual/' + file.file + '?v=' + file.hash.slice(0, 16), { signal });
  if (!response.ok || !response.body) throw Error('download');
  const reader = response.body.getReader();
  const data = new Uint8Array(file.bytes);
  let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    data.set(value, received);
    received += value.byteLength;
    progress(received);
  }
  if (received !== file.bytes || await digest(data) !== file.hash) throw Error('integrity');
  signal.throwIfAborted();
  const json = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'), { signal });
  return new Response(json).json();
}

function report(row, sample) {
  const [first, last, messages, lives, days, night, months] = row;
  const peak = Math.max(...months);
  const total = months.reduce((sum, n) => sum + n, 0);
  const ratio = Math.round(night * 100 / total);
  const title = lives >= 50 ? '追播达人' : messages >= 300 ? '弹幕能手' :
    ratio >= 25 ? '深夜守夜人' : '安静的陪伴者';
  const bars = months.map((count, i) =>
    `<div class="yr-col" title="${i + 1} 月 · ${num(count)} 次">
       <span style="height:${count / peak * 100}%"></span><small>${i + 1}月</small>
       <b>${num(count)}</b></div>`).join('');
  return `<article class="yr-story">
    <div class="kicker">${sample ? '示例报告 · 虚构数据' : year + ' · 年度称号'}</div>
    <h2>${title}</h2>
    <p>这一年，档案里第一次出现你的记录是在 <strong>${first}</strong>。<br>
       ${last === first ? '这一天留下了 ' + num(total) + ' 次记录。' : '最近一次记录在 <strong>' + last + '</strong>。'}</p>
    <dl>${[[messages,'条弹幕'],[lives,'场发言'],[days,'天发言']].map(([value,label]) =>
      `<div><dt>${num(value)}</dt><dd>${label}</dd></div>`).join('')}</dl>
    <h3>这一年的直播间足迹</h3>
    <p>${months.indexOf(peak) + 1} 月最活跃，共 ${num(peak)} 次记录。全年有 ${ratio}% 的记录落在深夜。</p>
    <div class="yr-chart">${bars}</div>
    <small>月度记录包括进场、弹幕、礼物、上舰和 SC。深夜按北京时间 23:00 至次日 05:00 计算。发言场次和天数仅统计能对应到直播场次的弹幕。</small>
  </article>`;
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
      <div class="yr-hint"><span id="yr-size">${estimate}</span>
        <button type="button" class="yr-link" id="yr-demo">查看示例报告 ↗</button></div>
      <div id="yr-meter" hidden>
        <progress max="1" value="0" aria-label="年度数据下载进度"></progress>
        <div class="yr-hint"><span id="yr-amount"></span><button type="button" class="yr-link" id="yr-cancel">取消</button></div>
      </div>
      <div id="yr-status" role="status"></div>
      <small>仅支持 UID 查询。浏览器只下载对应的数据分片，本站不保存查询记录。</small>
    </form>
    <div id="yr-result" tabindex="-1"></div>
  </section>`;
  setFoot();
  const el = id => document.getElementById(id);
  const form = app.querySelector('.yr-form');
  const input = el('annualUid'), submit = form.querySelector('[type=submit]');
  const hint = el('yr-size'), status = el('yr-status'), meter = el('yr-meter');
  const bar = meter.querySelector('progress'), amount = el('yr-amount');
  const result = el('yr-result'), demo = el('yr-demo'), cancel = el('yr-cancel');
  let active;
  onPageLeave(() => active?.abort());

  function show(row, sample = false) {
    result.innerHTML = report(row, sample);
    result.focus({ preventScroll: true });
    result.scrollIntoView({ block: 'start' });
  }
  demo.onclick = () => {
    status.textContent = '';
    meter.hidden = true;
    show([year + '-02-16', year + '-12-01', 326, 45, 39, 278,
      [0, 12, 29, 36, 17, 25, 42, 36, 32, 65, 86, 24]], true);
  };
  input.oninput = async () => {
    const uid = input.value.trim();
    hint.textContent = estimate;
    status.textContent = '';
    result.replaceChildren();
    meter.hidden = true;
    input.removeAttribute('aria-invalid');
    if (!uidPattern.test(uid) || !globalThis.crypto?.subtle) return;
    const { file } = await locate(uid);
    if (input.value.trim() === uid) hint.textContent = '本次下载 ' + size(file.bytes);
  };
  cancel.onclick = () => active?.abort();
  form.onsubmit = async event => {
    event.preventDefault();
    if (active) return;
    const uid = input.value.trim();
    result.replaceChildren();
    meter.hidden = true;
    if (!uidPattern.test(uid)) {
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      status.textContent = '请输入有效的纯数字 B 站 UID，不支持昵称。';
      return;
    }
    if (!globalThis.crypto?.subtle || !window.DecompressionStream) {
      status.textContent = '请使用支持解压的新版浏览器，通过 HTTPS 或 localhost 打开本站。';
      return;
    }
    active = new AbortController();
    const { signal } = active;
    input.disabled = submit.disabled = demo.disabled = true;
    cancel.hidden = false;
    try {
      const { key, file } = await locate(uid);
      signal.throwIfAborted();
      const progress = n => {
        bar.max = file.bytes;
        bar.value = n;
        amount.textContent = size(n) + ' / ' + size(file.bytes) + ' · ' + Math.floor(n / file.bytes * 100) + '%';
        if (n === file.bytes) status.textContent = '下载完成，正在校验并解压…';
      };
      progress(0);
      meter.hidden = false;
      status.textContent = '正在下载年度数据…';
      const rows = await download(file, signal, progress);
      signal.throwIfAborted();
      if (!rows[key]) {
        status.textContent = year + ' 年的存档中没有找到这个 UID，请核对数字。';
        return;
      }
      status.textContent = '年度报告已生成';
      show(rows[key]);
    } catch (error) {
      status.textContent = signal.aborted ? '已取消下载。' :
        error.message === 'integrity' ? '数据不完整，请刷新后重试。' : '年度数据加载失败，请检查网络后重试。';
    } finally {
      active = null;
      cancel.hidden = true;
      input.disabled = submit.disabled = demo.disabled = false;
    }
  };
}
