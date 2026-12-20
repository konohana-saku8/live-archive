import markup from './template.html?raw';
import styles from './report.css?raw';

// 共用一份渲染结果，导出时只保留可见内容，不附带原始统计对象。
export function renderReport(root, R) {
  root.innerHTML = '<style>' + styles + '</style>' + markup;
  const $ = id => root.getElementById(id);
  const nf = n => Number(n || 0).toLocaleString('zh-CN');

  $('yearTag').textContent = R.meta.year + ' · ANNUAL REPORT';
  $('who').innerHTML = '致 <b>' + esc(R.meta.name || R.meta.uid) + '</b> · uid ' + esc(R.meta.uid);
  $('keyword').textContent = R.hero.keyword;
  $('keys').textContent = R.hero.keywords.map((k,i) => (i+1) + ' / ' + k).join('　·　');

  $('firstSub').textContent = R.first
    ? '你第一次出现在这份存档里是 ' + R.first.time + '。从那天起，弹幕区多了一个熟悉的 ID。'
    : '这一年，你们还没有在这份存档里相遇。';
  $('firstMeta').textContent = R.first
    ? R.first.time + '　·　' + (R.first.title || '未知场次')
        + (R.firstAllTime && R.firstAllTime.slice(0,4) !== String(R.meta.year) ? '　·　全档案首见：' + R.firstAllTime : '')
    : '暂无记录';
  $('firstQuote').textContent = R.first ? '「' + R.first.message + '」' : '—';
  $('lastMeta').textContent = R.last ? '这一年最后一次互动：' + R.last.time + '　·　' + (R.last.title || '') : '';

  const stats = [
    [R.stats.messages, '条', '发送弹幕'],
    [R.stats.sessions, '场', '出勤直播'],
    [R.stats.days, '天', '追播天数'],
    [R.stats.watchMinutes, '分', '出勤场次总时长']
  ];
  $('statGrid').innerHTML = stats.map(s =>
    '<div class="card stat"><div><span class="num">' + nf(s[0]) + '</span><span class="unit">' + s[1] + '</span></div><div class="name">' + s[2] + '</div></div>'
  ).join('');
  $('streakText').textContent = '最长连续 ' + R.stats.streak + ' 天（跳过未开播日），共 ' + R.stats.days + ' 天有互动';
  $('streakFill').style.width = Math.min(100, R.stats.streak / Math.max(R.stats.days,1) * 100) + '%';

  $('msgList').innerHTML = R.topMessages.length
    ? R.topMessages.map(m => '<li><span class="txt">' + esc(m.text) + '</span><span class="cnt">× ' + m.count + '</span></li>').join('')
    : '<li><span class="txt">这一年还没有文字弹幕</span></li>';
  $('wordChips').innerHTML = R.words.map(w => '<span class="chip">' + esc(w.text) + '<em>' + w.count + '</em></span>').join('') || '<span class="chip">暂无</span>';
  $('emojiChips').innerHTML = R.emojis.map(w => '<span class="chip">' + esc(w.text) + '<em>' + w.count + '</em></span>').join('') || '<span class="chip">暂无</span>';
  $('longest').textContent = R.longest ? '「' + R.longest + '」' : '—';
  $('longestLen').textContent = R.longest ? Array.from(R.longest).length + ' 字' : '';

  const sp = R.spend;
  $('donutTotal').textContent = nf(Math.round(sp.total));
  const total = Math.max(sp.total, 0.01);
  const g = sp.gift/total*100, gd = sp.guard/total*100;
  $('donut').style.background = !sp.total ? 'var(--line)' : 'conic-gradient(var(--fire) 0 ' + g + '%, var(--gold) ' + g + '% ' + (g+gd) + '%, var(--ink-2) ' + (g+gd) + '% 100%)';
  $('spendLegend').innerHTML = [
    ['礼物','var(--fire)',sp.gift],['上舰','var(--gold)',sp.guard],['SC','var(--ink-2)',sp.sc]
  ].map(x => '<div><span><i style="background:' + x[1] + '"></i>' + x[0] + '</span><b>¥ ' + nf(x[2]) + '</b></div>').join('')
    + '<div><span>合计</span><b>¥ ' + nf(sp.total) + '</b></div>';
  $('guardLevels').innerHTML = sp.levels.length
    ? sp.levels.map(l => '<span class="chip">' + esc(l.name) + '<em>× ' + l.count + '</em></span>').join('')
    : '<span class="chip">这一年还没有上舰</span>';
  $('maxTime').textContent = sp.maxSingle ? sp.maxSingle.time : '';
  $('maxText').textContent = sp.maxSingle ? '「' + sp.maxSingle.text + '」' : '—';
  const typeName = { gift: '礼物', guard: '上舰', sc: 'SC' };
  $('maxAmount').textContent = sp.maxSingle ? '¥ ' + nf(sp.maxSingle.amount) + ' · ' + (typeName[sp.maxSingle.type] || sp.maxSingle.type) : '';

  $('badges').innerHTML = R.titles.map((t,i) =>
    '<div class="badge"><div class="icon">' + ['🌙','🛡️','💬','📅','💎','🔁','🏅','🎬','🤝'][i%9] + '</div><b>' + esc(t.name) + '</b><p>' + esc(t.desc) + '</p></div>'
  ).join('');

  $('rankSub').textContent = R.stats.rankText;
  $('rankBig').textContent = R.stats.rankPercent ? (Math.floor(R.stats.rankPercent*10)/10).toFixed(1) + '%' : '—';
  $('rankFill').style.width = (R.stats.rankPercent || 0) + '%';
  $('rankNote').textContent = '比较范围：' + R.meta.year + ' 年内发过文字弹幕的 ' + nf(R.stats.rankTotal) + ' 位观众，按弹幕条数计算。';

  const F = R.fun || {};
  if (F.language) {
    $('funLangTotal').textContent = '共 ' + nf(F.language.total) + ' 条';
    const langRows = [['日文', F.language.japanese], ['中文', F.language.chinese],
      ['表情包 / 图片', F.language.sticker], ['纯 emoji', F.language.emoji], ['其他', F.language.other]];
    $('funLang').innerHTML = langRows.filter(x => x[1] > 0).map(x =>
      '<li><span class="txt">' + x[0] + '</span><span class="cnt">' + nf(x[1]) + ' 条 · '
      + Math.round(x[1] / Math.max(1, F.language.total) * 100) + '%</span></li>'
    ).join('') || '<li><span class="txt">这一年还没有弹幕</span></li>';
    $('funRhythm').innerHTML = [
      [F.rhythm.medianGap + ' 秒', '两条弹幕的中位间隔'],
      [F.rhythm.fastestGap + ' 秒', '最快一次连发'],
      [(F.language.total / Math.max(1, R.stats.days)).toFixed(1), '平均每个追播日发弹幕'],
      [(F.language.total / Math.max(1, R.stats.sessions)).toFixed(1), '平均每场发弹幕']
    ].map(x => '<div class="mini"><b>' + x[0] + '</b><span>' + x[1] + '</span></div>').join('');
    const peakRows = [];
    if (F.rhythm.maxPerDay) peakRows.push(['一天最多 ' + F.rhythm.maxPerDay.count + ' 条', F.rhythm.maxPerDay.date]);
    if (F.rhythm.maxPerLive) peakRows.push(['单场最多 ' + F.rhythm.maxPerLive.count + ' 条',
      F.rhythm.maxPerLive.date + ' · ' + (F.rhythm.maxPerLive.title || '')]);
    $('funPeak').innerHTML = peakRows.map(x => '<div class="row"><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>').join('') || '<div class="row"><span>暂无</span></div>';
  }
  if (F.buddies) {
    $('funBuddyNote').textContent = nf(F.buddies.total) + ' 位同场观众 · ' + F.buddies.fullAttendance + ' 位全勤重合';
    $('funBuddies').innerHTML = F.buddies.list.map(b =>
      '<div class="row"><span>' + esc(b.name || '某位观众') + '</span><b>' + b.lids + ' 场 · ' + nf(b.messages) + ' 条</b></div>'
    ).join('') || '<div class="row"><span>这一年还没有同场观众</span></div>';
  }
  if (F.global) {
    $('funGlobalNote').textContent = nf(F.global.userCount) + ' 位观众发过弹幕';
    const rows = [];
    if (F.global.topLive) rows.push('全年最热闹：' + F.global.topLive.date + '（' + nf(F.global.topLive.count) + ' 条）');
    if (F.global.topUser) rows.push('弹幕最多：' + (F.global.topUser.name || '某位观众') + '（' + nf(F.global.topUser.count) + ' 条）');
    if (F.global.myTopLive) rows.push('你参与过最热闹的一场：' + F.global.myTopLive.date + '（' + nf(F.global.myTopLive.count) + ' 条）');
    $('funGlobal').innerHTML = rows.map(t => '<div class="row"><span>' + esc(t) + '</span></div>').join('');
  }

  const Q = R.quote;
  if (Q && Q.lines && Q.lines.length) {
    $('quoteMeta').innerHTML = [
      Q.tag ? '<span class="chip">' + esc(Q.tag) + '</span>' : '',
      Q.date ? '<span class="chip">' + esc(Q.date) + (Q.t ? ' · ' + esc(Q.t) : '') + '</span>' : '',
    ].join('');
    $('quoteZh').innerHTML = Q.lines.map(l => '<div style="margin-bottom:7px">' + esc(l.zh) + '</div>').join('');
    const jpLines = Q.lines.slice(0, 3).map(l => l.jp).filter(Boolean);
    $('quoteJp').textContent = jpLines.length ? '日文原句：' + jpLines.join(' / ') : '';
    $('quoteFrom').textContent = '摘自直播档案的摘录 · 每次生成随机抽一句';
  } else {
    const qsec = $('quoteCard').closest('section');
    if (qsec) qsec.style.display = 'none';
  }

  $('shareText').textContent = R.shareText;
  $('notes').textContent = R.notes + '　生成时间：' + R.meta.generatedAt;

  function esc(s){ return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
}

export function offlineReport(root) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>火羽粉丝年度报告</title></head><body>${root.innerHTML}
<script>
document.getElementById('copyBtn').onclick = async function () {
  try {
    await navigator.clipboard.writeText(document.getElementById('shareText').textContent);
    this.textContent = '已复制 ✓';
  } catch { this.textContent = '请手动选择上方文案'; }
};
</script></body></html>`;
}
