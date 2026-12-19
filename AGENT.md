# AGENT.md — 火羽直播档案三件套

> **这份文件的用途**：工作区被误删 / 上下文丢失 / 换了新对话之后，从这里按文档地图跳转到各专题，即可把整条链路接回来。

---

## 0. 一句话

三个项目，**一个 SQLite 文件**是唯一的枢纽：`live-archive/.data/translation_history.db`。
LiveTranslate 和 danmaku-it 都往这个库里写，live-archive 从里面读，导出成站点。

```
        LiveTranslate                        danmaku-it
   （WASAPI → VAD → ASR → LLM 翻译）      （B站弹幕/SC 旁路采集）
              │  写 TranslationHistory            │  写 sc_message / danmaku / room_event
              └──────────────┬────────────────────┘
                             ▼
        D:/HibaneHinome/live-archive/.data/translation_history.db   ← 唯一数据源
                             │  只读（mode=ro）
                             ▼
                     live-archive/tools/
                exporters/export.py → site/data/sessions/*.json
                （编辑器 / 人工）→ site/data/quotes.json · diary.json
                                  · overrides.json · tags.json
                generators/gen_data.py → .build/ → build/build.py → dist/
                build/publish.py → 本地 commit →（人工确认）→ git push origin main
                             ▼
             GitHub Pages: https://konohana-saku8.github.io/live-archive/
```

---

## 1. 三个项目

| | 角色 | 路径 | 语言 / 运行环境 | 版本控制 |
|---|---|---|---|---|
| 1 | **最终产物**：B站直播逐字稿档案站点 | `D:/HibaneHinome/live-archive` | Python 3.12+（仅标准库）+ 原生 JS | git，远端 GitHub |
| 2 | **SC / 弹幕收集器**：B站醒目留言旁路采集，用于事后矫正翻译、核对观众发言 | `D:/HibaneHinome/danmaku-it` | Python 3.13（`.venv`）+ PySide6 | **不在 git 里** |
| 3 | **实时翻译**：系统音频 → ASR → LLM 翻译 → 悬浮字幕 | `D:/HibaneHinome/LiveTranslate` | Python 3.11（`.venv`）+ PyTorch + PyQt6 | git |

三者的耦合点只有数据库路径，代码之间**没有任何 import 关系**：

- `LiveTranslate/user_settings.json` → `"history_db_path": "D:/HibaneHinome/live-archive/.data/translation_history.db"`
- `danmaku-it/config.json` → `"database": "D:\\HibaneHinome\\live-archive\\.data\\translation_history.db"`
- `live-archive/config.toml` → `db = "D:/HibaneHinome/live-archive/.data/translation_history.db"`（**工具默认读这份**；`--config` 可覆盖，见 [PITFALLS.md](docs/notes/PITFALLS.md) 坑 1）
- `live-archive/.state/config_data.toml` → 同一份配置的副本，给旧习惯 / 排查用；改完 `config.toml` 记得 `cp config.toml .state/config_data.toml` 同步。

（旧的 C# 库路径不要再指回去；`export.py` 以库为准，指错会删场次。）

### 下播后的入口：编辑器

`editor/` 是下播整理的主入口，但**它只读 `site/data/sessions/*.json`，不会自己从 DB 导出新场次**。所以顺序是：

1. `python tools/exporters/export.py` 把新场次写进 `site/data/sessions/`，确认「清掉 0」。这一步不能省；只在编辑器里等，是等不到新场次的。
2. `npm run editor`。左栏选场次；如果手机端刚采集完，先在上下文抽屉点「拉取手机库」，把新 SC / 弹幕追加到本机 DB（手机需在线；只追加，重复点不会翻倍）。
3. 勾选逐字稿行生成摘录；引用块可挂**多条** SC / 弹幕（`refs` 数组，混排也行），再写 title / tag / note。
4. 改完点「重建站点」，或手动跑 `export.py → export_subs.py → gen_data.py → vite build`。
5. 自查、提交；不 push，除非当场明确要求。

编辑器写入 `site/data/quotes.json`（`session` / `sel` / `tags` / `title`）、`site/data/overrides.json`（逐行修正）和 `site/data/tags.json`；不会回写 DB。要把近期逐字稿修正写回 `TranslationHistory`，用 `python tools/fixes/writeback_overrides.py --since YYYY-MM-DD --dry-run`，确认后去掉 `--dry-run`（默认原文+译文，写前自动备份）。窗口图标是 `editor/web/icon.png`。

