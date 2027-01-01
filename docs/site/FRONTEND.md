# FRONTEND.md — 站点前端交互与视觉

> 装饰插图、氛围层性能、话题分类、搜索、存档日历、时间轴与各类视图。数据侧见 [SITE.md](SITE.md)。
> 主入口与文档地图见 [AGENT.md](../../AGENT.md)。

---

### 前端模块

以下路径相对于 `site/assets/`。入口 `app.js` 只负责初始化，常规页面仍由 Vite 合并打包，统计图表保持按需加载。

- `core/router.js` 解析 hash、处理旧链接并调用 `pages/` 中的页面。筛选和分页状态由各页面自己管理。
- `core/view.js` 提供页面容器、分页、加载占位和清理机制。跨页异步操作比较 `pageTok`，需要释放的资源交给 `onPageLeave`。
- `core/data.js` 读取构建生成的 `window.DATA`，负责请求去重和内存缓存。页面与搜索浮层通过具名导入共享加载器。
- `core/calendar.js` 和 `core/format.js` 提供日期索引与格式化函数。`features/` 收纳逐字稿、摘录卡片、搜索浮层、导航和其他独立交互。

### 大小姐的设定集

关于页的角色资料通往 `#/about/book`。`?p=11` 对应原手册的第 11 页，`?q=管风琴` 在整本书中查找。全站搜索与书内检索共用 [hinome-book.js](../../site/assets/pages/hinome-book.js)，首次查看或搜索才加载。旧录播的听写不写进逐字稿或常规摘录。

[设定集数据](../../site/data/hinome-book.json)按篇章保存，`page` 是稳定的页码，增补时保留旧编号。`note` 写编者概括，时效性信息标明当时的年份。每个话题使用同一日期、同一 BV 的一个或多个片段。

- `clips[].start` 和 `end` 是录播内的秒数。B 站链接取开始时间向下取整，保留原数据的小数。
- `jp` 和 `zh` 保留日语听写、中文翻译。火羽念观众留言的部分另放在 `question` 下，只有提问的片段不补写回答。
- 找到站内逐字稿后，按日语核对场次和原句。话题的 `session` 是场次文件名去掉扩展名，片段的 `t` 是逐字稿时钟。两者都可省略。不要从录播进度推算时钟，也不要把易变的场次序号写进数据。


### 装饰插图（2026-11-14 起）

`site/brand/` 的场景图由 `tools/generators/prepare_art.py <场景图> <白底立绘图>` 从原图生成（转 1024px 宽 / WebP q72）。不要直接改产物。桌面壁纸不再按页面或时段固定：加载时由 `index.html` 内联脚本从三张里随机选一张写入 `--scene`，全站共用，切页不换。

| 文件 | 用途 |
|---|---|
| `scene-girls.webp` | 桌面壁纸池之一，插画底图；1024px 宽 / WebP q72，约 85 KB |
| `home-autumn.webp` | 桌面壁纸池之一，红叶暮景；关于页头图已下线（2026-11-15 用户指定，避免和背景重复） |
| `scene-crab-sunrise.webp` | 桌面壁纸池之一，日出机械螃蟹；1024px 宽 / WebP q72，约 63 KB |
| `mobile-*.webp` | 手机竖屏壁纸池（sunset / moonlit / window / teatime），加载时随机取一张 |

**已下线的资源**（2026-12-13 用户指定）：`home-night.webp` 与其远景图 `home-night-far.webp` 已删除——夜景壁纸过于压抑。首页专属远景层 `.amb-far` 与凌晨定时切夜景逻辑此前也已取消，全站统一用随机壁纸；`prepare_art.py` 的 `--far` 分支随之移除。

