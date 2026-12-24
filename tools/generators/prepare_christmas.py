# -*- coding: utf-8 -*-
"""把直播背景的两张官方素材拼成圣诞专栏背景。

用法::

    python tools/generators/prepare_christmas.py <绿色背景.png> <红色COMMENTS.png>

产物（写入 site/brand/）::

    scene-christmas.webp      1920x1080，绿底铺满，红色 COMMENTS 书签压在右侧

拼法对照直播画面：绿色条纹挂饰占左边，红色 COMMENTS 书签从画面顶外伸入、
尖端落在约 87% 高度处，右缘留出窄边。红书签自带 alpha，直接叠上去即可。
手机竖屏直接以 center top/cover 复用这张图，避免二次拼接产生接缝。
"""

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent.parent
OUT = ROOT / "site" / "brand"

DEFAULT_GREEN = Path(r"D:\MyDocument\Pictures\火羽ひのめ\直播背景\僋儕僗儅僗攝怣夋柺\攚宨\僋儕僗儅僗攚宨_椢.png")
DEFAULT_RED = Path(r"D:\MyDocument\Pictures\火羽ひのめ\直播背景\僋儕僗儅僗攝怣夋柺\僐儊儞僩棑\僐儊儞僩棑_儕儃儞_big_愒.png")


def make_desktop(green: Image.Image, red: Image.Image) -> Image.Image:
    base = green.convert("RGBA")
    if base.size != (1920, 1080):
        base = base.resize((1920, 1080), Image.LANCZOS)
    # 等比放大 1.05：左缘约 58%、右缘约 95%，COMMENTS 落在顶栏之下，尖端约 88%
    rw, rh = round(red.width * 1.05), round(red.height * 1.05)
    panel = red.convert("RGBA").resize((rw, rh), Image.LANCZOS)
    base.alpha_composite(panel, (1110, -130))
    return base.convert("RGB")


def main():
    gp = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_GREEN
    rp = Path(sys.argv[2]) if len(sys.argv) > 2 else DEFAULT_RED
    im = make_desktop(Image.open(gp), Image.open(rp))
    dst = OUT / "scene-christmas.webp"
    im.save(dst, "WEBP", quality=90, method=6)
    print(dst.name, im.size, dst.stat().st_size)


if __name__ == "__main__":
    main()
