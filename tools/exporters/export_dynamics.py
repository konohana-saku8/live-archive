# -*- coding: utf-8 -*-
"""从 live-capture 的 dynamics 表导出主播动态到 site/data/dynamics.json。

默认走 config.toml [capture]：本机 capture 库通常没有动态，真实数据在手机上，
用 ssh 只读查询，不碰手机的 data/。也可以 --db 指定本地 capture.db。

  python tools/exporters/export_dynamics.py            # 按配置（手机 ssh）
  python tools/exporters/export_dynamics.py --db PATH  # 只读本地库
  python tools/exporters/export_dynamics.py --ssh auto --mid 2094031249

输出幂等：内容没变就不重写文件。
"""
import argparse
import datetime
import json
import os
import re
import subprocess
import sys

_TOOLS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for _p in (os.path.dirname(os.path.abspath(__file__)), os.path.join(_TOOLS, 'fixes'),
           os.path.join(_TOOLS, 'exporters'), _TOOLS):
    sys.path.insert(0, _p)
import common
import phone

COLS = ['dyn_id', 'mid', 'pub_ts', 'dyn_type', 'text',
        'text_trans', 'pics', 'jump_url', 'fetched_at']

REMOTE = '''import sqlite3, json, os
p = os.path.expanduser("~/live-capture/data/capture.db")
c = sqlite3.connect("file:" + p + "?mode=ro", uri=True)
cols = {cols}
sql = "select " + ",".join(cols) + " from dynamics where mid = {mid} order by pub_ts desc"
rows = [dict(zip(cols, r)) for r in c.execute(sql)]
print(json.dumps(rows, ensure_ascii=False))
'''

LOCAL = '''import sqlite3, json
c = sqlite3.connect("file:" + {db!r} + "?mode=ro", uri=True)
cols = {cols!r}
sql = "select " + ",".join(cols) + " from dynamics where mid = {mid} order by pub_ts desc"
rows = [dict(zip(cols, r)) for r in c.execute(sql)]
print(json.dumps(rows, ensure_ascii=False))
'''

# B站动态正文开头常带零宽空格，复制出来会变成看不见的空白
INVISIBLE = re.compile('[\u200b\u200c\u200d\ufeff]')

