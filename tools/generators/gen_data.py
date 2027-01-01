# -*- coding: utf-8 -*-
"""产出 Vite 构建需要的输入，全部落在 .build/ 下（不入库）。

  .build/public/assets/data.js   site/data/ 的索引部分内联成 window.DATA
  .build/public/records/*.json   逐字稿按场次分片，档案页 / 搜索按需取
  .build/public/search/*.json    单字、双字到候选场次的倒排索引
  .build/public/stats*.json      统计概览及按需加载的区间聚合
  .build/public/quotes.json      全量摘录，摘录页 / 搜索按需取
  .build/public/diary/*.json     每篇日记的正文，日记详情页按需取
  .build/public/subs/*.json      双语字幕轨（按场次分文件，供外部工具取用）
  .build/public/brand/           站点图片（app.js 里有运行时拼出来的引用，整目录复制）
  .build/manifest.json           版本号 + 页面模板要用的 profile

由 vite.config.mjs 在 dev 启动和 build 前调用，也可以单独跑：

  python tools/generators/gen_data.py [--config config.toml] [--out .build]

版本号覆盖去掉构建时刻的数据、前端模块、样式、SW 和依赖锁文件。
"""
import argparse
import difflib
import hashlib
import json
import os
import re
import shutil
import sys
from datetime import datetime, timedelta, timezone

_TOOLS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for _p in (os.path.dirname(os.path.abspath(__file__)), os.path.join(_TOOLS, 'fixes'),
           os.path.join(_TOOLS, 'exporters'), _TOOLS):
    sys.path.insert(0, _p)
import common
import export_subs

ROOT = common.ROOT

# 构建时刻一律按北京时间算：CI 跑在 UTC，用本地时间会差 8 小时，页脚会看起来像没更新。
BUILD_TZ = timezone(timedelta(hours=8))


def build_stamp():
    """这次构建的时刻，形如 2026.11.10 22:10。"""
    raw = os.environ.get('BUILD_TIME', '').strip()
    if raw:
        return raw
    return datetime.now(BUILD_TZ).strftime('%Y.%m.%d %H:%M')


_SC_HEAD = re.compile(r'^「(.+?)」$')


def split_sc(jp, zh):
    """旧格式首行「用户名：SC 原文」拆成引用块，返回 (sc, 她的发言, 译文)。

    老摘录都是「「观众：原话」\n——她的话」的写法，页面上分不出哪句是观众说的。
    这里统一拆开，前端把 SC 画成一条引用、她的话作为跟帖；拆不出来就原样返回。
    """
    jp_lines = jp.split('\n')
    zh_lines = zh.split('\n')
    if not jp_lines or not zh_lines or not zh_lines[0].strip().startswith('「'):
        return None, jp, zh
    m = _SC_HEAD.match(jp_lines[0].strip())
    if not m:
        return None, jp, zh
    body = m.group(1).strip()
    name, text = '', body
    if '：' in body:
        head, rest = body.split('：', 1)
        if len(head) <= 24 and rest.strip():
            name, text = head.strip(), rest.strip()
    reply_jp = re.sub(r'^——', '', '\n'.join(jp_lines[1:])).strip()
    reply_zh = re.sub(r'^——', '', '\n'.join(zh_lines[1:])).strip()
    if not reply_jp:
        return None, jp, zh
    return {'name': name, 'text': text}, reply_jp, reply_zh


def inside(t, start, end):
    """t / start / end 均为 HH:MM[:SS]，跨零点也能判断。"""
    def m(x):
        p = [int(v) for v in x.split(':')[:2]]
        return p[0] * 60 + p[1]
    t, s, e = m(t), m(start), m(end)
    if s <= e:
        return s <= t <= e
    return t >= s or t <= e


def _norm_text(s):
    """对齐用的归一：去掉标点和空格，只留实词。"""
    return re.sub(r'[\s\u3000、。！？,.!?…ー「」『』]', '', s or '')


_CLAUSE_SPLIT = re.compile(r'[、。！？!?…,，;；]')


def _clauses(s):
    """把一行拆成小句。源摘录常把逐字稿两三条并成一行，整行匹配会漏掉后半。"""
    return [c for c in _CLAUSE_SPLIT.split(s or '') if len(_norm_text(c)) >= 3]


def _note_phrases(note):
    """note 里用引号补记的日语原话，是结尾定位的第二重锚点。"""
    out = []
    for m in re.finditer(r'[「『]([^」』]{2,40})[」』]', note or ''):
        s = m.group(1)
        if re.search(r'[\u3040-\u30ff]', s):
            out.append(_norm_text(s))
    return [s for s in out if s]


def _hms(t):
    p = [int(v) for v in str(t).split(':')]
    p += [0] * (3 - len(p))
    return p[0] * 3600 + p[1] * 60 + p[2]


def _session_rel(t, start):
    """HH:MM[:SS] → 相对开播时刻的秒数；开播在下午/晚上时，零点后的时间 +86400。"""
    a = _hms(t)
    s = _hms(start or '00:00')
    return a + 86400 if s >= 12 * 3600 and a < 12 * 3600 else a


def _gap(t1, t2, start=''):
    """同一场里两条记录的秒差，跨零点也不会算成负一大截。"""
    return _session_rel(t1, start) - _session_rel(t2, start)


_TITLE_FILLER = re.compile(
    r'^(?:那个|这个|嗯|啊|诶|哎|所以|不过|但是|然后|反正|说到底|就是说|就是这样|嘛|其实|而且|因为)'
    r'[，,、…\s]*'
)


