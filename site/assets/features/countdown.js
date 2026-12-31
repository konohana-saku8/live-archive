import { tr } from '../core/i18n.js';
import { pad2 } from '../core/calendar.js';
import { D } from '../core/data.js';
import { esc } from '../core/format.js';
import './countdown.css';

const dayMs = 86400000;
const offset = 8 * 3600000; // 与站内逐字稿统一使用北京时间。
const debut = { year: 2021, month: 1, day: 26 };
const birthday = { month: 10, day: 12 };
const microphone = '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-4 0h8"/>';
const cake = '<path d="M3 20v-8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8M2 20h20M3 14q3 4 6 0 3 4 6 0 3 4 6 0M7 10V7m5 3V7m5 3V7M7 4V3m5 1V2m5 2V3"/>';

// 在北京时间的日历上比较日期。纪念日全天保留祝福，次日才换年。
function card(event, today) {
  const { month, day } = event;
  let year = new Date(today).getUTCFullYear();
  let target = Date.UTC(year, month - 1, day);
  if (target < today) target = Date.UTC(++year, month - 1, day);

  const anniversary = event === debut;
  const age = year - debut.year;
  const name = esc(D.meta.shortName || D.meta.streamer);
  const suffix = age % 100 >= 11 && age % 100 <= 13 ? 'th' : ({1:'st', 2:'nd', 3:'rd'}[age % 10] || 'th');
  const title = anniversary
    ? tr(`首播 ${age} 周年`, `初配信${age}周年`, `${age}${suffix} anniv.`)
    : tr(`${name}的生日`, `${name}の誕生日`, 'Birthday');
  const greeting = anniversary
    ? tr('周年快乐！', '周年おめでとう！', 'Happy anniversary!')
    : tr('生日快乐！', 'お誕生日おめでとう！', 'Happy birthday!');
  const label = `${pad2(month)}.${pad2(day)}`;
  const subtitle = anniversary ? tr('首次直播','初配信','Debut') + ' · ' + debut.year + '.' + label : title;
  return {
    target,
    html: `<div class="milestone ${anniversary ? 'debut' : 'birthday'}" title="${subtitle}">
      <div class="milestone-info">
        <svg aria-hidden="true" viewBox="0 0 24 24">${anniversary ? microphone : cake}</svg>
        <span>${title}</span>
        <time datetime="${year}-${pad2(month)}-${pad2(day)}">${label}</time>
      </div>
      ${target === today
        ? `<strong class="milestone-greeting">${greeting}</strong>`
        : '<div class="milestone-timer" role="timer"><span></span><b></b></div>'}
    </div>`
  };
}

function renderDay(section, today) {
  const cards = [debut, birthday].map(event => card(event, today)).sort((a,b) => a.target - b.target);
  section.innerHTML = cards.map(item => item.html).join('');
  return cards.map(({target}, i) => {
    const timer = section.children[i].querySelector('.milestone-timer');
    if (!timer) return null;
    const daysLabel = timer.firstElementChild;
    const clock = timer.lastElementChild;
    return now => {
      // 按实际剩余时间重新计算，避免后台限速造成累积误差。
      const seconds = Math.ceil((target - now) / 1000);
      const days = Math.floor(seconds / 86400);
      const unit = tr('天', '日', days === 1 ? 'day' : 'days');
      const text = days ? `${days} ${unit}` : '';
      if (daysLabel.textContent !== text) daysLabel.textContent = text;
      clock.textContent = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
        .map(pad2).join(':');
    };
  }).filter(Boolean);
}

export function mountCountdown(section, onDayChange) {
  let currentDay, updates, timeout;
  function tick() {
    clearTimeout(timeout);
    if (document.hidden) return;
    const now = Date.now() + offset;
    const today = Math.floor(now / dayMs) * dayMs;
    if (currentDay !== today) {
      updates = renderDay(section, today);
      currentDay = today;
      onDayChange?.(today);
    }
    for (const update of updates) update(now);
    timeout = setTimeout(tick, 1000 - Date.now() % 1000);
  }
  tick();
  document.addEventListener('visibilitychange', tick);
  return () => {
    clearTimeout(timeout);
    document.removeEventListener('visibilitychange', tick);
  };
}
