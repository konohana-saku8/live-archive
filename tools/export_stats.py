# -*- coding: utf-8 -*-
"""从 live-capture 的 capture.db 导出「场次趋势」快照到 site/data/stats.json。

按 archive 已有场次（site/data/sessions/*.json）的时间窗聚合弹幕 / SC / 礼物 /
事件 / 人气采样，不拉明细回本机：远程一次遍历各表，按窗口分桶后只回传紧凑统计。

  python tools/export_stats.py            # 按配置走手机 ssh（默认）
  python tools/export_stats.py --ssh v20  # 显式指定 ssh 别名
  python tools/export_stats.py --db PATH  # 只读本地 capture.db

输出幂等：内容没变就不重写文件。不修改 capture.db，也不碰 sessions/*.json。

口径：
- 最高同接 peak：room_peak 的 MAX（心跳人气值，2026-12-13 部署后才有）；
  早期场次为 null，由 archive 前端用「互动人数」（弹幕+SC+礼物去重并集）替代显示。
- 流水：SC price（元）+ 礼物 price * gift_num / 1000（金瓜子→元），silver 不计。
- 人群重合：SC / 礼物 / 上舰 / 弹幕四类 uid 集合，各算与前一场的重复率与新增率。
"""
import argparse
import datetime
import json
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common

