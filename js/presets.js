/* 提示词模板库 —— 一键套用的成组提示词（可继续在已选区微调）。
 * 用法：套用后写入已选区，顺序即提示词顺序，越靠前权重越优先。
 */
window.AITAG_TEMPLATES = [
  {
    id: "portrait",
    name: "人物头像特写",
    desc: "半身以内的面部特写，适合头像与角色卡",
    tags: [
      "masterpiece, best quality", "ultra detailed", "portrait", "close-up",
      "upper body", "looking at viewer", "detailed background", "cinematic lighting",
      "depth of field", "8k wallpaper"
    ],
    negative: "general"
  },
  {
    id: "standee",
    name: "全身立绘",
    desc: "干净背景、全身站姿，适合角色设定与抠图",
    tags: [
      "masterpiece, best quality", "full body", "standing", "straight-on",
      "simple background", "white background", "soft lighting", "sharp focus",
      "character sheet"
    ],
    negative: "general"
  },
  {
    id: "street-daily",
    name: "日常街景",
    desc: "白天城市街道的日常氛围，自然光与生活感",
    tags: [
      "masterpiece, best quality", "street", "cityscape", "day", "sunlight",
      "cowboy shot", "detailed background", "natural lighting", "relaxed",
      "anime"
    ],
    negative: "general"
  },
  {
    id: "cyberpunk-night",
    name: "赛博朋克夜景",
    desc: "霓虹、湿地面、强对比夜景",
    tags: [
      "masterpiece, best quality", "cyberpunk city", "night", "neon lights",
      "neon glow", "rain", "reflection", "wet floor", "wide shot",
      "cinematic lighting", "high contrast", "bloom"
    ],
    negative: "general"
  },
  {
    id: "ink-china",
    name: "国风水墨",
    desc: "水墨、留白、古建筑的东方画风",
    tags: [
      "masterpiece, best quality", "ink painting", "sumi-e", "traditional chinese painting",
      "ancient city", "temple", "misty", "negative space", "limited palette",
      "flowing hair", "hanfu"
    ],
    negative: "general"
  },
  {
    id: "summer-japan",
    name: "日系清透夏日",
    desc: "海边、阳光、通透高调，典型日系清透感",
    tags: [
      "masterpiece, best quality", "beach", "summer", "sunlight", "blue sky",
      "white dress", "windy", "smile", "high key", "pastel colors",
      "depth of field", "anime"
    ],
    negative: "general"
  },
  {
    id: "fantasy-euro",
    name: "欧美奇幻",
    desc: "城堡、魔法、油画质感",
    tags: [
      "masterpiece, best quality", "castle", "fantasy world", "magic circle",
      "glowing particles", "oil painting", "dramatic lighting", "rim light",
      "full body", "detailed background"
    ],
    negative: "general"
  },
  {
    id: "floating-island",
    name: "浮空幻想",
    desc: "浮空岛、云海、史诗感远景",
    tags: [
      "masterpiece, best quality", "floating island", "clouds", "sky",
      "sunset", "aerial view", "panorama", "concept art", "volumetrics",
      "god rays", "fantasy"
    ],
    negative: "general"
  },
  {
    id: "sakura",
    name: "樱花和风",
    desc: "樱花、神社、柔光和服",
    tags: [
      "masterpiece, best quality", "cherry blossoms", "shrine", "spring",
      "kimono", "falling petals", "soft lighting", "warm tone", "smile",
      "upper body"
    ],
    negative: "general"
  },
  {
    id: "rainy-window",
    name: "雨天窗边",
    desc: "室内暖光 + 玻璃雨痕，安静氛围",
    tags: [
      "masterpiece, best quality", "rain on glass", "indoors", "window",
      "rain", "warm lighting", "soft shadow", "looking away", "lonely",
      "depth of field", "cinematic lighting"
    ],
    negative: "general"
  },
  {
    id: "cafe",
    name: "咖啡店日常",
    desc: "咖啡馆内景、手持杯子、生活切片",
    tags: [
      "masterpiece, best quality", "cafe", "indoors", "holding cup",
      "sitting", "soft lighting", "day", "smile", "cowboy shot",
      "detailed background"
    ],
    negative: "general"
  },
  {
    id: "mecha-girl",
    name: "机甲少女",
    desc: "机械部件 + 人物，冷调科幻光",
    tags: [
      "masterpiece, best quality", "mecha", "cyborg", "robot parts",
      "sci-fi interior", "cool tone", "neon lights", "glowing particles",
      "full body", "high contrast", "sharp focus"
    ],
    negative: "general"
  },
  {
    id: "product",
    name: "静态商品图",
    desc: "干净背景的商品/静物棚拍",
    tags: [
      "masterpiece, best quality", "product", "still life", "white background",
      "studio lighting", "soft shadow", "sharp focus", "centered composition",
      "glossy", "highres"
    ],
    negative: "general"
  },
  {
    id: "comic4",
    name: "四格漫画",
    desc: "漫画分格与线稿风",
    tags: [
      "masterpiece, best quality", "comic", "4koma", "lineart", "flat color",
      "manga", "simple background", "speech bubble", "black and white"
    ],
    negative: "general"
  },
  {
    id: "cinematic",
    name: "电影感人像",
    desc: "宽画幅、逆光轮廓、浅景深",
    tags: [
      "masterpiece, best quality", "cinematic lighting", "backlighting",
      "rim light", "depth of field", "bokeh", "film grain", "high contrast",
      "portrait", "dramatic lighting", "color grading"
    ],
    negative: "general"
  },
  {
    id: "photo-portrait",
    name: "摄影感人像",
    desc: "单反焦段 + 大光圈，走真实照片路线",
    tags: [
      "masterpiece, best quality", "RAW photo", "DSLR", "photorealistic",
      "85mm lens", "f/1.4 aperture", "shallow depth of field", "bokeh highlights",
      "soft lighting", "natural color grading", "perfect exposure", "film grain",
      "portrait", "looking at viewer"
    ],
    negative: "quality"
  },
  {
    id: "imax-scene",
    name: "IMAX 电影感",
    desc: "宽银幕构图、影视级布光与调色",
    tags: [
      "masterpiece, best quality", "IMAX", "film still", "cinematic composition",
      "cinematic lighting", "letterboxed", "tone mapping", "vivid contrast",
      "wide-angle lens", "volumetric lighting", "8k uhd", "HDR"
    ],
    negative: "general"
  },
  {
    id: "pony-starter",
    name: "Pony 起手式",
    desc: "Pony 系列底模的评分前缀，换模型时先套这个",
    tags: [
      "score_9, score_8_up, score_7_up", "source_anime", "rating_safe",
      "masterpiece, best quality", "1girl", "solo", "looking at viewer",
      "simple background"
    ],
    negative: "pony"
  },
  {
    id: "anime-frame",
    name: "动画截帧风",
    desc: "想要「像动画截图」而不是插画时用，配合负面排掉写实与 3D",
    tags: [
      "masterpiece, best quality", "anime screenshot", "anime coloring",
      "1girl", "solo", "upper body", "soft lighting", "simple background",
      "flat color", "cell shading"
    ],
    negative: "not-3d"
  },
  {
    id: "render-3d",
    name: "3D 渲染质",
    desc: "体积光 + 次表面散射 + 高光反射，偏 CG 成片",
    tags: [
      "masterpiece, best quality", "3d render", "octane render",
      "subsurface scattering", "global illumination", "ray tracing",
      "glossy", "rim light", "depth of field", "ultra detailed", "8k uhd"
    ],
    negative: "general"
  },
  {
    id: "watercolor-art",
    name: "水彩手绘",
    desc: "纸纹、颜料晕染与可见笔触",
    tags: [
      "masterpiece, best quality", "watercolor", "gouache",
      "textured paper", "visible brushwork", "wet on wet",
      "soft edges", "limited palette", "negative space", "storybook illustration"
    ],
    negative: "quality"
  },
  {
    id: "wallpaper-scenery",
    name: "壁纸级风景",
    desc: "无人风景，构图与光影优先",
    tags: [
      "masterpiece, best quality", "landscape", "panorama", "wide shot",
      "god rays", "volumetrics", "golden hour", "mountain", "clouds",
      "ultra detailed", "8k wallpaper"
    ],
    negative: "general"
  },
  /* ---- A1111 / Fooocus styles.csv 风格串（正负成对） ---- */
  { id: "s-cinematic", name: "电影感 Cinematic", desc: "A1111「Cinematic」风格串：广角、逆光、体积雾，画面像剧照",
    tags: ["cinematic", "cinematic still", "wide angle lens", "anamorphic widescreen", "backlit", "volumetric lighting", "film grain", "dramatic lighting", "shallow depth of field", "high contrast lighting", "movie poster"],
    negative: "style-photo" },
  { id: "s-analog", name: "胶片 Analog Film", desc: "Portra 色调 + 明显颗粒，模拟 35mm 底片",
    tags: ["analog film photography", "kodak portra 400", "35mm film", "film grain", "halation", "light leak", "vignetting", "soft focus", "warm color grading", "skin texture"],
    negative: "style-photo" },
  { id: "s-anime", name: "动漫化 Anime", desc: "A1111「Anime」风格串：干净线条、平涂 + 少量渐变",
    tags: ["anime style", "cel shading", "clean lineart", "flat color", "vibrant colors", "detailed eyes", "light novel illustration", "screencap", "masterpiece, best quality", "2d"],
    negative: "style-anime" },
  { id: "s-digital", name: "数字绘画 Digital Art", desc: "厚涂笔触与数字绘景，适合概念图",
    tags: ["digital art", "digital painting", "thick brushstrokes", "concept art", "matte painting", "painterly", "detailed rendering", "artstation", "trending on artstation", "masterpiece"],
    negative: "style-photo" },
  { id: "s-comic", name: "美漫 Comic Book", desc: "粗描边、网点阴影、饱和三原色",
    tags: ["comic book", "american comic style", "bold outlines", "halftone shading", "saturated colors", "dynamic pose", "ink lines", "speech bubble free", "graphic novel"],
    negative: "style-anime" },
  { id: "s-clay", name: "黏土手作 Craft Clay", desc: "3D 黏土定格动画质感，圆润手指痕迹",
    tags: ["craft clay", "claymation", "stop motion", "plasticine texture", "soft studio lighting", "rounded shapes", "fingerprint texture", "pastel colors", "macro detail", "handmade craft"],
    negative: "style-photo" },
  { id: "s-3d", name: "3D 渲染 3D Model", desc: "Octane 风格的产品级渲染，干净反射",
    tags: ["3d model", "octane render", "sss skin", "clean reflections", "studio hdri", "subsurface scattering", "isometric", "product render", "sharp focus", "ultra detailed"],
    negative: "style-anime" },
  { id: "s-lineart", name: "线稿 Line Art", desc: "纯黑白线稿，方便后续上色",
    tags: ["line art", "monochrome", "clean lineart", "white background", "sketch", "ink drawing", "no shading", "high contrast", "character design sheet"],
    negative: "lineart-neg" },
  { id: "s-lowpoly", name: "低多边形 Lowpoly", desc: "低面数建模的复古 3D 感",
    tags: ["lowpoly", "low poly", "flat shading", "geometric shapes", "faceted surfaces", "limited palette", "isometric view", "retro 3d", "polygon art"],
    negative: "style-photo" },
  { id: "s-origami", name: "折纸 Origami", desc: "纸张折痕与折纸雕塑质感",
    tags: ["origami", "paper craft", "folded paper", "paper texture", "craft paper", "geometric folding", "soft studio lighting", "pastel palette", "handmade"],
    negative: "style-photo" },
  { id: "s-neon", name: "霓虹朋克 Neonpunk", desc: "赛博霓虹、湿润地面反光",
    tags: ["neonpunk", "cyberpunk", "neon glow", "wet asphalt reflections", "holographic signage", "rainy night", "teal and magenta", "bloom", "chromatic aberration", "cinematic"],
    negative: "style-photo" },
  { id: "s-photo", name: "写实摄影 Photographic", desc: "A1111「Photographic」：相机参数 + 皮肤质感",
    tags: ["photographic", "raw photo", "85mm lens", "f/1.8", "natural skin texture", "sharp focus", "bokeh", "window light", "film grain", "8k uhd"],
    negative: "style-photo" },

  /* ---- promptus.ai 100 预设里的具名配方 ---- */
  { id: "p-imax", name: "IMAX 70mm", desc: "大画幅电影质感：超宽景、极细颗粒、霸气构图",
    tags: ["IMAX 70mm", "ultra wide shot", "large format", "cinematic composition", "natural lighting", "extremely detailed", "Kodak Vision3", "high dynamic range", "epic scale"],
    negative: "style-photo" },
  { id: "p-noir", name: "Film Noir 黑色电影", desc: "高反差黑白、百叶窗阴影、烟雾",
    tags: ["film noir", "black and white", "high contrast lighting", "chiaroscuro", "venetian blind shadows", "smoke", "fedora", "1940s", "grainy"],
    negative: "noir-neg" },
  { id: "p-cyber", name: "Cyberpunk 赛博", desc: "高密度城市霓虹与雨夜",
    tags: ["cyberpunk", "neon glow", "night city", "rain", "holographic advertisement", "megacity", "blade runner aesthetic", "reflections", "cinematic"],
    negative: "style-photo" },
  { id: "p-wes", name: "Wes Anderson 对称", desc: "正中构图、粉彩配色、平视机位",
    tags: ["wes anderson style", "symmetrical composition", "centered composition", "pastel color palette", "flat lay", "wide angle lens", "eye level", "meticulous set design", "warm lighting"],
    negative: "style-photo" },
  { id: "p-polaroid", name: "Polaroid 拍立得", desc: "一次性成像的偏色、暗角与相纸边框",
    tags: ["polaroid", "instant photo", "disposable camera", "vignetting", "soft focus", "flash photography", "frame border", "expired film", "amateur snapshot"],
    negative: "style-photo" },
  { id: "p-macro", name: "Macro Detail 微距", desc: "极近特写，水珠与纤维都清晰",
    tags: ["macro photography", "macro lens", "extreme close-up", "macro detail", "shallow depth of field", "water droplets", "fiber texture", "studio lighting", "ultra detailed"],
    negative: "style-photo" },
  { id: "p-geo", name: "National Geo 纪实", desc: "国家地理式自然叙事，硬朗自然光",
    tags: ["national geographic photography", "documentary photography", "natural lighting", "wide shot", "wildlife", "landscape", "rich colors", "sharp focus", "handheld"],
    negative: "style-photo" },
  { id: "p-street", name: "Street Photo 街拍", desc: "35mm 抓拍，前景遮挡与决定瞬间",
    tags: ["street photography", "35mm lens", "candid shot", "motion blur", "leading lines", "urban environment", "overcast light", "high contrast", "decisive moment"],
    negative: "style-photo" },
  { id: "p-ghibli", name: "Studio Ghibli 吉卜力", desc: "手绘背景、厚重云层、温暖空气感",
    tags: ["studio ghibli style", "hand painted background", "lush greenery", "cumulus clouds", "warm sunlight", "soft color palette", "anime scenery", "detailed environment", "nostalgic"],
    negative: "style-anime" },
  { id: "p-shinkai", name: "Makoto Shinkai 新海诚", desc: "高饱和天空、光斑与青春氛围",
    tags: ["makoto shinkai style", "dramatic sky", "lens flare", "golden hour", "vibrant colors", "detailed clouds", "city skyline", "anime scenery", "emotional atmosphere"],
    negative: "style-anime" },

  /* ---- 结构框架型模板 ---- */
  { id: "f-openart", name: "OpenArt 七要素骨架", desc: "subject → setting → camera → lighting → style → color → mood → technical，逐格填词",
    tags: ["[1 主体] 1girl, silver hair, black coat", "[2 场景] rooftop at dusk, city skyline", "[3 机位] cowboy shot, 85mm lens, f/1.8", "[4 光位] rim lighting, golden hour", "[5 风格] cinematic, film grain", "[6 色彩] teal and orange", "[7 氛围] melancholic, wind", "[8 技术] ultra detailed, 8k uhd"],
    negative: "general" },
  { id: "f-photo-mix", name: "摄影混搭七列表", desc: "镜头类型 / 风格 / 主体 / 光位 / 环境 / 镜头 / 设备，各挑一个拼起来",
    tags: ["[镜头类型] close-up / medium shot / wide shot", "[风格] editorial / documentary / cinematic", "[主体] 写清人物与动作", "[光位] rembrandt lighting / backlit / golden hour", "[环境] studio / street / forest", "[镜头] 24mm / 50mm / 85mm / 200mm", "[设备] hasselblad / leica / polaroid"],
    negative: "style-photo" },

  /* ---- GitHub 项目抽取（MJ 风格关键词表 / CLIP Interrogator）---- */
  { id: "mj-photo", name: "MJ 纪实摄影", desc: "65mm 胶片 + 逆光 + 抓拍构图，MidJourney 摄影页同款写法",
    tags: ["photograph", "shot on 65mm", "85mm lens", "backlight", "rim lighting", "golden hour", "shallow depth of field", "film grain", "candid shot", "documentary photography", "--ar 3:2", "--style raw"],
    negative: "style-photo" },
  { id: "mj-light", name: "MJ 灯光大片", desc: "灯位词堆出高级感：轮廓光 + 体积光 + 低调暗场",
    tags: ["cinematic lighting", "rim lighting", "backlight", "volumetric lighting", "low key lighting", "chiaroscuro", "practical lights", "god rays", "high contrast lighting", "--stylize 250"],
    negative: "style-photo" },
  { id: "mj-material", name: "材质特写", desc: "把材质与表面属性写满，做产品级特写",
    tags: ["macro photography", "macro lens", "extreme close-up", "titanium", "subsurface scattering", "specular highlights", "studio hdri", "clean reflections", "ultra detailed", "--ar 1:1"],
    negative: "style-photo" },
  { id: "mj-space", name: "宇宙场景", desc: "天体 + 尺度词，做科幻封面",
    tags: ["galaxy", "nebula", "supernova", "deep space", "planet", "star field", "volumetric fog", "cinematic composition", "concept art", "--ar 21:9", "--stylize 400"],
    negative: "style-photo" },
  { id: "mj-poster", name: "海报设计风", desc: "设计风格 + 大字留白，做竖版海报",
    tags: ["graphic design", "swiss style", "minimalist composition", "negative space", "bold typography", "halftone", "poster design", "centered composition", "--ar 2:3"],
    negative: "style-photo" },
  { id: "mj-artist", name: "艺术家致敬", desc: "换上任意艺术家名即可复刻语言；先填 1 个名字再套用",
    tags: ["in the style of", "painting by", "oil painting", "brushstroke texture", "canvas texture", "expressionism", "masterpiece", "--stylize 300"],
    negative: "style-photo" },
  { id: "mj-niji", name: "MJ 动漫 niji", desc: "niji 模型 + 动漫质量词，注意用 niji 6",
    tags: ["anime style", "cel shading", "clean lineart", "detailed eyes", "vibrant colors", "anime screencap", "light novel illustration", "masterpiece, best quality", "--niji 6", "--style expressive"],
    negative: "style-anime" },
  { id: "korean-real", name: "韩系真人肖像（chilloutmix）", desc: "真人写实起手式，配 chilloutmix / 韩系 LoRA 最稳；换脸换装只改中间几项",
    tags: ["masterpiece, best quality", "ultra-detailed", "1girl", "beautiful korean girl",
           "beautiful face", "realistic skin", "soft skin", "skin texture",
           "soft lighting", "portrait", "raw photo", "DSLR", "realistic", "photorealistic"],
    negative: "korean-real" },
  { id: "mj-raw", name: "MJ 参数合集", desc: "常用参数一次插完，按需删掉不用的",
    tags: ["--ar 16:9", "--v 6", "--style raw", "--stylize 250", "--chaos 10", "--no text, watermark", "--tile", "--q 2"],
    negative: "general" },
];

