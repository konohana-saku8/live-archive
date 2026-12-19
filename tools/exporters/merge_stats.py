# -*- coding: utf-8 -*-
"""把 hinome-events 的历史场次融合进 stats.json，重算所有派生指标。

数据源：
- 我们自己的场次：site/data/stats.json 的 sessions（计数/元信息）+ --uid-dump 导出的四类 uid 集合
- hinome-events：<dir>/sessions/YYYY-MM-DD.json 的 danmakus（type/price/uId/count）

融合规则（用户 2026-12-16 指定）：
- 10-01 至今的场次全部可用；同一天两边都有时优先用我们自己的数据
- 按开播时刻连续编号，冷启动基准前移到最早一场（10-03）
- 金额单位：hinome 的 price 已是元、礼物数量在 count；我们自己的库 price 是金瓜子/厘（/1000=元）

派生算法与 export_stats.py 的 REMOTE 完全一致，保证两套数据的指标同口径。

  python tools/exporters/merge_stats.py --hinome D:/HibaneHinome/hinome-events \
      --uid-dump .state/_uid_dump.json [--out site/data/stats.json]
"""
import argparse
import datetime
import json
import os
import sys
from collections import Counter, defaultdict
from datetime import date, timedelta

_TOOLS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for _p in (os.path.dirname(os.path.abspath(__file__)), os.path.join(_TOOLS, 'fixes'),
           os.path.join(_TOOLS, 'exporters'), _TOOLS):
    sys.path.insert(0, _p)
import common

BEIJING = datetime.timezone(datetime.timedelta(hours=8))
TYPES = {0: 'dm', 1: 'gift', 2: 'guard', 3: 'sc'}


def load_hinome_sessions(hinome_dir, min_date='2026-10-01', max_date='2026-12-16'):
    """读 hinome-events 的场次，转换成与 stats.json sessions 同结构的记录 + uid 集合。"""
    session_dir = os.path.join(hinome_dir, 'sessions')
    out = []
    for name in sorted(os.listdir(session_dir)):
        if not name.endswith('.json'):
            continue
        day = name[:10]
        if not (min_date <= day <= max_date):
            continue
        with open(os.path.join(session_dir, name), encoding='utf-8') as f:
            raw = json.load(f)
        live = raw.get('live') or {}
        start_ms = int(live.get('startDate') or 0)
        stop_ms = int(live.get('stopDate') or 0)
        if not start_ms or not stop_ms:
            continue
        first = datetime.datetime.fromtimestamp(start_ms / 1000, BEIJING)
        last = datetime.datetime.fromtimestamp((stop_ms - 1) / 1000, BEIJING)
        rec = {
            '_scband': [], '_giftband': [],
            'key': first.strftime('%Y-%m-%d_') + str(start_ms),
            'date': first.strftime('%m-%d'),
            'dateLong': first.strftime('%Y.%m.%d'),
            'endDate': last.date().isoformat(),
            'start': first.strftime('%H:%M'),
            'end': last.strftime('%H:%M'),
            'dur': (stop_ms - start_ms) / 60000,
            'dm': 0, 'emoji': 0, 'dmGuard': 0,
            'sc': 0, 'scAmt': 0, 'scMax': 0,
            'gift': 0, 'giftNum': 0, 'giftAmt': 0.0, 'guardAmt': 0.0,
            'events': {}, 'peak': None,
            'audience': 0,
            '_uid': {'dm': set(), 'sc': set(), 'gift': set(), 'guard': set()},
            '_dmcount': {},
            '_source': 'hinome',
        }
        for x in raw.get('danmakus') or []:
            kind = TYPES.get(x.get('type'))
            if not kind:
                continue
            uid = x.get('uId') or 0
            price = float(x.get('price') or 0)
            if kind == 'dm':
                rec['dm'] += 1
                if uid > 0:
                    rec['_uid']['dm'].add(uid)
                    rec['_dmcount'][uid] = rec['_dmcount'].get(uid, 0) + 1
            elif kind == 'sc':
                rec['sc'] += 1
                rec['scAmt'] += price
                rec['scMax'] = max(rec['scMax'], price)
                band = int(price) if int(price) in (2, 30, 50, 100, 500, 1000, 2000) else (
                    5000 if price >= 5000 else 0)
                rec['_scband'].append(band)
                if uid > 0:
                    rec['_uid']['sc'].add(uid)
            elif kind == 'gift':
                n = int(x.get('count') or 1)
                rec['gift'] += 1
                rec['giftNum'] += n
                rec['giftAmt'] += price * n
                # 我们自己的 giftBand key 是金瓜子单价；hinome 的 price 是元，×1000 对齐
                unit = int(round(price * 1000))
                band = unit if unit in (100, 200, 500, 1000, 5000, 10000, 50000) else (
                    100000 if unit >= 100000 else 0)
                rec['_giftband'].extend([band] * n)
                if uid > 0:
                    rec['_uid']['gift'].add(uid)
            elif kind == 'guard':
                rec['guardAmt'] += price
                rec['events']['guard'] = rec['events'].get('guard', 0) + 1
                if uid > 0:
                    rec['_uid']['guard'].add(uid)
        out.append(rec)
    return out


