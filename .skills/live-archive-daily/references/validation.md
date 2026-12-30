# 构建与预览

## 6. 构建并校验

先用 `git status -sb` 记录已有改动。依次执行，第一条失败时先修复。

```powershell
node --check site/assets/app.js
python tools/build/build.py
```

- 不应出现 `!! 找不到对应场次的摘录`。核对场次和摘录数量，确认 `meta.quoteCount` 等于 `dist/quotes.json` 条数。产物格式见 [SITE.md](../../../docs/site/SITE.md)。
- YouTube 场检查 `dist/diary/<session>.json` 的 `youtube`。核实回放和 X 原帖链接、北京时间与译文，预告在正文前，感想在正文后。同日 B 站场的动态须仍在对应日记里。
- 若 `site/data/subs/index.json` 只有本次生成的 `updated` 变化，排除这项噪声。保留构建前已有修改，不整文件回退。
- 若 `dist/` 被占用，先确认占用进程。仅停止自己启动且影响构建的临时服务，不中断用户预览。CI 哈希差异先查 CRLF/LF，其他异常见 [PITFALLS.md](../../../docs/notes/PITFALLS.md)。

## 7. 预览

优先复用 [本地预览](http://localhost:8799/)。需要预览且服务未启动时才在仓库根目录后台运行 `python -m http.server 8799 --bind 127.0.0.1 --directory dist`。提供链接交用户判断，无需截图或评价观感。用户只要求构建时跳过预览。

长篇日记检查小标题能否概括各节重点、每节是否有正文、列表段落数是否只统计正文。2026-12-27 凌晨场起，逐条核对新日记的引用锚点与原话、转述的对应关系。预览时点引用标记确认场次与落点（页面不显示时间戳，只显示上标序号），检查科普词条在手机上能展开、收起，来源直接支持注释。旧日记不用补标。
