#!/usr/bin/env python3
"""生成 js/tags.js —— 标签库数据层。

输入：build/raw_tags.json（由原 index.html 抽取，见 extract / 抽取脚本）
输出：js/tags.js（window.AITAG_CATEGORIES）

原有 14 个分类保持不变（只做分组改名、去重、清理占位项），
另外追加一批新的提示词分类（画质 / 光影 / 色彩 / 镜头 / 场景 / 天气 / 特效 / 媒介 / 道具 / 动物 / 情绪）。
"""
import html
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from additions import EXTRA_CATEGORIES  # noqa: E402
from r18_extra import R18_GROUPS  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "build" / "raw_tags.json"
OUT = ROOT / "js" / "tags.js"

# ---------- 原有分类：显示名 / 分组改名 / 图标色 ----------

CATEGORY_META = {
    "常用": {"id": "common", "name": "常用", "desc": "出门必备的质量词与常用组合"},
    "环境": {"id": "env", "name": "环境·室外", "desc": "时间、天空、地形等外景元素"},
    "风格": {"id": "style", "name": "风格", "desc": "整体画风与呈现方式"},
    "人物&角色": {"id": "character", "name": "人物·角色", "desc": "人物类型与角色原型"},
    "头发&发饰": {"id": "hair", "name": "头发·发饰", "desc": "长度、颜色、发型与发饰"},
    "五官&表情": {"id": "face", "name": "五官·表情", "desc": "面部特征与表情"},
    "眼睛": {"id": "eyes", "name": "眼睛", "desc": "瞳色、眼型与眼部状态"},
    "身体": {"id": "body", "name": "身体", "desc": "体型与身体特征"},
    "服装": {"id": "clothes", "name": "服装", "desc": "上衣、裙装、制服与配搭"},
    "袜子&腿饰": {"id": "legwear", "name": "袜子·腿饰", "desc": "袜类、腿环与腿部装饰"},
    "鞋": {"id": "shoes", "name": "鞋", "desc": "鞋靴类型"},
    "装饰": {"id": "ornament", "name": "装饰", "desc": "头部、面部与身上的装饰物"},
    "动作": {"id": "pose", "name": "动作·姿势", "desc": "站姿、手势与动态"},
    "R18": {"id": "r18", "name": "R18", "desc": "成人向标签，默认隐藏"},
}

GROUP_RENAME = {
    ("环境", "主要"): "补充",
    ("风格", "主要"): "画风",
    ("人物&角色", "人物"): "人物类型",
    ("五官&表情", "主要", 0): "面部特征",
    ("五官&表情", "主要", 1): "表情",
    ("眼睛", "其他"): "眼妆·眼部",
    ("身体", "身体"): "体型",
    ("袜子&腿饰", "腿饰&组合"): "腿饰·组合",
    ("动作", "动作"): "姿势",
    ("动作", "头发相关"): "头发动态",
    ("R18", "主要"): "成人向",
    ("常用", "优化Tag"): "质量词",
    ("常用", "其他Tag"): "常用片段",
    ("常用", "R18Tag"): "成人向片段",
}

# 占位 / 无意义条目
DROP_TAGS = {"test", ""}
# 涉及未成年指向的标签：成人向分类中一律不保留
DROP_MINOR = re.compile(
    r"\b(loli|lolita|shota|shotacon|child|children|underage|kindergarten|"
    r"elementary school|little girl|little boy|toddler|kid)\b",
    re.I,
)

# ---------- 新增分类 ----------

NEW_CATEGORIES = []  # 占位，真实数据在 NEW_CATEGORIES_2


def _c(id_, name, desc, groups):
    return {
        "id": id_,
        "name": name,
        "desc": desc,
        "groups": [{"name": gname, "tags": [{"en": en, "zh": zh} for en, zh in tags]} for gname, tags in groups],
    }