def main():
    cfg = common.load_config()
    ap = argparse.ArgumentParser()
    ap.add_argument('--hinome', required=True, help='hinome-events 目录')
    ap.add_argument('--uid-dump', required=True, help='export_stats.py --uid-dump 导出的文件')
    ap.add_argument('--out', default=os.path.join(cfg['site']['dir'], 'data', 'stats.json'))
    ap.add_argument('--base', default=None, help='原始 stats.json；默认与 --out 相同')
    args = ap.parse_args()

    base_path = args.base or os.path.join(cfg['site']['dir'], 'data', 'stats.json')
    with open(base_path, encoding='utf-8') as f:
        stats = json.load(f)
    with open(args.uid_dump, encoding='utf-8') as f:
        uid_rows = json.load(f)
    uid_by_key = {row['key']: row['uid'] for row in uid_rows}

    # 我们自己的场次：按 key 找回 uid 集合
    ours = []
    for row in stats['sessions']:
        rec = dict(row)
        rec['_uid'] = {k: set(uid_by_key.get(rec['key'], {}).get(k, []))
                       for k in ('dm', 'sc', 'gift', 'guard')}
        rec['_dmcount'] = {}
        rec['_source'] = 'ours'
        ours.append(rec)

    extra_sessions = load_hinome_sessions(args.hinome)
    # 同一天优先我们自己的
    our_days = {r['date'] for r in ours}
    added = [r for r in extra_sessions if r['date'] not in our_days]

    # 合并并按开播时刻排序
    all_rows = ours + added
    all_rows.sort(key=lambda r: r['key'])
    for i, r in enumerate(all_rows):
        r['_idx'] = i
    print('融合：我们 %d 场 + hinome 补 %d 场 = %d 场' % (len(ours), len(added), len(all_rows)))

    # ---- 以下派生算法与 export_stats.py 的 REMOTE 完全一致 ----
    # 全量 uid 集合（韦恩图用）
    uid = {k: set() for k in ('dm', 'sc', 'gift', 'guard')}
    for r in all_rows:
        for k in uid:
            uid[k].update(r['_uid'][k])

    # 档位计数：我们自己的场次沿用现有聚合，hinome 场次按 price 归档。
    sc_band = Counter({int(k): v for k, v in stats['extra'].get('scBand', [])})
    gift_band = Counter({int(k): v for k, v in stats['extra'].get('giftBand', [])})
    for r in all_rows:
        if r['_source'] != 'hinome':
            continue
        for x in r.get('_scband', []):
            sc_band[x] += 1
        for x in r.get('_giftband', []):
            gift_band[x] += 1

    # 按北京时间开播日归位
    session_day = {}
    day_sets = defaultdict(set)
    for i, r in enumerate(all_rows):
        day = date.fromisoformat(r['key'][:10])
        session_day[i] = day
        groups = r['_uid']
        day_sets[day].update(groups['dm'] | groups['gift'] | groups['guard'] | groups['sc'])

    # 每个日区间单独并集
    day_counts = defaultdict(Counter)
    day_masks = defaultdict(dict)
    for i, r in enumerate(all_rows):
        day = session_day[i]
        groups = r['_uid']
        day_counts[day].update(groups['dm'] | groups['gift'] | groups['guard'] | groups['sc'])
        masks = day_masks[day]
        for bit, key in enumerate(('guard', 'sc', 'gift', 'dm')):
            for person in groups[key]:
                masks[person] = masks.get(person, 0) | (1 << bit)

    first_day, last_day = min(day_sets), max(day_sets)
    full_span = []
    cursor = first_day
    while cursor <= last_day:
        full_span.append(cursor)
        cursor += timedelta(days=1)

    ranges = {}
    for si, start in enumerate(full_span):
        counts, masks = Counter(), {}
        for end in full_span[si:]:
            counts.update(day_counts.get(end, ()))
            for person, mask in day_masks.get(end, {}).items():
                masks[person] = masks.get(person, 0) | mask
            exclusive = Counter(masks.values())
            ranges[start.isoformat() + '/' + end.isoformat()] = {
                'frequency': sorted(Counter(counts.values()).items()),
                'exclusive': [exclusive[mask] for mask in range(16)],
            }

    # 按场区间：韦恩图与参与场次分布的时间轴
    session_ranges = {}
    for si in range(len(all_rows)):
        counts, masks = Counter(), {}
        for sj in range(si, len(all_rows)):
            groups = all_rows[sj]['_uid']
            counts.update(groups['dm'] | groups['gift'] | groups['guard'] | groups['sc'])
            for bit, key in enumerate(('guard', 'sc', 'gift', 'dm')):
                for person in groups[key]:
                    masks[person] = masks.get(person, 0) | (1 << bit)
            exclusive = Counter(masks.values())
            session_ranges[str(si) + '/' + str(sj)] = {
                'frequency': sorted(Counter(counts.values()).items()),
                'exclusive': [exclusive[mask] for mask in range(16)],
            }

    # 人群重合：逐场与前一场比
    prev = None
    session_repeat, session_speakers = {}, {}
    for i, r in enumerate(all_rows):
        u = r['_uid']
        r['audience'] = len(u['dm'] | u['sc'] | u['gift'])
        ov = {}
        for name in ('sc', 'gift', 'guard', 'dm'):
            cur = u[name]
            if prev is None:
                ov[name] = {'n': len(cur), 'prev': 0, 'repeat': 0, 'new': len(cur),
                            'repeatRate': None, 'newRate': None, 'jaccard': None}
            else:
                before = prev[name]
                repeat = len(cur & before)
                union = len(cur | before)
                fresh = len(cur - before)
                ov[name] = {
                    'n': len(cur), 'prev': len(before), 'repeat': repeat, 'new': fresh,
                    'repeatRate': round(repeat / len(cur), 4) if cur else None,
                    'newRate': round(fresh / len(cur), 4) if cur else None,
                    'jaccard': round(repeat / union, 4) if union else None,
                }
        r['overlap'] = ov
        session_repeat[i] = ov['dm']['repeat']
        session_speakers[i] = ov['dm']['n']
        prev = u

    # 按场互动观众集合
    session_history = set()
    session_fans = []
    prev_active = set()
    prev_measured = False
    for r in all_rows:
        u = r['_uid']
        active = u['dm'] | u['sc'] | u['gift'] | u['guard']
        measured = bool(r['dm'] or r['sc'] or r['gift'] or r['events'] or r['peak'] is not None)
        session_fans.append({
            'active': len(active),
            'first': len(active - session_history),
            'returning': len(active & session_history),
            'retained': len(active & prev_active),
            'previous': len(prev_active) if measured and prev_measured else None,
        })
        session_history.update(active)
        prev_active = active
        prev_measured = measured

    # 逐日聚合
    def blank_day(day):
        return {'key': day.isoformat(), 'label': day.strftime('%m-%d'), 'count': 0,
                'covered': 0, 'minutes': 0, 'dm': 0, 'audience': 0, 'repeat': 0,
                'speakers': 0, 'scCount': 0, 'giftCount': 0, 'guardCount': 0,
                'scAmt': 0, 'giftAmt': 0, 'guardAmt': 0, 'peak': None}

    day_rows = {}
    for i, r in enumerate(all_rows):
        day = session_day[i]
        rec = day_rows.setdefault(day, blank_day(day))
        rec['count'] += 1
        measured = bool(r['dm'] or r['sc'] or r['gift'] or r['events'] or r['peak'] is not None)
        if measured:
            rec['covered'] += 1
            rec['minutes'] += r['dur'] if r['dur'] > 0 else 0
            rec['dm'] += r['dm']
            rec['audience'] += r['audience']
            rec['repeat'] += session_repeat[i]
            rec['speakers'] += session_speakers[i]
            rec['scCount'] += r['sc']
            rec['giftCount'] += r['gift']
            rec['guardCount'] += r['events'].get('guard', 0)
            rec['scAmt'] += r['scAmt']
            rec['giftAmt'] += r['giftAmt']
            rec['guardAmt'] += r['guardAmt']
            if r['peak'] is not None:
                rec['peak'] = r['peak'] if rec['peak'] is None else max(rec['peak'], r['peak'])

    observed = {d for d, rec in day_rows.items() if rec['covered'] > 0}
    history = set()
    daily = {}
    for day in full_span:
        active = day_sets.get(day, set())
        before = day_sets.get(day - timedelta(days=1), set())
        daily[day.isoformat()] = {
            'active': len(active), 'first': len(active - history),
            'returning': len(active & history), 'retained': len(active & before),
            'previous': len(before) if day in observed and day - timedelta(days=1) in observed else None,
        }
        history.update(active)

    days = []
    for day in full_span:
        rec = day_rows.get(day) or blank_day(day)
        rec['fans'] = daily[day.isoformat()]
        days.append(rec)

    # 单场弹幕数分布：自己的场次沿用现有 dmDist，hinome 场次按 _dmcount 累加
    dm_exact = Counter({int(k): v for k, v in stats['extra'].get('dmDist', [])})
    for r in all_rows:
        for n in r['_dmcount'].values():
            dm_exact[n] += 1
    dm_dist = [[n, dm_exact[n]] for n in sorted(dm_exact)]
    dm_band_max = max((k for k, _ in dm_dist), default=0)

    # 韦恩图
    venn = {'dm': len(uid['dm']), 'sc': len(uid['sc']),
            'gift': len(uid['gift']), 'guard': len(uid['guard']),
            'pairs': {}, 'triples': {}, 'all': 0}
    keys = [('dm', 1), ('sc', 2), ('gift', 4), ('guard', 8)]
    for i in range(4):
        for j in range(i + 1, 4):
            a, b = keys[i][0], keys[j][0]
            venn['pairs'][a + '|' + b] = len(uid[a] & uid[b])
    for i in range(4):
        for j in range(i + 1, 4):
            for k in range(j + 1, 4):
                a, b, c = keys[i][0], keys[j][0], keys[k][0]
                venn['triples']['+'.join((a, b, c))] = len(uid[a] & uid[b] & uid[c])
    venn['all'] = len(uid['dm'] & uid['sc'] & uid['gift'] & uid['guard'])

    # 清理临时字段
    out_rows = []
    for r in all_rows:
        item = {k: v for k, v in r.items()
                if k not in ('_uid', '_dmcount', '_source', '_idx', '_scband', '_giftband')}
        # 金额单位统一到元（我们自己的场次原本已 /1000）
        item['giftAmt'] = round(item['giftAmt'], 2)
        item['guardAmt'] = round(item['guardAmt'], 2)
        out_rows.append(item)

    extra = {
        'venn': venn,
        'days': days,
        'fans': {'daily': daily, 'sessions': session_fans, 'ranges': ranges,
                 'sessionRanges': session_ranges},
        'dmDist': dm_dist,
        'dmDistMax': dm_band_max,
        'scBand': sorted([[k, v] for k, v in sc_band.items()]),
        'giftBand': sorted([[k, v] for k, v in gift_band.items()]),
    }
    payload = {
        'updated': stats['updated'],
        'source': stats['source'] + ' + hinome-events（历史补足）',
        'sessions': out_rows,
        'extra': extra,
    }
    # 补开播时刻与动态时刻（复用 export_stats 的 attach_times）
    from export_stats import attach_times
    dynamics_path = os.path.join(cfg['site']['dir'], 'data', 'dynamics.json')
    attach_times(out_rows, extra, dynamics_path)

    text = json.dumps(payload, ensure_ascii=False, indent=1)
    with open(args.out, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)
    print('融合写入：%d 场 → %s' % (len(out_rows), args.out))
    for r in out_rows[:3] + out_rows[-2:]:
        print('  %s %s  弹幕 %d · SC %d 元 · 礼物 %.2f 元 · 舰长 %.2f 元' %
              (r['date'], r['start'], r['dm'], r['scAmt'], r['giftAmt'], r['guardAmt']))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