**右下角立绘已下线**（2026-11-15 用户指定）：`character-full.webp` 连同 `.amb-char` 层、呼吸动画、`body.scrolled` 与 `--rot` 变量一并移除，站点不再发布这张图。`prepare_art.py` 仍保留白底立绘的处理能力备用，但产物不要放回 `site/brand/`；若要恢复立绘，白底必须按**边缘连通域**抠，不能按「接近白色」整体抠——衣服上的白花、眼白、皮肤高光也是浅色，会被一起吃掉。

鼠标视差写在 `index.html` 的氛围层 + `style.css` + `features/ambient.js` 里，`prefers-reduced-motion` 与触屏会自动降级成静态。

### 氛围层性能口径（2026-11-15 优化掉帧后定下）

改氛围层时别把下面几条改回去，否则鼠标一动就掉帧：

- **不写 `:root` 自定义属性做逐帧视差**。JS 每帧只改 `.amb-scene` / `.amb-embers` / `.amb-light` 这几个层的 inline `transform`；原来写在 `document.documentElement` 上的 `--dx/--dy/--rx/--ry/--lx/--ly` 会让整棵文档树每帧重算样式。卡片（`.hero-links` / `.hs-tilt`）倾斜每 6 帧更新一次，靠 `.22s transition` 补中间帧；首页是动态渲染的，用 `MutationObserver` 重新抓这两个元素。
- **光晕用位移不用改渐变中心**。`.amb-light` 是固定 1120px 的渐变圆，靠 `translate3d` 跟随鼠标；若改回 `radial-gradient(... at var(--lx) var(--ly))`，每帧都要重绘整屏渐变。
- **运行时不做大面积 blur / backdrop-filter**。sticky header 与音乐面板不用 `backdrop-filter`（背景每帧在动，会强制逐帧重采样），改用接近不透明的实色。
- 各层带 `will-change:transform` 固定在合成层上；`grain` 用 `translateZ(0)` 单独提升，避免跟着背景重绘。低通系数 `0.13`、收敛阈值 `0.005`，鼠标停下即停 rAF。

### 话题分类（2026-11-15 扩充到 23 类）

- `tools/common.py` 的 `TOPICS` 是关键词表，`classify()` **按表顺序取第一个命中的正则**，都不中就落 `日常杂聊`。新增的 7 类（宠物/动物、音乐/唱歌、文字/词源、应援/比赛、周年/纪念、开播/收尾、中日文化）一律排在原有类别之后，避免抢走既有分类；正则要足够具体，别用「とり」「歌」这种会吃掉大量无关记录的宽词。
- **改表后必须重跑 `python tools/exporters/export.py`**：每条记录的 `tp` 和每场的 `topics` / `ribbon` / `segs` 都是导出时算好写进 `site/data/sessions/*.json` 的。只改表不重导出，新类别永远 0 命中，而且 `OTHER_ID` 后移会让旧 `tp` 语义错位。重导出是幂等的，场次与记录正文不变，不要手改 sessions 文件。
- 前端 `D.topics` 由 `common.TOPIC_NAMES` 生成，首页「话题标签」数字就是它的长度。
- **首页「话题分布」统计条已撤掉**（2026-11-24 用户定稿）：23 类里「日常杂聊」占 72.5%（14081/19424），关键词逐行分类救不回来——换 17 类仍是 70%，加上下文滑窗虽能压到 29%，但数字变成「段落」语义且打赏/SC 会膨胀到 18%。`records[].tp` 仍用于逐字稿 ribbon 色带、legend、场次话题计数，**不要删 TOPICS 表或改导出流程**。

### 全站搜索与页脚（2026-11-15）

