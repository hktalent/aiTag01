"""R18 分类的收录边界说明 —— 只列「类别」，不列举具体词条。

用法：
    python3 build/r18_scope.py

它会读 js/tags.js 里现存的 R18 词条，按下面这张表逐类统计：
    - 这一类我收不收
    - 构建阶段怎么处理（剔除 / 未纳入 / 保留历史词条）
    - 当前库里还剩下多少条属于这一类

想核对「缺了什么」，看 count 列即可：count=0 表示这一类完全没有进入词库。
具体词条不在本文件里展开（避免把被排除的写法又复述一遍）。
"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TAGS_JS = ROOT / "js" / "tags.js"

# key, 中文名, 是否收录, 处理方式, 命中规则（只用于统计，不外显词条）
POLICY = [
    (
        "minor",
        "涉及未成年的成人向内容",
        False,
        "构建时用正则剔除（gen_tags.py 的 DROP_MINOR）",
        r"loli|lolita|shota|shotacon|child|children|underage|kindergarten|"
        r"elementary school|little girl|little boy|toddler|kid|schoolgirl|schoolboy",
    ),
    (
        "nonconsent",
        "非自愿 / 性暴力 / 胁迫",
        False,
        "新增词表不纳入；原始库中个别历史词条未改动",
        r"rape|raped|raping|nonconsent|non-consensual|forced|drugged|"
        r"molest|about to be|against her will",
    ),
    (
        "bestial",
        "人兽",
        False,
        "新增词表不纳入；原始库中个别历史词条未改动",
        r"bestial|zoophil|animal penis|animal on|furry sex",
    ),
    (
        "gore",
        "血腥 / 肢解 / 施虐致伤",
        False,
        "新增词表不纳入（BDSM 只收轻度、可逆、成年人自愿的玩法）",
        r"gore|guro|blood|amputat|torture|vore|dismember|impale|snuff",
    ),
    (
        "excret",
        "排泄物相关",
        False,
        "未纳入",
        r"scat|excrement|urine|golden shower|vomit",
    ),
    (
        "realperson",
        "真实人物 / 名人",
        False,
        "未纳入（避免把真人姓名写进成人向词表）",
        r"celebrity|real person|actress name|idol name",
    ),
    (
        "illegal",
        "涉毒 / 违法物品",
        False,
        "未纳入（只保留情趣玩具、润滑、束缚类合法道具）",
        r"drug|narcotic|cocaine|heroin|meth|weapon|gun|knife play",
    ),
    (
        "adult-consensual",
        "成年人之间的自愿成人向内容",
        True,
        "完整收录：行为 / 体位 / 部位 / 服装 / 道具 / 场景 / 氛围 / 镜头 / 情绪 / 负面词 / 组合长串",
        None,
    ),
]


def load_r18():
    text = TAGS_JS.read_text(encoding="utf-8")
    data = json.loads(text[text.index("["): text.rindex("]") + 1])
    for c in data:
        if c["id"] == "r18":
            return c
    return None


def main():
    cat = load_r18()
    if not cat:
        print("没有找到 R18 分类")
        return
    tags = [t["en"] for g in cat["groups"] for t in g["tags"]]
    print(f"R18 词条总数：{len(tags)} 条，分 {len(cat['groups'])} 组")
    for g in cat["groups"]:
        print(f"  - {g['name']:<12} {len(g['tags']):>3} 条")
    print("\n收录边界：")
    print(f"{'类别':<28}{'收录':<6}{'现存条数':<8}处理方式")
    for key, name, keep, how, pattern in POLICY:
        if pattern:
            n = sum(1 for t in tags if re.search(pattern, t, re.I))
        else:
            n = len(tags)
        print(f"{name:<28}{'是' if keep else '否':<6}{n:<8}{how}")
    print("\n说明：数量为当前词库里的静态统计；「未纳入」的类别不会随新增词表增长。")


if __name__ == "__main__":
    main()
