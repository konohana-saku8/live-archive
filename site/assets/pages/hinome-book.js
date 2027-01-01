import chapters from '../../data/hinome-book.json';
import { D } from '../core/data.js';
import { esc } from '../core/format.js';
import { tr, ui } from '../core/i18n.js';
import { app, setFoot, topPad } from '../core/view.js';

const root = '#/about/book';
const pageURL = page => root + '?p=' + page;
const chapterURL = chapter => pageURL(chapter.entries[0].page);
const pad = n => String(n).padStart(2,'0');
const normalize = value => value.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
const sessions = new Map(D.sessions.map(s => [s.key, s.id]));

function clock(seconds) {
  const t = Math.floor(seconds);
  return [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60].map(pad).join(':');
}

export function searchBook(text, filters = {}) {
  const term = normalize(text);
  const date = (filters.date || '').replaceAll('.', '-');
  const jp = normalize(filters.jp || ''), zh = normalize(filters.zh || '');
  const hits = [];
  for (const chapter of chapters) {
    for (const entry of chapter.entries) {
      if (date && !entry.date.includes(date)) continue;
      const header = [chapter.title, entry.title, entry.note, entry.date, entry.bv];
      const headerHit = header.some(value => normalize(value).includes(term));
      for (const clip of entry.clips) {
        const row = [clip.question, clip].find(line => {
          if (!line?.jp) return false;
          const original = normalize(line.jp), translation = normalize(line.zh);
          return original.includes(jp) && translation.includes(zh) &&
            (headerHit || original.includes(term) || translation.includes(term));
        });
        if (!row) continue;
        const content = jp || (!zh && normalize(row.jp).includes(term)) ? row.jp : row.zh;
        const excerpt = row === clip.question ? tr('火羽读留言','コメント読み','Reading chat') + ' · ' + content : content;
        hits.push({ entry, chapter: chapter.title, href: pageURL(entry.page),
          snippet: headerHit && !jp && !zh ? entry.note : excerpt });
        break;
      }
    }
  }
  return hits;
}

function lines(text, label, kind) {
  return `<div class="hb-lines ${kind}">
    <b>${label}</b><div><p lang="zh-CN">${esc(text.zh).split(' / ').join('<wbr>　')}</p>
    <p lang="ja">${esc(text.jp)}</p></div>
  </div>`;
}

function excerpt(entry, clip) {
  // BV 参数是播放进度。站内使用直播时钟，并按稳定的场次名查询本次构建的 id。
  const sid = sessions.get(entry.session);
  const href = `https://www.bilibili.com/video/${entry.bv}/?t=${Math.floor(clip.start)}`;
  return `<div class="hb-excerpt">
    ${clip.question ? lines(clip.question, tr('火羽读留言','コメント読み','Reading chat'), 'hb-chat') : ''}
    ${clip.jp ? lines(clip, '火羽', 'hb-voice') : ''}
    <div class="hb-links">
      <a href="${esc(href)}" target="_blank" rel="noopener">
        <span aria-hidden="true">▶</span> ${tr('听原声','配信を見る','Watch')} <time>${clock(clip.start)}</time>
        <span>${esc(entry.bv)} ↗</span>
      </a>
      ${sid != null && clip.t ? `<a href="#/archive/${sid}?t=${esc(clip.t)}">${ui('逐字稿')} <time>${esc(clip.t)}</time> →</a>` : ''}
    </div>
  </div>`;
}

function topic(entry, active) {
  return `<details class="hb-topic" data-page="${entry.page}" ${active ? 'open' : ''}>
    <summary>
      <span class="hb-no">${pad(entry.page)}</span>
      <span><strong>${esc(entry.title)}</strong><span class="hb-note">${esc(entry.note)}</span></span>
    </summary>
    <div class="hb-body">
      ${entry.clips.map(clip => excerpt(entry, clip)).join('')}
      <div class="hb-meta">
        <time datetime="${entry.date}">${entry.date.replaceAll('-', '.')}</time>
        <a href="${pageURL(entry.page)}">${tr('本条链接','この項目へのリンク','Permalink')} #${pad(entry.page)}</a>
      </div>
    </div>
  </details>`;
}

