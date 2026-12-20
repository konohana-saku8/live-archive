---
name: live-archive-daily
description: 火羽（hibane-hinome）直播结束后的收尾流程——定位新场次、读完整逐字稿、写「今日直播」日记、挑摘录并挂引用、构建校验、起本地服务交给用户看，最后等人工 review 再推送。当用户说「整理今天的直播」「今天直播总结一下」「收尾」「这场完了」「挑点摘录」「发今天的」「live-archive 更新一下」时使用。关键词：直播收尾、今日直播、日记、摘录、逐字稿、live-archive。
---

# 直播收尾（live-archive）

把一场直播从数据库搬到站点上，产出三样东西：**逐字稿**由脚本导出（禁止手改），**日记**和**摘录**由人工读完全文后写定（禁止脚本自动概括），外加从手机库刷新**数据页**趋势。每场都要走完，一场不落。

> **这是入口，不是规范副本。**一切口径以仓库文档为准；与旧的用户级 skill 冲突时也以仓库为准。按顺序读：
>
> 1. [AGENT.md](../../AGENT.md) — 文档地图
> 2. [WRITING-RULES.md](../../docs/rules/WRITING-RULES.md) — 25 条写作口径（第 24、25 条是摘要人工审核与摘录硬检查）
> 3. [EXCERPT_RULES.md](../../docs/rules/EXCERPT_RULES.md) — 摘录与引用规范（第 4 条讲引用怎么找）
> 4. [WORKFLOW.md](../../docs/pipeline/WORKFLOW.md) — 下播工作流
> 5. [SITE.md](../../docs/site/SITE.md) — 命令、数据 schema、产物校验

## 硬性规则

1. **不推送。** 除非用户明说「推送 / push / 发上去 / 上线」，一律只到本地提交为止。
2. **不改逐字稿原文。** `site/data/sessions/*.json` 是机器导出记录；硬错走 `tools/fixes/asr_fixes.py::FIXES`，数据库原始记录也不手改。
3. **摘要与摘录人工审核。** `diary.json` 的 `summary` / `title`、摘录的选段与 `title` / `note` 都人工读完全文写定；脚本只做机械搬运（写 JSON、按 `sel` 重建正文、导出、构建）。
4. **引用按她真正念到 / 回应的时刻定位**，不能用 SC / 弹幕的发出时刻；SC 和弹幕都要搜。见 [EXCERPT_RULES.md 第 4 条](../../docs/rules/EXCERPT_RULES.md)。
5. **人名按手机库 `sc_message.uname` 校准**，日记分 `scNames` / `dmNames`；开播前动态必须进日记（`export_dynamics.py` → `diary[].dyn`）。
6. **tag 不设白名单**：2–4 字、同类同名；`人生` `劝解` `吐槽` `科普` `自嘲` `努力` 等只是常用值，遇到新类别直接新造。
7. **一次改动一次提交。** 用户还没确认上一批就别顺手带别的改动。

## 流程骨架

### 1. 定位新场次

```bash
cd D:/HibaneHinome/live-archive && python tools/exporters/export.py
```

导出幂等（内容没变不落盘）。末行 `清掉` 必须是 0；出现「移除」立刻停，先查 DB 路径 / 时间窗 / 切场配置，别继续构建。末尾记录距今不足 10 分钟说明可能还在播，先告诉用户。见 [WORKFLOW.md](../../docs/pipeline/WORKFLOW.md)。

### 2. 读完整逐字稿

从 `TranslationHistory` 按场次的 `start + dur*60` 导出全文到 `.state/_dump_*.txt` 并**分段读完**（几百行）。逐条标：专名 / 同音 ASR 误识、机器译文翻反、这条在回应哪条 SC / 弹幕。跳过段落一定会出错。见 [AGENT.md 第 2 节](../../AGENT.md) 与 [WRITING-RULES.md 第 24、25 条](../../docs/rules/WRITING-RULES.md)。

### 3. 取手机库的 SC 与动态，并更新数据页

编辑器 Pull 和导出共用 [自动发现与 SSH 身份核验](../../docs/pipeline/PHONE.md)。用 `python tools/phone.py` 验证连接。优先验证上次地址、Windows 同一 MAC 的邻居记录，再尝试 UDP 8766。若 UDP 无应答且已知手机当前 IP，用 `python tools/phone.py --ip 手机当前IP` 核验并更新缓存。健康接口的 `lan_ip` 可能过期，主机密钥不匹配时停止并核实设备。

```bash
python tools/exporters/export_dynamics.py --ssh auto  # 先更新动态
python tools/phone.py --python < query.py             # 可选，传入只读查询脚本（bash）
# PowerShell 可用 Get-Content -Raw -Encoding utf8 query.py | python tools/phone.py --python
```

**2026-12 起 stats.json 含 hinome-events 融合的历史场次（10-03 起共 72 场）**：`export_stats.py` 只导出手机库（36 场），
直接跑会把融合部分冲掉。更新数据页的完整顺序是：
```bash
python -c "from pathlib import Path; Path('.state').mkdir(exist_ok=True)"
python tools/exporters/export_stats.py --ssh auto --uid-dump .state/_uid_dump.json --base-out .state/_stats_base.json  # 同时导出四类 uid 集合与纯手机库场次快照
python tools/exporters/merge_stats.py --hinome ../hinome-events --uid-dump .state/_uid_dump.json --base .state/_stats_base.json  # 用纯手机库快照融合重算
```
（路径相对 live-archive 仓库根，hinome-events 在上一级；融合约几秒到 3 分钟。同一天重叠用我们自己的数据，金额单位两边不同由脚本换算。）
**`--base-out` / `--base` 不能省**：`stats.json` 已是上一次的融合产物，直接拿它当 merge 的 base 会把新场次丢掉（新场次的 uid 在 dump 里但 merge 只按 base 的场次 key 找）。`--base-out` 导出的才是当次纯手机库场次。

