"""给所有标签补中文对照（英文 → 中文），结果落盘成 zh_glossary.json。

优先级：
1. build/zh_glossary_manual.json —— 人工对照表（颜色 / 光位 / 机位 / 材质 / 常见风格等固定术语）
2. 库内已有中文（cn_prompts / db_prompts / tags.js 自身）
3. 本地缓存 build/zh_cache.json —— 之前抓到的机翻结果（离线可复跑）
4. MyMemory 免费翻译接口（只在缺词时调用，逐条写入缓存）

后处理：去掉结果里的英文括注、繁转简、丢弃与英文相同的无效结果。
输出：build/zh_glossary.json　{"tag": "中文"}
"""

import concurrent.futures as cf
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
TAGS_JS = ROOT / "js" / "tags.js"
MANUAL = HERE / "zh_glossary_manual.json"
CACHE = HERE / "zh_cache.json"
OUT = HERE / "zh_glossary.json"
API = "https://api.mymemory.translated.net/get?q={q}&langpair=en|zh-CN"

try:
    import zhconv  # 繁转简，可选依赖
except Exception:  # pragma: no cover
    zhconv = None


def load_json(p: Path, default):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return default


def existing_zh():
    """库内已有的中文对照。"""
    out = {}
    for f in ("cn_prompts.json", "db_prompts.json"):
        p = HERE / f
        if not p.exists():
            continue
        for c in load_json(p, {"categories": []})["categories"]:
            for g in c["groups"]:
                for t in g["tags"]:
                    if (t.get("zh") or "").strip():
                        out.setdefault(t["en"].lower(), t["zh"].strip())
    if TAGS_JS.exists():
        text = TAGS_JS.read_text(encoding="utf-8")
        for m in re.finditer(r'"en": "((?:[^"\\]|\\.)*)",\s*\n\s*"zh": "((?:[^"\\]|\\.)*)"', text):
            en = json.loads(f'"{m.group(1)}"')
            zh = json.loads(f'"{m.group(2)}"').strip()
            if zh:
                out.setdefault(en.lower(), zh)
    return out


def missing_tags(have):
    text = TAGS_JS.read_text(encoding="utf-8")
    tags = json.loads(text[text.index("["): text.rindex("]") + 1])
    out = []
    for c in tags:
        for g in c["groups"]:
            for t in g["tags"]:
                if not (t.get("zh") or "").strip() and t["en"].lower() not in have:
                    out.append((c["id"], t["en"]))
    return out


def clean_zh(en: str, zh: str):
    zh = zh.strip()
    zh = re.sub(r"\s*\([^)]*[A-Za-z][^)]*\)", "", zh)  # 去掉英文括注
    zh = re.sub(r"^（.*?）", "", zh)
    if zhconv:
        zh = zhconv.convert(zh, "zh-cn")
    zh = zh.strip(" ，。,.")
    if not zh or not re.search(r"[\u4e00-\u9fff]", zh):
        return None
    if zh.lower() == en.lower():
        return None
    return zh


def translate(en: str, cache: dict):
    key = en.lower()
    if key in cache:
        return cache[key]
    url = API.format(q=urllib.parse.quote(en))
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=15) as r:
                data = json.load(r)
            txt = (data.get("responseData") or {}).get("translatedText") or ""
            if data.get("responseStatus") == 200 and txt:
                zh = clean_zh(en, txt)
                cache[key] = zh or ""
                return cache[key]
            if data.get("responseStatus") in (429, 403):
                time.sleep(5 * (attempt + 1))
                continue
        except Exception:
            time.sleep(2 * (attempt + 1))
    return None


def main():
    manual = load_json(MANUAL, {})
    cache = load_json(CACHE, {})
    have = existing_zh()
    gloss = {k: v for k, v in manual.items()}
    for k, v in have.items():
        gloss.setdefault(k, v)

    miss = missing_tags(set(gloss) | {k for k, v in cache.items() if v})
    print(f"缺中文 {len(miss)} 条，其中人工/库内已解决 {sum(1 for _, e in miss if e.lower() in gloss)} 条")
    online = 0
    still = []
    offline = "--offline" in sys.argv
    for i, (cid, en) in enumerate(miss, 1):
        if en.lower() in gloss:
            continue
        if offline:
            still.append((cid, en))
            continue
        zh = translate(en, cache)
        if zh:
            gloss[en.lower()] = zh
            online += 1
        else:
            still.append((cid, en))
        if i % 20 == 0:
            CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=0), encoding="utf-8")
            print(f"  {i}/{len(miss)} 已补 {online} 条，剩 {len(still)} 条待人工", flush=True)
        pass

    CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=0), encoding="utf-8")
    OUT.write_text(json.dumps(gloss, ensure_ascii=False, indent=0), encoding="utf-8")
    print(f"写入 {OUT}：{len(gloss)} 条；本次在线补 {online} 条；仍未解决 {len(still)} 条")
    for cid, en in still[:40]:
        print("  待人工:", cid, en)


if __name__ == "__main__":
    sys.exit(main())