NEW_CATEGORIES_2 = [
    _c("quality", "画质·出图", "决定成品精细度与成品形态的质量词", [
        ("质量词", [
            ("masterpiece", "大师作品"),
            ("best quality", "最佳画质"),
            ("high quality", "高质量"),
            ("ultra detailed", "超精细"),
            ("extremely detailed", "极度精细"),
            ("highly detailed", "高细节"),
            ("insanely detailed", "疯狂细节"),
            ("absurdres", "极高分辨率"),
            ("highres", "高分辨率"),
            ("huge filesize", "大文件体积"),
            ("sharp focus", "焦点锐利"),
            ("official art", "官方美术"),
            ("concept art", "概念设定"),
            ("illustration", "插画"),
            ("anime", "日式动画风"),
            ("8k wallpaper", "8K 壁纸"),
            ("extremely detailed CG unity 8k wallpaper", "极致 CG 8K 壁纸"),
            ("extremely detailed eyes and face", "极致精细五官"),
        ]),
        ("成品形态", [
            ("wallpaper", "壁纸"),
            ("phone wallpaper", "手机壁纸"),
            ("cover", "封面"),
            ("poster", "海报"),
            ("character sheet", "角色设定图"),
            ("multiple views", "多视图"),
            ("reference sheet", "参考图"),
            ("straight-on", "正面视图"),
            ("sketch", "草图"),
            ("lineart", "线稿"),
            ("flat color", "平涂"),
            ("finished", "完成稿"),
        ]),
        ("画面质感", [
            ("film grain", "胶片颗粒"),
            ("chromatic aberration", "色散"),
            ("lens distortion", "镜头畸变"),
            ("vignetting", "暗角"),
            ("soft focus", "柔焦"),
            ("grainy", "颗粒感"),
            ("glossy", "光泽感"),
            ("matte", "哑光质感"),
            ("texture", "纹理"),
            ("detailed background", "精细背景"),
            ("simple background", "简洁背景"),
            ("white background", "纯白背景"),
            ("transparent background", "透明背景"),
        ]),
    ]),
    _c("lighting", "光影·氛围", "布光方式、光源方向与光效", [
        ("基础布光", [
            ("cinematic lighting", "电影级布光"),
            ("dramatic lighting", "戏剧性光影"),
            ("soft lighting", "柔光"),
            ("hard light", "硬光"),
            ("ambient light", "环境光"),
            ("natural lighting", "自然光"),
            ("studio lighting", "影棚布光"),
            ("split lighting", "侧分光"),
            ("three point lighting", "三点布光"),
            ("high key", "高调亮调"),
            ("low key", "低调暗调"),
            ("high contrast", "高对比"),
            ("low contrast", "低对比"),
            ("flat lighting", "平光"),
            ("rim light", "轮廓光"),
            ("backlighting", "逆光"),
            ("side lighting", "侧光"),
            ("top-down lighting", "顶光"),
            ("bottom lighting", "底光"),
            ("dappled sunlight", "斑驳阳光"),
            ("long shadow", "长影"),
            ("harsh shadow", "硬阴影"),
            ("soft shadow", "柔和阴影"),
        ]),
        ("光源与光效", [
            ("volumetrics", "体积光"),
            ("light rays", "光束"),
            ("god rays", "耶稣光"),
            ("lens flare", "镜头光斑"),
            ("bloom", "泛光"),
            ("glow", "光晕"),
            ("glowing", "发光"),
            ("sparkle", "闪烁"),
            ("neon lights", "霓虹灯"),
            ("bioluminescence", "生物光"),
            ("firelight", "火光"),
            ("candlelight", "烛光"),
            ("moonlight", "月光"),
            ("starlight", "星光"),
            ("sunlight", "阳光"),
            ("sunbeams", "太阳光束"),
            ("caustics", "水面焦散"),
            ("reflective", "镜面反光"),
            ("subsurface scattering", "次表面散射"),
        ]),
        ("色温与时刻", [
            ("warm lighting", "暖光"),
            ("cool lighting", "冷光"),
            ("golden hour", "黄金时刻"),
            ("blue hour", "蓝调时刻"),
            ("twilight", "暮色"),
            ("dusk light", "黄昏光"),
            ("dawn light", "晨曦光"),
            ("night lighting", "夜间布光"),
            ("neon glow", "霓虹辉光"),
            ("colored lighting", "彩色布光"),
        ]),
    ]),
    _c("color", "色彩", "整体配色与色彩倾向", [
        ("色调", [
            ("vivid colors", "鲜艳色彩"),
            ("pastel colors", "马卡龙色"),
            ("muted colors", "低饱和色"),
            ("high saturation", "高饱和"),
            ("low saturation", "低饱和"),
            ("warm tone", "暖色调"),
            ("cool tone", "冷色调"),
            ("monochrome", "单色"),
            ("greyscale", "灰度"),
            ("sepia", "复古泛黄"),
            ("two-tone", "双色"),
            ("duotone", "双色调"),
            ("gradient", "渐变"),
            ("iridescent", "虹彩"),
            ("neon color palette", "霓虹配色"),
            ("retro color palette", "复古配色"),
            ("limited palette", "限制色板"),
            ("complementary colors", "对比色"),
            ("analogous colors", "邻近色"),
            ("earth tone", "大地色"),
            ("pale color", "浅色系"),
            ("dark color", "深色系"),
        ]),
        ("色彩手法", [
            ("color splash", "局部彩"),
            ("selective color", "选择性上色"),
            ("color shift", "色偏"),
            ("backlight glow color", "逆光辉色"),
            ("ambient occlusion", "环境遮蔽"),
            ("color grading", "调色"),
        ]),
    ]),
    _c("camera", "镜头·构图", "视角、景别与画面组织", [
        ("视角", [
            ("from above", "俯视"),
            ("from below", "仰视"),
            ("from side", "侧面视角"),
            ("from behind", "背面视角"),
            ("straight-on", "正面视角"),
            ("pov", "第一人称视角"),
            ("dutch angle", "倾斜构图"),
            ("fisheye", "鱼眼"),
            ("aerial view", "鸟瞰"),
            ("bird's eye view", "上帝视角"),
            ("wide angle", "广角"),
            ("telephoto", "长焦"),
            ("macro", "微距"),
        ]),
        ("景别", [
            ("extreme close-up", "大特写"),
            ("close-up", "特写"),
            ("upper body", "上半身"),
            ("cowboy shot", "七分身"),
            ("full body", "全身"),
            ("wide shot", "全景"),
            ("panorama", "超宽全景"),
            ("portrait", "肖像"),
            ("profile", "侧脸"),
            ("group shot", "多人合影"),
        ]),
        ("构图", [
            ("symmetrical composition", "对称构图"),
            ("centered composition", "居中构图"),
            ("rule of thirds", "三分构图"),
            ("diagonal composition", "对角构图"),
            ("framed by subject", "前景框景"),
            ("silhouette", "剪影"),
            ("foreshortening", "透视缩短"),
            ("bokeh", "背景虚化"),
            ("depth of field", "景深"),
            ("blurry background", "虚化背景"),
            ("negative space", "留白"),
            ("dynamic composition", "动态构图"),
            ("perspective", "透视"),
            ("motion blur", "动态模糊"),
        ]),
    ]),
    _c("scene", "场景·地点", "室内外与幻想场景", [
        ("室内", [
            ("indoors", "室内"),
            ("bedroom", "卧室"),
            ("living room", "客厅"),
            ("kitchen", "厨房"),
            ("classroom", "教室"),
            ("library", "图书馆"),
            ("cafe", "咖啡馆"),
            ("restaurant", "餐厅"),
            ("office", "办公室"),
            ("bathroom", "浴室"),
            ("onsen", "温泉"),
            ("hot spring", "温泉池"),
            ("train interior", "电车车厢"),
            ("attic", "阁楼"),
            ("greenhouse", "温室"),
        ]),
        ("城市与建筑", [
            ("cityscape", "城市景观"),
            ("street", "街道"),
            ("alley", "小巷"),
            ("rooftop", "屋顶"),
            ("balcony", "阳台"),
            ("train station", "车站"),
            ("school", "学校"),
            ("shrine", "神社"),
            ("temple", "寺庙"),
            ("church", "教堂"),
            ("castle", "城堡"),
            ("palace", "宫殿"),
            ("ruins", "废墟"),
            ("bridge", "桥"),
            ("lighthouse", "灯塔"),
            ("construction site", "工地"),
            ("night market", "夜市"),
        ]),
        ("自然与幻想", [
            ("forest", "森林"),
            ("beach", "海边"),
            ("desert", "沙漠"),
            ("mountain", "山"),
            ("lake", "湖泊"),
            ("river", "河流"),
            ("waterfall", "瀑布"),
            ("underwater", "水下"),
            ("space", "太空"),
            ("floating island", "浮空岛"),
            ("fantasy world", "幻想世界"),
            ("cyberpunk city", "赛博朋克都市"),
            ("futuristic city", "未来都市"),
            ("sci-fi interior", "科幻室内"),
            ("space station", "空间站"),
            ("magic academy", "魔法学院"),
            ("ancient city", "古城"),
        ]),
    ]),
    _c("weather", "季节·天气", "季节、天象与气候", [
        ("季节", [
            ("spring", "春"),
            ("summer", "夏"),
            ("autumn", "秋"),
            ("winter", "冬"),
            ("cherry blossoms", "樱花"),
            ("fallen leaves", "落叶"),
            ("snowing", "下雪"),
            ("summer festival", "夏日祭"),
            ("rainy season", "梅雨季"),
        ]),
        ("天气", [
            ("sunny", "晴天"),
            ("cloudy", "多云"),
            ("overcast", "阴天"),
            ("rain", "下雨"),
            ("heavy rain", "大雨"),
            ("drizzle", "细雨"),
            ("fog", "雾"),
            ("misty", "薄雾"),
            ("storm", "暴风雨"),
            ("thunderstorm", "雷雨"),
            ("windy", "风起"),
            ("snowfall", "飘雪"),
            ("blizzard", "暴雪"),
            ("hail", "冰雹"),
            ("humid", "潮湿"),
            ("heat haze", "热浪"),
        ]),
        ("天象", [
            ("sunset", "日落"),
            ("sunrise", "日出"),
            ("rainbow", "彩虹"),
            ("starry sky", "星空"),
            ("milky way", "银河"),
            ("aurora", "极光"),
            ("clouds", "云"),
            ("cirrus clouds", "卷云"),
            ("moonlight", "月光"),
            ("eclipse", "食相"),
            ("meteor shower", "流星雨"),
        ]),
    ]),
    _c("effect", "特效·画面", "粒子、动感与后期效果", [
        ("粒子与光效", [
            ("particle effects", "粒子效果"),
            ("glowing particles", "光粒子"),
            ("sparkles", "闪光点"),
            ("floating", "悬浮"),
            ("floating petals", "飘落花瓣"),
            ("falling snow", "落雪"),
            ("embers", "飞火"),
            ("dust", "灰尘"),
            ("smoke", "烟雾"),
            ("steam", "蒸汽"),
            ("splash", "水花"),
            ("bubbles", "气泡"),
            ("water droplets", "水珠"),
            ("aura", "气场"),
            ("magic circle", "魔法阵"),
            ("energy", "能量"),
        ]),
        ("动感与后期", [
            ("speed lines", "速度线"),
            ("impact lines", "冲击线"),
            ("motion trail", "运动拖影"),
            ("afterimage", "残影"),
            ("double exposure", "双重曝光"),
            ("glitch effect", "故障风"),
            ("scanlines", "扫描线"),
            ("hologram", "全息"),
            ("lens flare streak", "横向光斑"),
            ("rain on glass", "玻璃雨痕"),
            ("reflection", "倒影"),
            ("mirror image", "镜像"),
        ]),
    ]),
    _c("medium", "媒介·画风", "成图媒介与艺术流派", [
        ("绘画媒介", [
            ("watercolor", "水彩"),
            ("oil painting", "油画"),
            ("gouache", "水粉"),
            ("ink painting", "水墨"),
            ("sumi-e", "墨绘"),
            ("pencil sketch", "铅笔画"),
            ("charcoal drawing", "炭笔"),
            ("pastel drawing", "粉彩"),
            ("acrylic painting", "丙烯"),
            ("digital painting", "数字绘画"),
            ("3d render", "3D 渲染"),
            ("low poly", "低多边形"),
            ("pixel art", "像素画"),
            ("vector art", "矢量风"),
            ("clay render", "黏土质感"),
        ]),
        ("艺术流派", [
            ("ukiyo-e", "浮世绘"),
            ("art nouveau", "新艺术"),
            ("art deco", "装饰艺术"),
            ("impressionism", "印象派"),
            ("surrealism", "超现实"),
            ("baroque", "巴洛克"),
            ("renaissance", "文艺复兴"),
            ("minimalism", "极简主义"),
            ("pop art", "波普艺术"),
            ("vaporwave", "蒸汽波"),
            ("retro anime", "复古动画"),
            ("80s anime", "80 年代动画"),
            ("cel shading", "赛璐璐上色"),
            ("american comic", "美式漫画"),
            ("manga", "日漫"),
            ("storybook illustration", "绘本插画"),
        ]),
    ]),
    _c("props", "道具·物品", "手持物与随身物件", [
        ("手持", [
            ("holding sword", "持剑"),
            ("holding umbrella", "撑伞"),
            ("holding book", "抱书"),
            ("holding cup", "拿杯子"),
            ("holding flower", "拿花"),
            ("holding phone", "拿手机"),
            ("holding staff", "持法杖"),
            ("holding shield", "持盾"),
            ("holding lantern", "提灯笼"),
            ("holding candle", "拿蜡烛"),
            ("holding fan", "执扇"),
            ("holding microphone", "拿麦克风"),
            ("holding katana", "持刀"),
            ("holding bow", "持弓"),
            ("holding camera", "拿相机"),
            ("holding balloon", "拿气球"),
        ]),
        ("随身物件", [
            ("backpack", "背包"),
            ("handbag", "手提包"),
            ("headphones", "耳机"),
            ("glasses", "眼镜"),
            ("sunglasses", "墨镜"),
            ("mask", "面具"),
            ("ribbon", "丝带"),
            ("bow", "蝴蝶结"),
            ("parasol", "阳伞"),
            ("chain", "锁链"),
            ("crown", "王冠"),
            ("veil", "头纱"),
            ("earrings", "耳环"),
            ("necklace", "项链"),
            ("bracelet", "手链"),
            ("choker", "颈环"),
            ("tattoo", "纹身"),
            ("scar", "疤痕"),
            ("bandage", "绷带"),
            ("badge", "徽章"),
            ("key", "钥匙"),
            ("crystal", "水晶"),
            ("potion", "药水"),
            ("floating object", "悬浮物件"),
        ]),
    ]),
    _c("animal", "动物·生物", "动物、兽耳与幻想生物", [
        ("宠物与动物", [
            ("cat", "猫"),
            ("black cat", "黑猫"),
            ("white cat", "白猫"),
            ("dog", "狗"),
            ("puppy", "小狗"),
            ("fox", "狐狸"),
            ("wolf", "狼"),
            ("bunny", "兔子"),
            ("bird", "鸟"),
            ("butterfly", "蝴蝶"),
            ("dragonfly", "蜻蜓"),
            ("fish", "鱼"),
            ("goldfish", "金鱼"),
            ("koi", "锦鲤"),
            ("deer", "鹿"),
            ("horse", "马"),
            ("squirrel", "松鼠"),
            ("duck", "鸭"),
            ("chick", "小鸡"),
            ("peacock", "孔雀"),
            ("owl", "猫头鹰"),
            ("penguin", "企鹅"),
            ("bear", "熊"),
            ("hamster", "仓鼠"),
        ]),
        ("兽耳与幻想生物", [
            ("animal ears", "兽耳"),
            ("cat ears", "猫耳"),
            ("fox ears", "狐耳"),
            ("bunny ears", "兔耳"),
            ("wolf ears", "狼耳"),
            ("animal tail", "兽尾"),
            ("fox tail", "狐尾"),
            ("cat tail", "猫尾"),
            ("wings", "翅膀"),
            ("angel wings", "天使翼"),
            ("demon wings", "恶魔翼"),
            ("butterfly wings", "蝶翼"),
            ("dragon", "龙"),
            ("fairy", "妖精"),
            ("mermaid", "人鱼"),
            ("slime", "史莱姆"),
            ("spirit", "精灵"),
            ("robot", "机器人"),
            ("cyborg", "改造人"),
            ("mecha", "机甲"),
        ]),
    ]),
    _c("emotion", "情绪·神态", "人物情绪与微表情", [
        ("正向情绪", [
            ("happy", "开心"),
            ("smile", "微笑"),
            ("light smile", "浅笑"),
            ("laughing", "大笑"),
            ("grin", "咧嘴笑"),
            ("excited", "兴奋"),
            ("in love", "恋爱中"),
            ("relieved", "放松"),
            ("confident", "自信"),
            ("playful", "俏皮"),
            ("shy smile", "羞涩微笑"),
            ("gentle expression", "温柔神情"),
        ]),
        ("负向情绪", [
            ("sad", "悲伤"),
            ("crying", "哭泣"),
            ("tearing up", "含泪"),
            ("angry", "生气"),
            ("pout", "撅嘴"),
            ("annoyed", "不悦"),
            ("scared", "惊恐"),
            ("worried", "担忧"),
            ("lonely", "孤独"),
            ("exhausted", "疲惫"),
            ("serious", "严肃"),
            ("expressionless", "无表情"),
        ]),
        ("其他神态", [
            ("surprised", "惊讶"),
            ("shocked", "震惊"),
            ("embarrassed", "害羞"),
            ("blush", "脸红"),
            ("confused", "困惑"),
            ("thinking", "思考"),
            ("smirk", "坏笑"),
            ("smug", "得意"),
            ("sleepy", "困倦"),
            ("dazed", "茫然"),
            ("looking at viewer", "看向镜头"),
            ("looking away", "视线偏离"),
            ("eye contact", "对视"),
        ]),
    ]),
]