def quote_title(lines, tag=''):
    """摘录卡的标题：源文件可手写 title 覆盖，否则从正文首句提炼。"""
    for l in lines or []:
        s = re.sub(r'^[—\-]+', '', (l.get('zh') or '').strip())
        s = _TITLE_FILLER.sub('', s)
        s = re.split(r'[。！？!?；;]', s)[0].strip(' ，,、…')
        if len(s) < 6:
            continue
        if re.search(r'(谢谢|感谢|スパチャ|superchat|超级打赏)', s, re.I):
            continue
        return s[:30] + ('…' if len(s) > 30 else '')
    return tag or '摘录'


def topic_lines(jp, zh, recs, anchor, note='', start=''):
    """一条摘录 = 讲同一件事的一组逐字稿条目。

    正文不再单独存校勘过的 jp/zh，而是按摘录的首尾句在逐字稿里圈出同一个主题段，
    整段逐行引用。这样摘录和逐字稿共用同一份数据：改 ASR 校勘表只需重导逐字稿，
    摘录自动跟着变。取不到边界时退回锚点附近，保证页面不会出现空块。

    结尾不能只靠「末句整行相似度」：源摘录常把两三句并成一行，整行一比就掉到阈值
    以下，结果截在半截。这里按小句顺序往后找落点，再用 note 里补记的日语原话兜一层。
    """
    jp_lines = [l.strip() for l in jp.split('\n') if l.strip()]
    zh_lines = [l.strip() for l in zh.split('\n') if l.strip()]
    if not recs:
        return []
    anchor_sec = _session_rel(anchor, start)
    anchor_i = next((i for i, r in enumerate(recs) if _session_rel(r[0], start) >= anchor_sec), 0)
    # 开头：锚点前 8 行内找首句（校勘过的句子未必逐字相同，取最相似的一行）
    start = anchor_i
    first = _norm_text(jp_lines[0] if jp_lines else '')
    if first:
        best = (0.0, anchor_i)
        for i in range(max(0, anchor_i - 8), min(len(recs), anchor_i + 9)):
            sc = difflib.SequenceMatcher(None, first, _norm_text(recs[i][1])).ratio()
            if sc > best[0]:
                best = (sc, i)
        if best[0] >= 0.72:
            start = best[1]

    # 收尾只往后扩，不缩短：先给一个保底终点，再逐层补。
    end = min(len(recs) - 1, start + max(len(jp_lines) - 1, 0))

    # 第一层：末句整行匹配（原来那套，保留）
    last_jp = _norm_text(jp_lines[-1] if jp_lines else '')
    last_zh = _norm_text(zh_lines[-1] if zh_lines else '')
    best = (0.0, end)
    limit = min(len(recs), start + max(len(jp_lines) * 2, len(jp_lines) + 12))
    for i in range(start, limit):
        sj = difflib.SequenceMatcher(None, last_jp, _norm_text(recs[i][1])).ratio() if last_jp else 0
        sz = difflib.SequenceMatcher(None, last_zh, _norm_text(recs[i][2])).ratio() if last_zh else 0
        sc = max(sj, sz)
        if sc > best[0]:
            best = (sc, i)
    if best[0] >= 0.62:
        end = max(end, best[1])

    # 尾部救援：源摘录常把连续两三句并成一行，整行相似度会被稀释。
    # 只在紧接着的 15 秒 / 6 行里找末句尾部小句与 note 补记的原话，
    # 避免像全行降阈值那样把下一段闲聊也吞进来。
    phrases = []
    for c in _clauses(jp_lines[-1] if jp_lines else '')[-2:]:
        n = _norm_text(c)
        if len(n) >= 5:
            phrases.append(n)
    phrases.extend(_note_phrases(note))
    for phrase in phrases:
        for i in range(end + 1, min(len(recs), end + 7)):
            if _gap(recs[i][0], recs[end][0], start) > 15:
                break
            if phrase in _norm_text(recs[i][1]) or phrase in _norm_text(recs[i][2]):
                end = i
                break

    return [{'t': r[0], 'jp': r[1], 'zh': r[2]} for r in recs[start:end + 1]]


def selected_lines(sel, recs):
    """编辑器勾选出来的显式选段，逐行引用逐字稿，不再做相似度圈段。

    sel 里是逐字稿的行号（records 数组下标，从 0 起）。行号会随重导出变化，
    所以同时带 t 做校验：时间戳对不上就跳过那一行，不让摘录串到别处。
    老条目没有 sel，仍走 topic_lines()，行为完全不变。
    """
    if not sel:
        return None
    out = []
    for item in sel:
        if isinstance(item, dict):
            idx, t = item.get('i'), item.get('t')
        else:
            idx, t = item, None
        if not isinstance(idx, int) or idx < 0 or idx >= len(recs):
            continue
        r = recs[idx]
        if t and r[0] != t:
            continue
        out.append({'t': r[0], 'jp': r[1], 'zh': r[2]})
    return out


def load_sessions(site_dir):
    d = os.path.join(site_dir, 'data', 'sessions')
    out = []
    for fn in sorted(os.listdir(d)) if os.path.isdir(d) else []:
        if not fn.endswith('.json'):
            continue
        with open(os.path.join(d, fn), encoding='utf-8') as f:
            s = json.load(f)
        s['_file'] = fn
        out.append(s)
    out.sort(key=lambda s: s['_file'])
    return out


