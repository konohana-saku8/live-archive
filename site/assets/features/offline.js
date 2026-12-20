/* ---------- 离线可用 ----------
   manifest 动态注入，避免打包器改写路径；SW 同源注册，失败也不影响站点正常使用。 */
function initOffline() {
  var link = document.createElement('link');
  link.rel = 'manifest';
  link.href = 'manifest.webmanifest';
  document.head.appendChild(link);
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', function () {
    // SW 地址带内容指纹：GitHub Pages 对 sw.js 强缓存 10 分钟（Cloudflare 是
    // must-revalidate），固定地址会让浏览器更新检查一直命中旧 SW、新版永远装不上。
    // 换了 query 就是全新 URL，必定回源拿最新脚本；query 不影响默认 scope。
    var v = window.__SWVER__ ? '?v=' + window.__SWVER__ : '';
    navigator.serviceWorker.register('sw.js' + v).catch(function () {});
  });
}

export { initOffline };
