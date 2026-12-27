#!/usr/bin/env python3
"""生成「姿势工坊」板块的数据资产（可重复执行）。

数据来源（均为 MIT / Apache-2.0 / CC0 开源项目，详见 README）：
  --poseref  Termnix-IT/PoseRef  —— 骨骼定义、姿势预设（Euler XYZ）、相机机位、构图文案
  --shisei   wquguru/shisei      —— 280 套无脸素体姿势目录 + w300 线稿（CC0）
  --imgprompt rockbenben/img-prompt —— 5040 条中英双语提示词词库（prompt-zh.json）

用法：
  python3 build/pose_assets.py \
    --poseref /tmp/pose_ref/Termnix-IT_PoseRef \
    --shisei  /tmp/pose_ref/wquguru_shisei \
    --imgprompt /tmp/pose_ref/rockbenben_img-prompt

输出：
  pose/data/pose_presets.js      window.AITAG_POSE
  pose/data/shisei_catalog.js    window.AITAG_SHISEI
  pose/data/imgprompt_tags.js    window.AITAG_IMGPROMPT
  pose/shisei/w300/*.webp        Shisei 线稿缩略图
  pose/vendor/LICENSE-*.txt      各上游项目许可证副本
"""
import argparse
import json
import pathlib
import re
import shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
POSE = ROOT / "pose"
DATA = POSE / "data"
DATA.mkdir(parents=True, exist_ok=True)


def write_js(name, var, obj):
    """把数据以 `window.<var> = ...` 的形式写进 pose/data/<name>，保证 file:// 下也能加载。"""
    body = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    text = "/* 由 build/pose_assets.py 生成，请勿手改 */\nwindow.%s=%s;\n" % (var, body)
    (DATA / name).write_text(text, encoding="utf-8")
    print("写入", (DATA / name).relative_to(ROOT), "%.1f KB" % (len(text.encode()) / 1024))


# ---------------------------------------------------------------- PoseRef

BONE_SPECS = [
    # id, 中文名, parent, 相对父关节的偏移(m), 形状
    ("hips", "腰", None, None, "pelvis"),
    ("chest", "胸", "hips", (0, 0.07, 0), "torso"),
    ("neck", "颈", "chest", (0, 0.43, 0), "neck"),
    ("head", "头", "neck", (0, 0.08, 0), "head"),
    ("leftShoulder", "左肩", "chest", (0.07, 0.38, 0), "clavicle"),
    ("rightShoulder", "右肩", "chest", (-0.07, 0.38, 0), "clavicle"),
    ("leftUpperArm", "左上臂", "leftShoulder", (0.14, 0, 0), "limb"),
    ("rightUpperArm", "右上臂", "rightShoulder", (-0.14, 0, 0), "limb"),
    ("leftForearm", "左前臂", "leftUpperArm", (0, -0.28, 0), "limb"),
    ("rightForearm", "右前臂", "rightUpperArm", (0, -0.28, 0), "limb"),
    ("leftHand", "左手", "leftForearm", (0, -0.26, 0), "hand"),
    ("rightHand", "右手", "rightForearm", (0, -0.26, 0), "hand"),
    ("leftThigh", "左大腿", "hips", (0.095, -0.06, 0), "limb"),
    ("rightThigh", "右大腿", "hips", (-0.095, -0.06, 0), "limb"),
    ("leftLowerLeg", "左小腿", "leftThigh", (0, -0.4, 0), "limb"),
    ("rightLowerLeg", "右小腿", "rightThigh", (0, -0.4, 0), "limb"),
]


def build_bones():
    bones = []
    for bid, label, parent, off, kind in BONE_SPECS:
        bones.append({"id": bid, "label": label, "parent": parent,
                      "offset": list(off) if off else [0, 0, 0], "kind": kind})
    return bones