def split_diary_body(lines, key):
    """小标题跟随下一段，正文下标和段落计数只按实际段落算。"""
    paragraphs, headings = [], {}
    for line in lines:
        if not line.strip() and len(paragraphs) in headings:
            raise ValueError(f'{key} 日记小标题后需紧跟正文')
        if line == '##' or line.startswith('## '):
            title = line[2:].strip()
            if not title or len(paragraphs) in headings or re.search(r'\[\d\d:\d\d:\d\d\]', title):
                raise ValueError(f'{key} 请检查日记小标题及分段。标题须有文字，引用请放在正文中。')
            headings[len(paragraphs)] = title
        else:
            paragraphs.append(line)
    if len(paragraphs) in headings:
        raise ValueError(f'{key} 最后一个日记小标题下缺少正文')
    return paragraphs, headings


def youtube_diary(source, key):
    """预告与感想由编辑按场次核对。构建只用已确认的推文，不读取本地 X 缓存。"""
    video_id = source.get('videoId')
    if not isinstance(video_id, str) or not re.fullmatch(r'[A-Za-z0-9_-]{11}', video_id):
        raise ValueError(f'{key} 请检查 YouTube 视频 ID')
    result = {'videoId': video_id}
    for phase in ('before', 'after'):
        if phase not in source:
            continue
        post = source[phase]
        pid = post.get('id')
        if (not isinstance(pid, str) or not re.fullmatch(r'[0-9]{18,19}', pid)
                or not all(isinstance(post.get(k), str) and post[k].strip() for k in ('jp', 'zh'))):
            raise ValueError(f'{key} 请检查 X {phase} 的原帖 ID、日文与中文译文')
        # 与 export_x.mjs 一致，从 Snowflake 取发布时间。跨日预告保留月日。
        stamp = datetime.fromtimestamp(((int(pid) >> 22) + 1288834974657) / 1000, BUILD_TZ)
        result[phase] = {
            'time': stamp.strftime('%H:%M' if stamp.date().isoformat() == key[:10] else '%m-%d %H:%M'),
            'url': f'https://x.com/hinomedayo/status/{pid}',
            'jp': post['jp'], 'zh': post['zh'],
        }
    if 'before' in source and 'after' in source and int(source['before']['id']) >= int(source['after']['id']):
        raise ValueError(f'{key} X 开播预告应早于下播感想')
    return result


def posts_diary(entry, dynamics):
    """未开播时，正文锚点指向当天发布的 B 站动态，日记以完整日期为键。"""
    day = datetime.strptime(entry['date'], '%Y-%m-%d')
    key = day.date().isoformat()
    if entry.get('session') or 'youtube' in entry:
        raise ValueError(f'{key} 纯动态日记不能绑定直播场次')
    paragraphs, headings = split_diary_body(entry['body'], key)
    refs = set(re.findall(r'\[(\d{2}:\d{2}:\d{2})\]', '\n'.join(paragraphs)))
    posts = []
    for post in dynamics:
        if post['date'] != key:
            continue
        time = datetime.fromtimestamp(post['ts'], BUILD_TZ).strftime('%H:%M:%S')
        if time in refs:
            if not post.get('url', '').startswith('https://'):
                raise ValueError(f'{key} {time} 缺少动态原帖链接')
            posts.append({**post, 'refTime': time})
    if not refs or len(posts) != len(refs) or {p['refTime'] for p in posts} != refs:
        raise ValueError(f'{key} 请核对日记引用，每个时间须对应一条当日动态')
    return {
        's': None, 'key': key, 'date': key[5:], 'dateLong': key.replace('-', '.'),
        'week': common.WEEK[day.weekday()], 'dyn': posts,
        'title': entry['title'], 'tagline': entry.get('tagline', ''),
        'summary': entry.get('summary', ''), 'body': paragraphs, 'headings': headings,
    }


