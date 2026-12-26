---
name: live-archive-daily
description: 火羽（hibane-hinome）直播结束后的收尾流程——定位新场次、读完整逐字稿、写「今日直播」日记、挑摘录并挂引用、构建校验、起本地服务交给用户看，最后等人工 review 再推送。当用户说「整理今天的直播」「今天直播总结一下」「收尾」「这场完了」「挑点摘录」「发今天的」「live-archive 更新一下」时使用。关键词：直播收尾、今日直播、日记、摘录、逐字稿、live-archive。
---

# 直播收尾（live-archive）

完整收尾逐场执行下表。单项任务只读对应阶段及必要前置步骤。命令在仓库根目录执行。以用户当次要求和仓库规范为准，查文档位置时再读 [AGENT.md](../../AGENT.md)。

## 硬性规则

1. **不推送。** 除非用户明说「推送 / push / 发上去 / 上线」，一律只到本地提交为止。
2. **不改逐字稿原文。** `site/data/sessions/*.json` 是机器导出记录。硬错走 `tools/fixes/asr_fixes.py::FIXES`，数据库原始记录也不手改。
3. **摘要与摘录人工审核。** `diary.json` 的 `summary` / `title`、摘录的选段与 `title` / `note` 都人工读完全文写定。脚本只做机械搬运（写 JSON、按 `sel` 重建正文、导出、构建）。
4. **引用按她真正念到 / 回应的时刻定位**，不能用 SC / 弹幕的发出时刻。SC 和弹幕都要搜。见 [EXCERPT_RULES.md 第 4 条](../../docs/rules/EXCERPT_RULES.md)。
5. **人名按手机库 `sc_message.uname` 校准**，日记分 `scNames` / `dmNames`。开播前动态必须进日记（`export_dynamics.py` → `diary[].dyn`）。
6. **tag 不设白名单**，2–4 字、同类同名。`人生` `劝解` `吐槽` `科普` `自嘲` `努力` 等只是常用值，遇到新类别直接新造。
7. **一次改动一次提交。** 用户还没确认上一批就别顺手带别的改动。

## 按阶段读取

| 步骤 | 任务与完成条件 | 操作说明 |
| --- | --- | --- |
| 1 | 导出新场次。发现误删立即停查，可能仍在播时先告知用户。 | [采集](references/collection.md) |
| 2 | 分段读完目标场次全文，标记误识、误译和回应位置。 | [全文与日记](references/diary.md) |
| 3 | 核对手机库，依次导出动态、纯手机统计快照、融合历史。离线保留旧统计并报告，继续其余工作。 | [采集](references/collection.md) |
| 4 | 日记最新在前，核对人名、动态与原话。 | [全文与日记](references/diary.md) |
| 5 | 摘录按时间正序入库，核对选段完整性和观众引用。 | [摘录](references/excerpts.md) |
| 6 | 构建并核对产物数量、场次匹配和改动范围。 | [校验](references/validation.md) |
| 7 | 需要预览时复用 8799 服务。 | [校验](references/validation.md) |
| 8 | 本地提交本批改动，汇报数字和审核入口。 | [交付](references/publishing.md) |
| 9 | 仅在用户明确要求推送时执行。 | [交付](references/publishing.md) |

## 收尾检查

- 逐场核对逐字稿、日记、摘录及数据页。列出跳过项、原因与待核对内容。
- 确认构建结果，说明提交及推送状态。单项任务只报告实际完成的范围。
