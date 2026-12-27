"""用 Danbooru 全量标签库补齐非 R18 分类缺口（可复现）。

来源：build/vendor/db/danbooru.csv（a1111-sd-webui-tagcomplete 的 Danbooru 词表快照，
格式：tag, category, post_count, aliases；category 0=通用 1=画师 3=作品 4=角色 5=元数据）。

做法：
1. 只取通用标签（category=0），按使用量从高到低，跳过词库已有的词；
2. 跳过成人向 / 未成年向 / 站点元数据类标签；
3. 用关键词规则把词归到既有分类（头发 / 眼睛 / 服装 / 动作 / 道具 ……），
   归不进去的放进新分类「细节·补充」；
4. 中文名优先取 zh_CN 词典，没有则用「单词级词典组合」（black gloves → 黑色手套），
   组合不出来的一律跳过，保证界面上不会出现空中文。

输出：build/db_prompts.json（结构同 cn_prompts.json，由 gen_tags.py 合并）
"""

import csv
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
CSV = HERE / "vendor" / "db" / "danbooru.csv"
CN = HERE / "cn_prompts.json"
TAGS_JS = HERE.parent / "js" / "tags.js"
OUT = HERE / "db_prompts.json"

LIMIT = 8000  # 参与筛选的高频标签数量

MINOR = re.compile(
    r"\b(loli|lolita|shota|shotacon|child|children|underage|kindergarten|"
    r"elementary school|little girl|little boy|toddler|kid|schoolgirl|schoolboy)\b", re.I
)
EXPLICIT = re.compile(
    r"\b(nude|naked|nipple|penis|vagina|pussy|cum|sperm|sex|vaginal|anal|"
    r"oral|fellatio|cunnilingus|masturbat|orgasm|rape|bestial|bondage|"
    r"bdsm|pubic|areola|panties|underwear|thong|topless|erection|dildo|"
    r"vibrator|condom|breasts?|cleavage|ass|spread legs|presenting)\b", re.I
)
META = re.compile(
    r"^(twitter username|character name|official art|dated|commentary|commentary request|"
    r"bad id|bad source|artist name|cosplay|sample|third-party edit|watermark|"
    r"speech bubble|translated|highres|absurdres|lowres|large filesize|"
    r"official alternate costume|alternate costume|virtual youtuber)$", re.I
)

# 顺序即优先：先匹配到的分类生效
RULES = [
    ("legwear", r"\b(socks?|stockings?|thighhighs?|pantyhose|garter|legwear|tights)\b"),
    ("shoes", r"\b(shoes?|boots?|heels|sandals?|slippers?|loafers?|footwear)\b"),
    ("hair", r"\b(hair|bangs|braids?|ponytail|twintails?|sidelocks?|ahoge|bob cut|hair bun|"
             r"hairband|hair ornament|hime cut|drill hair|parted hair)\b"),
    ("eyes", r"\b(eyes?|pupils?|eyelashes|heterochromia|slit pupils)\b"),
    ("ornament", r"\b(ribbon|bow|hats?|glasses|earrings?|necklace|choker|bracelet|"
                  r"jewelry|hairpin|tiara|crown|mask|veil|scarf|necktie)\b"),
    ("body", r"\b(abs|muscular|freckles|tan|sweat|scar|collarbone|navel|stomach|"
              r"tail|wings?|horns?|animal ears|cat ears|rabbit ears|fox ears|elf)\b"),
    ("emotion", r"\b(smile|smiling|grin|blush|tears|crying|angry|sad|surprised|"
                 r"expression|embarrassed|pout|smirk|frown|worried|scared)\b"),
    ("pose", r"\b(standing|sitting|lying|kneeling|squatting|walking|running|jumping|"
              r"hand up|hands up|arms up|arms behind|hand on hip|legs up|"
              r"looking back|looking at viewer|looking away|leaning|bending|"
              r"crossed legs|outstretched|stretching|reaching)\b"),
    ("clothes", r"\b(dress|skirt|shirt|blouse|jacket|coat|sweater|hoodie|uniform|"
                  r"kimono|yukata|suit|vest|cape|cloak|apron|overalls|swimsuit|bikini|"
                  r"gloves|mittens|sleeves|clothes|collar|neckerchief|robe)\b"),
    ("props", r"\b(holding|bag|umbrella|book|sword|weapon|staff|wand|cup|bottle|"
                r"phone|camera|balloon|flag|letter|box|basket|lantern|fan|doll)\b"),
    ("animal", r"\b(cat|dog|bird|fish|rabbit|fox|wolf|bear|horse|butterfly|"
                 r"animal|puppy|kitten)\b"),
    ("food", r"\b(food|coffee|tea|cake|bread|fruit|apple|orange|candy|ice cream|"
                r"drink|meal|rice|noodle)\b"),
    ("weather", r"\b(rain|snow|sun|cloud|fog|storm|wind|thunder|sunlight)\b"),
    ("vehicle", r"\b(car|train|bus|bicycle|motorcycle|airplane|ship|boat|truck)\b"),
    ("env", r"\b(sky|water|tree|flower|forest|mountain|beach|ocean|river|"
               r"grass|garden|park|room|indoors|outdoors|window|wall|floor|"
               r"city|street|building|bridge)\b"),
    ("effect", r"\b(glow|sparkle|light|shadow|blur|steam|smoke|fire|flame|"
                 r"particle|bokeh|reflection)\b"),
    ("material", r"\b(fabric|lace|silk|leather|metal|glass|wood|stone|"
                     r"pattern|stripes|plaid|polka dot)\b"),
    ("color", r"\b(red|blue|green|yellow|purple|pink|orange|brown|grey|gray|"
                 r"white|black|silver|gold|blonde)\b"),
]
DEFAULT_CAT = "detail"
CAT_NAME = {"detail": "细节·补充"}