- 搜索浮层由 `features/search-dialog.js` 管理，独立于 hash 路由。输入防抖 120ms，结果分为逐字稿、摘录、日记和场次四组。`search.mjs` 用单字和双字索引筛选场次，再查逐字稿原文，索引加载失败时回退到逐场扫描。
- 入口：导航右侧按钮、`Ctrl/Cmd+K`；非存档页按 `/` 也打开（存档页的 `/` 仍聚焦它自己的 `#q`）。↑↓ 选择、回车打开、Esc / 点遮罩关闭。
- 跳转参数：逐字稿 `#/archive/<sid>?t=<时间>`，摘录 `#/quotes?focus=<qid>`（`quoteCard` 带 DOM id，`renderQuotes` 放开筛选、渲染到目标并加 `.hit` 描边），日记 `#/diary/<key>`，场次 `#/archive/<sid>`；「查看全部逐字稿」走 `#/archive/<sid>?q=<关键词>`，`renderArchive` 预填 `#q` 并跑一次全库检索。
- 页脚：GitHub 仓库 `konohana-saku8/live-archive` 是必须项，另有主播主页 / 直播间、著作权与准确性提示、更新信息。**不标注整理者 / 作者姓名**（用户 2026-11-15 要求，避免蹭热度嫌疑），**不写备案 / 登记类信息**，也不要把实现细节搬回页脚（写作口径第 11 条）。
- 站内提到主播时统一写全名 **火羽ひのめ**（`profile.json` 的 `streamer` / `title` / `desc` 是唯一来源）；「主页」「主播主页」这类链接文字本身保持原样，不要改成名字。观众 SC 原文与逐字稿里的「火羽」是原始内容，不改。

### 存档日历（2026-11-15，用户第三轮定稿：紧凑年月日选择器）

- **存档只有一个页面** `renderArchivePage()`：`#/archive` 出日期选择器 → 选日期在 `#dayPanel` 列出当天场次 → 点场次由 `paintTranscript()` 把原来的逐字稿就地渲染进 `#transcriptBox`。选日、选场、翻月都是页面内状态，**不换 hash、不跳路由**；不要再加侧栏场次列表 `.slist`，也不要「当月全部 · N 场」这种整月列表。
- **标准输入框 + 小月历**：左侧 `.cal-picker` 顶部是 `#calYear` / `#calMonth` / `#calDay` 三个 `<select>`（年 → 月 → 日联动，`change` 事件委托在 `#calBody` 上），下面配一个周一起始的紧凑 7 列日历，格内只有日期数字和一颗「有存档」圆点（`.cal-mark`），不放场次链接；右侧是当天的场次清单。整页宽 940px，给右下悬浮音乐抽屉留空档。
- 年份下拉只列有场次的年份；月份列 1–12 月，**没有记录的月份 disabled**（选项里带场数）；日期列当月每一天，只有有直播的日子可选，选项带场数与「今天」。切年/月会清空已选日期与逐字稿（`goMonth()` 只接受 `monthKeys` 里的月份）。
- 外部旧链接仍要能用：`#/archive/<sid>`、`?t=`、`?q=` 走同一个页面，只是把日历翻到那天并直接选中该场（搜索/摘录/日记/首页的深链都依赖它）。`?m=YYYY-MM`、`?d=YYYY-MM-DD` 可深链到指定月份/日期。
- 同一天可能有两场（白天场 + 深夜场），必须按 `dayKey(s) = dateLong.replace(/\./g,'-')` 聚合，不能按 `date`（`MM-DD` 无年份）或一对一映射。
- **时段角标 `slotBadge(start)`**（2026-11-28 用户要求）：日期标签只写 `11.27` 会被当成又一场零点档，白天场要单独标出来。`slotOf()` 按开播整点分三档——`05:00–11:59` 白天场、`12:00–21:59` 傍晚场、其余（含 22:00 后与凌晨）深夜档；深夜档是绝对多数，**不渲染角标**，只给白天/傍晚这种少数场补 `<i class="slot">`。挂点四处：摘录页场次 chip、存档页 `.cs-card` 场次卡、存档页逐字稿大标题 `.shead h2`、首页场次卡 `.qcard .tag`（这处日期本身是胶囊，角标改成同色后缀文字，避免胶囊套胶囊）。首页「最近一场」的时段文案也走 `slotOf()`，原先二分判断 `>= '12:00'` 会把 09:01 开播的白天场说成傍晚场。
- **不要展示「最长连续开播 N 天」**：那是用户自己记录的连续性，火羽本来就每天直播，写在这里没有意义（用户 2026-11-15 明确要求删掉，相关的 UTC 日序号工具也一并移除了）。
- 换场次时 `paintTranscript()` 要重置 `state.q` / `state.hideEmpty` / `state.scOnly`，否则上一场的检索词与筛选会带进新场。`?t=` 的摘录校准落位逻辑（`quoteAt` / `dice` / `jump`）原样保留。

