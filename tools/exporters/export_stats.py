# -*- coding: utf-8 -*-
"""从 live-capture 的 capture.db 导出「场次趋势」快照到 site/data/stats.json。

按 live-capture 已收录直播场次的开播、下播时间窗聚合弹幕 / SC / 礼物 /
舰长 / 事件 / 人气采样，不拉明细回本机：远程一次遍历各表，按窗口分桶后只回传紧凑统计。
趋势图另按北京时间开播日补一份逐日聚合与逐日区间集合指标。

  python tools/exporters/export_stats.py            # 按配置走手机 ssh（默认）
  python tools/exporters/export_stats.py --ssh auto  # 自动发现手机
  python tools/exporters/export_stats.py --db PATH  # 只读本地 capture.db

输出幂等：内容没变就不重写文件。不修改 capture.db，也不碰 sessions/*.json。

口径：
- peak 为 B 站心跳人气采样最大值；互动人数单独按弹幕、SC、礼物 UID 并集统计。
- 流水：SC price（元）+ 礼物 price * gift_num / 1000（金瓜子→元）+ 舰长 price / 1000；
  礼物 silver 不计，舰长含开通与续费。
- 人群重合：SC / 礼物 / 上舰 / 弹幕四类 uid 集合，各算与前一场的重复率与新增率。
- 逐日趋势按开播日归属；年/月/周/日只在前端改 X 轴标签，不改变这里的日粒度数值。
"""
import argparse
import datetime
import json
import os
import subprocess
import sys

_TOOLS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for _p in (os.path.dirname(os.path.abspath(__file__)), os.path.join(_TOOLS, 'fixes'),
           os.path.join(_TOOLS, 'exporters'), _TOOLS):
    sys.path.insert(0, _p)
import common
import phone