def load_zh():
    """整词中文 + 单词级中文（用于组合翻译）。"""
    whole, word = {}, {}
    sources = []
    if CN.exists():
        sources.append(json.loads(CN.read_text(encoding="utf-8")))
    out = {"categories": []}
    if TAGS_JS.exists():
        text = TAGS_JS.read_text(encoding="utf-8")
        for m in re.finditer(r'"en": "((?:[^"\\]|\\.)*)",\s*\n\s*"zh": "((?:[^"\\]|\\.)*)"', text):
            en, zh = json.loads(f'"{m.group(1)}"'), json.loads(f'"{m.group(2)}"')
            sources.append({"categories": [{"groups": [{"tags": [{"en": en, "zh": zh}]}]}]})
    for src in sources:
        for c in src["categories"]:
            for g in c["groups"]:
                for t in g["tags"]:
                    zh = (t.get("zh") or "").strip()
                    if not zh:
                        continue
                    en = t["en"].strip()
                    whole.setdefault(en.lower(), zh)
                    if " " not in en:
                        word.setdefault(en.lower(), zh)
    return whole, word


def compose(tag: str, whole, word):
    if tag.lower() in whole:
        return whole[tag.lower()]
    parts = tag.split()
    if len(parts) > 3:
        return None
    pieces = []
    for p in parts:
        zh = word.get(p.lower())
        if not zh:
            return None
        pieces.append(zh)
    return "".join(pieces)


def classify(tag: str):
    for cid, pat in RULES:
        if re.search(pat, tag, re.I):
            return cid
    return DEFAULT_CAT


def clean(tag: str):
    tag = tag.replace("_", " ").strip()
    if not (2 <= len(tag) <= 34):
        return None
    if not re.match(r"^[A-Za-z0-9][A-Za-z0-9 .,'()&+:-]*$", tag):
        return None
    if tag.count(" ") > 4:
        return None
    if MINOR.search(tag) or EXPLICIT.search(tag) or META.search(tag):
        return None
    return tag


def main():
    whole, word = load_zh()
    have = set()
    if TAGS_JS.exists():
        text = TAGS_JS.read_text(encoding="utf-8")
        have = {m.lower() for m in re.findall(r'"en": "((?:[^"\\]|\\.)*)"', text)}
    rows = list(csv.reader(CSV.read_text(encoding="utf-8").splitlines()))
    rows = [r for r in rows if len(r) >= 3 and r[1] == "0"]
    buckets, seen = {}, set()
    scanned = kept = skipped_nzh = 0
    for r in rows[:LIMIT]:
        scanned += 1
        tag = clean(r[0])
        if not tag or tag.lower() in have or tag.lower() in seen:
            continue
        zh = compose(tag, whole, word)
        if not zh:
            skipped_nzh += 1
            continue
        seen.add(tag.lower())
        cid = classify(tag)
        b = buckets.setdefault(cid, {"id": cid, "name": CAT_NAME.get(cid, cid), "groups": []})
        gname = "Danbooru 高频"
        for g in b["groups"]:
            if g["name"] == gname:
                g["tags"].append({"en": tag, "zh": zh})
                break
        else:
            b["groups"].append({"name": gname, "tags": [{"en": tag, "zh": zh}]})
        kept += 1
    out = {"source": "DominikDoom/a1111-sd-webui-tagcomplete danbooru.csv",
           "categories": [b for b in buckets.values() if b["groups"]]}
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"扫描 {scanned} 条高频通用标签，收 {kept} 条（无中文名跳过 {skipped_nzh} 条）")
    for c in out["categories"]:
        print(f"  {c['name']:<8}{sum(len(g['tags']) for g in c['groups']):>4} 条")


if __name__ == "__main__":
    main()