def _cx(id_, name, desc, groups, kind=None):
    """把 additions.py 的元组展开成数据条目，支持负向词与语法片段标记。"""
    cat = {"id": id_, "name": name, "desc": desc, "r18": False, "added": True, "groups": []}
    if kind:
        cat["kind"] = kind
    for gname, tags in groups:
        items = []
        for t in tags:
            item = {"en": t[0], "zh": t[1]}
            if len(t) > 2:
                if t[2] == "neg":
                    item["neg"] = True
                elif t[2] == "insert":
                    item["insert"] = True
            items.append(item)
        cat["groups"].append({"name": gname, "tags": items})
    return cat


# 分类展示顺序：起手式在前，R18 在最后
ORDER = [
    "common", "starter", "model", "photo", "syntax", "quality", "style", "medium",
    "artist", "lighting", "color", "camera", "env", "scene", "weather", "effect",
    "theme", "character", "hair", "face", "emotion", "eyes", "body", "clothes",
    "legwear", "shoes", "ornament", "material", "props", "animal", "food", "music",
    "vehicle", "pose",
    "photostyle", "film", "framing", "lightset",
    "mjstyle", "mjcam", "mjlight", "mjmat", "mjcolor", "mjscene",
    "artmove", "artistname", "mjparam",
    "detail", "negative", "r18",
]


