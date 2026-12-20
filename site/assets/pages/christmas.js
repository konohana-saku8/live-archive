import { loadQuotes } from '../core/data.js';
import { app, onPageLeave, quiet, setFoot } from '../core/view.js';
import { winterScene } from './winter-scene.js';

// 用原句定位，避免重新生成摘录编号后跳到别的直播。
const memories = [
  ['烛光里的圣诞会', '把灯关了', 3],
  ['圣诞晚餐吃什么', '日本圣诞节的那种感觉', 3],
  ['圣诞老人从哪儿来', '就是那种会进来的感觉', 3],
  ['圣诞节放假吗', '有时候真的会有人来问圣诞节是假日吗', 1]
];

export function renderChristmas() {
  app.innerHTML = `<section class="noel" aria-label="圣诞夜专场">
    <canvas aria-hidden="true"></canvas>
    <div class="noel-copy">
      <div class="noel-date">12 / 25　 ·　 CHRISTMAS</div>
      <h1>火羽的<span>圣诞夜</span></h1>
      <p>雪落下来了。<br>拆开树下的礼物，听火羽聊聊圣诞。</p>
      <div class="noel-buttons">
        <button class="btn primary" id="unwrap"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C2 8 5 0 9 4ZM12 8c10 0 7-8 3-4Z"/></svg>拆开礼物</button>
        <button class="btn" id="relight">换一串灯</button>
      </div>
    </div>
    <button class="noel-tree" aria-label="切换圣诞树灯光"></button>
    <button class="noel-gifts" aria-label="打开树下的礼物"></button>
    <button class="noel-snow"></button>
    <dialog class="noel-letter" aria-labelledby="noel-title">
      <button class="noel-close" aria-label="关闭">×</button>
      <div class="noel-date"></div>
      <h2 id="noel-title">正在拆礼物…</h2>
      <blockquote></blockquote>
      <div class="noel-links"><a hidden>回到这一刻 →</a><button class="btn">下一份礼物</button></div>
    </dialog>
  </section>`;
  setFoot();
  const find = selector => app.querySelector(selector);
  const scene = winterScene(find('.noel'), quiet);
  const snow = find('.noel-snow'), letter = find('.noel-letter');
  const next = find('.noel-links button'), source = find('.noel-links a');
  const title = find('#noel-title'), text = find('blockquote'), date = find('.noel-letter .noel-date');
  let paused = quiet, gifts, index = 0;
  function updateSnow() {
    snow.textContent = paused ? '❄  开启飘雪' : '❄  暂停飘雪';
    scene.pause(paused);
  }
  updateSnow();
  snow.onclick = () => { paused = !paused; updateSnow(); };
  find('#relight').onclick = find('.noel-tree').onclick = scene.change;
  find('.noel-close').onclick = () => letter.close();
  letter.onclick = event => {
    const r = letter.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) {
      if (event.target === letter) letter.close();
    }
  };
  async function unwrap() {
    if (!letter.open) letter.showModal();
    next.disabled = true;
    try {
      if (!gifts) {
        const rows = await loadQuotes();
        if (!letter.isConnected) return;
        gifts = [];
        for (const [name, phrase, count] of memories) {
          const q = rows.find(row => row.zh.includes(phrase));
          if (!q) continue;
          const start = q.lines.findIndex(line => line.zh?.includes(phrase));
          if (start >= 0) gifts.push({ name, q, lines: q.lines.slice(start, start + count) });
        }
      }
      if (!gifts.length) throw Error('missing');
      const { name, q, lines } = gifts[index];
      date.textContent = '圣诞回忆　' + (index + 1) + ' / ' + gifts.length;
      title.textContent = name;
      text.textContent = lines.map(l => l.zh).join('\n');
      source.href = '#/archive/' + q.s + '?t=' + encodeURIComponent(lines[0].t || q.t);
      source.textContent = q.date + ' · 回到这一刻 →';
      source.hidden = false;
      index = (index + 1) % gifts.length;
      next.textContent = index ? '下一份礼物' : '再看一遍';
    } catch {
      title.textContent = '圣诞快乐';
      text.textContent = '暂时没能取到直播摘录，请稍后再试。';
      next.textContent = '重新打开';
      gifts = null;
    } finally { next.disabled = false; }
  }
  find('#unwrap').onclick = find('.noel-gifts').onclick = next.onclick = unwrap;
  onPageLeave(() => { letter.close(); scene.dispose(); });
}
