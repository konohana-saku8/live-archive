# live-archive

火羽在 B 站直播的逐字稿档案。数据来自两端：LiveTranslate（系统音频 → 日语 ASR → 当前用 DeepSeek 翻译）写本机的 `TranslationHistory`；当前采集端 live-capture（手机 Termux 常驻服务，收 B 站弹幕 / SC / 礼物 / 动态、切场次并录录像）写手机上的 `capture.db`，动态与趋势数据直接从那里导出，近期的 SC / 弹幕校对也查那份库。本机库里早期的 `sc_message` / `danmaku` / `room_event` 是旧采集器 danmaku-it 留下的历史数据。本仓库只保存整理后的结果，不入库数据库本身。

整个链路（三个项目、库表结构、切场规则、已知坑、备份与重建）见 [AGENT.md](AGENT.md) 及其文档地图；本文件只讲站点本身。

站点：https://konohana-saku8.github.io/live-archive/

## 结构

```
AGENT.md                 入口与文档地图（指向 docs/ 下各专题），优先读这份
docs/                    维护文档（不在站点发布）
  rules/                 写作口径、摘录与引用规范、直播间梗与文化
  pipeline/              枢纽库、采集与翻译、工作流与恢复
  site/                  站点与工具链、前端、编辑器方案
  notes/                 坑与待确认
config.toml              本机配置（db 路径、切场阈值、时间窗），**不入库**
config.example.toml      配置模板：复制成 config.toml 后按机器修改
package.json             Vite 8（Rolldown）构建、图表及公式等依赖
vite.config.mjs          dev server 与 dist 构建配置；构建前自动跑 tools/generators/gen_data.py
site/
  index.html             页面骨架，构建时替换 {{TITLE}} {{DESC}} {{STREAMER}}
  assets/                app.js（应用入口）、style.css、search.mjs（检索索引查询）、stats-charts.js（图表）
    core/                路由、数据加载、页面生命周期、日历和格式化
    pages/               首页、存档、日记、摘录、数据、支线、番外、关于
    features/            搜索浮层、逐字稿、分享卡片、导航、音乐和离线支持等
  brand/                 头像与 favicon
  data/
    profile.json         主播名、标题、站点描述
    diary.json           直播日记（人工整理的每场摘要，按 date 挂到场次）
    quotes.json          人工整理的对话摘录（按 date + 时间戳挂到对应场次）
    sessions/*.json       每场直播一份：话题带、目录、逐条记录
    subs/*.json           双语字幕轨（按场次分文件，随站点发布）
tools/
  common.py              配置、数据库读取、会话切分、话题分类
  fixes/                 校勘：asr_fixes（全局校正）、overrides（单行覆盖）、time_fixes（时间戳）、writeback_overrides（回写 DB）
  exporters/             导出：export（逐字稿）、export_subs（字幕）、export_dynamics（动态）、export_stats / merge_stats（数据页统计）
  generators/            数据产出：gen_data（.build 数据）、gen_rhythm（整场节奏历史）、prepare_art（装饰图）
  build/                 构建发布：build（Vite 构建）、publish（导出→校验→提交）、render_formulas（公式预渲染）
editor/
  server/                本地编辑器后端（server.py + pull.py 拉取手机库）
  web/                   编辑器页面（index.html / app.js / style.css / icon.png）
  desktop/               Electron 桌面壳（npm run editor）
.build/                  构建前的数据暂存，不入库（gen_data.py 生成）
```

## 日常用法

**直播结束后在本地手动整理一次。** 导出、构建并提交到本地，确认后在仓库根目录运行
`git push origin main`。GitHub Pages 和 Cloudflare Workers 在下一个发布窗口更新，也可以手动发布。
**不要跑 `publish.cmd --push` / `python tools/build/publish.py --push`**：它会重跑 export + build，并自动 commit
一个只有时间戳的 data 提交；AI 收尾时 `dist/` 已最新，直接 push 即可。origin 的 fetch/push 走 443
（`ssh://git@ssh.github.com:443/...`）。编辑器 Pull 和手机导出通过 live-capture 自动发现地址，首次配置和排错见 [手机连接](docs/pipeline/PHONE.md)。
入口与流程见 [.skills/live-archive-daily/SKILL.md](.skills/live-archive-daily/SKILL.md)。

入口：

```bat
publish.cmd                :: 导出 + 构建 + 本地提交（不推送，等 review）
publish.cmd --push         :: 旧入口，不推荐；确认后请直接 git push origin main
publish.cmd --force        :: 刚下播就想发，跳过静默判断
publish.cmd --dry-run      :: 只报告会改什么，不写文件、不提交
```

底层脚本：

