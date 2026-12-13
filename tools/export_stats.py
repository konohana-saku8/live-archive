# -*- coding: utf-8 -*-
"""从 live-capture 的 capture.db 导出「场次数据看板」快照到 site/data/stats.json。

按 archive 已有场次（site/data/sessions/*.json）的时间窗聚合弹幕 / SC / 礼物 /
事件，不拉明细回本机：远程一次遍历三张表，按窗口分桶后只回传紧凑统计。

  python tools/export_stats.py            # 按配置走手机 ssh（默认）
  python tools/export_stats.py --ssh v20  # 显式指定 ssh 别名
  python tools/export_stats.py --db PATH  # 只读本地 capture.db

输出幂等：内容没变就不重写文件。不修改 capture.db，也不碰 sessions/*.json。
"""
import argparse
import datetime
import json
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common

# 远程脚本：从 stdin 读窗口 JSON，遍历三张表一次，输出聚合结果。
# 只用双引号字符串，便于整体作为 subprocess 参数传给远端 python3 -。
REMOTE = r'''
import sys, json, sqlite3, datetime, os

windows = json.loads(sys.stdin.read())
p = os.path.expanduser("~/live-capture/data/capture.db")
c = sqlite3.connect("file:" + p + "?mode=ro", uri=True)
c.row_factory = sqlite3.Row

# 按窗口起点排序做二分，但返回的是原 windows 的下标（与输出数组一致）。
order = sorted(range(len(windows)), key=lambda i: windows[i]["from"])
starts = [windows[i]["from"] for i in order]
ends = [windows[i]["to"] for i in order]

def slot(ts):
    """返回 ts 落在原 windows 的第几个窗口，不在任何窗口返回 -1。"""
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

out = []
for w in windows:
    minutes = max(1, int((w["to"] - w["from"]) // 60000))
    out.append({
        "key": w["key"], "date": w["date"], "dateLong": w["dateLong"],
        "start": w["start"], "end": w["end"], "from": w["from"],
        "dm": 0, "emoji": 0, "guard": 0,
        "sc": 0, "scAmt": 0, "scMax": 0, "scTrans": 0,
        "gift": 0, "giftNum": 0,
        "events": {},
        "trend": [[0, 0, 0, 0] for _ in range(minutes)],
        "_dmName": {}, "_medal": {}, "_scName": {}, "_gift": {}, "_giver": {},
    })

def bucket(w, ts, idx):
    m = int((ts - w["from"]) // 60000)
    if 0 <= m < len(w["trend"]):
        w["trend"][m][idx] += 1

for r in c.execute("SELECT received_at, uname, medal_name, guard_level, is_emoticon "
                   "FROM danmaku ORDER BY received_at"):
    k = slot(r["received_at"])
    if k < 0:
        continue
    w = out[k]
    w["dm"] += 1
    bucket(w, r["received_at"], 0)
    if r["is_emoticon"]:
        w["emoji"] += 1
    if r["guard_level"]:
        w["guard"] += 1
    name = r["uname"] or ""
    w["_dmName"][name] = w["_dmName"].get(name, 0) + 1
    medal = r["medal_name"] or ""
    if medal:
        w["_medal"][medal] = w["_medal"].get(medal, 0) + 1

for r in c.execute("SELECT start_time, received_at, uname, price, message_trans "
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
    if (r["message_trans"] or "").strip():
        w["scTrans"] += 1
    bucket(w, ts, 1)
    name = r["uname"] or ""
    w["_scName"][name] = w["_scName"].get(name, 0) + price
    w["_giver"][name] = w["_giver"].get(name, 0) + 1

for r in c.execute("SELECT received_at, kind, gift_name, gift_num FROM room_event "
                   "ORDER BY received_at"):
    k = slot(r["received_at"])
    if k < 0:
        continue
    w = out[k]
    kind = r["kind"] or ""
    w["events"][kind] = w["events"].get(kind, 0) + 1
    bucket(w, r["received_at"], 3)
    if kind == "gift":
        n = int(r["gift_num"] or 0)
        w["gift"] += 1
        w["giftNum"] += n
        bucket(w, r["received_at"], 2)
        name = r["gift_name"] or ""
        w["_gift"][name] = w["_gift"].get(name, 0) + n

def top(d, n=5):
    return [[k, v] for k, v in sorted(d.items(), key=lambda kv: (-kv[1], kv[0]))[:n]]

for w in out:
    w["topDm"] = top(w.pop("_dmName"))
    w["medals"] = top(w.pop("_medal"))
    w["topSc"] = top(w.pop("_scName"))
    w["givers"] = top(w.pop("_giver"))
    w["topGift"] = top(w.pop("_gift"))

print(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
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
        date = s['date']  # 12-12
        month, day = (int(x) for x in date.split('-'))
        def ts(hm, extra=0):
            h, m = (int(x) for x in hm.split(':'))
            dt = datetime.datetime(year, month, day, h, m) + datetime.timedelta(days=extra)
            return int(dt.timestamp() * 1000)
        f, t = ts(s['start']), ts(s['end'])
        if t <= f:
            t = ts(s['end'], 1)  # 跨零点
        wins.append({'key': key, 'date': date, 'dateLong': s.get('dateLong', ''),
                     'start': s['start'], 'end': s['end'], 'from': f, 'to': t})
    return wins


def fetch(ssh, db, windows):
    # 窗口数据嵌进脚本常量，stdin 只传脚本本身；这样 ssh 与本地走同一份代码，
    # 也不用在远端 shell 里处理引号。
    payload = json.dumps(windows, ensure_ascii=False)
    # JSON 是 Python 字面量子集，直接替换掉 json.loads(sys.stdin.read()) 即可
    code = REMOTE.replace('json.loads(sys.stdin.read())', payload, 1)
    if ssh:
        proc = subprocess.run(['ssh', '-o', 'ConnectTimeout=15', ssh, 'python3 -'],
                              input=code, text=True, capture_output=True)
        if proc.returncode:
            raise SystemExit('ssh 统计失败：' + proc.stderr.strip())
        return json.loads(proc.stdout)
    if not db or not os.path.exists(db):
        raise SystemExit('找不到 capture.db：%r' % db)
    proc = subprocess.run([sys.executable, '-c', code], text=True, capture_output=True)
    if proc.returncode:
        raise SystemExit('本地统计失败：' + proc.stderr.strip())
    return json.loads(proc.stdout)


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
    rows = fetch(args.ssh if ssh else '', '' if ssh else (args.db or cap.get('db') or ''), wins)
    # 远程按传入顺序输出，本地再按 key 排一次，保证顺序稳定
    order = {w['key']: i for i, w in enumerate(wins)}
    rows = sorted(rows, key=lambda r: order.get(r['key'], 9999))
    payload = {
        'updated': datetime.datetime.now().strftime('%Y-%m-%d %H:%M'),
        'source': 'live-capture / capture.db' + (' @ ' + args.ssh if ssh else ''),
        'sessions': rows,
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
        print('  %s  弹幕 %d · SC %d（¥%d）· 礼物 %d'
              % (r['date'], r['dm'], r['sc'], r['scAmt'], r['gift']))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