### 逐字稿时间轴 / SC 视图 / 热力图（2026-11-24）

- **逐字稿**由 `features/transcript.js` 渲染。页面内换场次时更新请求序号，离开页面时通过 `onPageLeave` 使旧请求失效，避免异步响应覆盖新内容。
- **播放条固定 + 拖动口径**（2026-11-24 用户指定）：播放/倍速/时间/轨道做成**底部固定播放条**（类网易云网页版），播放时页面一直滚，控件始终够得到。拖动时 `pointerdown`/`pointermove` 只更新滑块与时间字（`paint(f, clockAt(f))`），**松手 `pointerup` 才 `seekByX()` 滚动定位**——边拖边跳会让滑块跟着页面跑掉。窄屏把音乐抽屉与回顶按钮抬到播放条上方；`body.has-player` 预留底部留白。
- **背景音乐**（2026-11-25 用户指定）：默认关闭、音量默认 30%（可调并记在 localStorage），`preload="none"`，只有点播放键才取音频。用 `site/audio/mata-ashita.m4a`（64 kbps AAC，约 1.2 MB）+ `features/music.js` 自建 `<audio>` 控件；**不要再换回网易云外链 iframe**——它的音量写死在跨域 iframe 内部（初始化 0.8），父页面既不能用参数也不能用消息调整。`copy_static()` 负责把 `audio/` 带进产物，`_headers` 给 `/audio/*` 缓存规则。
- **播放条的 fixed 陷阱**：`index.html` 的 `<div id="playerDock">` 必须挂在 `<main id="app">` **之外**。`playPageIn()` 给 main 加的 `.page-in` 动画带 `transform`，会创建 fixed 包含块；播放条若放在 main 内会被定位到文档底部（实测 `getBoundingClientRect().top ≈ 43000`）而不是视口。`stopLive()` 清空 dock 与 `.has-player`，`paintTranscript()` 开头也调它，换场次同样清理。
- **时间映射**：`baseMin` 已是开播当天的总分钟，`want = baseMin*60 + frac*dur*60`；跨零点场次（开播 ≥12 点）用 `sessionSec()` 给 00:xx 的行 +86400。别在 `want` 里再额外加开播小时，会重复。
- **只看 SC**：逐字稿里**没有**精确的 SC 边界（话题 0 只是「打赏/SC」关键词分类，她的回应散落在后续行）。所以 `scBlock()` 用本场 `D.quotes` 里带 `sc` 字段的摘录当 SC 单元：观众原文作引用、她的 `jp/zh` 作跟帖，附「在原稿中定位」深链。数据来源可靠、不靠猜边界。
- **背景音乐播放器**（2026-12-13 用户指定）：左下角 compact 横条，展开是全控件一行（唱片/播放/曲名/进度/时间/循环/音量），点收起按钮缩成左下角一枚音符圆钮；`bgmFold`（圆钮）展开、`bgmClose`（横条内）收起。窄屏（`<720px`）默认收起。跟稿播放条出现时（`body.has-player`）播放器与回顶按钮一起抬到 `bottom:74px`。
- **首页开播热力图** `heatmapHTML()`：最近 16 周方格，`byDay` 取每天场数定深浅，有直播的格子链到 `#/archive?d=YYYY-MM-DD`。不写「最长连续开播 N 天」（口径同上）。
- **摘录页只有一个视图**（2026-11-28 用户定稿）：`renderQuotes()` 只读 `quotes.json`（人工摘要，条数看站点关于页，不在文档里写死）。131 张整场卡因信息量太大已撤下，旧 `#/rhythm` 回到摘录页，旧 `?scope=full` 不再进入整场视图；`rhythm.json` 不发布，前端没有 `rhythmAsQuotes()` / `loadRhythm()` / `AR`。引用仍走 `quoteRefs()`（一段可挂多条 SC / 弹幕），滚动触底加载逻辑不变。列表顺序即 `quotes.json` 文件顺序，按火羽发言时间正序；编辑器列表同序。
- **换页淡入 / 阅读进度**：`playPageIn()` 给 `#app` 加 `.page-in`（`prefers-reduced-motion` 下跳过）；`updateProgress()` 把滚动比例写到 `#readprog` 的 `scaleX`。两者都在 `index.html` / `style.css` 里有对应节点与样式。
- 自检脚本 `.state/verify_ui.js`（headless Chrome + CDP）覆盖以上交互与 390 窄屏溢出，改动这部分前端后可跑一遍；`.state/` 不入库。