/* 负面提示词预设 */

window.AITAG_NEGATIVES = [
  {
    id: "general",
    name: "通用负面词",
    desc: "最常用的一套，去崩坏、去水印、去低质",
    text: "lowres, bad anatomy, bad hands, text, error, missing fingers, extra digit, fewer digits, cropped, worst quality, low quality, normal quality, jpeg artifacts, signature, watermark, username, blurry, bad feet,"
  },
  {
    id: "hands",
    name: "手部·人体修复",
    desc: "手指、四肢、比例问题重点压制",
    text: "bad hands, poorly drawn hands, poorly drawn face, mutation, deformed, extra fingers, fewer digits, extra limbs, extra arms, extra legs, malformed limbs, fused fingers, too many fingers, long neck, cross-eyed, mutated hands, bad proportions, gross proportions, missing arms, missing legs, extra digit, extra arms, extra leg, extra foot,"
  },
  {
    id: "quality",
    name: "低质·噪点排除",
    desc: "压制糊、噪点、条纹、重复主体",
    text: "lowres, worst quality, low quality, normal quality, jpeg artifacts, oversaturated, overexposed, underexposed, noise, grain, banding, blurry, out of focus, depth of field abuse, redundant eyes, redundant people, redundant bodies, incomplete hands, incomplete feet, incomplete bodies,"
  },
  {
    id: "illustrious",
    name: "Illustrious 负面框架",
    desc: "社区常用的 Illustrious / NoobAI 负面长串",
    text: "(lowres:1.2), (worst quality:1.4), (low quality:1.4), (bad anatomy:1.4), bad hands, multiple views, comic, jpeg artifacts, signature, watermark, text, logo, artist name, censored, blurry, ugly, worst aesthetic,"
  },
  {
    id: "pony",
    name: "Pony 负面框架",
    desc: "Pony 系列的评分下限 + 常规瑕疵",
    text: "score_4, score_3, score_2, score_1, source_furry, source_pony, source_cartoon, worst quality, low quality, lowres, bad anatomy, bad hands, signature, watermark, text,"
  },
  {
    id: "not-3d",
    name: "排掉写实与 3D",
    desc: "想要纯 2D 平涂时，把半写实/3D/摄影感压下去",
    text: "photorealistic, realistic, 3d, 3d render, octane render, photography, DSLR, CGI, unreal engine, subsurface scattering,"
  },
  {
    id: "text-watermark",
    name: "文字·水印专项",
    desc: "生成画面里老出现字、签名、水印时单独加这一串",
    text: "text, error, signature, watermark, username, logo, web address, patreon logo, artist name, english text, chinese text, lettering,"
  },
  {
    id: "nsfw",
    name: "NSFW 排除",
    desc: "出图时不希望出现成人内容时使用",
    text: "nsfw, explicit, nude, naked, censored, mosaic censoring,"
  },
  {
    id: "style-photo",
    name: "写实风负面",
    desc: "走摄影路子时压制插画感与 3D 感",
    text: "illustration, painting, drawing, anime, cartoon, 3d render, cgi, plastic skin, oversmoothed skin, airbrushed, doll, unnatural proportions, extra fingers, watermark, text, jpeg artifacts, blurry,"
  },
  {
    id: "style-anime",
    name: "动漫风负面",
    desc: "走 2D 路子时压制写实与照片感",
    text: "photorealistic, photograph, 3d, cgi, realistic skin texture, film grain, bad anatomy, extra fingers, deformed hands, text, watermark, signature, lowres,"
  },
  {
    id: "lineart-neg",
    name: "线稿负面",
    desc: "要纯线稿时去掉上色与光影",
    text: "color, colored, shading, gradient, cel shading, painting, watercolor, photorealistic, 3d, noise, jpeg artifacts, text, watermark,"
  },
  {
    id: "korean-real",
    name: "韩系真人·排漫画",
    desc: "写实真人向，压掉漫画/插画/低质与崩坏",
    text: "low quality, worst quality, deformed, disfigured, bad anatomy, extra limbs, ugly, blurry, cartoon, anime, painting, illustration,"
  },
  {
    id: "noir-neg",
    name: "黑白负面",
    desc: "黑白电影风时去掉彩色与数码感",
    text: "color, colorful, saturated, pastel, hdr, digital, cgi, 3d, cartoon, anime, text, watermark,"
  },

];

