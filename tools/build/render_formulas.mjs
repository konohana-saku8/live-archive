// 把 stats-charts.js 里的 LaTeX 公式在构建期渲染成静态 HTML，
// 浏览器端就不再打包 KaTeX 解析器（省约 74 KB gzip）。
// 公式仍以 String.raw`...` 写在 stats-charts.js 里，作为唯一数据源。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import katex from 'katex'

const repoRoot = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))))
const srcPath = path.join(repoRoot, 'site', 'assets', 'stats-charts.js')
const outPath = path.join(repoRoot, '.build', 'public', 'formula-html.json')

const src = fs.readFileSync(srcPath, 'utf8')
const formulas = [...src.matchAll(/String\.raw`([\s\S]*?)`/g)].map(m => m[1])
if (!formulas.length) throw new Error('[render_formulas] 没有找到任何 String.raw 公式')

const map = {}
formulas.forEach((f, i) => {
  try {
    map[f] = katex.renderToString(f, { throwOnError: true, strict: 'ignore', output: 'html' })
  } catch (err) {
    throw new Error(`[render_formulas] 第 ${i + 1} 条公式渲染失败：${f}\n${err.message}`)
  }
})

fs.mkdirSync(path.dirname(outPath), { recursive: true })
fs.writeFileSync(outPath, JSON.stringify(map))
console.log(`[render_formulas] 预渲染 ${formulas.length} 条公式 → ${path.relative(repoRoot, outPath)}`)