REMOTE = r'''
import sys, json, sqlite3, os
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from time import time

UID_DUMP = False  # 本机可替换为 True
local_db = None
p = local_db or os.path.expanduser("~/live-capture/data/capture.db")
c = sqlite3.connect("file:" + p + "?mode=ro", uri=True)
c.row_factory = sqlite3.Row
c.execute("BEGIN")
room = (22748536,)  # 火羽直播间

def capture_segments():
    if local_db is None:
        from urllib.request import Request, urlopen
        with open(os.path.join(os.path.dirname(p), "config.json"), encoding="utf-8") as f:
            cfg = json.load(f)
        url = "http://127.0.0.1:%d/api/sessions?room_id=%d" % (int(cfg.get("port") or 8765), room[0])
        req = Request(url, headers={"X-Access-Token": cfg.get("token") or ""})
        with urlopen(req, timeout=90) as response:
            data = json.load(response)
        if not data.get("ok") or data.get("room_id") != room[0]:
            raise ValueError("采集端未返回目标直播间场次")
        return [(s["start"], s["end"]) for s in data["sessions"] if s["kind"] == "live"]

    # 离线数据库使用与 live-capture Store._live_segments 相同的开播/下播边界。
    segments, opened = [], None
    for ts, detail in c.execute("SELECT received_at, detail FROM room_event "
            "WHERE room_id=? AND kind='live' ORDER BY received_at, seq", room):
        if detail == "开播":
            if opened is not None and ts > opened:
                segments.append((opened, ts))
            opened = ts
        elif detail == "下播" and opened is not None:
            segments.append((opened, max(ts, opened) + 1))
            opened = None
    if opened is not None:
        segments.append((opened, 0))
    return segments

def recording_windows(start, end):
    # 漏掉相邻两场中间的下播和开播时，采集端会把两晚并成一个长窗口。
    # 只在录像和弹幕同时中断时拆开，连续直播跨日、仅换录制文件都保留原窗口。
    hour = 3600000
    if not end or end - start < hour:
        return [(start, end)]
    clips = c.execute(
        "SELECT started_at, started_at + duration_ms FROM recordings "
        "WHERE room_id=? AND status='ready' AND duration_ms>0 "
        "AND started_at>=? AND started_at<? ORDER BY started_at",
        (room[0], start - 60000, end)).fetchall()
    if len(clips) < 2 or abs(clips[0][0] - start) > 60000:
        return [(start, end)]
    parts = []
    left, prev_end = start, clips[0][1]
    for next_start, next_end in clips[1:]:
        if next_start - prev_end >= hour and not c.execute(
                "SELECT 1 FROM danmaku WHERE room_id=? AND received_at>=? "
                "AND received_at<? LIMIT 1",
                (room[0], prev_end + 120000, next_start - 120000)).fetchone():
            parts.append((left, prev_end))
            left = next_start
        prev_end = max(prev_end, next_end)
    return parts + [(left, end)]

windows = []
beijing = timezone(timedelta(hours=8))
snapshot_ms = int(time() * 1000)
segments = [part for pair in sorted(capture_segments()) for part in recording_windows(*pair)]
for start, end in segments:
    if end:
        stop = end
    else:
        # 没收到「下播」事件时（如手机网络断流），用本场录像实际结束时刻封顶，
        # 避免把仍标记为开播的场次一直算到导出快照时刻。
        rec_end = c.execute(
            "SELECT MAX(started_at + duration_ms) FROM recordings "
            "WHERE room_id=? AND status='ready' AND started_at>=? AND started_at<=?",
            (room[0], start - 60000, start + 3600000)).fetchone()[0]
        stop = rec_end or snapshot_ms + 1
    first = datetime.fromtimestamp(start / 1000, beijing)
    last = datetime.fromtimestamp((stop - 1) / 1000, beijing)
    windows.append({"from": start, "to": stop, "key": first.strftime("%Y-%m-%d_") + str(start),
                    "date": first.strftime("%m-%d"), "dateLong": first.strftime("%Y.%m.%d"),
                    "endDate": last.date().isoformat(), "start": first.strftime("%H:%M"),
                    "end": last.strftime("%H:%M"), "dur": (stop - start) / 60000})
if not windows:
    print(json.dumps({"sessions": [], "extra": {}}))
    sys.exit(0)
starts = [w["from"] for w in windows]
ends = [w["to"] for w in windows]

def slot(ts):
    lo, hi = 0, len(starts) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if ts < starts[mid]:
            hi = mid - 1
        elif ts >= ends[mid]:
            lo = mid + 1
        else:
            return mid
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
        "start": w["start"], "end": w["end"], "endDate": w["endDate"], "dur": w.get("dur", 0),
        "dm": 0, "emoji": 0, "dmGuard": 0,
        "sc": 0, "scAmt": 0, "scMax": 0,
        "gift": 0, "giftNum": 0, "giftAmt": 0, "guardAmt": 0,
        "events": {}, "peak": None,
        "_uid": {"dm": set(), "sc": set(), "gift": set(), "guard": set()},
        "_dmcount": {},
    })

for r in c.execute("SELECT received_at, uid, is_emoticon, guard_level "
                   "FROM danmaku WHERE room_id=?", room):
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
        w["_dmcount"][r["uid"]] = w["_dmcount"].get(r["uid"], 0) + 1
        uid["dm"].add(r["uid"])

for r in c.execute("SELECT received_at, uid, price "
                   "FROM sc_message WHERE room_id=? AND deleted=0", room):
    k = slot(r["received_at"])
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
                   "FROM room_event WHERE room_id=?", room):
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
            w["giftAmt"] += price * n
            # 礼物档位按单价（金瓜子/1000=元）归到常见档
            band = price if price in (100, 200, 500, 1000, 5000, 10000, 50000) else (
                100000 if price >= 100000 else 0)
            gift_band[band] = gift_band.get(band, 0) + n
        if r["uid"]:
            w["_uid"]["gift"].add(r["uid"])
            uid["gift"].add(r["uid"])
    elif kind == "guard":
        # 舰长 price 与礼物同为金瓜子/厘，/1000 得元；含开通与续费。
        w["guardAmt"] += int(r["price"] or 0)
        if r["uid"]:
            w["_uid"]["guard"].add(r["uid"])
            uid["guard"].add(r["uid"])

# 人气采样表是新增的，旧库可能没有；取不到就整列留空。
if c.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='room_peak'").fetchone():
    for r in c.execute("SELECT ts, value FROM room_peak WHERE room_id=?", room):
        k = slot(r["ts"])
        if k < 0:
            continue
        w = out[k]
        val = int(r["value"] or 0)
        w["peak"] = max(w["peak"] or 0, val)

# 先按北京时间开播日归位；逐日聚合与任意日区间集合都以此为基准。
session_day = {}
day_sets = defaultdict(set)
for i, w in enumerate(out):
    day = date.fromisoformat(w["key"][:10])
    session_day[i] = day
    groups = w["_uid"]
    day_sets[day].update(groups["dm"] | groups["gift"] | groups["guard"] | groups["sc"])

# 每个筛选区间单独做集合并集。同一人同场多种互动只计一次。
# 日区间数量是天数平方，远程只回传计数不回传 uid。
day_counts = defaultdict(Counter)
day_masks = defaultdict(dict)
for i, w in enumerate(out):
    day = session_day[i]
    groups = w["_uid"]
    day_counts[day].update(groups["dm"] | groups["gift"] | groups["guard"] | groups["sc"])
    masks = day_masks[day]
    for bit, key in enumerate(("guard", "sc", "gift", "dm")):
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
        ranges[start.isoformat() + "/" + end.isoformat()] = {
            "frequency": sorted(Counter(counts.values()).items()),
            "exclusive": [exclusive[mask] for mask in range(16)],
        }

# 按场区间集合：趋势图全部改按场次后，韦恩图与参与场次分布的时间轴选的是场次区间。
# key 用「起始场序号/结束场序号」（0 基、闭区间），远程只回传计数不回传 uid。
session_ranges = {}
for si in range(len(out)):
    counts, masks = Counter(), {}
    for sj in range(si, len(out)):
        groups = out[sj]["_uid"]
        counts.update(groups["dm"] | groups["gift"] | groups["guard"] | groups["sc"])
        for bit, key in enumerate(("guard", "sc", "gift", "dm")):
            for person in groups[key]:
                masks[person] = masks.get(person, 0) | (1 << bit)
        exclusive = Counter(masks.values())
        session_ranges[str(si) + "/" + str(sj)] = {
            "frequency": sorted(Counter(counts.values()).items()),
            "exclusive": [exclusive[mask] for mask in range(16)],
        }

# 人群重合：按输入顺序逐场与前一场比，只回传指标不回传 uid 集合。
prev = None
session_repeat, session_speakers = {}, {}
for i, w in enumerate(out):
    u = w["_uid"]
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
    session_repeat[i] = ov["dm"]["repeat"]
    session_speakers[i] = ov["dm"]["n"]
    w["giftAmt"] = w["giftAmt"] / 1000
    w["guardAmt"] = w["guardAmt"] / 1000
    prev = u

# 按场的互动观众集合指标：与下面逐日 fans 同口径（四类 uid 并集），但以「场」为单位。
# 「互动观众构成」图专用：一天多场时不再合并成一天，留存按相邻两场算。
# previous 只在相邻两场都采集到互动时给值，前端 ratio 遇 None 自然画断点。
session_history = set()
session_fans = []
prev_active = set()
prev_measured = False
for w in out:
    u = w["_uid"]
    active = u["dm"] | u["sc"] | u["gift"] | u["guard"]
    measured = bool(w["dm"] or w["sc"] or w["gift"] or w["events"] or w["peak"] is not None)
    session_fans.append({
        "active": len(active),
        "first": len(active - session_history),
        "returning": len(active & session_history),
        "retained": len(active & prev_active),
        "previous": len(prev_active) if measured and prev_measured else None,
    })
    session_history.update(active)
    prev_active = active
    prev_measured = measured

def blank_day(day):
    return {"key": day.isoformat(), "label": day.strftime("%m-%d"), "count": 0,
            "covered": 0, "minutes": 0, "dm": 0, "audience": 0, "repeat": 0,
            "speakers": 0, "scCount": 0, "giftCount": 0, "guardCount": 0,
            "scAmt": 0, "giftAmt": 0, "guardAmt": 0, "peak": None}

day_rows = {}
for i, w in enumerate(out):
    day = session_day[i]
    rec = day_rows.setdefault(day, blank_day(day))
    rec["count"] += 1
    measured = bool(w["dm"] or w["sc"] or w["gift"] or w["events"] or w["peak"] is not None)
    if measured:
        rec["covered"] += 1
        rec["minutes"] += w["dur"] if w["dur"] > 0 else 0
        rec["dm"] += w["dm"]
        rec["audience"] += w["audience"]
        rec["repeat"] += session_repeat[i]
        rec["speakers"] += session_speakers[i]
        rec["scCount"] += w["sc"]
        rec["giftCount"] += w["gift"]
        rec["guardCount"] += w["events"].get("guard", 0)
        rec["scAmt"] += w["scAmt"]
        rec["giftAmt"] += w["giftAmt"]
        rec["guardAmt"] += w["guardAmt"]
        if w["peak"] is not None:
            rec["peak"] = w["peak"] if rec["peak"] is None else max(rec["peak"], w["peak"])

observed = {d for d, rec in day_rows.items() if rec["covered"] > 0}
history = set()
daily = {}
for day in full_span:
    active = day_sets.get(day, set())
    before = day_sets.get(day - timedelta(days=1), set())
    daily[day.isoformat()] = {
        "active": len(active), "first": len(active - history),
        "returning": len(active & history), "retained": len(active & before),
        "previous": len(before) if day in observed and day - timedelta(days=1) in observed else None,
    }
    history.update(active)

days = []
for day in full_span:
    rec = day_rows.get(day) or blank_day(day)
    rec["fans"] = daily[day.isoformat()]
    days.append(rec)

# 单场弹幕数精确分布：按 (场次, uid) 统计每人在单场发的弹幕条数 n，
# 再数「有多少人·场恰好发了 n 条」。同一人在不同场各计一次（按人·场）。
# 只回传精确计数，分桶由前端按可调桶宽实时聚合，避免固定分档丢失细节。
dm_exact = Counter()
dm_band_max = 0
for w in out:
    for n in w["_dmcount"].values():
        dm_exact[n] += 1
        dm_band_max = max(dm_band_max, n)

dm_dist = [[n, dm_exact[n]] for n in sorted(dm_exact)]

# 可选：导出每场四类 uid 集合，供本机与 hinome-events 融合重算。
# 只回传去重后的整数 uid 数组，不回传明细事件。
uid_dump = [{"key": w["key"], "uid": {k: sorted(v) for k, v in w["_uid"].items()}}
            for w in out] if UID_DUMP else None

for w in out:
    w.pop("_uid", None)
    w.pop("_dmcount", None)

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
    "days": days,
    "fans": {"daily": daily, "sessions": session_fans, "ranges": ranges,
             "sessionRanges": session_ranges},
    "dmDist": dm_dist,
    "dmDistMax": dm_band_max,
    "scBand": sorted([[int(k), v] for k, v in sc_band.items()]),
    "giftBand": sorted([[int(k), v] for k, v in gift_band.items()]),
}

result = {"sessions": out, "extra": extra}
if UID_DUMP:
    result["uidDump"] = uid_dump
print(json.dumps(result, ensure_ascii=False, separators=(",", ":")))
'''


