"""把 sd-webui-prompt-all-in-one 的中文词典并入标签库（可复现）。

来源：build/vendor/paio/zh_CN.yaml（仓库 Physton/sd-webui-prompt-all-in-one 的本地化文件，
结构为 一级分类 → 二级分组 → 标签: 中文）。它本身是一份「英文标签 + 中文译名 + 中文归类」的词典，
正好补上原库中文名缺失、以及部分题材没覆盖的问题。

输出：build/cn_prompts.json
    {"categories": [{"id": "clothes", "name": "服饰", "groups": [{"name": "正装", "tags": [...]}]}]}
由 build/gen_tags.py 按 id 并入同名分类（找不到 id 的才新建分类）。

过滤：
- 命中 DROP_MINOR 的年龄向标签不进库
- 命中 EXPLICIT 的成人向标签不进库（成人向内容统一在 R18 分类里维护）
- 反向提示词只保留非成人向的通用负面词
"""

import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
YAML = HERE / "vendor" / "paio" / "zh_CN.yaml"
OUT = HERE / "cn_prompts.json"

DROP_MINOR = re.compile(
    r"\b(loli|lolita|shota|shotacon|child|children|underage|kindergarten|"
    r"elementary school|little girl|little boy|toddler|kid)\b",
    re.I,
)
EXPLICIT = re.compile(
    r"\b(nude|naked|nipple|penis|vagina|pussy|cum|sperm|sex|vaginal|anal|"
    r"oral|fellatio|cunnilingus|masturbat|orgasm|rape|bestial|bondage|"
    r"bdsm|pubic|areola|lingerie|panties|underwear|bra|thong|topless|"
    r"navel|cleavage|ass|butt|erection|dildo|vibrator|condom)\b",
    re.I,
)

# 一级分类 → 目标分类 id；二级分组可以再细分
TOP_MAP = {
    "人物": "character",
    "服饰": "clothes",
    "表情动作": "pose",
    "画面": "style",
    "环境": "env",
    "场景": "scene",
    "物品": "props",
    "镜头": "camera",
    "汉服": "clothes",
    "魔法系": "effect",
    "反向提示词": "negative",
}
# 二级分组 → 更精确的分类 id
GROUP_MAP = {
    ("服饰", "袜子"): "legwear",
    ("服饰", "与袜子互动"): "legwear",
    ("服饰", "鞋子"): "shoes",
    ("服饰", "靴子"): "shoes",
    ("服饰", "鞋底"): "shoes",
    ("服饰", "装饰"): "ornament",
    ("服饰", "小装饰"): "ornament",
    ("服饰", "首饰"): "ornament",
    ("服饰", "耳饰"): "ornament",
    ("服饰", "头饰"): "ornament",
    ("服饰", "发饰"): "hair",
    ("服饰", "眼镜"): "ornament",
    ("服饰", "面具"): "ornament",
    ("服饰", "材质"): "material",
    ("服饰", "花纹"): "material",
    ("物品", "乐器"): "music",
    ("物品", "食物"): "food",
    ("物品", "动物"): "animal",
    ("物品", "植物"): "env",
    ("人物", "头发"): "hair",
    ("人物", "脸型"): "face",
    ("人物", "面部"): "face",
    ("人物", "耳朵"): "face",
    ("人物", "眉毛"): "face",
    ("人物", "鼻子"): "face",
    ("人物", "嘴巴"): "face",
    ("人物", "牙齿"): "face",
    ("人物", "舌头"): "face",
    ("人物", "指甲"): "body",
    ("人物", "眼睛"): "eyes",
    ("人物", "瞳孔"): "eyes",
    ("人物", "皮肤"): "body",
    ("人物", "身材"): "body",
    ("人物", "肩部"): "body",
    ("人物", "胸部"): "body",
    ("人物", "腰部"): "body",
    ("人物", "腹部"): "body",
    ("人物", "翅膀"): "body",
    ("表情动作", "笑"): "emotion",
    ("表情动作", "哭"): "emotion",
    ("表情动作", "不开心"): "emotion",
    ("表情动作", "蔑视"): "emotion",
    ("表情动作", "生气"): "emotion",
    ("表情动作", "其他表情"): "emotion",
    ("画面", "画质"): "quality",
    ("画面", "艺术家风格"): "artistname",
    ("环境", "季节"): "weather",
    ("环境", "天气"): "weather",
    ("镜头", "效果"): "camera",
}
CAT_NAME = {
    "character": "人物",
    "hair": "头发",
    "face": "五官",
    "eyes": "眼睛",
    "body": "身体",
    "emotion": "表情",
    "quality": "画质",
    "artistname": "艺术家",
    "weather": "季节天气",
    "clothes": "服饰",
    "pose": "动作",
    "style": "画面·风格",
    "env": "环境",
    "scene": "场景",
    "props": "物品",
    "camera": "镜头",
    "effect": "魔法·特效",
    "negative": "负面词",
}

TAG_RE = re.compile(r"^([^\s:#][^:]*):\s*(.+)$")


def parse(path: Path):
    cats = []
    top = group = None
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.rstrip()
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        m = re.match(r"^- name:\s*(.+)$", line)
        if m:
            top, group = {"name": m.group(1).strip('"'), "groups": []}, None
            cats.append(top)
            continue
        m = re.match(r"^    - name:\s*(.+)$", line)
        if m and top is not None:
            group = {"name": m.group(1).strip('"'), "tags": []}
            top["groups"].append(group)
            continue
        if group is not None and line.startswith("        "):
            m = TAG_RE.match(line.strip())
            if not m:
                continue
            en = m.group(1).strip().strip("'\"")
            zh = m.group(2).strip().strip("'\"")
            if not en or not zh:
                continue
            # 同一行写了两个同义写法时按斜杠拆开
            for one in [x for x in en.split("/") if x]:
                group["tags"].append((one.strip(), zh))
    return cats


def clean(en: str):
    en = en.strip().strip(",")
    en = re.sub(r"_", " ", en)
    en = re.sub(r"\s+", " ", en)
    if not (1 < len(en) <= 40):
        return None
    if not re.match(r"^[A-Za-z0-9][A-Za-z0-9 .,'()&+:-]*$", en):
        return None
    return en


def main():
    buckets = {}
    seen = set()
    total = kept = 0
    for top in parse(YAML):
        top_name = top["name"]
        for g in top["groups"]:
            cid = GROUP_MAP.get((top_name, g["name"])) or TOP_MAP.get(top_name)
            if not cid:
                continue
            for en, zh in g["tags"]:
                total += 1
                en = clean(en)
                if not en:
                    continue
                if DROP_MINOR.search(en) or EXPLICIT.search(en):
                    continue
                key = en.lower()
                if key in seen:
                    continue
                seen.add(key)
                b = buckets.setdefault(cid, {"id": cid, "name": CAT_NAME.get(cid, cid), "groups": []})
                gname = g["name"]
                for grp in b["groups"]:
                    if grp["name"] == gname:
                        grp["tags"].append({"en": en, "zh": zh})
                        break
                else:
                    b["groups"].append({"name": gname, "tags": [{"en": en, "zh": zh}]})
                kept += 1
    out = {"source": "Physton/sd-webui-prompt-all-in-one zh_CN.yaml",
           "categories": [b for b in buckets.values() if b["groups"]]}
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"解析 {total} 条，过滤后保留 {kept} 条，落到 {len(out['categories'])} 个分类")
    for c in out["categories"]:
        n = sum(len(g["tags"]) for g in c["groups"])
        print(f"  {c['name']:<8}{n:>4} 条 / {len(c['groups'])} 组")


if __name__ == "__main__":
    main()