def collect(site_dir):
    """site/data/ 下的场次、摘录、日记、动态合成页面用的数据结构。"""
    with open(os.path.join(site_dir, 'data', 'profile.json'), encoding='utf-8') as f:
        profile = json.load(f)
    sessions = load_sessions(site_dir)
    if not sessions:
        print('!! site/data/sessions 为空，先跑 tools/exporters/export.py', file=sys.stderr)
        raise SystemExit(1)

    with open(os.path.join(site_dir, 'data', 'quotes.json'), encoding='utf-8') as f:
        quotes_raw = json.load(f)

    # 直播日记：人工整理的每场摘要，按 date 挂到对应场次
    diary_raw = []
    diary_path = os.path.join(site_dir, 'data', 'diary.json')
    if os.path.exists(diary_path):
        with open(diary_path, encoding='utf-8') as f:
            diary_raw = json.load(f)

    # 主播动态：由 tools/exporters/export_dynamics.py 从 live-capture 的 dynamics 表导出
    dynamics_path = os.path.join(site_dir, 'data', 'dynamics.json')
    dynamics_out = []
    if os.path.exists(dynamics_path):
        with open(dynamics_path, encoding='utf-8') as f:
            dynamics_out = json.load(f)

    sess_out, recs_out = [], []
    for i, s in enumerate(sessions):
        key = os.path.basename(s['_file'])[:-5]
        sess_out.append({
            'id': i,
            # 场次文件名（2026-11-11_0904）：日记详情页用它做路由，比递增 id 稳
            'key': key,
            # 逐字稿分片的文件名（records/<key>.json）。前端看一场只取这一片，
            # 首屏的 data.js 里不再带任何逐字稿正文。
            'chunk': key,
            'date': s['date'], 'dateLong': s['dateLong'], 'week': s['week'],
            'start': s['start'], 'end': s['end'], 'dur': s['dur'], 'count': s['count'],
            'topics': s['topics'], 'ribbon': s['ribbon'], 'segs': s['segs'],
        })
        for t, jp, zh, tp in s['records']:
            recs_out.append({'s': i, 't': t, 'jp': jp, 'zh': zh, 'tp': tp})

    recs_by_s = {}
    for r in recs_out:
        recs_by_s.setdefault(r['s'], []).append([r['t'], r['jp'], r['zh'], r['tp']])

    skipped, q_out = [], []
    for q in quotes_raw:
        # 整场卡已随源文件入库：保留它的 id / refs / lines / whole，不再重编号重选行
        if q.get('whole'):
            q_out.append(q)
            continue
        want_session = (q.get('session') or '').strip()
        if want_session:
            hit = next((s for s in sess_out if s['key'] == want_session), None)
        else:
            cands = [s for s in sess_out if s['date'] == q['date']]
            hit = next((s for s in cands if inside(q['t'], s['start'], s['end'])), None)
        if not hit:
            skipped.append('%s %s' % (q['date'], q['t']))
            continue
        recs = recs_by_s.get(hit['id'], [])
        # 引用统一走 refs（可多条混排）；老条目仍是单条 sc / dm，一并透传
        refs = q.get('refs') if isinstance(q.get('refs'), list) else []
        sc = q.get('sc')
        dm = q.get('dm')
        jp, zh = q.get('jp', ''), q.get('zh', '')
        if not refs and not sc and not dm and jp and zh:
            sc, jp, zh = split_sc(jp, zh)
        # 编辑器勾选过的条目用 sel 精确取行；老条目没有 sel，仍按首末句圈段。
        # 正文与逐字稿共用一份数据，jp/zh 由 lines 拼出。
        sel = q.get('sel')
        lines = selected_lines(sel, recs)
        if sel and len(lines) != len(sel):
            raise ValueError(
                f"摘录 {hit['key']} {q['t']} 只有 {len(lines)}/{len(sel)} 行与逐字稿匹配，"
                "请核对 quotes.json 的 sel 行号和时间戳。")
        if not sel:
            lines = topic_lines(jp, zh, recs, q['t'], q.get('note', ''), hit['start'])
        tags = q.get('tags') or ([q['tag']] if q.get('tag') else [])
        tags = [str(t).strip() for t in tags if str(t).strip()]
        if not tags:
            tags = ['摘录']
        entry = {
            'id': 'q%d' % (len(q_out) + 1),
            's': hit['id'], 'date': hit['date'], 'week': hit['week'],
            't': q['t'], 'tag': tags[0], 'tags': tags,
            'title': (q.get('title') or '').strip() or quote_title(lines, tags[0]),
            'jp': '\n'.join(l['jp'] for l in lines),
            'zh': '\n'.join(l['zh'] for l in lines),
            'lines': lines, 'note': q.get('note', ''),
        }
        if want_session:
            entry['session'] = want_session
        if q.get('sel'):
            entry['sel'] = q['sel']
        if refs:
            entry['refs'] = refs
        if sc:
            entry['sc'] = sc
        if dm:
            entry['dm'] = dm
        q_out.append(entry)

    # 日记也按 date 找场次；文件顺序即展示顺序（最新的写在最前）
    # 同一天有两场（比如凌晨场 + 白天场）时，光看 date 会全部绑到当天第一场，
    # 所以日记里可以写 "session": "2026-11-11_0904" 显式指定场次文件。
    by_file = {s['_file']: i for i, s in enumerate(sessions)}
    skipped_diary, diary_out = [], []
    reserved_posts = set()
    for d in diary_raw:
        if d.get('postsOnly'):
            daily = posts_diary(d, dynamics_out)
            if any(other['key'] == daily['key'] for other in diary_out):
                raise ValueError(f"{daily['key']} 纯动态日记重复")
            reserved_posts.update(post['id'] for post in daily['dyn'])
            diary_out.append(daily)
            continue
        want = (d.get('session') or '').strip()
        wid = by_file.get(want + '.json') if want else None
        if 'youtube' in d and wid is None:
            raise ValueError(f'{want} YouTube 日记必须指定有效的 session')
        if wid is not None:
            hit = sess_out[wid]
        else:
            hit = next((s for s in sess_out if s['date'] == d['date']), None)
        if not hit:
            skipped_diary.append(d['date'] + (' / ' + want if want else ''))
            continue
        paragraphs, headings = split_diary_body(d['body'], hit['key'])
        glossary = d.get('glossary') or []
        if hit['key'] >= '2026-12-26':
            if want != hit['key']:
                raise ValueError(f"日记场次不匹配: {want} / {hit['key']}")
            times = {row[0] for row in sessions[wid]['records']}
            body = '\n'.join(paragraphs)
            for t in re.findall(r'\[([0-9:]+)\]', body):
                if ':' in t and t not in times:
                    raise ValueError(f'{want} 逐字稿不存在时间戳 [{t}]')
            seen = set()
            for note in glossary:
                term = note['term']
                if (not term.strip() or term not in body or term in seen
                        or not note['text'].strip() or not note['source'].strip()
                        or not re.fullmatch(r'https://[^/\s]+(?:/\S*)?', note['url'])):
                    raise ValueError(f'{want} 请检查科普词条及来源: {term}')
                seen.add(term)
        diary_out.append({
            'glossary': glossary,
            'youtube': youtube_diary(d['youtube'], want) if 'youtube' in d else None,
            's': hit['id'], 'key': hit['key'],
            'date': hit['date'], 'dateLong': hit['dateLong'],
            'week': hit['week'], 'start': hit['start'], 'end': hit['end'],
            'dur': hit['dur'], 'count': hit['count'],
            'title': d['title'], 'tagline': d.get('tagline', ''),
            # 列表页只显示 summary（一两句），全文放在详情页
            'summary': d.get('summary', ''),
            'body': paragraphs,
            'headings': headings,
            # 正文里出现的观众 uname，仅用于前端 .dname 轻排版；
            # scNames / dmNames 决定 SC 与弹幕发送者各自用哪套样式
            'names': d.get('names') or [],
            'scNames': d.get('scNames') or [],
            'dmNames': d.get('dmNames') or [],
        })

    # B 站动态只分配给当天的 B 站日记。11-05、11-22 这种一天里有两条动态的，
    # 按时间就近归到那一天的某一场（例如 16:32 那条归 16:33 那场，00:07 归 00:11 那场）。
    # 没有日记的日期（或没有动态的日记）两边都不勉强凑。
    def _mins(t):
        h, m = str(t).split(':')[:2]
        return int(h) * 60 + int(m)

    by_date = {}
    for d in diary_out:
        if d['s'] is not None and not d['youtube']:
            by_date.setdefault(d['key'][:10], []).append(d)
    for group in by_date.values():
        group.sort(key=lambda x: _mins(x['start']))
    for dyn in dynamics_out:
        if dyn['id'] in reserved_posts:
            continue
        cands = by_date.get(dyn.get('date'))
        if not cands:
            continue
        target = cands[0] if len(cands) == 1 else min(
            cands, key=lambda d: abs(_mins(d['start']) - _mins(dyn.get('time') or '00:00')))
        target.setdefault('dyn', []).append(dyn)
    for d in diary_out:
        if d.get('dyn'):
            d['dyn'].sort(key=lambda x: x.get('ts') or 0)

    return profile, sess_out, recs_out, q_out, diary_out, dynamics_out, skipped, skipped_diary