REMOTE = r'''
import sys, json, sqlite3, os

# 窗口 JSON 由本地替换进这句；stdin 只传脚本本身。
windows = json.loads(sys.stdin.read())
p = os.path.expanduser("~/live-capture/data/capture.db")
c = sqlite3.connect("file:" + p + "?mode=ro", uri=True)
c.row_factory = sqlite3.Row

# 按窗口起点排序做二分，返回原 windows 下标（与输出数组一致）。
order = sorted(range(len(windows)), key=lambda i: windows[i]["from"])
starts = [windows[i]["from"] for i in order]
ends = [windows[i]["to"] for i in order]

def slot(ts):
    lo, hi = 0, len(starts) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if ts < starts[mid]:
            hi = mid - 1
        elif ts > ends[mid]:
            lo = mid + 1
        else:
            return order[mid]
    return -1

# 全量窗口内的 uid 集合（韦恩图用），以及金额档位计数。
# 只收落在任一窗口内的人，排除窗口外的历史数据。
uid = {"dm": set(), "sc": set(), "gift": set(), "guard": set()}
sc_band = {}
gift_band = {}

out = []
for w in windows:
    out.append({
        "key": w["key"], "date": w["date"], "dateLong": w["dateLong"],
        "start": w["start"], "end": w["end"], "dur": w.get("dur", 0),
        "dm": 0, "emoji": 0, "dmGuard": 0,
        "sc": 0, "scAmt": 0, "scMax": 0,
        "gift": 0, "giftNum": 0, "giftAmt": 0.0,
        "events": {}, "peak": None,
        "_uid": {"dm": set(), "sc": set(), "gift": set(), "guard": set()},
    })

for r in c.execute("SELECT received_at, uid, is_emoticon, guard_level "
                   "FROM danmaku ORDER BY received_at"):
    k = slot(r["received_at"])
    if k < 0:
        continue
    w = out[k]
    w["dm"] += 1
    if r["is_emoticon"]:
        w["emoji"] += 1
    if r["guard_level"]:
        w["dmGuard"] += 1
    if r["uid"]:
        w["_uid"]["dm"].add(r["uid"])
        uid["dm"].add(r["uid"])

for r in c.execute("SELECT start_time, received_at, uid, price "
                   "FROM sc_message ORDER BY received_at"):
    ts = r["received_at"] or (r["start_time"] or 0) * 1000
    k = slot(ts)
    if k < 0:
        continue
    w = out[k]
    price = int(r["price"] or 0)
    w["sc"] += 1
    w["scAmt"] += price
    w["scMax"] = max(w["scMax"], price)
    # 档位按 B 站常见 SC 价格：2/30/50/100/500/1000/2000/5000+
    band = price if price in (2, 30, 50, 100, 500, 1000, 2000) else (
        5000 if price >= 5000 else 0)
    sc_band[band] = sc_band.get(band, 0) + 1
    if r["uid"]:
        w["_uid"]["sc"].add(r["uid"])
        uid["sc"].add(r["uid"])

for r in c.execute("SELECT received_at, kind, uid, gift_num, price, coin_type "
                   "FROM room_event ORDER BY received_at"):
    k = slot(r["received_at"])
    if k < 0:
        continue
    w = out[k]
    kind = r["kind"] or ""
    w["events"][kind] = w["events"].get(kind, 0) + 1
    if kind == "gift":
        n = int(r["gift_num"] or 0)
        w["gift"] += 1
        w["giftNum"] += n
        # 官方礼物面板 price 单位是金瓜子/厘：price / 1000 = 元。
        # coin_type=silver 是免费银瓜子，不计入流水。
        price = int(r["price"] or 0)
        if r["coin_type"] == "gold":
            w["giftAmt"] += price * n / 1000.0
            # 礼物档位按单价（金瓜子/1000=元）归到常见档
            band = price if price in (100, 200, 500, 1000, 5000, 10000, 50000) else (
                100000 if price >= 100000 else 0)
            gift_band[band] = gift_band.get(band, 0) + n
        if r["uid"]:
            w["_uid"]["gift"].add(r["uid"])
            uid["gift"].add(r["uid"])
    elif kind == "guard" and r["uid"]:
        w["_uid"]["guard"].add(r["uid"])
        uid["guard"].add(r["uid"])

# 人气采样表是新增的，旧库可能没有；取不到就整列留空。
try:
    for r in c.execute("SELECT ts, value FROM room_peak"):
        k = slot(r["ts"])
        if k < 0:
            continue
        w = out[k]
        val = int(r["value"] or 0)
        w["peak"] = max(w["peak"] or 0, val)
except sqlite3.Error:
    pass

# 人群重合：按输入顺序逐场与前一场比，只回传指标不回传 uid 集合。
prev = None
for w in out:
    u = w.pop("_uid")
    w["audience"] = len(u["dm"] | u["sc"] | u["gift"])
    ov = {}
    for name in ("sc", "gift", "guard", "dm"):
        cur = u[name]
        if prev is None:
            ov[name] = {"n": len(cur), "prev": 0, "repeat": 0, "new": len(cur),
                        "repeatRate": None, "newRate": None, "jaccard": None}
        else:
            before = prev[name]
            repeat = len(cur & before)
            union = len(cur | before)
            fresh = len(cur - before)
            ov[name] = {
                "n": len(cur), "prev": len(before), "repeat": repeat, "new": fresh,
                "repeatRate": round(repeat / len(cur), 4) if cur else None,
                "newRate": round(fresh / len(cur), 4) if cur else None,
                "jaccard": round(repeat / union, 4) if union else None,
            }
    w["overlap"] = ov
    w["giftAmt"] = round(w["giftAmt"], 1)
    prev = u

# 韦恩图：四类集合的两两/三重/四重交集基数（不回传 uid 明细）。
# 单集基数先单独给，组合用按位掩码 key：dm=1 sc=2 gift=4 guard=8。
venn = {"dm": len(uid["dm"]), "sc": len(uid["sc"]),
        "gift": len(uid["gift"]), "guard": len(uid["guard"]), "pairs": {},
        "triples": {}, "all": 0}
keys = [("dm", 1), ("sc", 2), ("gift", 4), ("guard", 8)]
for i in range(4):
    for j in range(i + 1, 4):
        a, b = keys[i][0], keys[j][0]
        venn["pairs"][a + "|" + b] = len(uid[a] & uid[b])
for i in range(4):
    for j in range(i + 1, 4):
        for k in range(j + 1, 4):
            a, b, c = keys[i][0], keys[j][0], keys[k][0]
            venn["triples"]["+".join((a, b, c))] = len(uid[a] & uid[b] & uid[c])
venn["all"] = len(uid["dm"] & uid["sc"] & uid["gift"] & uid["guard"])

extra = {
    "venn": venn,
    "scBand": sorted([[int(k), v] for k, v in sc_band.items()]),
    "giftBand": sorted([[int(k), v] for k, v in gift_band.items()]),
}

print(json.dumps({"sessions": out, "extra": extra}, ensure_ascii=False, separators=(",", ":")))
'''