**数据页这一步有先后依赖**：`export_stats.py` 会读刚生成的 `dynamics.json`（开播与动态时刻图），必须先跑 `export_dynamics.py` 再跑它；两者都不跑 `export.py`，也不改 sessions。命令幂等，内容没变不重写文件；每次重跑会更新 `stats.json` 的 `updated` 字段（提交噪声，属预期）。**手机离线时跳过这两步并在汇报里说明，不阻断**写日记 / 挑摘录 / 构建等其他收尾工作——数据页落后一天不影响逐字稿与摘录。它是唯一需要从手机 capture 库更新的站点数据，`npm run build` 不跑它。

查库连接串用 `file:<path>?mode=ro`；时间参数**必须带日期**（`strptime("2026-12-12 "+hms, "%Y-%m-%d %H:%M:%S")`），只写时分秒会得到 1900 年负时间戳、查询结果必然 0 条，容易误判「没采到」。见 [DATABASE.md](../../docs/pipeline/DATABASE.md) 与 [EXCERPT_RULES.md 第 4 条](../../docs/rules/EXCERPT_RULES.md)。

### 4. 写日记

`site/data/diary.json` 是 list，**最新放最前面**。人工读完全文后写 `title` / `tagline` / `body` / `summary`；按库补 `scNames` / `dmNames`（SC 与弹幕两种样式别混）；动态由 `gen_data.py` 按日期挂到 `diary[].dyn`。正文里提到的原句直接贴日语原句 + 译文，不概括成简介式表述。见 [WRITING-RULES.md](../../docs/rules/WRITING-RULES.md)。

### 5. 挑摘录、挂引用

`site/data/quotes.json` 按 `date` + `t` 时间正序插入（不是追加末尾）。每条写 `session` / `sel`（records 下标 + 时间戳）/ `title` / `tag` / `tags` / `note` / `refs`。硬检查：中间不剔除、结尾是真结尾、全段同话题。`refs` 可多条混排，SC / 弹幕都按她真正念到的时刻匹配。ASR 硬错改 `tools/fixes/asr_fixes.py::FIXES` 后重导，不改 JSON 里的逐字稿快照。见 [EXCERPT_RULES.md](../../docs/rules/EXCERPT_RULES.md)、[SITE.md 数据 schema](../../docs/site/SITE.md)。

### 6. 构建并校验

```bash
node --check site/assets/app.js && python tools/build/build.py
```

不能有 `!! 找不到对应场次的摘录` 警告；产物场次数 / 摘录数要与预期一致，`meta.quoteCount` 等于 `dist/quotes.json` 条数。字幕索引只有 `updated` 时间戳噪声时 `git checkout -- site/data/subs/index.json`。见 [SITE.md](../../docs/site/SITE.md)。

### 7. 起服务交用户看

```bash
cd D:/HibaneHinome/live-archive/dist && python -m http.server 8799
```

后台起，用 `present_files` 传 `http://localhost:8799/`。**不做截图自查、不评价页面观感**，交给用户判断。固定 8799；它占住 `dist/`，下次 `build.py` 前必须先停；用户还在看时不要重建。

### 8. 本地提交，等 review

`git add ... && git commit -m "..."`，**不加 push**。汇报：关键数字（时长 / 条数 / 日记标题 / 新增摘录表）、`git status -sb` 的 ahead 数，并明确说「没有推送」。

### 9. 推送（仅在用户明说时）

```bash
cd D:/HibaneHinome/live-archive && git push origin main
```

origin 走 443（`ssh://git@ssh.github.com:443/...`）；`dist` 已最新时**不要跑 `publish.py --push`**，它会重跑 export + build 并自动 commit 一个只有时间戳的 data 提交。推完等约 40 秒生效。

## 已知坑

| 现象 | 处理 |
|---|---|
| `build.py` 删目录失败 | `dist/` 被 8799 的 http.server 占住，先停服务 |
| 场次被拆成两场 | 中场休息 > 30 分钟，调 `config.toml` 的 `gap_min`；不手改 JSON |
| 跨零点查不到记录 | 用 `start + dur*60` 算 end，不要用当天 24:00 |
| 摘录挂不上场次 | `t` 写错或与场次 `date` 不一致，看构建警告 |
| 本地与 CI 哈希不一致 | CRLF/LF 差异，`build.py` 已统一写 LF |
| 手机库连不上 | 先用 `python tools/phone.py` 诊断，离线时保留已有统计，记录跳过原因 |
| SC 只在 SC 里搜不到 | 提问可能来自弹幕；SC 和弹幕都要搜 |
| 查库 0 条但明明有 | 时间参数没带日期，见流程第 3 步 |
| 数据页图表没更新 | `export_stats.py` 没跑或手机离线；它不进 `npm run build`，且须在 `export_dynamics.py` 之后 |

更多见 [PITFALLS.md](../../docs/notes/PITFALLS.md) 与 [WORKFLOW.md](../../docs/pipeline/WORKFLOW.md)。