# 部分动态 B 站没有返回机翻（text_trans 为空），但日记正文会直接引用动态，
# 缺译文读起来是断的。按日文原文（clean 后全文）匹配补上人工译文；数据库
# 原始记录不改，重新导出时同样命中，不会把译文冲掉。
# 键是完整正文而非开头那句「今日もこの後から配信する！」，避免误伤别的动态。
DYNAMIC_ZH_FIXES = {
    'すみません。\n2026年最後の配信をする予定でしたがビリビリ側でエラーが出て配信することができない状態です。\nとりあえずこの件について報告はしましたが年末年始の時期なのでいつ対応いただけるかもわかりません。\nとりあえず復帰できる日が確定したらまたお知らせします。\nそれでは皆さん2026年も1年間ありがとうございました！\nいつになるかわかりませんがまた2027年の配信でお会いしましょう。':
        '不好意思。\n本来打算播 2026 年的最后一场，但 B 站那边报错了，现在没法开播。\n问题已经反馈了，不过正赶上年末年初，还不知道什么时候能处理。\n等确定哪天能恢复直播，我会再告诉大家。\n那么，2026 年这一年也谢谢大家了！\n虽然还不知道是哪一天，我们 2027 年直播时再见吧。',
    'これまた以前の時みたいに契約更新できてないとかで配信できないっぽいかもしれないです。\nエラーメッセージ的にBANではないと思います。':
        '会不会又跟上次一样，是因为合同没续上之类的原因才开不了播啊。\n看报错信息，我觉得应该没被封禁。',
    'なんかエラー出て配信できないんだけど前もこんなことあったな':
        '不知道怎么报错了，开不了播。以前也碰到过这种事啊。',
    '今日もこの後から配信する！\n\n2026年最後の配信だ':
        '今天也马上就开播！\n\n这是 2026 年的最后一场直播啦。',
    '今日もこの後から配信する！\n\n明日は配信できると思うけど1月1日は仕事なので配信ないです。':
        '今天也马上就开播！\n\n明天应该能播，不过 1 月 1 日要工作，就不直播了。',
    '今日もこの後から配信する！\n\nもう今年もあとわずかだけど大掃除がぜんぜん終わらない':
        '今天也马上就开播！\n\n今年都快过完了，大扫除却怎么也做不完。',
    '今日もこの後から配信する！\n\nなんかもうすっかり真冬の気温になったね。\n年末年始まで暖冬だったらよかったんだけど来年もまた寒い中勤務することになりそう。':
        '今天也接下来就开播！\n\n总觉得已经完全是隆冬的气温了呢。\n本来希望到年末年初能是暖冬，看来明年也得在寒冷里上班了。',
    '今日もこの後から配信する！\n\n20日は東京都内で雪が降る可能性が高いらしい。\nでも東京ってすごく雪に弱い印象があるんだよね。\n今回ももし雪が降ったら数センチくらい積もるだけで電車が止まったりするんだろうな。':
        '今天也接下来就开播！\n\n听说20号东京都内很可能下雪。\n不过总感觉东京对雪特别没辙呢。\n这次要是也下雪的话，大概积个几厘米电车就会停运了吧。',
    '今日もこの後から配信する！\n\nクリスマスまでに何枚の特典を配り終えることができるのか。\nというか今の段階で何枚くらい配り終えてるんだろう。':
        '今天也接下来就开播！\n\n到圣诞节之前能发完多少份特典呢。\n话说回来，现在这个阶段到底发出去多少了呢？',
    '今日もこの後から配信する！\n\n昨日は気圧低すぎて大変だった\n日本は気圧の影響が大きい日が多すぎるんだよね':
        '今天也接下来就开播！\n\n昨天气压太低，难受死了\n日本气压影响大的日子实在太多了呢',
    '今日もこの後から配信する！\n\n艦長特典いつもよりたくさん作れました。':
        '今天也接下来就开播！\n\n舰长特典比平时做了好多。',
    '今日もこの後から配信する！\n\nそれと明日は配信ないです。\n次回の配信は14日のいつもの時間にやります。':
        '今天也接下来就开播！\n\n另外明天不播。\n下次开播是14号的老时间。',
    '今日もこの後から配信する！\n\nなんかまた気温が下がってきた気がする。\n冬だし本当は寒いのが当たり前なんだけどね。':
        '今天也接下来就开播！\n\n总觉得气温又降下来了。\n冬天嘛，冷本来就是理所当然的，可还是觉得好冷呢。',
    '今日もこの後から配信する！\n\nそういえばFF14の白銀のワンダラーのベンチマークが出たらしいね':
        '今天也接下来就开播！\n\n对了，听说FF14的「白银的漫游者」出了性能测试呢。',
    '今日もこの後から配信する！\n\n今日は配信止まらないだろうか？':
        '今天也接下来就开播！\n\n今天该不会又断播吧？',
    '今日もこの後から配信する！\n\n中国で一番人気のあるちいかわキャラクターはうさぎらしいけどなんでそんなに人気あるんだろう\nやっぱり賑やかなキャラだからなのかな':
        '今天也接下来就开播！\n\n听说中国最受欢迎的吉伊卡哇角色是兔子，可为什么这么受欢迎呢\n果然是因为是个闹腾的角色吧',
    '今日もこの後から配信する！\n\nまた新しい1週間が始まる。そして今年も残すところあと4週間\nきっとあっという間に2027年を迎えるんだろうな':
        '今天也接下来就开播！\n\n新的一周又开始了。今年也只剩4周了\n感觉一眨眼就要迎来2027年了呢。',
    '今日もこの後から配信する！\n\nこの木なんの木のCMの歌がなくなってメロディだけになるらしい。\n皆がVの歌って言ってる歌の元ネタの歌なんだけど50年以上前からある歌なんだって。':
        '今天也接下来就开播！\n\n听说「这是一棵什么树」那首CM歌曲要没了，只剩旋律。\n就是大家说的「V之歌」的原曲，据说是一首有50多年历史的老歌了。',
    '今日もこの後から配信する！\n\nゼルダの伝説が映画になるらしい。\nカービィもいつか映画化しないかなあ':
        '今天也接下来就开播！\n\n听说塞尔达传说要拍成电影了。\n卡比不知道什么时候也能电影化呢。',
    '今日もこの後から配信する！\n\nここ最近かなり気温が冷え込んできた。\n日本の気温が下がってるってことはたぶん中国の気温も下がってるよね？\n皆も風邪とかひかないように気を付けて。':
        '今天也接下来就开播！\n\n最近气温降得厉害。\n日本降温的话，中国大概也跟着降温吧？\n大家也注意别感冒了。',
    '今日もこの後から配信する！\n\n東京では朝にかけて雪が降るらしい。\n普段雪が降らない地域で雪が降ると電車や車が大変なことになるんだよね。':
        '今天也接下来就开播！\n\n听说东京早上会下雪。\n平时不太下雪的地方一下雪，电车和汽车就都乱套了呢。',
    '今日もこの後から配信する！\n\n毎年この時期になると家にある要らない物を処分したくなってくる。\n捨てるのが一番早く処分できるんだけど少しでも換金しようとしてフリマサイトに出品しちゃうんだよね。\nそしてなかなか売れなくて荷物が片付かないんだよ。':
        '今天也接下来就开播！\n\n每年到了这个时节，就会想把家里不要的东西处理掉。\n扔掉其实最快，可总想着多少能换点钱，就挂到二手交易网站上，\n结果一直卖不出去，东西也清不掉。',
    '今日もこの後から配信する！\n\nクリスマスイブだけどまあ普通に配信します':
        '今天也接下来就开播！\n\n虽然是平安夜，不过就照常直播啦。',
    '今日もこの後から配信する！\n\n今日はクリスマスだけど私は今も10月12日分の特典を作っている最中だよ。\nなるべく早く届けられるようにしたいんだけど待たせてすみません。\nプレゼント配布中のサンタの気分もこんな感じなのかも。早く届けたいんだけどね。':
        '今天也接下来就开播！\n\n今天是圣诞节，不过我现在还在做10月12号那批特典哦。\n想尽量早点送到，让大家久等不好意思。\n发礼物时的圣诞老人大概也是这种心情吧。真想快点寄出去呢。',
}