### 下播后的入口：AI 收尾

用户说「整理今天的直播 / 收尾 / 这场完了 / 挑点摘录」时，走直接改 JSON 的流程，**不一定要开编辑器**。入口 skill 在 [.skills/live-archive-daily/SKILL.md](.skills/live-archive-daily/SKILL.md)，只给触发词与流程骨架，按顺序读 [WRITING-RULES.md](docs/rules/WRITING-RULES.md)（写作口径）、[EXCERPT_RULES.md](docs/rules/EXCERPT_RULES.md)（引用格式与查找）、[WORKFLOW.md](docs/pipeline/WORKFLOW.md)、[SITE.md](docs/site/SITE.md)。**规范一律以仓库文档为准**，skill 只管触发和索引；当场指定优先。

capture 手机地址**以 `~/.ssh/config` 的 `v20` 为准，不写死 IP**（搬家 / 换网络只改 ssh config）。收尾时要刷新数据页：先 `python tools/exporters/export_dynamics.py` 再 `python tools/exporters/export_stats.py --ssh v20`（后者读前者产出的 dynamics.json，顺序不能倒；都不进 build 链，手机离线就跳过并说明）。默认只本地提交；用户明说后才 `git push origin main`（origin 走 443），不要跑 `publish.py --push`（会重跑 export + build 并自动 commit 只有时间戳的 data 提交）。

---

## 文档地图

细节已拆到下列小文件，按主题取用，不必通读：

| 文档 | 内容 | 什么时候读 |
|---|---|---|
| [DATABASE.md](docs/pipeline/DATABASE.md) | 枢纽库表结构、两代翻译器、SC 矫正锚点 | 校译文、查 SC、写 SQL 前 |
| [SITE.md](docs/site/SITE.md) | 站点目录、命令、Cloudflare、切场、数据 schema | 改导出 / 构建 / 部署 |
| [.skills/live-archive-daily/SKILL.md](.skills/live-archive-daily/SKILL.md) | AI 收尾入口：触发词 → 流程骨架 → 仓库文档索引 | 用户说「整理今天的直播 / 收尾」时 |
| [WRITING-RULES.md](docs/rules/WRITING-RULES.md) | 写作口径 25 条（默认口径，当场指定优先） | 写日记 / 挑摘录前 |
| [EXCERPT_RULES.md](docs/rules/EXCERPT_RULES.md) | 摘录与引用规范（含意译不得冒充原文） | 挑摘录、引用她原话前 |
| [CULTURE.md](docs/rules/CULTURE.md) | 直播间梗、人物、称呼与文化背景 | 校人名 / 判断是不是玩梗 |
| [FRONTEND.md](docs/site/FRONTEND.md) | 装饰图、性能、话题、搜索、日历、时间轴、各视图 | 改前端交互 |
| [EDITOR-PROPOSAL.md](docs/site/EDITOR-PROPOSAL.md) | 本地编辑器：勾选逐字稿生成摘录、单行/全局修正、tag、SC/弹幕上下文 | 下播整理、改摘录或逐字稿前 |
| [COLLECTORS.md](docs/pipeline/COLLECTORS.md) | danmaku-it / LiveTranslate 启动与配置 | 开播、调采集或翻译 |
| [WORKFLOW.md](docs/pipeline/WORKFLOW.md) | 常规工作流与工作区恢复 | 下播整理、环境重建 |
| [PITFALLS.md](docs/notes/PITFALLS.md) | 12 个坑与自查判据 | 动库 / 导出 / 同步前 |
| [OPEN-QUESTIONS.md](docs/notes/OPEN-QUESTIONS.md) | 待确认的开放项 | 改配置口径前 |

以上是维护文档，不在站点发布。引用其他规范一律写成 markdown 链接（方括号标题接圆括号文件名），不要只留裸文件名。

## 6. 环境

| 用途 | 解释器 |
|---|---|
| live-archive 工具 | 系统 `python`（3.13，只用标准库 `tomllib/json/sqlite3`） |
| danmaku-it | `danmaku-it/.venv/Scripts/python.exe`（3.13.7） |
| LiveTranslate | `LiveTranslate/.venv/Scripts/python.exe`（3.11.9，torch 必须 3.11） |

固定端口：本地预览 `8799`（`dist/` 被它占住，重建前必须先停）。

---
