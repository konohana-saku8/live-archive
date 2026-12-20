import { D, loadSession } from '../core/data.js';
import { app, setFoot } from '../core/view.js';

export function renderChristmas() {
  const session = D.sessions.find(s => s.key === '2026-12-20_0018');
  app.innerHTML = `<section class="hero hero-sm">
    <div class="hero-copy">
      <div class="kicker">CHRISTMAS 2026　·　圣诞特辑预告</div>
      <h1>火羽的<span class="accent">圣诞回忆</span></h1>
      <p class="lead">圣诞节快到了，先听火羽讲一小段往事。<br>那年学校的圣诞会，礼拜堂里熄了灯，每个人手里都亮着一支蜡烛。</p>
    </div>
    <figure class="pull" hidden>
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