def write_chunks(public_dir, sess_out, recs_out):
    """逐字稿按场次拆成 records/<key>.json，返回 (总字节数, 内容指纹)。

    档案页看一场只取一片；全站搜索才按需把全部片拉下来。这样
    data.js 不再随场次一起膨胀，新增一场也只多一个新文件，历史分片的内容
    没变就不必重下。

    片内每条写成 [t, jp, zh, tp] 而非对象：s 字段在单场文件里是恒定的，
    键名也是每行重复一遍，去掉这些后比 data.js 里原来的写法小四分之一左右。

    每场单独计算缓存指纹，另留全库指纹供构建日志使用。
    """
    rec_dir = os.path.join(public_dir, 'records')
    os.makedirs(rec_dir, exist_ok=True)
    expected = {s['chunk'] + '.json' for s in sess_out}
    for name in os.listdir(rec_dir):
        if name.endswith('.json') and name not in expected:
            os.remove(os.path.join(rec_dir, name))

    by_sess = {}
    for r in recs_out:
        by_sess.setdefault(r['s'], []).append([r['t'], r['jp'], r['zh'], r['tp']])

    h, total = hashlib.sha256(), 0
    for s in sess_out:
        txt = json.dumps(by_sess.get(s['id'], []), ensure_ascii=False, separators=(',', ':'))
        blob = txt.encode('utf-8')
        s['recVer'] = hashlib.sha256(blob).hexdigest()[:12]
        path = os.path.join(rec_dir, s['chunk'] + '.json')
        if os.path.isfile(path):
            with open(path, 'rb') as f:
                unchanged = f.read() == blob
        else:
            unchanged = False
        if not unchanged:
            with open(path, 'wb') as f:
                f.write(blob)
        h.update(blob)
        total += len(blob)
    return total, h.hexdigest()[:10]


def write_search(public_dir, recs, sessions):
    """按单字和相邻双字建倒排表。每个词只记录候选场次，精确匹配仍查原文。"""
    buckets = [{} for _ in range(128)]
    directory = os.path.join(public_dir, 'search')
    os.makedirs(directory, exist_ok=True)
    # 样式、日记、摘录变更无需重新分词。缓存不进入 public，丢失或损坏可重建。
    cache = os.path.join(os.path.dirname(public_dir), 'search-cache.json')
    inputs = [1, [s['recVer'] for s in sessions]]
    try:
        with open(cache, encoding='utf-8') as f:
            cached = json.load(f)
        versions = cached['versions']
        if cached['inputs'] == inputs and isinstance(versions, list) and len(versions) == len(buckets):
            for i, version in enumerate(versions):
                with open(os.path.join(directory, f'{i}.json'), 'rb') as f:
                    if hashlib.sha256(f.read()).hexdigest()[:12] != version:
                        break
            else:
                return versions
    except (OSError, ValueError, KeyError, TypeError):
        pass
    by_session = {}
    for row in recs:
        terms = by_session.setdefault(row['s'], set())
        for field in ('jp', 'zh'):
            text = (row[field] or '').lower()
            terms.update(text)
            terms.update(map(''.join, zip(text, text[1:])))
    for sid, terms in by_session.items():
        for term in terms:
            bucket = (ord(term[0]) * 31 + (ord(term[1]) if len(term) > 1 else 0)) % len(buckets)
            buckets[bucket].setdefault(term, []).append(sid)
    versions = []
    for i, bucket in enumerate(buckets):
        txt = _write_json(os.path.join(directory, f'{i}.json'), dict(sorted(bucket.items())))
        versions.append(hashlib.sha256(txt.encode('utf-8')).hexdigest()[:12])
    _write_json(cache, {'inputs': inputs, 'versions': versions})
    return versions