# 10-23～11-04 早期场次与 12-25 的动态：采集服务上线前 / 导出前漏抓，
# 2026-12-25 用 danmaku-it/accounts 里的有效登录态从 B 站 space 动态接口补抓。
# 手机库里没有这几条，导出时并入；若以后库里出现同 id，以库内记录为准去重。
BACKFILL_ROWS = [
    {'dyn_id': '1262062877115678721', 'mid': 2094031249, 'pub_ts': 1792685312, 'dyn_type': 'DYNAMIC_TYPE_DRAW', 'text': '今日もこの後から配信する！\n\nもう10月も下旬なのに気温高い日が続くなぁ', 'text_trans': '今天也接下来就开播！\n\n明明都十月下旬了，气温还一直在走高啊', 'pics': '[]', 'jump_url': '//www.bilibili.com/opus/1262062877115678721', 'fetched_at': 1798132800},
    {'dyn_id': '1263547131887616035', 'mid': 2094031249, 'pub_ts': 1793030892, 'dyn_type': 'DYNAMIC_TYPE_DRAW', 'text': '今日もこの後から配信する！\n\nいやもうなんか本当に気圧が低すぎてやばいな\nまあ普通に配信するけど', 'text_trans': '今天也接下来就开播！\n\n哎呀真是气压低得离谱啊\n不过还是照常直播啦', 'pics': '[]', 'jump_url': '//www.bilibili.com/opus/1263547131887616035', 'fetched_at': 1798132800},
    {'dyn_id': '1264288481920679991', 'mid': 2094031249, 'pub_ts': 1793203501, 'dyn_type': 'DYNAMIC_TYPE_DRAW', 'text': '今日もこの後から配信する！\n\n日本では一気に気温が下がった感じがする。\n北海道では雪が降ったらしい。\n中国も寒い地方ではもう雪が降ってるのかな', 'text_trans': '今天也接下来就开播！\n\n感觉日本一下子冷下来了。\n听说北海道下雪了。\n中国冷的地方是不是也已经下雪了呢', 'pics': '[]', 'jump_url': '//www.bilibili.com/opus/1264288481920679991', 'fetched_at': 1798132800},
    {'dyn_id': '1264660103984840712', 'mid': 2094031249, 'pub_ts': 1793290026, 'dyn_type': 'DYNAMIC_TYPE_DRAW', 'text': '今日もこの後から配信する！\n\n私信返事とかいろいろ遅れていて申し訳ないです。\n毎日物凄い勢いで送りまくってるのでかなり気長に待っていただけるとありがたいです！', 'text_trans': '今天也接下来就开播！\n\n私信回复之类的都拖了很久，非常抱歉。\n大家每天都拼命地给我发消息，能耐心等我回就太好了！', 'pics': '[]', 'jump_url': '//www.bilibili.com/opus/1264660103984840712', 'fetched_at': 1798132800},
    {'dyn_id': '1265402239949733891', 'mid': 2094031249, 'pub_ts': 1793462818, 'dyn_type': 'DYNAMIC_TYPE_DRAW', 'text': '今日もこの後から配信する！\n\nそういえばみんなはハロウィンってやった？\nスマホゲーのイベントとかそういうのはやった人多そうだけど', 'text_trans': '今天也接下来就开播！\n\n说起来，大家过万圣节了吗？\n手游活动之类的，好像还是有不少人参加了吧', 'pics': '[]', 'jump_url': '//www.bilibili.com/opus/1265402239949733891', 'fetched_at': 1798132800},
    {'dyn_id': '1265773209161039895', 'mid': 2094031249, 'pub_ts': 1793549191, 'dyn_type': 'DYNAMIC_TYPE_DRAW', 'text': '今日はこの後から配信する！\n\n次回の配信は2日の中国時間18時頃？になるかも\n3日早朝から用事があるのでいつもの時間に配信できない。', 'text_trans': '今天接下来就开播！\n\n下次直播可能会在2号中国时间18点左右？\n因为3号一大早有事，没办法在平时的时间播。', 'pics': '[]', 'jump_url': '//www.bilibili.com/opus/1265773209161039895', 'fetched_at': 1798132800},
    {'dyn_id': '1266051909563711506', 'mid': 2094031249, 'pub_ts': 1793614081, 'dyn_type': 'DYNAMIC_TYPE_DRAW', 'text': '今日は今から配信する！\n\n昨日も告知したけど3日早朝から用事があるのでこの後数分後から始めます。', 'text_trans': '今天现在就开始直播！\n\n昨天也通知过了，因为3号一大早有事，所以等几分钟后就开始。', 'pics': '[]', 'jump_url': '//www.bilibili.com/opus/1266051909563711506', 'fetched_at': 1798132800},
    {'dyn_id': '1266515143299170304', 'mid': 2094031249, 'pub_ts': 1793721936, 'dyn_type': 'DYNAMIC_TYPE_DRAW', 'text': '今日もこの後から配信する！\n\n日に日に気温下がってる感じするけど真冬になったらもっと気温下がるんだよね。\nでも夏の暑さよりはましかなって思う。', 'text_trans': '今天也接下来就开播！\n\n感觉一天比一天冷了，到了隆冬气温还会更低吧。\n不过觉得比起夏天的酷热还是好点。', 'pics': '[]', 'jump_url': '//www.bilibili.com/opus/1266515143299170304', 'fetched_at': 1798132800},
    {'dyn_id': '1285441917424762897', 'mid': 2094031249, 'pub_ts': 1798128669, 'dyn_type': 'DYNAMIC_TYPE_DRAW', 'text': '今日もこの後から配信する！\n\n今日はクリスマスだけど私は今も10月12日分の特典を作っている最中だよ。\nなるべく早く届けられるようにしたいんだけど待たせてすみません。\nプレゼント配布中のサンタの気分もこんな感じなのかも。早く届けたいんだけどね。', 'text_trans': '今天也接下来就开播！\n\n今天是圣诞节，不过我现在还在做10月12号那批特典哦。\n想尽量早点送到，让大家久等不好意思。\n发礼物时的圣诞老人大概也是这种心情吧。真想快点寄出去呢。', 'pics': '[]', 'jump_url': '//www.bilibili.com/opus/1285441917424762897', 'fetched_at': 1798132800},
]


