import { D, loadSession } from '../core/data.js';
import { app, setFoot } from '../core/view.js';

export function renderChristmas() {
  const session = D.sessions.find(s => s.key === '2026-12-20_0018');
  const timestamp = time => session
    ? `<a href="#/archive/${session.id}?t=${encodeURIComponent(time)}" aria-label="查看 ${time} 的直播原文">${time} ↗</a>`
    : '';
  app.innerHTML = `<section class="hero hero-sm christmas-preview">
    <div class="hero-copy">
      <div class="kicker">CHRISTMAS 2026　·　圣诞特辑预告</div>
      <h1>和火羽一起<span class="accent">过圣诞</span></h1>
      <p class="lead">12 月 20 日凌晨，火羽聊到了圣诞安排。</p>
      <ul class="christmas-notes">
        <li><span>圣诞节当天，火羽会照常开播。</span>${timestamp('00:29:50')}</li>
        <li><span>直播间的 BGM 也会换成圣诞曲。</span>${timestamp('00:32:51')}</li>
      </ul>
    </div>
    <figure class="pull" hidden>
      <p class="kicker">火羽的圣诞回忆</p>
      <p class="christmas-story">说起学生时代的圣诞会，火羽记得礼拜堂里熄了灯，大家手里各拿着一支蜡烛。</p>
      <blockquote></blockquote>
      <figcaption>
        <span>火羽ひのめ</span>
        <a></a>
      </figcaption>
    </figure>
    <div class="dlinks"><a href="#/diary">读直播日记 →</a><a href="#/quotes">浏览摘录 →</a></div>
  </section>`;
  setFoot();
  if (!session) return;

  const figure = app.querySelector('.pull');
  // 预告只取这一场逐字稿，原文和回看时间保持一致。
  loadSession(session.id).then(rows => {
    if (!figure.isConnected) return;
    const line = rows.find(row => row.t === '00:40:34');
    if (!line?.zh) return;
    figure.querySelector('blockquote').textContent = line.zh;
    const link = figure.querySelector('a');
    link.href = '#/archive/' + session.id + '?t=' + encodeURIComponent(line.t);
    link.textContent = session.dateLong + '　' + line.t + '　回原稿 →';
    figure.hidden = false;
  }).catch(() => {
    // 逐字稿暂不可用时，保留预告和其他档案入口。
  });
}