def parse_poseref_presets(ts_text):
    """从 PoseRef 的 posePresets.ts 解析全部姿势预设（正则按对象块切分）。"""
    groups = []
    for m in re.finditer(r"\{\s*id:\s*'(\w+)',\s*label:\s*'([^']+)'\s*\}", ts_text):
        groups.append({"id": m.group(1), "label": m.group(2)})

    presets = []
    for m in re.finditer(r"\{\s*id:\s*'(\w+)',\s*label:\s*'([^']+)',\s*labelEn:\s*'([^']+)',\s*group:\s*'(\w+)',\s*bones:\s*\{(.*?)\},(?:\s*rootOffset:\s*r\(([-\d.]+),\s*([-\d.]+),\s*([-\d.]+)\),?)?\s*\}",
                         ts_text, re.S):
        pid, label, label_en, group, body = m.group(1), m.group(2), m.group(3), m.group(4), m.group(5)
        bones = {}
        for bm in re.finditer(r"(\w+):\s*r\(([-\d.]+),\s*([-\d.]+),\s*([-\d.]+)\)", body):
            bones[bm.group(1)] = [float(bm.group(2)), float(bm.group(3)), float(bm.group(4))]
        root = [0.0, 0.0, 0.0]
        if m.group(6) is not None:
            root = [float(m.group(6)), float(m.group(7)), float(m.group(8))]
        presets.append({"id": pid, "label": label, "labelEn": label_en, "group": group,
                        "root": root, "bones": bones})
    return groups, presets


def gen_poseref(src):
    ts = (pathlib.Path(src) / "src/constants/posePresets.ts").read_text(encoding="utf-8")
    groups, presets = parse_poseref_presets(ts)
    print("PoseRef: 分组 %d 个，姿势预设 %d 套" % (len(groups), len(presets)))
    assert len(presets) >= 20, "PoseRef 预设解析异常"
    write_js("pose_presets.js", "AITAG_POSE", {
        "bones": build_bones(),
        "groups": groups,
        "presets": presets,
        # 相机机位（角色面向 +Z，站在原点）—— 取自 PoseRef cameraPresets.ts
        "cameras": [
            {"id": "threeQuarter", "label": "斜前", "pos": [1.95, 1.15, 2.78], "target": [0, 0.95, 0]},
            {"id": "front", "label": "正面", "pos": [0, 1.0, 3.4], "target": [0, 0.95, 0]},
            {"id": "left", "label": "左侧面", "pos": [3.4, 1.0, 0], "target": [0, 0.95, 0]},
            {"id": "right", "label": "右侧面", "pos": [-3.4, 1.0, 0], "target": [0, 0.95, 0]},
            {"id": "back", "label": "背面", "pos": [0, 1.0, -3.4], "target": [0, 0.95, 0]},
            {"id": "highAngle", "label": "高机位", "pos": [1.6, 3.6, 2.6], "target": [0, 0.85, 0]},
            {"id": "lowAngle", "label": "低机位", "pos": [1.3, 0.25, 3.0], "target": [0, 1.0, 0]},
        ],
        "aspects": [
            {"id": "1:1", "label": "1:1", "w": 1024, "h": 1024},
            {"id": "3:4", "label": "3:4", "w": 768, "h": 1024},
            {"id": "4:5", "label": "4:5", "w": 820, "h": 1024},
            {"id": "9:16", "label": "9:16", "w": 576, "h": 1024},
            {"id": "4:3", "label": "4:3", "w": 1024, "h": 768},
            {"id": "16:9", "label": "16:9", "w": 1024, "h": 576},
        ],
    })


# ---------------------------------------------------------------- Shisei

ANGLES = ["front", "diag", "side", "above", "below"]
SERIES = {"std": "全身·标准", "upper": "半身", "sexy": "全身·性感", "duo": "双人"}


