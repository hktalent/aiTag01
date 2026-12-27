"""从 GitHub 开源项目抽取提示词/分类数据（可复现）。

数据来源（均已落盘到 build/vendor/，无需联网）：
- willwulfken/MidJourney-Styles-and-Keywords-Reference
  Pages/MJ_V5/Style_Pages/Just_The_Style/*.md   （MJ 风格 / 灯光 / 镜头 / 材质 / 配色关键词表）
- pharmapsychotic/clip-interrogator
  clip_interrogator/data/{artists,mediums,movements}.txt （艺术家、媒介、流派词表）
- DominikDoom/a1111-sd-webui-tagcomplete
  tags/extra-quality-tags.csv                     （质量词权重表，仅作校验参考）

输出：build/gh_prompts.json，由 build/gen_tags.py 合并进 js/tags.js。
去重策略：与现有标签库、以及本次新增条目之间全部按小写英文做全局去重。
"""

import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
VENDOR = HERE / "vendor"
MI = VENDOR / "mj"
CI = VENDOR / "ci"
TAGS_JS = HERE.parent / "js" / "tags.js"
OUT = HERE / "gh_prompts.json"

ROW_RE = re.compile(r"\s*\|\s*(.+?)\s*\|\s*$")
BAD_CHARS = set('<>[]{}*`~^\\"$%&@#=+;')


def existing_tags() -> set:
    """已经在 js/tags.js 里的英文标签（小写去重基准）。"""
    if not TAGS_JS.exists():
        return set()
    text = TAGS_JS.read_text(encoding="utf-8")
    return {m.lower() for m in re.findall(r'"en": "((?:[^"\\]|\\.)*)"', text)}


def clean(token: str):
    token = token.replace("’", "'").replace("–", "-").replace("—", "-").strip()
    token = re.sub(r"\s+", " ", token)
    if not (2 <= len(token) <= 44):
        return None
    if any(ch in BAD_CHARS for ch in token):
        return None
    if token.isdigit():
        return None
    if token.lower() in {
        "scene", "prompt", "parameters", "details", "words", "settings", "program",
        "app", "application", "value", "other", "misc", "miscellaneous", "etc",
        "photographia", "reverse", "normal", "random", "abstract", "test",
    }:
        return None
    # 只允许拉丁字母 / 数字 / 常见标点（跳过多余的非英文条目）
    if not re.match(r"^[A-Za-z0-9][A-Za-z0-9 ,.'()&/+:-]*$", token):
        return None
    if token.count(" ") > 6:
        return None
    return token


def parse_mj(name: str):
    """解析 MJ 风格页：表格单元格里用 `A | B | C` 表示同义备选。"""
    path = MI / name
    if not path.exists():
        return []
    out = []
    for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
        m = ROW_RE.match(line)
        if not m:
            continue
        cell = m.group(1)
        if "<img" in cell or ":-:" in cell:
            continue
        for part in cell.split("|"):
            t = clean(part)
            if t:
                out.append(t)
    return out


def parse_lines(name: str):
    path = CI / name
    if not path.exists():
        return []
    out = []
    for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
        t = clean(line)
        if t:
            out.append(t)
    return out


def dedupe(items, seen, limit=None):
    """按小写英文去重；limit 用于给超大词表设上限。"""
    out = []
    for t in items:
        k = t.lower()
        if k in seen:
            continue
        seen.add(k)
        out.append({"en": t, "zh": ""})
        if limit and len(out) >= limit:
            break
    return out