### 数据趋势页 `#/stats`（2026-12-13 定稿）

跨场次的互动统计看板由 `pages/stats.js` 并行请求统计概览、公式和 `stats-charts.js` 图表模块。区间聚合数据 `stats-ranges.json` 在底部图表接近视口时加载。图表模块返回的清理函数由 `onPageLeave` 登记，换页时销毁图表、观察器和滑块。

- **数据从哪来**：`site/data/stats.json` 由 `tools/exporters/export_stats.py --ssh auto` 从手机 capture 库导出
  （**不进 build 链**，下播收尾手动跑，见 [SITE.md](SITE.md) / [WORKFLOW.md](../pipeline/WORKFLOW.md)）；2026-10 前的历史场次
  由 `tools/exporters/merge_stats.py` 把 `../hinome-events` 的场次融合进来（同一天优先我们自己的数据，`export_stats.py --uid-dump`
  先导出每场四类 uid 集合；金额单位两边不同：hinome 的 price 已是元、礼物数量在 count，我们自己的库 price 是金瓜子/厘）。
  融合脚本按 `export_stats.py` REMOTE 同算法重算所有派生指标，冷启动基准前移到最早一场（10-03）。
  `gen_data.py` 只原样拷进产物、
  算出 `statsVer` 和首页概览 `statsOverview`。`formula-html.json` 是 `tools/build/render_formulas.mjs` 构建期把 LaTeX 预渲染成的
  HTML 片段（key 是公式源码），避免前端引 MathJax；`data.js` 不带这些大文件。
- **图表**：用 chart.js + `chartjs-plugin-zoom` + `chartjs-chart-venn`，分「跨场次趋势」和「分布/人群」两类。
  趋势图每张都有下方完整时间轴 + 拖拽刷选（`onZoomComplete` 取 `scales.x.min/max` 当区间），多图区间各自独立，
  改一张不联动其它；图例 hover 高亮对应数据集。分布/人群图：单场弹幕数分布（桶宽可调）、弹幕密度、
  直播流水（SC + 礼物 + 上舰按 `price×gift_num/1000` 算）、四类互动人数趋势（每场弹幕/SC/礼物/上舰去重人数四条线）、
  四类互动人群韦恩图（上舰/SC/礼物/弹幕合成**一张四圆图**，15 个互斥区域，2026-12-16 用户定稿；圆面积为示意、人数看标注）、
  互动人群的参与场次分布。
  两张分布图按**概率密度曲线**呈现（2026-12-14 用户定稿，先做 PMF+CDF 柱图后推翻）：高斯核密度估计画曲线（带填充）、
  叠加经验 CDF 折线，左纵轴是密度值（不是概率）、右纵轴 0–100% 累计占比；摘要保留绝对规模并写出分位数
  （弹幕 P50/P80/P90、参与场次 P50/P80）。`kernelDensity()` 按全量样本归一化（全域面积约 1），
  离散数据 Silverman 带宽过小会在整数间塌陷，故带宽下限约 1：弹幕图滑块在 1–20 条间调（默认约 1.6），
  参与场次固定 1.6。累计 CDF 与分位数走 `empirical()` 按精确频数算、不受带宽影响；两辅助函数都在 `stats-charts.js` 顶部。
  弹幕图横轴只画 1–60 条（覆盖 99.5% 人·场），更长尾不显示，密度仍按全量归一化。
