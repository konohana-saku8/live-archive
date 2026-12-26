import messages from './messages.js';

const key = 'la_locale';
function readLocale() {
  try {
    const saved = localStorage.getItem(key);
    if (['ja','en'].includes(saved)) return saved;
  } catch { /* Storage may be disabled. */ }
  return 'zh-CN';
}

export const locale = readLocale();
export const tr = (zh, ja, en) => locale === 'en' ? en : locale === 'ja' ? ja : zh;
export function ui(key) {
  const pair = messages[key];
  return pair ? tr(key, ...pair) : key;
}
export function monthName(value) {
  return locale === 'en' ? new Date(2000, Number(value)-1, 1).toLocaleString('en',{month:'short'}) : value+'月';
}
export function weekday(day) {
  const i = '一二三四五六日'.indexOf(day.slice(-1));
  if (i < 0 || !day) return day;
  return tr(day,'月火水木金土日'[i],['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]);
}
export function siteTitle(original) {
  return tr(original,'ひの録｜火羽ひのめ 配信アーカイブ','ひの録 | Hibane Hinome Stream Archive');
}

export function initLanguage() {
  const select = document.getElementById('language');
  document.documentElement.lang = locale;
  document.getElementById('nav').dataset.menu = tr('栏目','メニュー','Menu');
  document.querySelector('.stream-group').dataset.label = ui('直播档案');
  select.value = locale;
  select.setAttribute('aria-label',tr('界面语言','表示言語','Interface language'));
  select.title = select.getAttribute('aria-label') + ' · ' + select.selectedOptions[0].textContent;
  select.addEventListener('change',()=>{
    try { localStorage.setItem(key,select.value); }
    catch { select.value = locale; return; }
    location.reload();
  });
  if (locale === 'zh-CN') return;
  // Only the static shell is localized here. Page renderers translate their own controls.
  for (const root of document.querySelectorAll('.top,.foot,#noticeDlg,#searchDlg,#bgm,#toTop')) {
    const walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = node.data.trim();
      if (Object.hasOwn(messages,text)) node.data = node.data.replace(text,ui(text));
    }
    for (const el of [root,...root.querySelectorAll('[title],[aria-label],[placeholder]')]) {
      for (const attr of ['title','aria-label','placeholder']) {
        if (el.hasAttribute(attr)) el.setAttribute(attr,ui(el.getAttribute(attr)));
      }
    }
  }
  const title = document.querySelector('.foot-id strong');
  title.textContent = siteTitle(title.textContent);
  const hint = document.querySelector('.sd-hint');
  hint.textContent = tr(hint.textContent,
    '絞り込み　tag:話題 date:11-24 sc:語句 dm:語句 jp:日本語 zh:中国語　·　↑↓ 選択　Enter 開く　Esc 閉じる',
    'Filters　tag:topic date:11-24 sc:word dm:word jp:Japanese zh:Chinese　·　↑↓ Select　Enter Open　Esc Close');
}