def build():
    seen = existing_tags()
    print(f"现有标签 {len(seen)} 条（去重基准）", file=sys.stderr)

    cats = []

    def add_cat(cid, name, desc, groups):
        real_groups = []
        for gname, items, limit in groups:
            tags = dedupe(items, seen, limit)
            if tags:
                real_groups.append({"name": gname, "tags": tags})
        if real_groups:
            cats.append({"id": cid, "name": name, "desc": desc, "groups": real_groups})

    # 1) MJ 设计风格 / 数字 / 主题
    add_cat(
        "mjstyle",
        "MJ 风格库",
        "MidJourney 风格关键词表（设计风格 / 数字质感 / 题材主题）",
        [
            ("设计风格", parse_mj("Design_Styles.md"), 130),
            ("数字与渲染", parse_mj("Digital.md"), 110),
            ("题材主题", parse_mj("Themes.md"), 110),
            ("维度与结构", parse_mj("Dimensionality.md") + parse_mj("Geometry.md")
             + parse_mj("Structural_Modification.md"), 60),
        ],
    )

    # 2) 画材 / 艺术流派 / 媒介
    add_cat(
        "artmove",
        "艺术流派·画材",
        "艺术运动、绘画媒介与手作技法词表（CLIP Interrogator + MJ 画材页）",
        [
            ("艺术流派", parse_lines("movements.txt"), 60),
            ("绘画媒介", parse_lines("mediums.txt"), 30),
            ("画材与技法", parse_mj("Drawing_and_Art_Mediums.md"), 130),
        ],
    )

    # 3) 摄影 · 镜头（MJ Camera + Perspective）
    add_cat(
        "mjcam",
        "摄影·机位补充",
        "MJ 相机页与视角页：镜头类型、取景方式、画面视角",
        [
            ("拍摄与镜头", parse_mj("Camera.md"), 110),
            ("视角与构图", parse_mj("Perspective.md"), 50),
        ],
    )

    # 4) 灯光（MJ Lighting）
    add_cat(
        "mjlight",
        "布光补充",
        "MJ 灯光页：灯位、光型与光影效果",
        [("灯光类型", parse_mj("Lighting.md"), 110)],
    )

    # 5) 材质 / 表面质感
    add_cat(
        "mjmat",
        "材质·表面",
        "MJ 材质页与材料属性页：材质、表面处理与光学属性",
        [
            ("材质", parse_mj("Materials.md"), 130),
            ("表面属性", parse_mj("Material_Properties.md"), 60),
        ],
    )

    # 6) 色彩
    add_cat(
        "mjcolor",
        "配色·色彩",
        "MJ 颜色页：颜色名、配色方案与色彩处理",
        [
            ("颜色", parse_mj("Colors_and_Palettes.md"), 90),
            ("色彩处理", parse_mj("Rainbow_of_Colors.md"), 30),
        ],
    )

    # 7) 场景 / 物件 / 自然 / 宇宙
    add_cat(
        "mjscene",
        "场景·物件",
        "MJ 物件、自然、地理与宇宙页：可复用的场景与主体词汇",
        [
            ("物件", parse_mj("Objects.md"), 90),
            ("自然与动物", parse_mj("Nature_and_Animals.md"), 90),
            ("地理与文化", parse_mj("Geography_and_Culture.md"), 60),
            ("宇宙与天体", parse_mj("Outer_Space.md"), 40),
            ("特效与着色", parse_mj("SFX_and_Shaders.md"), 50),
        ],
    )

    # 8) 艺术家致敬（MJ Artists + CLIP artists 抽样）
    artists = parse_lines("artists.txt") + parse_mj("Artists.md")
    pick = []
    if artists:
        step = max(1, len(artists) // 240)
        pick = artists[::step][:240]
    add_cat(
        "artistname",
        "艺术家·人名",
        "可直接拼接的艺术家名（in the style of / by …），来自 CLIP Interrogator 与 MJ 艺术家页",
        [("艺术家", pick, 240)],
    )

    # 9) MJ 参数语法（插入型）
    params = [
        ("--ar 16:9", "横构图 16:9"),
        ("--ar 9:16", "竖构图 9:16"),
        ("--ar 4:5", "社交媒体 4:5"),
        ("--ar 2:3", "海报 2:3"),
        ("--ar 21:9", "宽银幕 21:9"),
        ("--ar 1:1", "方图 1:1"),
        ("--v 6", "版本 6"),
        ("--v 5.2", "版本 5.2"),
        ("--niji 6", "动漫模型 niji 6"),
        ("--style raw", "原始风格（少修饰）"),
        ("--style expressive", "表现力风格（niji）"),
        ("--style cute", "可爱风格（niji）"),
        ("--chaos 20", "混沌度 20（构图更跳）"),
        ("--weird 500", "怪异度 500"),
        ("--stylize 250", "风格化强度 250"),
        ("--no text, watermark", "排除文字与水印"),
        ("--tile", "无缝平铺"),
        ("--q 2", "质量 2"),
        ("::2", "前半段权重 ×2"),
        ("--seed 1234", "固定种子"),
    ]
    seen_p = existing_tags()
    tags = []
    for en, zh in params:
        if en.lower() in seen_p:
            continue
        seen_p.add(en.lower())
        tags.append({"en": en, "zh": zh, "insert": True})
    cats.append(
        {
            "id": "mjparam",
            "name": "MJ 参数",
            "desc": "MidJourney 参数与权重写法，点击插入到正面提示词",
            "groups": [{"name": "参数与权重", "tags": tags}],
        }
    )

    OUT.write_text(json.dumps({"categories": cats}, ensure_ascii=False, indent=1), encoding="utf-8")
    total = sum(len(g["tags"]) for c in cats for g in c["groups"])
    print(f"生成 {len(cats)} 个分类 / {total} 条新增标签 -> {OUT}", file=sys.stderr)
    for c in cats:
        n = sum(len(g["tags"]) for g in c["groups"])
        print(f"  {c['name']:<10} {n:5d} 条  {[g['name'] for g in c['groups']]}", file=sys.stderr)


if __name__ == "__main__":
    build()
