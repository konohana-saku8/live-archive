import { tr } from '../core/i18n.js';
import { pad2 } from '../core/calendar.js';
import './countdown.css';

const dayMs = 86400000;
const offset = 8 * 3600000; // 与站内逐字稿统一使用北京时间。
const debut = { year: 2021, month: 1, day: 26 };
const birthday = { month: 10, day: 12 };
const microphone = '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-4 0h8"/>';
const cake = '<path d="M3 20v-8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8M2 20h20M3 14q3 4 6 0 3 4 6 0 3 4 6 0M7 10V7m5 3V7m5 3V7M7 4V3m5 1V2m5 2V3"/>';

function card(event, today, year) {
  const { month, day } = event;
  let target = Date.UTC(year, month - 1, day);
  if (target < today) target = Date.UTC(++year, month - 1, day);
  const days = (target - today) / dayMs;
  const anniversary = event === debut;
  const age = year - debut.year;
  const suffix = age % 100 >= 11 && age % 100 <= 13 ? 'th' : ({1:'st', 2:'nd', 3:'rd'}[age % 10] || 'th');
  const title = anniversary
    ? tr(`首播 ${age} 周年`, `初配信${age}周年`, `${age}${suffix} anniversary`)
    : tr('火羽的生日', 'ひのめの誕生日', 'Hinome’s birthday');
  const greeting = anniversary
    ? tr('周年快乐！', '周年おめでとう！', 'Happy anniversary!')
    : tr('生日快乐！', 'お誕生日おめでとう！', 'Happy birthday!');
  const short = anniversary ? tr(`首播${age}周年`, `初配信${age}周年`, `${age}${suffix} anniv.`) : tr('生日','誕生日','Birthday');
  const date = `${year}-${pad2(month)}-${pad2(day)}`;
  const subtitle = anniversary ? tr('首次直播','初配信','Debut')+' · '+debut.year+'.'+pad2(month)+'.'+pad2(day) : title;
  const remaining = tr(`还有 ${days} 天`, `あと ${days} 日`, `${days} ${days === 1 ? 'day' : 'days'} left`);
  return {
    days,
    html: `<time class="milestone ${anniversary ? 'debut' : 'birthday'}" datetime="${date}"
      title="${subtitle} · ${days ? remaining : greeting}" aria-label="${title} · ${date} · ${days ? remaining : greeting}">
      <svg aria-hidden="true" viewBox="0 0 24 24">${anniversary ? microphone : cake}</svg>
      <span class="milestone-name">${short}</span>
      <small>${pad2(month)}.${pad2(day)}</small>
      <strong>${days ? `${tr('还有','あと','')}<b>${days}</b>${tr(' 天',' 日',days===1?' day':' days')}` : tr('今天','今日','Today')}</strong>
    </time>`
  };
}

export function mountCountdown(section) {
  const now = Date.now() + offset;
  const today = Math.floor(now / dayMs) * dayMs;
  const year = new Date(today).getUTCFullYear();
  const cards = [birthday, debut].map(event => card(event, today, year));
  section.setAttribute('aria-label', tr('纪念日倒计时','記念日まで','Upcoming milestones'));
  section.innerHTML = `${cards.sort((a,b) => a.days-b.days).map(item => item.html).join('')}`;
  setTimeout(() => mountCountdown(section), today + dayMs - now);
}
