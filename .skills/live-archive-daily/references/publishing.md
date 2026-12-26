# 审核与发布

## 8. 本地提交，等 review

检查 `git status -sb` 和差异，逐个暂存本批文件，执行 `git diff --cached --check` 并核对暂存范围，再用 `git commit -m "本批改动说明"` 提交。排除无关改动、临时文件和凭据。

汇报时长、记录条数、日记标题、新增摘录表、跳过项、预览入口和 `git status -sb` 的 ahead 数。未推送时明确说明。

## 9. 推送（仅在用户明说时）

```bash
cd D:/HibaneHinome/live-archive && git push origin main
```

origin 走 443（`ssh://git@ssh.github.com:443/...`）。`dist` 已最新时**不要跑 `publish.py --push`**，它会重跑 export + build 并自动 commit 一个只有时间戳的 data 提交。推送后核对本地与远端分支，站点发布可能稍有延迟。
