# SITE.md — live-archive 站点与工具链

> 目录结构、命令、Cloudflare 部署、切场规则、数据 schema。前端交互见 [FRONTEND.md](FRONTEND.md)。
> 主入口与文档地图见 [AGENT.md](../../AGENT.md)。

---

## 3. live-archive（最终产物）

### 结构

```
config.toml               本机配置（db 路径、切场阈值、时间窗），不入库
config.example.toml       配置模板：复制成 config.toml 后按机器修改
publish.cmd               一键入口（导出+构建+本地提交）
package.json              Vite 构建依赖（vite 本身）
vite.config.mjs           dev server / dist 构建；启动时自动调 tools/generators/gen_data.py
site/
  index.html              {{TITLE}} {{DESC}} {{STREAMER}} 构建时替换，版本号构建后注入
  assets/app.js           初始化页面路由和全站交互
  assets/core/router.js   前端 hash 路由 #/ #/archive #/diary #/quotes #/stats #/quests #/extras #/christmas #/gate #/dango #/about
  assets/stats-charts.js  数据趋势页的图表模块（renderStats 动态 import）
  assets/style.css
  annual/                 年度报告分片及 manifest.json，每年独立更新
  brand/                 头像、favicon、全站随机氛围底图（--scene 切换）
  data/profile.json       主播名 / 标题 / 描述
  data/diary.json         直播日记（人工写，最新在最前）
  data/dynamics.json      B 站动态（export_dynamics.py 从 live-capture 导出，**禁止手改**）
  data/stats.json         数据趋势页的场次统计快照（export_stats.py 从 live-capture 导出，**禁止手改**，不进 build 链）
  data/quotes.json        摘录（编辑器 / 人工挑，按 session + sel 或 date + t 挂场次）
  data/tags.json          tag 注册表（编辑器写）
  data/overrides.json     逐字稿单行覆盖（编辑器 / 人工写，含 orig / why）
  data/rhythm.json        11-28 整场卡的历史来源（tools/generators/gen_rhythm.py 生成；整场卡已撤下，不再参与构建或单独发布）
  data/rhythm_links.json  手工指定的「哪些逐字稿回应哪些 SC / 弹幕」；sc 填 SC id，dm 填手工核对过的 name/text/t（不收翻译弹幕）；lines 可跨段，生成时按连续区间拆开、各自留在原时间位置
  data/sessions/*.json    每场直播一份，脚本导出，**禁止手改**
  data/subs/*.json        双语字幕轨（进 git，随站点发布，按场次分文件）
editor/                   本地编辑器（Electron 壳 + Python 后端 + 页面）
  desktop/main.js         Electron 主进程：起后端、开窗、窗口图标 editor/web/icon.png
  server/server.py        本地 HTTP 后端，只监听 127.0.0.1
  server/pull.py          从手机库增量拉 SC / 弹幕到本机库
  web/                    编辑器界面与交互（index.html / app.js / style.css / icon.png）
.build/                   构建前的数据暂存（gitignore，gen_data.py 生成）
tools/
  common.py               配置、读库、切场、话题分类（TOPICS 关键词表）
  fixes/                  校勘模块
    asr_fixes.py          ASR / 机器译文全局校正表（FIXES）
    overrides.py          逐行覆盖的读取与套用（export / export_subs 共用）
    time_fixes.py         突击场 / 录播转写的时间戳校正
    writeback_overrides.py  把 overrides 回写 TranslationHistory
  exporters/              从库导出站点数据
    export.py             db → site/data/sessions/
    export_subs.py        db → site/data/subs/（gen_data.py 调用，再复制进 .build/public/subs）
    export_dynamics.py    live-capture 的 dynamics 表 → site/data/dynamics.json（默认 ssh 只读手机库）
    export_stats.py       live-capture 的 capture.db → site/data/stats.json（数据页趋势，ssh 只读手机库；不进 build 链）
    merge_stats.py        把 hinome-events 的历史场次融合进 stats.json
  generators/             从站内数据产出构建输入与资源
    gen_data.py           site/data → .build/：data.js、版本哈希、subs、静态资源
    gen_rhythm.py         db + 手工映射 → site/data/rhythm.json（整场节奏历史，不再参与构建）
    prepare_art.py        场景图 / 立绘处理成站点装饰资源
  build/                  构建与发布
    build.py              调 Vite 构建 dist/（等价于 npm run build）
    publish.py            导出 → 构建 → commit（默认不 push）
    render_formulas.mjs   构建期把趋势页的 LaTeX 公式预渲染成 formula-html.json（Vite 构建前调用）
dist/                     构建产物，不入库，CI 重新生成
.state/                   日志、截图、临时 dump、config_data.toml（gitignore）
.data/                    枢纽数据库（**未入 git**，见坑 2）
```

