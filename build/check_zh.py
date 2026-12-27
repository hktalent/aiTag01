"""校验：标签库里每条词条都必须有英文 + 中文对照。

用法：python3 build/check_zh.py
退出码 0 表示全部有中文；非 0 会打印缺中文/中文异常的词条，供构建前拦截。
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TAGS_JS = ROOT / "js" / "tags.js"
CJK = re.compile(r"[\u4e00-\u9fff]")


def main():
    if not TAGS_JS.exists():
        print("缺少 js/tags.js")
        return 1
    text = TAGS_JS.read_text(encoding="utf-8")
    data = json.loads(text[text.index("["): text.rindex("]") + 1])

    total = 0
    missing = []
    no_cjk = []
    dup_zh = {}
    for c in data:
        for g in c["groups"]:
            for t in g["tags"]:
                total += 1
                zh = (t.get("zh") or "").strip()
                if not zh:
                    missing.append((c["name"], t["en"]))
                elif not CJK.search(zh):
                    no_cjk.append((c["name"], t["en"], zh))
                dup_zh.setdefault(zh.lower(), []).append(t["en"])

    print(f"词条总数 {total}｜缺中文 {len(missing)}｜无汉字中文 {len(no_cjk)}")
    for row in missing[:20]:
        print("  缺中文:", row)
    for row in no_cjk[:20]:
        print("  中文异常:", row)
    same = {k: v for k, v in dup_zh.items() if len(set(v)) > 3}
    print(f"同一中文对应多个不同英文条目的组：{len(same)}（仅提示，不算错误）")
    return 0 if not missing and not no_cjk else 1


if __name__ == "__main__":
    sys.exit(main())