- **口径**：同接取每场心跳人气峰值（`peak` / `audience`），回访 / 新观众用 `fans.returning` 等字段；
  只统计落在采集窗口内、有账号 id 的记录。**趋势页所有图统一按场次**（2026-12-14 用户定稿：场次自带日期+开播时刻，
  本身就是时间编号，不必按天）。`renderCharts()` 一次构造 `sessionRows`（每场含 fans / 流水 / 时长 / 开播与动态时刻），
  经 `timeline()` 的 `axis` 参数把刻度、区间文案、滑块步长都设成「场」；一天多场各自成点，横轴带开播时刻。
  `extra.fans.sessions` 与 `sessions` 按下标对齐，新观众 / 回访 / 隔场留存都按相邻场算；留存叫「隔场留存」。
  韦恩图与参与场次图的区间集合走 `extra.fans.sessionRanges`（key 为「起始序号/结束序号」，0 基闭区间），
  不再用按天的 `ranges`。  「开播与动态时刻」图例外：只统计 0 点场（`startHour < 1`，经 `trend()` 的可选 rows/axis
  传 `midnightRows`），白天突击场会把纵轴拉高、淹没零点附近的波动；其余图仍含全部场次。
  「直播时长」与「开播与动态时刻」额外画当前所选区间的算术平均虚线（`axis.avg` 触发，
  空值不计入、图例隐藏的曲线不画，同图多条均值线标签自动错开；拖动区间或缩放时重算）。
  按天数据 `extra.days` / `fans.daily` 只供首页日均概览，趋势页不再使用。
  首页概览指标仍按天，不受影响。每张图的公式说明从 `formula-html.json` 按 key 取、和中文注释放一起。
- 图表区是动态渲染的，样式与深浅色变量在 `app.css` 的 `.st-*` 类里；改图表布局只需动 `stats-charts.js` 与这些样式，
  不要改导出脚本的字段结构（字段由 `export_stats.py` 定，改了要重导 `stats.json`）。

### 旧链接 / 摘录话题贴 / 学习模式 / 卡片 / 搜索语法 / PWA