def _write_json(path, obj):
    txt = json.dumps(obj, ensure_ascii=False, separators=(',', ':'))
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(txt)
    return txt


def write_side(public_dir, q_out, diary_out):
    """摘录与日记正文也从 data.js 拆出来，返回 (摘录指纹, 日记正文指纹)。

    首页只需场次和日记索引。摘录、日记详情和搜索再按需取正文：

      quotes.json          全部摘录
      diary/<key>.json     单篇日记的正文与具名观众

    指纹只覆盖各自的文件内容：新增一场时历史文件不变，URL 也就不变。
    """
    # 正文只在 lines 里存一份：外层 jp/zh 由前端从 lines 拼出，避免同段文字存两遍
    q_side = []
    for q in q_out:
        item = dict(q)
        item.pop('jp', None)
        item.pop('zh', None)
        q_side.append(item)
    q_txt = _write_json(os.path.join(public_dir, 'quotes.json'), q_side)
    q_ver = hashlib.sha256(q_txt.encode('utf-8')).hexdigest()[:10]

    d_dir = os.path.join(public_dir, 'diary')
    if os.path.isdir(d_dir):
        shutil.rmtree(d_dir)   # 日记可能被删掉，旧正文不能留在产物里
    os.makedirs(d_dir, exist_ok=True)

    h = hashlib.sha256()
    for d in diary_out:
        txt = _write_json(os.path.join(d_dir, d['key'] + '.json'),
                          {**({'glossary': d['glossary']} if d.get('glossary') else {}),
                           **({'youtube': d['youtube']} if d.get('youtube') else {}),
                           **({'headings': d['headings']} if d['headings'] else {}),
                           'body': d['body'], 'names': d.get('names') or [],
                           'scNames': d.get('scNames') or [], 'dmNames': d.get('dmNames') or []})
        h.update(txt.encode('utf-8'))
    return q_ver, h.hexdigest()[:10]


def data_js(data):
    return 'window.DATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'


def content_version(data, site_dir):
    """版本号覆盖 data / app / style 三者：任一改动都会让浏览器重新取。"""
    # 构建时刻不计入哈希——它每次都不同，算进去会让版本号随每次构建变化，
    # 而版本号要表达的是「内容变没变」。
    hash_data = dict(data)
    hash_data['meta'] = dict(data['meta'])
    hash_data['meta']['built'] = ''
    # 字幕轨的「更新于」也是构建时刻，同样不计入版本
    if hash_data['meta'].get('subs'):
        hash_data['meta']['subs'] = dict(hash_data['meta']['subs'])
        hash_data['meta']['subs']['updated'] = ''
    hash_js = data_js(hash_data)
    h = hashlib.sha256(hash_js.encode('utf-8'))
    # sw.js 也计入指纹：它虽由 copy_static 原样带过去、不参与打包，但内容一改
    # 就必须换地址。否则 GitHub Pages 对 sw.js 的 max-age=600 会让浏览器一直
    # 拿到旧 SW（Cloudflare 有 must-revalidate 才没这问题），新版本永远装不上。
    # 所有页面和功能模块都可能被打入固定文件名 app.js。
    # 路径统一为正斜杠再排序，本地和 CI 的遍历顺序不影响缓存指纹。
    sources = []
    for directory, _, names in os.walk(os.path.join(site_dir, 'assets')):
        for name in names:
            if name.endswith(('.js', '.mjs', '.css', '.html', '.json')):
                rel = os.path.relpath(os.path.join(directory, name), site_dir)
                sources.append(rel.replace(os.sep, '/'))
    # 设定集作为独立页面的 JSON 模块按需加载，不在 data.js 中。
    for rel in [*sorted(sources), 'data/hinome-book.json', 'sw.js', '../package-lock.json']:
        h.update(rel.encode('utf-8') + b'\0')
        # 按 LF 归一化后再算：工作区若是 CRLF，本地与 CI 算出的版本号会不一致
        with open(os.path.join(site_dir, rel), encoding='utf-8') as f:
            h.update(f.read().replace('\r\n', '\n').encode('utf-8'))
    return h.hexdigest()[:10]