### 命令

```bash
cd D:/HibaneHinome/live-archive

# 编辑器（下播整理入口；读 site/data，不会自动从 DB 导出新场次）
npm run editor                            # 起 Electron 壳 + Python 后端
npm run editor:install                    # 首次装 Electron

# 导出（幂等：内容没变不落盘）
python tools/exporters/export.py
python tools/exporters/export.py --dry-run          # 先看会改什么，「清掉」必须是 0
python tools/exporters/export_dynamics.py           # B 站动态：默认 ssh 只读手机 capture 库
python tools/exporters/export_dynamics.py --db PATH # 改读本地 capture.db（通常为空，仅调试）

# 数据页趋势（下播收尾：手机在线时跑，须在 export_dynamics.py 之后，读 dynamics.json）
python tools/phone.py  # 验证手机连接；刷新融合统计按日常归档技能第 3 步操作
python tools/exporters/export_stats.py --db PATH    # 改读本地 capture.db（调试用）

# 把近期 overrides 回写 DB（默认原文+译文；写前自动备份到 .data/backups/）
python tools/fixes/writeback_overrides.py --since 2026-11-13 --dry-run
python tools/fixes/writeback_overrides.py --since 2026-11-13
python tools/fixes/writeback_overrides.py --since 2026-11-13 --translation-only   # 只写译文

# 构建 / 本地预览
npm install                               # 首次或依赖变动后
npm run dev                               # 开发模式：http://localhost:8799/（改 site/data 自动重产并刷新）
npm run build                             # 产物 dist/（等价于 python tools/build/build.py）
python tools/build/build.py                     # 页脚「更新于」= 本次构建时刻，自动写入，无需手改
BUILD_TIME="2026.11.10 22:00" python tools/build/build.py   # 覆盖构建时刻（复现/调试用）
python -m http.server 8799 -d dist        # 固定 8799（预览产物；dev server 也用这个端口，别同时开）

# 发布（review 模式：只到本地提交）
publish.cmd                 # 等价于 python tools/build/publish.py
publish.cmd --push          # 旧入口，不推荐；确认后直接 git push origin main
publish.cmd --force         # 刚下播就想发，跳过「静默 10 分钟」判断
publish.cmd --dry-run
git push origin main        # 人工确认后的唯一推送方式（origin 走 443）
```

`publish.py` 的判断顺序：最后一条记录静默 < `quiet_min`（10 分钟）→ 认为还在播，退出；导出无变化 → 不提交；**默认不推送**。
`publish.cmd --push` / `publish.py --push` 会重跑 export + build，并自动 commit 一个只有时间戳的 data 提交；
`dist/` 已最新时不要用它，直接 `git push origin main`。origin 的 fetch/push 走 443（`ssh://git@ssh.github.com:443/...`）。

数据产出由 `vite.config.mjs` 在 dev/build 启动时调用 `tools/generators/gen_data.py` 完成（`data.js`、版本哈希、
subs 都落在 `.build/public/`），Vite 只负责打包与发布，产物路径与版本号规则和旧版一致。

### GitHub Pages

[Deploy archive](../../.github/workflows/pages.yml) 每天北京时间 **00:00 和 12:00** 检查 `main`，对应 UTC 16:00 和 04:00。推送不会直接触发 GitHub Pages 发布。GitHub 在整点繁忙时可能延迟调度，详见[定时触发说明](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)。

