// 引用数组：老条目只有 sc / dm 各一条，新条目用 refs 带多条。
// 统一从这里取，卡片、复制、卡片图、时间线、搜索都用同一口径。
function quoteRefs(q) {
  if (q && q.refs && q.refs.length) {
    return q.refs.map(function (r) {
      return { kind: r.kind === 'dm' ? 'dm' : 'sc', name: r.name || '',
               text: r.text || '', price: r.price || 0, t: r.t || '' };
    });
  }
  var out = [];
  if (q && q.sc) out.push({ kind: 'sc', name: q.sc.name || '', text: q.sc.text || '' });
  if (q && q.dm) out.push({ kind: 'dm', name: q.dm.name || '', text: q.dm.text || '' });
  return out;
}
function quoteRef(q) {
  var refs = quoteRefs(q);
  return refs.length ? refs[0] : null;
}

export { quoteRef, quoteRefs };
