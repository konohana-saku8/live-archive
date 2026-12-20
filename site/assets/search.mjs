/** 只下载可能命中的场次。索引缺失时退回逐场扫描，最终仍由调用方匹配原文。 */
export function createLookup(data, loadSession) {
  const versions = data.meta.searchVersions;
  const buckets = new Map();
  const queries = new Map();

  async function posting(term) {
    const chars = Array.from(term);
    const id = (chars[0].codePointAt(0) * 31 + (chars[1]?.codePointAt(0) || 0)) % versions.length;
    if (!buckets.has(id)) {
      const request = fetch('search/' + id + '.json?v=' + versions[id])
        .then(response => {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        }).catch(error => { buckets.delete(id); throw error; });
      buckets.set(id, request);
    }
    const bucket = await buckets.get(id);
    return new Set(bucket[term] || []);
  }

  async function candidates(text, filters) {
    const sessions = data.sessions.filter(s => !filters.date ||
      s.date.includes(filters.date) || s.dateLong.includes(filters.date));
    if (!versions?.length || sessions.length <= 1) return sessions;
    const terms = new Set();
    for (const word of [text, filters.jp, filters.zh]) {
      if (!word) continue;
      const chars = Array.from(word.toLowerCase());
      // 每个条件至多取首尾两组，长句粘贴也不会触发大量索引请求。
      terms.add(chars.slice(0, 2).join(''));
      terms.add(chars.slice(-2).join(''));
    }
    try {
      const lists = await Promise.all(Array.from(terms, posting));
      return sessions.filter(s => lists.every(list => list.has(s.id)));
    } catch {
      return sessions;
    }
  }

  return function lookup(text, filters = {}) {
    const key = JSON.stringify([text, filters.jp, filters.zh, filters.date]);
    if (queries.has(key)) return queries.get(key);
    const result = { rows: null, incomplete: false };
    queries.set(key, result);
    result.ready = candidates(text, filters).then(async sessions => {
      const groups = await Promise.all(sessions.map(s => loadSession(s.id).catch(() => {
        result.incomplete = true;
        return [];
      })));
      result.rows = groups.flat();
      // 仅保留少量近期查询，逐场数据由主模块缓存。
      if (queries.size > 6) queries.delete(queries.keys().next().value);
    });
    return result;
  };
}
