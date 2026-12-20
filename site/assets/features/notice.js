/* ---------- 首次访问须知 ----------
   原来首页置顶一条常驻声明，现在改成首次访问弹一次：
   「已知晓」只关掉这一次，「不再显示」记进 localStorage，之后不再打扰。
   文案在 index.html 里，这里只管弹与关——改文案不用动脚本。 */
function initNotice() {
  var KEY = 'la_notice_v1';
  var dlg = document.getElementById('noticeDlg');
  var mask = document.getElementById('noticeMask');
  var ok = document.getElementById('noticeOk');
  var never = document.getElementById('noticeNever');
  if (!dlg || !mask || !ok) return;

  function dismissed() {
    try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
  }
  function close(persist) {
    if (persist) { try { localStorage.setItem(KEY, '1'); } catch (e) {} }
    dlg.hidden = true;
    mask.hidden = true;
    document.body.classList.remove('notice-open');
  }
  if (dismissed()) return;

  dlg.hidden = false;
  mask.hidden = false;
  document.body.classList.add('notice-open');
  ok.focus();

  ok.addEventListener('click', function () { close(false); });
  if (never) never.addEventListener('click', function () { close(true); });
  // 正文里的「关于本站 →」是 hash 路由：点之前先把浮层收掉，别挡着目标页
  dlg.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#/"]');
    if (a) close(false);
  });
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !dlg.hidden) close(false);
  });
}

export { initNotice };