/* 常用组合（沿用原站「常用组合」里的两条长串） */
window.AITAG_COMBOS = [
  {
    name: "人物立绘结构（占位串）",
    desc: "Illustrious-XL 结构的六段式：主体 → 场景 → 风格 → 镜头 → 氛围 → 细节，括号里替换成自己的词",
    text: "[主体：1girl, 描述发型/服装/表情] + [场景：环境与空间] + [风格：masterpiece, best quality, 画风] + [镜头：full body, 85mm lens, f/1.4] + [氛围：golden hour, soft lighting, volumetric light] + [细节：ultra detailed, sharp focus, 8k uhd]"
  },
  {
    name: "长提示词分段模板",
    desc: "超过 77 token 时用 BREAK 分段，避免尾部被 CLIP 截断",
    text: "[主体与姿态] BREAK [服装与道具] BREAK [环境与光影] BREAK [画风与画质]"
  }
,

  {
    name: "正面优化（长串）",
    desc: "原站常用组合里的正面长串，质量词密度很高",
    text: "<lora:koreanDollLikeness_v10:0.35>, best quality, masterpiece, illustration, an extremely delicate and beautiful, extremely detailed, CG, unity, 8k wallpaper, amazing, finely detail, official art, absurdres, incredibly absurdres, huge filesize, ultra-detailed, highres, beautiful detailed eyes, light on face, (hanfu:1.1), smile, natural expression, perfect body, complete hands and feet,"
  },
  {
    name: "PLG 九维度优先级",
    desc: "subject 100 → environment 90 → action 80 → emotion 70 → lighting 60 → style 50 → camera 40 → effects 30 → detail 45，冲突时前者压倒后者",
    text: "[主体 100] + [环境 90] + [动作 80] + [情绪 70] + [光影 60] + [风格 50] + [机位 40] + [特效 30] + [细节 45]"
  },
  {
    name: "BREAK 分段长提示（ETO 写法）",
    desc: "用 BREAK 把主体 / 服装 / 环境 / 画质切成多段，每段各自受 77 token 限制",
    text: "[质量词 + 主体 + 姿态] BREAK [服装 + 配饰 + 材质] BREAK [环境 + 天气 + 时间] BREAK [光影 + 机位 + 景深] BREAK [画风 + 画质 + 细节]"
  },
  {
    name: "负面词分段",
    desc: "负面框里也分段：瑕疵 / 结构 / 文字 / 风格，方便逐段删改",
    text: "worst quality, low quality, lowres, jpeg artifacts, blurry BREAK bad anatomy, bad hands, extra fingers, deformed BREAK text, watermark, signature, logo BREAK 3d, cgi, photorealistic"
  },

];