export function renderBook(query) {
  const page = Number(query.p);
  const current = chapters.findIndex(ch => ch.entries.some(entry => entry.page === page));
  const index = Math.max(0, current);
  const chapter = chapters[index];
  const initial = current < 0 ? chapter.entries[0].page : page;
  const searchLabel = tr('搜索整本设定集','全章を検索','Search all chapters');

  app.innerHTML = `<section class="hb" aria-labelledby="hb-title">
    <header class="hb-head">
      <a href="#/about">← ${ui('关于')}　/　火羽ひのめ</a>
      <h1 id="hb-title">${ui('大小姐的设定集')}</h1>
      <p>${tr('从历年直播里，记下火羽聊过的往事、喜好和拿手的事。','ひのめが配信で話した思い出、好きなもの、得意なこと。','Memories, favorite things and talents, in Hinome’s own words from past streams.')}</p>
    </header>
    <div class="hb-book">
      <aside>
        <label class="hb-search">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/></svg>
          <input type="search" aria-label="${searchLabel}" placeholder="${searchLabel}" autocomplete="off" maxlength="100">
        </label>
        <nav aria-label="${tr('章节','目次','Chapters')}">
          ${chapters.map((ch,i) => `<a href="${chapterURL(ch)}"><span class="hb-no">${pad(i+1)}</span>${esc(ch.title)}</a>`).join('')}
        </nav>
      </aside>
      <div class="hb-reader">
        <h2 aria-live="polite"></h2>
        <div class="hb-pages"></div>
        <p class="hb-credit">${tr('据《大小姐的设定集》整理。摘要为编者归纳，日语听写和中文翻译以当时的录播为准。','『大小姐的设定集』より。要約は編集者によるものです。発言は配信でご確認ください。','Adapted from the video profile book. Summaries are editorial. Check the recordings for exact wording.')}</p>
      </div>
    </div>
  </section>`;
  const input = app.querySelector('.hb-search input');
  const pages = app.querySelector('.hb-pages');
  const title = app.querySelector('.hb-reader h2');
  const activeLink = app.querySelectorAll('.hb-book nav a')[index];

  function show(value) {
    const term = normalize(value);
    if (!term) {
      activeLink.setAttribute('aria-current','page');
      title.textContent = chapter.title;
      pages.innerHTML = chapter.entries.map(entry => topic(entry, entry.page === initial)).join('') +
        `<nav class="hb-turn" aria-label="${tr('翻页','ページ移動','Page navigation')}">
          ${index ? `<a href="${chapterURL(chapters[index-1])}">← ${esc(chapters[index-1].title)}</a>` : ''}
          ${index+1 < chapters.length ? `<a rel="next" href="${chapterURL(chapters[index+1])}">${esc(chapters[index+1].title)} →</a>` : ''}
        </nav>`;
      return;
    }
    activeLink.removeAttribute('aria-current');
    const hits = searchBook(term);
    title.textContent = tr(`找到 ${hits.length} 个话题`,`${hits.length} 件の検索結果`,`Topics found · ${hits.length}`);
    pages.innerHTML = hits.length ? hits.map(hit => topic(hit.entry, hits.length === 1)).join('') :
      `<p>${tr('换个词试试，比如「管风琴」或「甘酒」。','「甘酒」など別の言葉もお試しください。','Try another search, such as FF14.')}</p>`;
  }

  input.value = (query.q || '').slice(0,100);
  input.addEventListener('input', () => {
    const text = input.value.trim();
    show(text);
    const suffix = text ? '&q=' + encodeURIComponent(text) : '';
    history.replaceState(history.state, '', pageURL(initial) + suffix);
  });
  show(input.value);
  setFoot();
  if (!input.value && initial !== chapter.entries[0].page) {
    const target = pages.querySelector('details[open]');
    requestAnimationFrame(() => {
      if (target.isConnected) window.scrollTo(0, target.getBoundingClientRect().top + window.scrollY - topPad());
    });
  }
}