def session_windows(site_dir):
    d = os.path.join(site_dir, 'data', 'sessions')
    wins = []
    for fn in sorted(os.listdir(d)):
        if not fn.endswith('.json'):
            continue
        with open(os.path.join(d, fn), encoding='utf-8') as f:
            s = json.load(f)
        key = fn[:-5]
        year = int(key[:4])
        month, day = (int(x) for x in s['date'].split('-'))

        def ts(hm, extra=0):
            h, m = (int(x) for x in hm.split(':'))
            dt = datetime.datetime(year, month, day, h, m) + datetime.timedelta(days=extra)
            return int(dt.timestamp() * 1000)

        f, t = ts(s['start']), ts(s['end'])
        if t <= f:
            t = ts(s['end'], 1)  # 跨零点
        wins.append({'key': key, 'date': s['date'], 'dateLong': s.get('dateLong', ''),
                     'start': s['start'], 'end': s['end'], 'dur': s.get('dur', 0),
                     'from': f, 'to': t})
    return wins


def fetch(ssh, db, windows):
    payload = json.dumps(windows, ensure_ascii=False)
    code = REMOTE.replace('json.loads(sys.stdin.read())', payload, 1)
    if ssh:
        proc = subprocess.run(['ssh', '-o', 'ConnectTimeout=15', ssh, 'python3 -'],
                              input=code, text=True, capture_output=True)
        if proc.returncode:
            raise SystemExit('ssh 统计失败：' + proc.stderr.strip())
        data = json.loads(proc.stdout)
        return data['sessions'], data.get('extra', {})
    if not db or not os.path.exists(db):
        raise SystemExit('找不到 capture.db：%r' % db)
    proc = subprocess.run([sys.executable, '-c', code], text=True, capture_output=True)
    if proc.returncode:
        raise SystemExit('本地统计失败：' + proc.stderr.strip())
    data = json.loads(proc.stdout)
    return data['sessions'], data.get('extra', {})


def main():
    cfg = common.load_config()
    cap = cfg.get('capture', {})
    ap = argparse.ArgumentParser()
    ap.add_argument('--ssh', default=cap.get('ssh') or '', help='远端 ssh 别名')
    ap.add_argument('--db', default=None, help='只读本地 capture.db；给了就不走 ssh')
    ap.add_argument('--out', default=os.path.join(cfg['site']['dir'], 'data', 'stats.json'))
    args = ap.parse_args()

    wins = session_windows(cfg['site']['dir'])
    if not wins:
        raise SystemExit('没有场次，先跑 export.py')
    ssh = args.ssh and args.db is None
    rows, extra = fetch(args.ssh if ssh else '', '' if ssh else (args.db or cap.get('db') or ''), wins)
    order = {w['key']: i for i, w in enumerate(wins)}
    rows = sorted(rows, key=lambda r: order.get(r['key'], 9999))
    payload = {
        'updated': datetime.datetime.now().strftime('%Y-%m-%d %H:%M'),
        'source': 'live-capture / capture.db' + (' @ ' + args.ssh if ssh else ''),
        'sessions': rows,
        'extra': extra,
    }
    text = json.dumps(payload, ensure_ascii=False, indent=1)
    old = None
    if os.path.exists(args.out):
        with open(args.out, encoding='utf-8') as f:
            old = f.read()
    if old == text:
        print('stats: 无变化，%d 场' % len(rows))
        return 0
    with open(args.out, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)
    print('stats: %d 场 → %s' % (len(rows), args.out))
    for r in rows[-3:]:
        print('  %s  弹幕 %d · SC ¥%d · 礼物 ¥%.0f · 同接 %s'
              % (r['date'], r['dm'], r['scAmt'], r['giftAmt'],
                 r['peak'] if r['peak'] is not None else '—'))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