def main():
    raw = json.loads(RAW.read_text(encoding="utf-8"))
    out = []
    seen_cat = {}

    for cat in raw:
        title = cat["title"]
        meta = CATEGORY_META.get(title, {"id": re.sub(r"\W+", "-", title), "name": title, "desc": ""})
        groups = []
        for gi, g in enumerate(cat["groups"]):
            raw_name = g["name"]
            gname = GROUP_RENAME.get((title, raw_name, gi)) or GROUP_RENAME.get((title, raw_name)) or html.unescape(raw_name)
            tags, seen = [], set()
            for t in g["tags"]:
                en = re.sub(r"\s*,\s*", ", ", t["en"]).strip().strip(",").strip()
                if en.lower() in DROP_TAGS or en.lower() in seen:
                    continue
                if g["r18"] and DROP_MINOR.search(en):
                    continue
                seen.add(en.lower())
                tags.append({"en": en, "zh": t["zh"]})
            if tags:
                groups.append({"name": gname, "r18": bool(g["r18"]), "tags": tags})
        if groups:
            out.append({
                "id": meta["id"],
                "name": meta["name"],
                "desc": meta["desc"],
                "r18": any(g["r18"] for g in groups),
                "groups": groups,
                "legacy": True,
            })
            seen_cat[meta["id"]] = True

    # 新增分类插到 R18 之前，保持「常用在最前、R18 在最后」
    pool = list(out)
    pool.extend({**c, "r18": False, "added": True} for c in NEW_CATEGORIES_2)
    pool.extend(_cx(c["id"], c["name"], c["desc"], c["groups"], c.get("kind"))
                for c in EXTRA_CATEGORIES)

    # 开源项目抽取（build/github_prompts.py 产出），存在则合并
    gh = ROOT / "build" / "gh_prompts.json"
    if gh.exists():
        data = json.loads(gh.read_text(encoding="utf-8"))
        pool.extend(
            {**_cx(c["id"], c["name"], c["desc"],
                [(g["name"], [(t["en"], t.get("zh", ""), "insert") if t.get("insert") else (t["en"], t.get("zh", "")) for t in g["tags"]])
                 for g in c["groups"]]),
             "gh": True}
            for c in data["categories"]
        )

    # Danbooru 缺口补充（build/danbooru_prompts.py 产出）
    db = ROOT / "build" / "db_prompts.json"
    if db.exists():
        data = json.loads(db.read_text(encoding="utf-8"))
        ids = {c["id"]: c for c in pool}
        for c in data["categories"]:
            target = ids.get(c["id"])
            if target:
                for g in c["groups"]:
                    target["groups"].append({"name": g["name"], "r18": False,
                                             "tags": [{"en": t["en"], "zh": t.get("zh", "")} for t in g["tags"]]})
            else:
                pool.append(_cx(c["id"], c["name"], "Danbooru 高频通用标签补充",
                                [(g["name"], [(t["en"], t.get("zh", "")) for t in g["tags"]]) for g in c["groups"]]))

    # 中文词典（build/cn_prompts.py 产出）：按 id 并入同名分类，补中文译名与题材
    cn = ROOT / "build" / "cn_prompts.json"
    if cn.exists():
        data = json.loads(cn.read_text(encoding="utf-8"))
        ids = {c["id"]: c for c in pool}
        for c in data["categories"]:
            target = ids.get(c["id"])
            if not target:
                continue
            for g in c["groups"]:
                tags = [{"en": t["en"], "zh": t.get("zh", "")} for t in g["tags"]]
                if tags:
                    target["groups"].append({"name": g["name"], "r18": False, "tags": tags})

    # 真人向补词（build/look_prompts.json）：按 id 并入既有分类，支持 neg 标记
    look = ROOT / "build" / "look_prompts.json"
    if look.exists():
        data = json.loads(look.read_text(encoding="utf-8"))
        ids = {c["id"]: c for c in pool}
        for c in data["categories"]:
            target = ids.get(c["id"])
            if not target:
                continue
            for g in c["groups"]:
                tags = []
                for t in g["tags"]:
                    item = {"en": t["en"], "zh": t.get("zh", "")}
                    if t.get("neg"):
                        item["neg"] = True
                    if t.get("insert"):
                        item["insert"] = True
                    tags.append(item)
                if tags:
                    target["groups"].append({"name": g["name"], "r18": False, "tags": tags})

    # R18 分类扩充（成人向词表，见 build/r18_extra.py）
    for c in pool:
        if c["id"] != "r18":
            continue
        seen_r18 = {(t["en"].lower() for g in c["groups"] for t in g["tags"])}
        for gname, items in R18_GROUPS:
            tags = []
            for item in items:
                en, zh = item[0], item[1]
                flag = item[2] if len(item) > 2 else None
                if en.lower() in seen_r18:
                    continue
                seen_r18.add(en.lower())
                t = {"en": en, "zh": zh}
                if flag in ("neg", "insert"):
                    t[flag] = True
                tags.append(t)
            if tags:
                c["groups"].append({"name": gname, "r18": True, "tags": tags})
        c["desc"] = "成人向（R18）分类，点击直接加入正面提示词；仅词条，不含描述"

    by_id = {c["id"]: c for c in pool}
    final = [by_id[i] for i in ORDER if i in by_id]
    final.extend(c for c in pool if c["id"] not in ORDER)

    # 全局去重：按 ORDER 优先级，同一个标签（英文 + 正/负/语法类别）只在最先出现的分类里保留
    seen_key = set()
    deduped = []
    for c in final:
        groups = []
        if c["id"] == "r18":
            # R18 是主题分类，允许与常规分类重名（常规分类优先），但自身内部要跨组去重
            inner = set()
            kgroups = []
            for g in c["groups"]:
                tags = []
                for t in g["tags"]:
                    key = (t["en"].lower(), bool(t.get("neg")), bool(t.get("insert")))
                    if key in inner:
                        continue
                    inner.add(key)
                    tags.append(t)
                if tags:
                    kgroups.append({**g, "tags": tags})
            deduped.append({**c, "groups": kgroups})
            continue
        for g in c["groups"]:
            tags = []
            for t in g["tags"]:
                key = (t["en"].lower(), bool(t.get("neg")), bool(t.get("insert")))
                if key in seen_key:
                    continue
                seen_key.add(key)
                tags.append(t)
            if tags:
                groups.append({**g, "tags": tags})
        if groups:
            deduped.append({**c, "groups": groups})
    final = deduped

    # 中文名补全：老词条里中文为空的，用中文词典按英文原名回填
    zh_map = {}
    for f in ("zh_glossary_manual.json", "zh_glossary.json", "cn_prompts.json", "db_prompts.json"):
        fp = ROOT / "build" / f
        if not fp.exists():
            continue
        data = json.loads(fp.read_text(encoding="utf-8"))
        if "categories" in data:
            for c in data["categories"]:
                for g in c["groups"]:
                    for t in g["tags"]:
                        zh = (t.get("zh") or "").strip()
                        if zh:
                            zh_map.setdefault(t["en"].strip().lower(), zh)
        else:  # zh_glossary.json：直接是 {en: zh}
            for en, zh in data.items():
                if (zh or "").strip():
                    zh_map.setdefault(en.strip().lower(), zh)
    filled = 0
    for c in final:
        for g in c["groups"]:
            for t in g["tags"]:
                if not t.get("zh") or not re.search(r"[\u4e00-\u9fff]", t["zh"]):
                    zh = zh_map.get(t["en"].strip().lower())
                    if zh and re.search(r"[\u4e00-\u9fff]", zh):
                        t["zh"] = zh
                        filled += 1

    total = sum(len(g["tags"]) for c in final for g in c["groups"])
    js = (
        "/* 标签库数据层 —— 由 build/gen_tags.py 生成，不要手改。\n"
        f" * 分类 {len(final)} 个，标签 {total} 条。\n"
        " */\nwindow.AITAG_CATEGORIES = "
        + json.dumps(final, ensure_ascii=False, indent=1)
        + ";\n"
    )
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(js, encoding="utf-8")
    neg = sum(1 for c in final for g in c["groups"] for t in g["tags"] if t.get("neg"))
    ins = sum(1 for c in final for g in c["groups"] for t in g["tags"] if t.get("insert"))
    print(f"categories={len(final)} tags={total} (negative={neg}, syntax={ins}, zh_filled={filled}) -> {OUT}")
    for c in final:
        print(f"  {c['name']:<12} {sum(len(g['tags']) for g in c['groups']):>4} 条  {[g['name'] for g in c['groups']]}")


if __name__ == "__main__":
    main()