def clean(s):
    return INVISIBLE.sub('', str(s or '')).strip()


def fetch_rows(ssh, db, mid):
    if ssh:
        # 整段代码用单引号包住给远端 shell；片段里只用双引号，避免引号打架
        code = "python3 -c '" + REMOTE.format(cols=json.dumps(COLS), mid=int(mid)) + "'"
        out = subprocess.check_output([*phone.export_command(ssh), code], text=True)
    else:
        if not db or not os.path.exists(db):
            raise SystemExit('找不到 capture.db：%r（或用 --ssh 指定手机）' % db)
        db = os.path.normpath(db).replace('\\', '/')
        code = LOCAL.format(db=db, cols=COLS, mid=int(mid))
        out = subprocess.check_output([sys.executable, '-c', code], text=True)
    rows = json.loads(out)
    if not isinstance(rows, list):
        raise SystemExit('动态查询返回的不是列表')
    return rows


def normalize(rows):
    items = []
    for r in rows:
        ts = int(r.get('pub_ts') or 0)
        if not ts:
            continue
        dt = datetime.datetime.fromtimestamp(ts)
        pics = r.get('pics') or '[]'
        if isinstance(pics, str):
            try:
                pics = json.loads(pics)
            except (TypeError, ValueError):
                pics = []
        jp, zh = clean(r.get('text')), clean(r.get('text_trans'))
        # B 站没给机翻的，用上面的补丁表按原文补人工译文
        if jp and not zh:
            zh = DYNAMIC_ZH_FIXES.get(jp, '')
        # LIVE_RCMD 这类开播推送没有正文也没有图，挂到日记里会变成空卡片
        if not jp and not zh and not pics:
            continue
        url = clean(r.get('jump_url'))
        if url.startswith('//'):
            url = 'https:' + url
        elif url.startswith('http://'):
            url = 'https://' + url[len('http://'):]
        items.append({
            'id': str(r.get('dyn_id') or ''),
            'ts': ts,
            'date': dt.strftime('%Y-%m-%d'),
            'time': dt.strftime('%H:%M'),
            'month': dt.strftime('%Y-%m'),
            'type': clean(r.get('dyn_type')),
            'jp': jp,
            'zh': zh,
            'pics': [p for p in pics if isinstance(p, str) and p] if isinstance(pics, list) else [],
            'url': url,
        })
    items.sort(key=lambda x: x['ts'], reverse=True)
    return items