```bash
python tools/exporters/export.py         # 从数据库同步场次（幂等，内容没变不落盘）
npm run dev                              # 开发模式：http://localhost:8799/（改数据自动重产）
npm run build                            # 生成 dist/（等价于 python tools/build/build.py）
node tools/build/check_search.mjs        # 构建后对照全库扫描、分片指纹和统计源数据
python -m http.server 8799 -d dist       # 预览构建产物，固定 8799（占住 dist/，重建前先停）
python tools/build/publish.py            # 导出 → 构建校验 → commit（默认不推送）
python tools/build/publish.py --push     # 旧入口，不推荐（会重跑 export+build 并加时间戳 data 提交）
```

首次使用先初始化模型子模块，安装依赖并复制配置模板。

```bat
git submodule update --init
npm install
copy config.example.toml config.toml
```

`config.toml` 只留在本机（已在 `.gitignore`），CI 没有它时使用内置默认值。
`vite.config.mjs` 在 dev/build 启动时会自动调用 `tools/generators/gen_data.py` 产出 `data.js` 与字幕轨，
所以不需要单独执行；数据改动也会触发整页刷新。

`publish.py` 的判断顺序：最后一条记录静默不足 `quiet_min`（默认 10 分钟）就认为还在直播，直接退出；
导出后数据无变化则不提交；**默认不推送**——本地提交后由人工 review。实际推送一律手动
`git push origin main`，不要用 `--push`（会重跑 export + build 并产生只有时间戳的 data 提交）；
也别开 `[publish] auto_push`。所有动作记录在 `.state/publish.log`。

发布后约 40 秒生效。看到新内容再刷新页面，若仍是旧数据，多半是浏览器缓存——
`data.js` 带内容哈希，正常情况下会自动失效。

## 数据规则

- 相邻记录间隔超过 30 分钟视为新的一场（跨零点的场次不会被拆开）。
- 少于 20 条的片段当作误录，不进站点。
- 只收**开场时间**落在 `config.toml` 的 `time_window`（默认 `23:30-01:30`，跨零点）内的场次，白天的游戏实况自动跳过；傍晚开播的正式场次登记在 `time_window_keep` 里。留空字符串 = 不过滤。
- 话题按 `tools/common.py` 里的关键词表归类；表是按这批直播的具体内容调的，属于经验规则，不是通用分类器。
- 逐字稿保留识别原文；`quotes.json` 里的摘录做过断句、明显错字与语序的校正，两者会有细微差异。
- 摘录按「段」收录：一般连同引出它的那句观众发言或当时语境一起保留，不做单句截取，也不作评价。
- 校对译文时以 `sc_message` 为准：`message` 是观众手写的原文，`message_trans` 是 B 站官方译文；ASR + 机器翻译会错，SC 不会。逐字稿里混着几代翻译器（早期 `OpenAI`、随后 `hunyuan-mt-chimera-7b`，现在 LiveTranslate 已切到 DeepSeek），记录里保留当时的 `ApiUsed`，对比时注意区分。

## 火羽团子

番外预览和「明日へ」共用 [hinome-dango](https://github.com/konohana-saku8/hinome-dango)。
`npm run dev` 和 `npm run build` 读取 `vendor/hinome-dango` 子模块。拉取网站更新后运行 `git submodule update --init` 同步到锁定的版本。

联调时将两个仓库放在同一父目录，在网站目录运行 `npm run dev:dango`，即可直接预览 `../hinome-dango/models` 中未提交的修改。
选定模型版本后，在网站目录执行以下命令，即可用本地提交更新子模块并验证正式构建。

```sh
git -C vendor/hinome-dango fetch ../../../hinome-dango HEAD
git -C vendor/hinome-dango switch --detach FETCH_HEAD
npm run build
git add vendor/hinome-dango
```

推送网站前，先将对应的模型提交推送到模型仓库，确保 GitHub Actions 可以拉取。无需发布 Release。

## 部署

[Deploy archive](.github/workflows/pages.yml) 每天北京时间 **00:00、12:00** 检查 `main`。
有站点或构建配置变更时，工作流发布 GitHub Pages，并将同一提交同步到 `release`，由 Cloudflare Workers 独立构建。
平时只推送 `main`。需要立即发布时，
在 [Actions → Deploy archive](https://github.com/konohana-saku8/live-archive/actions/workflows/pages.yml)
选 **Run workflow**，使用 `main`。CI 沿用仓库中的 `site/data/subs`，无需本地数据库。

GitHub Pages 的 Source 选 **GitHub Actions**。Cloudflare 只监听 `release`，关闭预览构建，详见[站点部署说明](docs/site/SITE.md#cloudflare-workers)。

## 说明

语音识别存在错漏，人名、专有名词、梗经常识别错误。本仓库不做二次判断，原文与译文逐条保留，
可对照场次时间回查。