def hour_of(value):
    """'00:15' → 0.25（当天 0 点起的小时）；无有效时刻返回 None。"""
    if not isinstance(value, str) or len(value) != 5 or value[2] != ':':
        return None
    try:
        hour, minute = int(value[:2]), int(value[3:])
    except ValueError:
        return None
    if not (0 <= hour < 24 and 0 <= minute < 60):
        return None
    return hour + minute / 60


def attach_times(rows, extra, dynamics_path):
    """把开播时刻与动态时刻补进按天记录，并给每场补同口径字段。

    开播时刻 / 动态时刻都是小数小时，NULL 表示没有对应记录。
    按天取当天最早一条；按场取该场开播前最近的一条动态（预告），
    与「开播与动态时刻」按场对比的语义一致。只补字段，不改 REMOTE 聚合口径。
    """
    starts = {}
    for row in rows:
        key = (row.get('dateLong') or row.get('date') or '').replace('.', '-')
        value = hour_of(row.get('start'))
        if value is not None and key:
            starts.setdefault(key, []).append(value)
    dyn = {}
    if dynamics_path and os.path.exists(dynamics_path):
        with open(dynamics_path, encoding='utf-8') as f:
            items = json.load(f)
        for item in items if isinstance(items, list) else []:
            value = hour_of(item.get('time'))
            key = item.get('date')
            if value is not None and key:
                dyn.setdefault(key, []).append(value)
    for rec in extra.get('days', []):
        key = rec['key']
        rec['startHour'] = min(starts[key]) if key in starts else None
        rec['dynHour'] = min(dyn[key]) if key in dyn else None
    # 按场：startHour 直接取本场开播时刻；dynHour 取本场开播前最近的一条动态。
    # 动态通常发布于开播前几分钟（如 00:07 预告 00:10 开播），同日多条时取最晚一条仍早于开播者。
    for row in rows:
        day_key = (row.get('dateLong') or row.get('date') or '').replace('.', '-')
        start = hour_of(row.get('start'))
        row['startHour'] = start
        candidates = [v for v in dyn.get(day_key, ()) if start is None or v <= start]
        row['dynHour'] = max(candidates) if candidates else None