def copy_static(site_dir, public_dir):
    """brand/ 与 audio/ 原样复制：app.js / index.html 运行时直接拼这两个路径，
    不能只靠打包器。sw.js / manifest.webmanifest 也没有被 index.html 引用
    （动态注册），同样要手动带过去。_headers 是 Cloudflare Pages 的缓存与 MIME
    规则，必须落在产物根目录才会生效。"""
    # 清理旧构建留下的年度报告，保留 site/annual 源数据。
    stale_annual = os.path.join(public_dir, 'annual')
    if os.path.isdir(stale_annual) and not os.path.islink(stale_annual):
        shutil.rmtree(stale_annual)
    for folder in ('brand', 'audio'):
        src = os.path.join(site_dir, folder)
        dst = os.path.join(public_dir, folder)
        # 先清空目标：换格式/换歌后旧文件不能留在产物里
        if os.path.isdir(dst):
            shutil.rmtree(dst)
        if os.path.isdir(src):
            os.makedirs(public_dir, exist_ok=True)
            shutil.copytree(src, dst)
    for name in ('sw.js', 'manifest.webmanifest', '_headers'):
        src = os.path.join(site_dir, name)
        if os.path.isfile(src):
            shutil.copy2(src, os.path.join(public_dir, name))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--config')
    ap.add_argument('--out', default=os.path.join(ROOT, '.build'))
    args = ap.parse_args()

    os.chdir(ROOT)
    cfg = common.load_config(args.config)
    site_dir = cfg['site']['dir']

    out_dir = os.path.abspath(args.out)
    public_dir = os.path.join(out_dir, 'public')
    os.makedirs(os.path.join(public_dir, 'assets'), exist_ok=True)

    profile, sess_out, recs_out, q_out, diary_out, dynamics_out, skipped, skipped_diary = collect(site_dir)

    # 字幕轨统计：字幕文件随站点发布，data.js 里留一份概况供外部工具展示。
    subs_meta = {}
    try:
        with open(os.path.join(site_dir, 'data', 'subs', 'index.json'), encoding='utf-8') as f:
            si = json.load(f)
        subs_meta = {
            'sessions': si.get('count', 0),
            'blocks': si.get('blocks', 0),
            'updated': si.get('updated', ''),
            'latest': (si['sessions'][-1]['key'] if si.get('sessions') else ''),
        }
    except Exception as exc:
        print('!! 读不到字幕索引（%s），data.js 不带字幕概况' % exc, file=sys.stderr)

    # 逐字稿先落成按场次的分片，指纹要写进 meta，所以得赶在拼 data 之前
    chunk_bytes, rec_ver = write_chunks(public_dir, sess_out, recs_out)
    search_versions = write_search(public_dir, recs_out, sess_out)

    # 摘录与日记正文同样按需取
    quotes_ver, diary_ver = write_side(public_dir, q_out, diary_out)

    # capture 场次统计快照（export_stats.py 产出）：趋势页按需取，不进 data.js。
    # 文件缺失时留空指纹，趋势页给出「还没有统计」的提示，不影响其他页面。
    stats_ver, stats_updated = '', ''
    stats_overview = {}
    stats_src = os.path.join(site_dir, 'data', 'stats.json')
    ranges_path = os.path.join(public_dir, 'stats-ranges.json')
    if os.path.isfile(ranges_path):
        os.remove(ranges_path)
    if os.path.isfile(stats_src):
        with open(stats_src, encoding='utf-8') as f:
            stats_txt = f.read()
        stats_data = json.loads(stats_txt)
        fans = (stats_data.get('extra') or {}).get('fans')
        if fans and 'sessionRanges' in fans:
            ranges = fans.pop('sessionRanges')
            # 图表按场次选区间，旧的按日聚合表不参与展示。
            fans.pop('ranges', None)
            detail = _write_json(ranges_path, ranges)
            fans['rangesVer'] = hashlib.sha256(detail.encode('utf-8')).hexdigest()[:12]
        stats_txt = _write_json(os.path.join(public_dir, 'stats.json'), stats_data)
        stats_ver = hashlib.sha256(stats_txt.encode('utf-8')).hexdigest()[:12]
        try:
            stats_updated = stats_data.get('updated', '')
            # 首页「数据概览」：不用累计量——累计值只随采集天数涨，说明不了内容。
            # 四项指标取最新采集日，环比对照前一采集日。
            days = (stats_data.get('extra') or {}).get('days') or []
            if len(days) >= 2:
                last, prev = days[-1], days[-2]
                n = len(days)
                def density(x):
                    m = x.get('minutes', 0)
                    return (x.get('dm', 0) or 0) / m if m else 0
                def pct(cur, before):
                    if not before:
                        return {'t': '0.0%', 'd': 0}
                    r = round((cur - before) / before * 100, 1)
                    if r == 0:
                        return {'t': '0.0%', 'd': 0}
                    return {'t': ('+' if r > 0 else '−') + str(abs(r)) + '%',
                            'd': 1 if r > 0 else -1}
                stats_overview = {
                    'lastAud': last.get('audience', 0),
                    'lastMin': round(last.get('minutes', 0), 1),
                    'lastDm': last.get('dm', 0),
                    'dmDensity': round(density(last), 1),
                    'lastReturning': (last.get('fans') or {}).get('returning', 0) or 0,
                    'pctAud': pct(last.get('audience', 0), prev.get('audience', 0)),
                    'pctMin': pct(last.get('minutes', 0), prev.get('minutes', 0)),
                    'pctDensity': pct(density(last), density(prev)),
                    'pctReturning': pct(
                        ((last.get('fans') or {}).get('returning', 0) or 0),
                        ((prev.get('fans') or {}).get('returning', 0) or 0)),
                    'lastDate': last.get('key', ''),
                    'prevDate': prev.get('key', ''),
                    'days': n,
                }
        except (ValueError, TypeError):
            pass
    else:
        stale_stats = os.path.join(public_dir, 'stats.json')
        if os.path.exists(stale_stats):
            os.remove(stale_stats)

    # 旧版本发布过 dm_audit.json（高频账号排查快照），构建暂存目录残留会被 Vite 拷进产物。
    stale_audit = os.path.join(public_dir, 'dm_audit.json')
    if os.path.exists(stale_audit):
        os.remove(stale_audit)

    # 旧版本单独发布过 rhythm.json，构建暂存目录里残留会被 Vite 一起拷进产物
    stale_rhythm = os.path.join(public_dir, 'rhythm.json')
    if os.path.exists(stale_rhythm):
        os.remove(stale_rhythm)

    # 场次 / 日记条目上的摘录条数在构建期算好：列表、日历和详情页头部都要显示它，
    # 不能为了一个数字把 quotes.json 拉下来。
    q_by_s = {}
    for q in q_out:
        q_by_s[q['s']] = q_by_s.get(q['s'], 0) + 1
    for s in sess_out:
        s['qn'] = q_by_s.get(s['id'], 0)

    # data.js 里的日记只留索引（标题 / 摘要 / 动态），正文另外成文件
    diary_index = []
    for d in diary_out:
        item = {k: v for k, v in d.items() if k not in ('body', 'names', 'glossary', 'headings', 'youtube')}
        item['n'] = len(d['body'])
        item['qn'] = q_by_s.get(d['s'], 0)
        diary_index.append(item)

    data = {
        'meta': {
            'streamer': profile['streamer'],
            'shortName': profile.get('shortName', profile['streamer']),
            'title': profile['title'],
            'total': len(recs_out),
            'records': len(recs_out),
            'sessionCount': len(sess_out),
            'firstDate': sess_out[0]['dateLong'],
            'lastDate': sess_out[-1]['dateLong'],
            # 最后一场的结束时间：数据截止到哪儿，仍然只由数据决定
            'generated': sess_out[-1]['dateLong'] + ' ' + sess_out[-1]['end'],
            # 这次构建的时刻：由构建环境写入，同样的数据每次构建都会不同
            'built': build_stamp(),
            'quoteCount': len(q_out),
            'diaryCount': len(diary_out),
            'dynamicCount': len(dynamics_out),
            'searchVersions': search_versions,
            'recVer': rec_ver,
            # 摘录与日记正文各自的内容指纹：分开取文件，也就能分开失效
            'quotesVer': quotes_ver,
            'diaryVer': diary_ver,
            # capture 场次统计快照：趋势页按需 fetch stats.json
            'statsVer': stats_ver,
            'statsUpdated': stats_updated,
            # 首页数据概览卡片：构建期从同一份 stats 里挑好，页面不必再取大文件
            'statsOverview': stats_overview,
            # 字幕轨概况（场次数 / 块数 / 更新时间 / 最新场次）
            'subs': subs_meta,
        },
        'topics': [[common.TOPIC_NAMES[i], common.TOPIC_COLORS[i]] for i in range(len(common.TOPIC_NAMES))],
        'sessions': sess_out,
        # 日记索引：列表只读这里，正文在 diary/<key>.json
        'diary': diary_index,
        # 动态不再单独成页，已经挂在各自那篇日记的 dyn 字段里（meta.dynamicCount 仍给总数）
    }

    js = data_js(data)
    with open(os.path.join(public_dir, 'assets', 'data.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(js)
    ver = content_version(data, site_dir)

    copy_static(site_dir, public_dir)
    try:
        n_subs, n_blocks, sub_bytes = export_subs.emit_from_db(
            cfg, public_dir, site_dir, data['meta']['built'])
    except Exception as exc:  # 字幕挂了也不该拦着站点发布
        print('!! 字幕轨导出失败（%s），本站点照常发布' % exc, file=sys.stderr)
        n_subs, n_blocks, sub_bytes = 0, 0, 0

    manifest = {
        'version': ver,
        'profile': {
            'title': profile['title'],
            'desc': profile.get('desc', ''),
            'streamer': profile['streamer'],
        },
        'built': data['meta']['built'],
    }
    with open(os.path.join(out_dir, 'manifest.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
        f.write('\n')

    print('data: %d 场 / %d 条 / %d 段摘录 / %d 篇日记 · data.js %d KB · v=%s'
          % (len(sess_out), len(recs_out), len(q_out), len(diary_out),
             len(js.encode('utf-8')) // 1024, ver))
    print('records: %d 片 / 共 %d KB · 指纹 %s' % (len(sess_out), chunk_bytes // 1024, rec_ver))
    print('quotes: %d KB · 指纹 %s · diary 正文 %d 篇 / %d KB · 指纹 %s'
          % (os.path.getsize(os.path.join(public_dir, 'quotes.json')) // 1024, quotes_ver,
             len(diary_out),
             sum(os.path.getsize(os.path.join(public_dir, 'diary', f))
                 for f in os.listdir(os.path.join(public_dir, 'diary'))) // 1024,
             diary_ver))
    print('subs: %d 场字幕 / %d 块 / %d KB' % (n_subs, n_blocks, sub_bytes // 1024))
    n_whole = sum(1 for q in q_out if q.get('whole'))
    if n_whole:
        print('整场摘录（标签「呼吸」）: %d 张，已在源 quotes.json 中' % n_whole)
    if skipped:
        print('!! 找不到对应场次的摘录:', ', '.join(skipped))
    if skipped_diary:
        print('!! 找不到对应场次的日记:', ', '.join(skipped_diary))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
