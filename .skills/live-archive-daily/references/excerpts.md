# 摘录与观众引用

单独挑摘录也要按[第 2 步](diary.md)读完目标场次，按[第 3 步](collection.md)核对 SC 和弹幕。

## 5. 挑摘录、挂引用

`site/data/quotes.json` 按 `date` + `t` 时间正序插入（不是追加末尾）。每条写 `session` / `sel`（records 下标 + 时间戳）/ `title` / `tag` / `tags` / `note` / `refs`。硬检查：中间不剔除、结尾是真结尾、全段同话题。`refs` 可多条混排，SC / 弹幕都按她真正念到的时刻匹配。ASR 硬错改 `tools/fixes/asr_fixes.py::FIXES` 后重导，不改 JSON 里的逐字稿快照。见 [EXCERPT_RULES.md](../../../docs/rules/EXCERPT_RULES.md)、[SITE.md 数据 schema](../../../docs/site/SITE.md)。

网页展示倒序不改变源数据正序。若匹配不到场次，核对 `session`、`date`、`t` 与 `sel`，再[构建校验](validation.md)。