def gen_shisei(src):
    src = pathlib.Path(src)
    cat = json.loads((src / "data/catalog.json").read_text(encoding="utf-8"))
    out_dir = POSE / "shisei"
    if out_dir.exists():
        shutil.rmtree(out_dir)
    (out_dir / "w300").mkdir(parents=True, exist_ok=True)
    (out_dir / "w600").mkdir(parents=True, exist_ok=True)

    poses, copied, skipped = [], 0, 0
    for p in cat:
        views = p.get("views") or {}
        if not views:
            continue
        if p["id"] in ("P038", "P052"):   # 上游说明：图与名称不符，画廊里隐藏
            skipped += 1
            continue
        for tier in ("w300", "w600"):
            views_src = (src / "images/line" / tier)
            for a in ANGLES:
                fn = views.get(a)
                if not fn:
                    continue
                f = views_src / fn
                if not f.exists():
                    continue
                shutil.copy2(f, out_dir / tier / fn)
                if tier == "w300":
                    copied += 1
        poses.append([
            p["id"], p["series"], p["rating"],
            p.get("class_cn", ""), p.get("name_cn", ""),
            p.get("name_en", ""), p.get("name_jp", ""),
            p.get("desc_en", ""),
            [1 if views.get(a) else 0 for a in ANGLES],
        ])

    write_js("shisei_catalog.js", "AITAG_SHISEI", {
        "angles": ANGLES,
        "series": SERIES,
        "poses": poses,
    })
    print("Shisei: %d 套姿势，复制线稿 %d 张（跳过 %d 套上游标记隐藏）" % (len(poses), copied, skipped))

    for fn in ("LICENSE", "LICENSE-images", "NOTICE"):
        fp = src / fn
        if fp.exists():
            shutil.copy2(fp, out_dir / ("LICENSE-shisei-code.txt" if fn == "LICENSE" else
                                        "LICENSE-images-CC0.txt" if fn == "LICENSE-images" else "NOTICE-shisei.txt"))


# ---------------------------------------------------------------- IMGPrompt

def gen_imgprompt(src):
    src = pathlib.Path(src)
    zh = json.loads((src / "src/app/data/prompt/prompt-zh.json").read_text(encoding="utf-8"))
    tags = []
    for t in zh:
        en = (t.get("displayName") or "").strip()
        cn = (t.get("langName") or "").strip()
        obj = (t.get("object") or "").strip()
        attr = (t.get("attribute") or "").strip()
        if not en or not obj or not attr:
            continue
        if "，" in en or ", " in en:
            continue
        prev = (t.get("preview") or "").strip()
        tags.append([en, cn, obj, attr, prev])
    n_prev = sum(1 for t in tags if t[4])
    print("IMGPrompt: %d 条双语词条，%d 个分类，%d 条带配图" %
          (len(tags), len({t[2] for t in tags}), n_prev))
    write_js("imgprompt_tags.js", "AITAG_IMGPROMPT", tags)


# ---------------------------------------------------------------- licenses

def copy_licenses(args):
    mapping = {
        "LICENSE-poseref.txt": pathlib.Path(args.poseref) / "LICENSE",
        "LICENSE-shisei-code.txt": pathlib.Path(args.shisei) / "LICENSE",
        "LICENSE-imgprompt.txt": pathlib.Path(args.imgprompt) / "LICENSE",
        "LICENSE-open-pose-editor.txt": pathlib.Path(args.openpose) / "LICENSE" if args.openpose else None,
        "LICENSE-pose-three.txt": pathlib.Path(args.posethree) / "LICENSE" if args.posethree else None,
    }
    for name, p in mapping.items():
        if p and p.exists():
            shutil.copy2(p, POSE / "vendor" / name)
            print("写入许可证", name)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--poseref", required=True)
    ap.add_argument("--shisei", required=True)
    ap.add_argument("--imgprompt", required=True)
    ap.add_argument("--openpose", default="")
    ap.add_argument("--posethree", default="")
    args = ap.parse_args()
    gen_poseref(args.poseref)
    gen_shisei(args.shisei)
    gen_imgprompt(args.imgprompt)
    copy_licenses(args)


if __name__ == "__main__":
    main()