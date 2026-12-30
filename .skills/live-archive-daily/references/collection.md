# 场次导出与手机数据

## 1. 定位新场次

```bash
cd D:/HibaneHinome/live-archive && python tools/exporters/export.py
```

导出幂等（内容没变不落盘）。末行 `清掉` 必须是 0。出现「移除」立刻停，先查 DB 路径 / 时间窗 / 切场配置，别继续构建。末尾记录距今不足 10 分钟说明可能还在播，先告诉用户。见 [WORKFLOW.md](../../../docs/pipeline/WORKFLOW.md)。

## 3. 按直播平台核对动态

### YouTube 场

1. 找到ひのめ本场 YouTube 回放，记下视频 ID 和实际直播起止时间。录制有时晚于开播，回放补录日期也可能与直播日期不同。
2. 运行 `node tools/exporters/export_x.mjs --user hinomedayo --limit 15 --headless`，检查 `.data/x/hinomedayo.json` 中本人发布的预告和下播感想。若抓取失败或文字截断，打开 [@hinomedayo 的公开主页](https://x.com/hinomedayo) 和原帖核对。历史场还可查 `.data/x/hinomedayo_posts.jsonl`。凭据和原始缓存留在本地。
3. 按视频链接、游戏内容、发帖时刻核实两条帖子的归属。日期统一按北京时间（比日本慢一小时），留意前一天的预告和跨午夜的感想。若有多条预告，优先选直链本次直播、附本人留言的那条。
4. 按[日记格式](diary.md)收录。交付前再查一次缺失的帖子，仍未核实就只收已核实的一侧，并说明缺哪条、为何未收录。不要用逐字稿补写推文。

### B 站场与手机统计

单独刷新统计从此处开始。只查引用时只需连接与只读查询。

编辑器 Pull 和导出共用 [自动发现与 SSH 身份核验](../../../docs/pipeline/PHONE.md)。用 `python tools/phone.py` 验证连接。优先验证上次地址、Windows 同一 MAC 的邻居记录，再尝试 UDP 8766。若 UDP 无应答且已知手机当前 IP，用 `python tools/phone.py --ip 手机当前IP` 核验并更新缓存。健康接口的 `lan_ip` 可能过期，主机密钥不匹配时停止并核实设备。

```bash
python tools/exporters/export_dynamics.py --ssh auto  # 先更新动态
python tools/phone.py --python < query.py             # 可选，传入只读查询脚本（bash）
# PowerShell 可用 Get-Content -Raw -Encoding utf8 query.py | python tools/phone.py --python
```

`stats.json` 包含 `hinome-events` 的历史场次。只跑 `export_stats.py` 会丢失历史融合部分。先导出动态，再依次执行以下命令。

```bash
python -c "from pathlib import Path; Path('.state').mkdir(exist_ok=True)"
python tools/exporters/export_stats.py --ssh auto --uid-dump .state/_uid_dump.json --base-out .state/_stats_base.json  # 同时导出四类 uid 集合与纯手机库场次快照
python tools/exporters/merge_stats.py --hinome ../hinome-events --uid-dump .state/_uid_dump.json --base .state/_stats_base.json  # 用纯手机库快照融合重算
```
（路径相对 live-archive 仓库根，hinome-events 在上一级。融合约几秒到 3 分钟。同一天重叠用我们自己的数据，金额单位两边不同由脚本换算。）
**`--base-out` / `--base` 不能省**：`stats.json` 已是上一次的融合产物，直接拿它当 merge 的 base 会把新场次丢掉（新场次的 uid 在 dump 里但 merge 只按 base 的场次 key 找）。`--base-out` 导出的才是当次纯手机库场次。

`export_stats.py` 会读取本次 `dynamics.json`。两项导出都不改 sessions，构建也不会刷新统计。合并后确认最新和历史场次都在，`stats.json` 的 `updated` 可能单独变化。

手机离线时保留原有数据，报告跳过项，继续日记、摘录和构建。不要猜测缺失的观众姓名或引用。合并失败时不能发布纯手机快照。

查库连接串用 `file:<path>?mode=ro`。时间参数**必须带日期**（`strptime("2026-12-12 "+hms, "%Y-%m-%d %H:%M:%S")`），只写时分秒会得到 1900 年负时间戳、查询结果必然 0 条，容易误判「没采到」。见 [DATABASE.md](../../../docs/pipeline/DATABASE.md) 与 [EXCERPT_RULES.md 第 4 条](../../../docs/rules/EXCERPT_RULES.md)。


中场休息超过 30 分钟导致错误切场时，核对 `config.toml` 的 `gap_min` 后重导。跨零点用开播时间加时长算结束时间。