def main():
    cfg = common.load_config()
    cap = cfg.get('capture', {})
    ap = argparse.ArgumentParser()
    ap.add_argument('--ssh', default=cap.get('ssh') or '', help='auto 自动发现手机，或显式指定其他 SSH 目标，留空读本地库')
    ap.add_argument('--db', default=None, help='本地 capture.db 路径；给了就只读本地库')
    ap.add_argument('--mid', type=int, default=int(cap.get('mid') or 0), help='只导出这位 up 主')
    ap.add_argument('--out', default=os.path.join(cfg['site']['dir'], 'data', 'dynamics.json'))
    args = ap.parse_args()

    if not args.mid:
        raise SystemExit('缺少 mid：在 config.toml [capture] 里填，或传 --mid')
    # 配置了 ssh 就默认读手机；只有显式 --db 才切回本地库（本机库经常是空的）
    use_ssh = bool(args.ssh) and args.db is None
    db = args.db if args.db is not None else (cap.get('db') or '')
    rows = fetch_rows(args.ssh if use_ssh else '', '' if use_ssh else db, args.mid)
    # 补抓的早期动态并进抓取结果（同 id 以库内为准，避免重复）
    known = {str(r.get('dyn_id') or '') for r in rows}
    rows.extend(r for r in BACKFILL_ROWS
                if str(r.get('dyn_id')) not in known and int(r.get('mid') or 0) == args.mid)
    items = normalize(rows)

    text = json.dumps(items, ensure_ascii=False, indent=1) + '\n'
    old = None
    if os.path.exists(args.out):
        with open(args.out, encoding='utf-8') as f:
            old = f.read()
    if old == text:
        print('dynamics: 无变化，%d 条' % len(items))
        return 0
    with open(args.out, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)
    print('dynamics: %d 条 → %s' % (len(items), args.out))
    if items:
        print('范围：%s — %s' % (items[-1]['date'], items[0]['date']))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