def fetch(ssh, db, uid_dump=False):
    code = REMOTE
    if uid_dump:
        code = code.replace("UID_DUMP = False", "UID_DUMP = True", 1)
    if db:
        code = code.replace("local_db = None", "local_db = " + repr(os.path.abspath(db)), 1)
    if ssh:
        proc = subprocess.run([*phone.export_command(ssh), 'python3 -'],
                              input=code, text=True, encoding="utf-8", capture_output=True)
        if proc.returncode:
            raise SystemExit('ssh 统计失败：' + proc.stderr.strip())
        data = json.loads(proc.stdout)
        return data['sessions'], data.get('extra', {}), data.get('uidDump')
    if not db or not os.path.exists(db):
        raise SystemExit('找不到 capture.db：%r' % db)
    proc = subprocess.run([sys.executable, '-'], input=code, text=True, encoding="utf-8", capture_output=True)
    if proc.returncode:
        raise SystemExit('本地统计失败：' + proc.stderr.strip())
    data = json.loads(proc.stdout)
    return data['sessions'], data.get('extra', {}), data.get('uidDump')


def main():
    cfg = common.load_config()
    cap = cfg.get('capture', {})
    ap = argparse.ArgumentParser()
    ap.add_argument('--ssh', default=cap.get('ssh') or '', help='auto 自动发现手机，或显式指定其他 SSH 目标')
    ap.add_argument('--db', default=None, help='只读本地 capture.db；给了就不走 ssh')
    ap.add_argument('--out', default=os.path.join(cfg['site']['dir'], 'data', 'stats.json'))
    ap.add_argument('--uid-dump', default=None, help='导出每场四类 uid 集合到指定文件（供融合用），不写 stats.json')
    ap.add_argument('--base-out', default=None, help='--uid-dump 时同时导出纯手机库场次快照，供 merge_stats.py --base 使用')
    args = ap.parse_args()

    ssh = args.ssh if args.db is None else ''
    rows, extra, uid_dump = fetch(ssh, '' if ssh else (args.db or cap.get('db') or ''),
                                  uid_dump=bool(args.uid_dump))
    if args.uid_dump:
        if uid_dump is None:
            raise SystemExit('统计端未返回 uidDump')
        with open(args.uid_dump, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(uid_dump, f, ensure_ascii=False, separators=(',', ':'))
        print('uid dump: %d 场 → %s (%.1f MB)' % (
            len(uid_dump), args.uid_dump,
            os.path.getsize(args.uid_dump) / 1048576))
        if args.base_out:
            dynamics_path = os.path.join(cfg['site']['dir'], 'data', 'dynamics.json')
            attach_times(rows, extra, dynamics_path)
            base_payload = {
                'updated': datetime.datetime.now().strftime('%Y-%m-%d %H:%M'),
                'source': 'live-capture / capture.db' + (' @ phone' if ssh else ''),
                'sessions': rows,
                'extra': extra,
            }
            with open(args.base_out, 'w', encoding='utf-8', newline='\n') as f:
                json.dump(base_payload, f, ensure_ascii=False, indent=1)
            print('base dump: %d 场 → %s' % (len(rows), args.base_out))
        return 0
    dynamics_path = os.path.join(cfg['site']['dir'], 'data', 'dynamics.json')
    attach_times(rows, extra, dynamics_path)
    payload = {
        'updated': datetime.datetime.now().strftime('%Y-%m-%d %H:%M'),
        'source': 'live-capture / capture.db' + (' @ phone' if ssh else ''),
        'sessions': rows,
        'extra': extra,
    }
    text = json.dumps(payload, ensure_ascii=False, indent=1)
    old = None
    if os.path.exists(args.out):
        with open(args.out, encoding='utf-8') as f:
            old = f.read()
    if old and dict(json.loads(old), updated=payload['updated']) == payload:
        print('stats: 无变化，%d 场' % len(rows))
        return 0
    with open(args.out, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)
    print('stats: %d 场 → %s' % (len(rows), args.out))
    for r in rows[-3:]:
        print('  %s  弹幕 %d · SC %d 元 · 礼物 %.2f 元 · 舰长 %.2f 元 · 心跳人气 %s'
              % (r['date'], r['dm'], r['scAmt'], r['giftAmt'], r['guardAmt'],
                 r['peak'] if r['peak'] is not None else '—'))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
