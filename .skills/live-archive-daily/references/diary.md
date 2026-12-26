# 全文核对与日记

## 2. 读完整逐字稿

从 `TranslationHistory` 按场次的 `start + dur*60` 导出全文到 `.state/_dump_*.txt` 并**分段读完**（几百行）。逐条标：专名 / 同音 ASR 误识、机器译文翻反、这条在回应哪条 SC / 弹幕。跳过段落一定会出错。见 [AGENT.md 第 2 节](../../../AGENT.md) 与 [WRITING-RULES.md 第 24、25 条](../../../docs/rules/WRITING-RULES.md)。

## 4. 写日记

`site/data/diary.json` 是 list，**最新放最前面**。人工读完全文后写 `title` / `tagline` / `body` / `summary`。按库补 `scNames` / `dmNames`（SC 与弹幕两种样式别混）。动态由 `gen_data.py` 按日期挂到 `diary[].dyn`。正文里提到的原句直接贴日语原句 + 译文，不概括成简介式表述。见 [WRITING-RULES.md](../../../docs/rules/WRITING-RULES.md)。

核对人名或动态时按[采集第 3 步](collection.md)查证。