- 定时运行比较 `main`、上次已完成工作流的提交和 `release`。上次成功且只有文档等无关文件变化时，两个平台都跳过构建。检查范围包括站点、工具、模型子模块、工作流、Node / Python 版本和 Wrangler 等构建配置。
- 需要发布时，两个任务并行处理同一提交。Pages 运行 `npm ci` 和 `npm run build`，将 `dist/` 部署到 GitHub Pages。同步任务只更新 `release` 分支，由 Workers Builds 自行检出和构建。两个平台各自使用仓库中的 `site/data/subs`，无需本地数据库。
- 首次运行或上次工作流失败、取消时会重试。要立即发布，在 [Actions → Deploy archive](https://github.com/konohana-saku8/live-archive/actions/workflows/pages.yml) 选择 **Run workflow → main**。这会重建 Pages，若 `release` 已指向相同提交，Cloudflare 不会重复构建。

### Cloudflare Workers

在 [Cloudflare 控制台](https://dash.cloudflare.com/) 打开 **Workers & Pages → live-archive → Settings → Builds**，分别保存以下两项设置。

- **Previews Base** 下关闭 **Builds for Preview branches**，避免 `main` 触发预览构建。
- **Production** 下将 **Production branch** 设为 `release`，保留生产构建。构建命令为 `npm run build`，部署命令为 `npx wrangler deploy`。参见[分支设置](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/)和 [wrangler.jsonc](../../wrangler.jsonc)。

平时只推送 `main`。`release` 跟踪源码，首次发布时可由工作流创建。仅同步任务需要 `contents: write`，只允许快进。请勿在 `release` 单独提交。工作流无需 Cloudflare 密钥，也不会等待 Workers Builds 完成。若分支已同步但 Cloudflare 发布失败，在该 Worker 的构建记录中重试。

### Cloudflare Pages（旧部署方式）

产物是纯静态 + hash 路由 + 全相对路径（`base:'./'`），挂在 `pages.dev` 根路径上不用改任何路径。

- **构建配置**：Build command `npm ci && npm run build`，输出目录 `dist`，框架预设选 None。
  环境变量 `NODE_VERSION=22`、`PYTHON_VERSION=3.12`（仓库根已放 `.node-version` / `runtime.txt` 兜底；
  **`runtime.txt` 里只能写 `3.12`**，Cloudflare 不认 Heroku 的 `python-3.12` 写法）。
  Vite 构建前会调 `tools/generators/gen_data.py`，所以构建机必须有 Python 3.11+，这点和 GitHub Actions 一致。
- **必须关 Rocket Loader**（Speed → Optimization）：它会把 `type="module"` 脚本改为异步加载，
  影响首屏渲染与 `navigator.serviceWorker.register('sw.js')` 的时机，症状是偶发白屏或 PWA 装不上。
  Auto Minify 已被 Cloudflare 下线，无需处理。
- **`site/_headers`**：由 `gen_data.py::copy_static()` 拷进产物根目录，Cloudflare 读取后生效
  （GitHub Pages 会原样当静态文件发布，无人引用，无副作用）。它负责三件事：
  - `/`、`/index.html`、`/sw.js` → `no-cache`，保证新版本能发出去；
  - `/assets/*` → `max-age=31536000, immutable`，JS 模块使用带内容哈希的文件名，data.js 和 style.css 使用 `?v=<hash>`。入口脚本和异步模块对入口的引用必须使用同一个 URL，避免重复初始化路由；
  - `/manifest.webmanifest` → 显式 `application/manifest+json`，避免 Cloudflare 按 octet-stream 返回导致 PWA 不装。
  **注意规则会合并**：同一路径命中多条时 `Cache-Control` 会被逗号拼起来，所以 `/*` 里只放安全头，缓存只写具体路径。
- **体积**：Cloudflare 自动 Brotli；`data.js` 已降到 85 KB（只留索引层），摘录 / 日记正文 / 逐字稿按需加载。
  单文件上限 25 MB、单次部署 2 万文件，现有体量远低于上限、余量充足（具体文件数与体积会随场次增长，
  不在这里写死；要查就 `du -sh dist` 与 `find dist -type f | wc -l`）。
- **两种发法**：① 连 Git 仓库，push 自动构建（预览分支也给独立 URL）；② 本地构建后
  `npx wrangler pages deploy dist --project-name live-archive`，不依赖构建机的 Node/Python 版本。
- **Service Worker**：`site/sw.js` + `site/manifest.webmanifest` 由 `gen_data.py::copy_static()` 手拷进
  `.build/public/`（index.html 不引用它们）。缓存名 `CACHE='live-archive-v7'`，**改 sw.js 内容时把版本号 +1**；
  预缓存从 `index.html` 里读取构建后的实际资源地址。
  sw.js / manifest 自身在 fetch 事件里**直接透传网络、不进缓存**——浏览器靠 sw.js 字节判断是否有新版本，
  一旦命中 stale 缓存就会把旧 SW 和旧缓存钉死（症状：`assets/assets/` 双前缀、过期的 `?v=`）。
  注册地址带构建期注入的 `window.__SWVER__` 指纹（`sw.js?v=`，[vite.config.mjs](../vite.config.mjs) 写 index.html），
  绕开 GitHub Pages 对 sw.js 的 10 分钟强缓存。`index.html` 头部还有一次性熔断脚本
  （token `la-sw-reset-v7`）：拿到新版 HTML 后注销全部 SW、清空缓存并刷新一次，专治旧缓存死锁。
  网络失败时 SW 给可控的 `503 Response`，绝不把 `undefined` 交给 `respondWith`。SW 只在 HTTPS/localhost 生效。

### 切场规则（`common.py`）

- 相邻记录间隔 > 30 分钟 → 新的一场（跨零点不拆）
- 少于 20 条的片段 → 当作误录丢弃
- 开场时间不在 `time_window` 内 → 跳过；`time_window_keep` 里登记的场次例外（见坑 5）
- 在 `config.toml` 的 `[source]` 下用 `exclude_sessions` 列出误录的场次名，如 `["2026-12-27_2000"]`。逐字稿、字幕和校对回写都会跳过这些场次，即使它们也在保留名单里。字幕仍保留其他时段的场次。导出会清理旧文件，需要留存的字幕先放到 `.state/` 下。
- 话题靠 `TOPICS` 关键词表归类，顺即是优先级；表是照这批直播调的**经验规则**，不是通用分类器
- 版本哈希覆盖去掉构建时刻的 data.js、assets/ 下所有 JS、MJS 和 CSS、sw.js 与 package-lock.json。逐字稿及搜索索引分片各自计算内容指纹。

### 读写边界（防止手改被覆写）

| 路径 | 谁写 | 能手改吗 |
|---|---|---|
| `.data/translation_history.db` | LiveTranslate / danmaku-it / 编辑器「拉取手机库」；回写用 `writeback_overrides.py` | 不直接手改；只读查询，靠外部备份 |
| `site/data/sessions/*.json` | `tools/exporters/export.py` | **不能**。整份覆盖，且会删除库里切不出来的场次 |
| `site/data/subs/*.json`、`subs/index.json` | `tools/exporters/export_subs.py` | **不能**。不在本次 index 里的场次会被删除 |
| `site/data/quotes.json` | 编辑器 / 人工 | 能。编辑器保存时备份到 `.state/editor-backups/` |
| `site/data/overrides.json` | 编辑器 / 人工 | 能。逐行修正，`export.py` / `export_subs.py` 时套用 |
| `site/data/tags.json` | 编辑器 | 能 |
| `site/data/diary.json` | 人工 | 能；编辑器不管日记 |
| `site/data/dynamics.json` | `tools/exporters/export_dynamics.py` | **不能**，重新导出会覆盖 |
| `.build/` | `tools/generators/gen_data.py` | **不能**，生成物 |
| `dist/` | Vite | **不能**，生成物 |
| `tools/fixes/fixes_data.json` / `tools/fixes/asr_fixes.py` | 编辑器 / 人工 | 能；全局修正，下次 export 生效 |

- **`npm run build` 只跑 gen_data + Vite，不跑 export**。在编辑器里改的 `overrides.json` 必须先 `export.py`（或点编辑器「重建站点」）才会进 sessions 和 dist；只 build 的话，页面仍是旧译文。**编辑器保存摘录 / 行内修改本身也不会写 sessions**：摘录写 `quotes.json`，行内修改写 `overrides.json`，sessions 只在 export 时被重写。
- **统计不进 build 链**。手机端通过 `export_stats.py --ssh auto` 导出临时快照，再合并历史场次，见 [WORKFLOW.md](../pipeline/WORKFLOW.md) 第 2 步。
- **`export.py` 会删文件**：`site/data/sessions/` 里存在、但这次从 DB 没生成出来的场次会被 `os.remove()`。`export_subs.py` 同理删 subs。「跳过」是时间窗过滤，不等于安全——被跳过且磁盘上有文件的场次也会进「移除」。
- **会让 export 删除历史场次的配置改动**：`source.db` 指错（尤其旧的 C# 库）、`time_window` 改窄、`time_window_keep` 漏掉白天场、`session_gap_min` / `min_records` 改变导致场次文件名变化。动这些之前先 `export.py --dry-run`，确认「清掉 0」。
- **编辑器「重建站点」= export → export_subs → gen_data → Vite**，同样有删除风险；DB 不稳时不要直接点，先手动 dry-run。
- `publish.py` 也会先 export；默认只本地提交 `site/data`、不推送。用 `publish.cmd --dry-run` 先看变更。
- 编辑器写入是原子写 + 备份（quotes / tags / fixes / overrides 都在 `.state/editor-backups/`）；但备份不覆盖 sessions 的删除，**git 才是最后一道保险**：批量操作前先提交，误删的 sessions 可用 `git checkout -- site/data/sessions/<文件>` 恢复。
- `sel` 存的是 records 下标：重新导出后如果场次切分变了，同一个 `t` 的下标可能对不上，`selected_lines()` 会按 `t` 校验并跳过对不上的行，摘录会悄悄变短。改切场配置后要回查摘录。

### 数据文件 schema

`diary.json`（list，**最新在最前**）

```json
{ "date": "11-10", "title": "一句话抓这件最突出的事",
  "tagline": "深夜场 · 美食话题 · 防感冒",
  "body": ["段落1", "段落2"],
  "names": ["观众名A", "观众名B"] }
```

- 长篇日记可在 `body` 中用独立字符串 `"## 小标题"` 开一节，后接正文段落。构建时小标题单独写入详情文件的 `headings`，键为下一段正文的下标（从 0 起）。标题可搜索，不计入段落数。引用与科普词条仍以正文为准。
- `names` **可选**：正文里写到的观众 uname 才填，按正文首次出现顺序；只用于前端把名字包成 `.dname` 做轻微字体区分，不改正文文字，也不写进搜索索引的正文。没有具名观众就省略这个字段。

当天没有开播、只写 B 站动态时，填 `"postsOnly": true` 和完整日期（如 `"date": "2026-12-31"`），省略 `session`。正文的 `[HH:MM:SS]` 取动态发布时间（北京时间，精确到秒），上标直达原帖。文后按时间列出引用过的动态，不新增直播场次。

YouTube 日记用完整的 `session` 匹配回放与 X 帖子。例如 `2026-12-30_0800` 的日记可包含以下字段。

```json
{
  "session": "2026-12-30_0800",
  "youtube": {
    "videoId": "WWnXTT9hEQI",
    "before": { "id": "2138062458174746667", "jp": "预告日文", "zh": "中文译文" },
    "after": { "id": "2138126250481000558", "jp": "下播感想日文", "zh": "中文译文" }
  }
}
```

只收录 @hinomedayo 本人的帖子，ID 用字符串。未核实的 `before` 或 `after` 可省略。构建从 ID 生成原帖链接和北京时间，仅写入 `diary/<session>.json`。详情页在正文前后显示这两张卡片，日文和译文都能搜索。标有 `youtube` 的日记不参与 B 站动态分配。构建无需访问 X 或本地凭据。

`dynamics.json`（list，由 `tools/exporters/export_dynamics.py` 生成，**禁止手改**）

```json
{ "id": "动态 ID", "ts": 1795336374, "date": "2026-11-22", "time": "16:32",
  "month": "2026-11", "type": "DYNAMIC_TYPE_DRAW",
  "jp": "日语原文", "zh": "译文", "pics": [], "url": "https://www.bilibili.com/opus/..." }
```

- 只导 `config.toml [capture] mid` 这位 up 主，按 `pub_ts` 倒序；正文开头的零宽空格由导出脚本去掉。正文、译文和配图都为空的动态（`DYNAMIC_TYPE_LIVE_RCMD` 开播推送）不导出，否则挂进日记会变成空卡片。
- **不在站上单独成页**：gen_data 按日期把动态挂进对应那篇日记的 `diary[].dyn`（同一天两场按时间就近分配，例如 16:32 归 16:33 那场），日记详情页在正文前渲染这一栏；当天没有日记、或那篇没有动态，就都不出现。`DATA.dynamics` 顶层数组已取消，总数仍在 `meta.dynamicCount`。
- `--ssh auto` 自动发现并只读查询手机。加 `--db PATH` 读本地库，优先于手机连接。
- 手机换 IP 无需改配置。发现协议、首次配对和排错见 [PHONE.md](../pipeline/PHONE.md)。

`quotes.json`（list）

```json
{ "date": "11-22", "session": "2026-11-22_0011", "t": "00:18:27",
  "sel": [{"i": 401, "t": "00:18:27"}, {"i": 402, "t": "00:18:30"}],
  "tag": "劝解", "tags": ["劝解"],
  "title": "想看的时候来看就好",
  "jp": "选段原文快照", "zh": "对应译文快照",
  "note": "一句语境说明，不评价",
  "sc": { "name": "观众名", "text": "观众原文" } }
```

- **编辑器保存的新条目**带 `session` + `sel`：`sel` 是逐字稿 records 的下标 + 时间戳，逐行精确引用；`jp/zh` 只是选段快照，`sel` 失效时用来兜底。正文仍以逐字稿为准，所以改 ASR 只改 `overrides.json` / `FIXES`，摘录自动跟着变。
- **老条目没有 `sel`**：`jp/zh` 继续作为首末句锚点，由 `gen_data.topic_lines()` 按相似度圈段。新收摘录一律在编辑器里勾选，保存后就是 `sel`，不要手拼下标。
- **引用块写 `refs`，可多条混排**（2026-11-28 用户指定）：`refs:[{kind:'sc'|'dm', name, text}]`，`sc` 是醒目留言、`dm` 是普通弹幕，按她引用的先后顺序排。旧的单条 `sc` / `dm` 字段前端仍读（`quoteRefs()` 会把它们并成一条），编辑器保存时统一改写成 `refs`。`text` 放观众原文，`name` 按手机库 `uname`，没署名留空。
- `title` 可选：编辑器里填；不填时 `gen_data.quote_title()` 从正文首句自动提炼。`tags` 是数组，`tag` 取第一个，供旧前端 / 旧数据兼容。
- `t` 必须是真实时间戳，`build.py` 靠它把摘录挂到对应场次；有 `session` 时优先按场次定位。挂不上会打印 `!! 找不到对应场次的摘录`
- `tag` **不设白名单**（2026-11-14 用户指定）：按当场内容自由命名。语源、习俗、文字、料理、游戏……遇到新类别就直接新造，2–4 字、名词性、同一类始终用同一个名字；已有标签（`人生` `劝解` `吐槽` `科普` `自嘲` `努力` 等）优先沿用保持连贯，别为单条造一次性标签。摘录页筛选项按条数排序、颜色按标签名自动分配，新增标签不需要改前端代码。
- **11-28 整场卡已撤下**（2026-11-28 晚用户定稿）：131 张整场卡信息量太大，已从 `site/data/quotes.json` 移除，恢复为上一次提交的 13 条人工摘要（当前共 296 条）。`rhythm.json` / `rhythm_links.json` / `gen_rhythm.py` 保留为备用来源，不再参与构建或发布。「呼吸」标签已从 `tags.json` 移除；`gen_data.py::collect()` 仍支持 `whole:true` 直通、编辑器保存也保留该分支，当前没有此类条目。
- **摘录按火羽发言时间正序排列**（2026-11-28 用户指定）：`site/data/quotes.json` 的文件顺序就是站点摘录页和编辑器列表的顺序，按 `date` + `t` 从早到晚（跨零点场次按开播小时判断是否滚到次日）。编辑器新建摘录按时间插到对应位置，不是追加末尾；修改已有条目按 `_i` 原位写回，不打乱顺序。

`overrides.json`（dict，编辑器 / 人工写）

```json
{ "2026-11-26_0014": {
    "00:55:21#0": {
      "jp": "修正后的原文", "zh": "修正后的译文",
      "why": "为什么改", "at": "2026-11-26 15:22",
      "orig": { "jp": "原导出文本", "zh": "原译文" } } } }
```

- 键是「场次文件名 + `HH:MM:SS#同秒序号`」；同秒多行必须带 `#n`，只用时间戳会串行。
- 由 `tools/exporters/export.py` / `export_subs.py` 在 `asr_fixes` 之后套用，逐字稿、字幕、摘录一起生效；改回原样就等于撤销。

`tags.json`（list，编辑器写）：tag 注册表，前台筛选仍按条数排序。

### 当前规模

**不写具体数字**（场次数、中日对照数会持续增长，写死就要反复改）。要确认当前量级，直接数：
`ls site/data/sessions/*.json | wc -l`、`python -c "import json;print(len(json.load(open('site/data/quotes.json'))))"`。
站点的「关于」页从 `meta.sessionCount / total / quoteCount / diaryCount` 自动读，不用手填。

### 每年更新一次年度报告

`#/annual` 只提供当前发布的一个年度，不随日常直播构建更新。年度包准备好后，在仓库根目录运行以下命令，参数指向桌面版数据目录。

```bash
node tools/generators/annual.mjs ../hinome-annual-app/data
npm run build
```

生成器读取桌面版的年度清单、用户索引、事件包、语录和 0 号账户示例报告。先在桌面项目准备同一年度的 `preview.html`。更新时一并检查 `site/annual/` 和 `site/assets/annual/preview.json`。日常站点构建直接复制年度包，无需桌面项目。

网页只接受纯数字 UID。提交后，`site/assets/annual/worker.js` 先下载索引，找不到该用户就停止。命中后下载其余分包，按清单校验字节数和 SHA-256。分包包含按原始顺序排列的事件，每行最多 4096 条。Web Worker 分两次读取同一组压缩数据，计算个人统计和同场观众。聚合口径见 `aggregate.js`，对应桌面版 `report-worker.js`。年度报告沿用日记的站内详情导航。入口为 `#/annual`，示例为 `#/annual/sample`。生成后跳转至 `#/annual/report-<临时标识>`，地址不含 UID。仅在当前栏目内暂存最近一次结果，刷新或离开栏目后，旧详情链接会回到查询页。详情页复用日记页头与按钮，九章正文使用 Shadow DOM 隔离样式并继承本站主题。最长弹幕保留原文并自动换行。下载的单文件 HTML 可离线打开，仅包含渲染后的报告，不附带原始统计对象。使用支持 Web Worker 和 DecompressionStream 的 HTTPS 或 localhost 浏览器。

**发布边界**　UID 是查询条件，不能验证身份。静态数据包包含全体观众的 UID、昵称、发言、时间和消费信息，任何能访问站点的人都能下载并解压。匿名选项仅隐藏所生成报告中的账户标识，仍含发言原文和消费记录。公开发布前需确认数据可公开。若只允许本人查看，需改用带身份验证的服务，不能直接发布这些分包。

## 新栏目与圣诞预告

新增栏目时，给 `site/index.html` 中对应的导航链接加上 `data-added="YYYY-MM-DD"`，填写实际上线日期。桌面导航和手机菜单从上线当天起展示「新」标记 14 天，按北京时间计算，不保存用户访问记录。

`#/christmas` 目前只展示圣诞特辑预告。页面使用站内标题和引言样式，从 2026 年 12 月 20 日的逐字稿取出火羽回忆学校圣诞会的原话，点击时间可回到原稿。不自动切换为正式专场。