- **已下线页面的旧链接** `#/timeline` 和 `#/dynamics` 转到日记页，`#/qa` 转到摘录页，`#/topics` 回到首页。动态仍在 `D.diary[].dyn` 里，带 SC 或弹幕的摘录仍可在摘录页查看。`site/data/themes.json` 保留作源数据，`gen_data.py` 不把它打进首屏的 `data.js`。
- **摘录 = 逐条话题贴**（2026-11-26 用户定稿）：一条摘录就是「讲同一件事的一组逐字稿条目」，正文与档案页**共用同一份逐字稿数据**。`gen_data` 把选段输出为 `lines:[{t,jp,zh}]`：有 `sel` 时按行号精确取行，老条目由 `topic_lines()` 按首末句圈段；前端 `loadQuotes()` 再从 `lines` 拼出 `jp/zh` 给搜索与首页摘要共用；**复制与图片卡片不用这个拼接结果**，直接读 `lines`，一条原文紧跟一条译文逐条输出（粘贴出去就是卡片上看到的顺序，条与条之间空一行）。`quoteCard()` 把每条渲染成 `.qpost`（时间戳 + 日文 + 中文），**引用块（`refs`，可多条 SC / 弹幕混排）**放正文开头、校勘说明放正文末尾；每条引用单独一块 `.qsc`（SC 暖色胶囊），`kind:'dm'` 的是 `.qsc.qdm`（弹幕冷色胶囊 +「弹幕」角标），数据侧格式见 [EXCERPT_RULES.md](../rules/EXCERPT_RULES.md)。旧的单条 `sc` / `dm` 由 `quoteRefs()` 并成一条读取，前端不需要分支。块的**标题行** `.qhead` 放圆角 tag + 简短概括 `title` + 日期 + 复制/卡片按钮：左边不再有独立的日期时间栏，因为每句 `.qpost` 自带时间戳。`title` 优先读源文件手写的 `title`，没有就由 `gen_data.quote_title()` 从正文首句提炼（跳过「嗯/那个」与感谢 SC 的开头）；要改标题在源摘录里写 `title` 字段，别改前端。**沉浸阅读功能已整个删除**（按钮、状态、浮层、CSS、自检断言），不要再放回。行距按阅读密度收紧：`.qpost` / `.tr` 的 padding 和 line-height 都刻意压小，不要改回展示柜式的大间距。
- **金句卡片** `makeQuoteCard()`：纯 canvas 画竖版 PNG（720 宽，高度按实际内容累加，**不设 2400 上限**），底图 `brand/scene-girls.webp` 同源，`toBlob` + 对象 URL 下载。底图是 16:9 横图，**按卡片宽度等比缩放、顶部对齐**（下沿淡出），不要 `drawImage(img,0,0,W,H)` 铺满整张竖版，否则横向会被挤扁。正文按 `q.lines` **一条原文接一条译文交替排版**（每条内部再各自折行），长摘录宁可图长也不截断。文案、配色都写死在函数里；改版式只需改这一处，不要引第三方库。
- **本场高频词** `paintTranscript()`：对本场 `r.jp` 提 2–4 字汉字词与 3–8 字片假名词，过滤 `stopW` 后取频次前 14。点击跳到该词第一次出现的行（用 `jump(hit.t, true)` 的高亮，不另造机制）。它反映「这一场反复说什么」，与预设话题表是两套粒度。
- **日语学习模式**：`state.learn` + `#learnMode` 开关，`renderList()` 不动 DOM 结构，靠 `.trlist.learn .tr .zh{display:none}` 隐藏译文；点 `.jp` 给该行加 `.show-zh` 展开。SC 块同属 `.tr`，自然生效。
- **搜索语法**：`parseQuery()` 支持 `tag:` `date:` `sc:` `jp:` `zh:` 前缀，可混用。高亮词取 `ctx.text`（parseQuery 的字段），**不是 `ctx.term`**——`term` 是 `collect()` 的返回字段，写错会让 `markEsc()` 收到 undefined 并抛错。
- **PWA**：`site/sw.js` + `site/manifest.webmanifest` 没有被 index.html 引用，靠 `gen_data.py::copy_static()` 手拷进 `.build/public/` 才会进 dist。manifest 由 `features/offline.js` 动态注入 `<link>`（避免 Vite 改写路径），SW 在 load 后同源注册。缓存名 `CACHE='live-archive-v7'`，**改 sw.js 内容时把版本号 +1**，否则旧缓存不会被清。注册时拼上构建期注入的 `window.__SWVER__` 指纹（`sw.js?v=`）绕开 GitHub Pages 的 10 分钟强缓存；`index.html` 头部的 `la-sw-reset-v7` 熔断脚本会一次性注销旧 SW / 清缓存并刷新，解开旧缓存死锁。年度报告的压缩包仅走浏览器 HTTP 缓存，避免 SW 后台重复下载。SW 对 sw.js / manifest 自身直接透传网络、不缓存；网络失败时返回可控的 503。SW 只在 HTTPS/localhost 生效；缓存失败不影响站点。详见 [SITE.md](SITE.md) 的 Cloudflare 段。
