# AI Tag Studio · AI Tag 工坊

**纯前端的 NovelAI / Stable Diffusion 提示词（tag）生成器 + 3D 姿势工坊。**

[![Live demo](https://img.shields.io/badge/demo-aitag.51pwn.com-0f766e)](https://aitag.51pwn.com/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

> English docs: [README.md](README.md) · 在线体验：[https://aitag.51pwn.com/](https://aitag.51pwn.com/)

---


## 截图

| 主界面（标签悬停配图） | 姿势工坊（3D 人偶） |
| --- | --- |
| ![主界面](docs/screenshot-main.png) | ![姿势工坊](docs/screenshot-pose-studio.png) |

## V2.2 重构说明（2026-11）

原来的 `index.html` 是一份 7400 行、48 万字符的单文件：标签按钮逐条写死在 HTML 里，
样式、开关逻辑、拖拽逻辑、打赏弹窗混在一起，加一个分类要手工复制上百个 `<div class="tagbutton">`。
现在拆成数据层 + 样式层 + 交互层，并接入 `site-links` 的公共页脚。

### 目录结构

| 路径 | 作用 |
| --- | --- |
| `index.html` | 只剩结构：固定顶栏、标签库、生成区、固定页脚、模板/关于弹窗 |
| `css/app.css` | 全部样式；浅色/深色主题变量，`--header-h` / `--footer-h` 布局留位 |
| `js/tags.js` | 标签库数据（50 个分类、7763 条标签，全部带英文 + 中文对照；负面词 106 条、语法片段 67 条、R18 616 条），由脚本生成，不手改 |
| `js/presets.js` | 提示词模板 55 套（基础 / 风格配方 / 具名预设 / 结构框架 / MJ 主题 / 韩系真人）、负面词预设 13 套、组合长串 6 条 |
| `js/app.js` | 交互：分类/搜索/已选区拖拽排序/加权/复制/持久化 |
| `js/footer.js` | 公共页脚，由 `site-links` 生成，不手改 |
| `build/gen_tags.py` | 从 `build/raw_tags.json` 生成 `js/tags.js`（清洗、去重、改分组名、追加新分类） |
| `build/additions.py` | 调研整理的新增分类数据（11 类原有 + 摄影风格 / 胶片相机 / 构图机位 / 布光光位） |
| `build/r18_extra.py` | R18 分类扩充词表（17 个分组，按 Danbooru 命名习惯整理） |
| `build/r18_scope.py` | R18 收录边界说明：逐类统计收录/未收录与现存条数（`python3 build/r18_scope.py`） |
| `build/github_prompts.py` | 从 GitHub 开源项目抽取 MJ / CLIP 词表，生成 `build/gh_prompts.json`（9 个分类 / 1765 条） |
| `build/cn_prompts.py` | 解析 `vendor/paio/zh_CN.yaml`（sd-webui-prompt-all-in-one 中文词典），生成 `build/cn_prompts.json`，按分类并入 |
| `build/danbooru_prompts.py` | 用 `vendor/db/danbooru.csv` 高频通用词补缺口（带中文名才收），生成 `build/db_prompts.json` |
| `build/look_prompts.json` | 真人向（韩系 / 写实摄影）补词表，按分类 id 并入主库；条目支持 `neg: true` 标负面词 |
| `build/zh_fill.py` | 给缺中文的词补对照：人工表 → 库内已有 → 本地缓存 → 在线接口（`--offline` 只走本地），产出 `build/zh_glossary.json` |
| `build/zh_glossary_manual.json` | 人工中英对照表（颜色 / 光位 / 机位 / 材质 / 流派 / 画材 / 风味 / 艺术家人名等 1,700+ 条） |
| `build/check_zh.py` | 校验脚本：逐条检查「每条词条都有中文对照」，缺一条即返回非 0 |
| `build/vendor/` | 开源词表快照：MJ 风格页 21 篇、CLIP 词表 4 份、Danbooru 全量 140,782 行、tagcomplete 质量词表、中文词典 `zh_CN.yaml` |
| `build/extract.py`、`build/raw_tags.json` | 历史版本标签抽取脚本与原始抽取结果 |
| `build/check_ui.py`、`build/check_pose.py` | Playwright 自检：控制台报错、交互断言、悬停配图、姿势工坊全流程 |
| `pose/pose.js` | 姿势工坊交互层（ES module）：预设/关节滑杆/机位画幅/导出/Shisei 图库/IMGPrompt 词库/提示词生成与插入 |
| `pose/pose-viewer.js` | 姿势工坊 3D 视口（ES module，three.js）：人偶渲染、FK 拖拽、CCD IK、撤销重做、镜像、OpenPose/深度/法线导出 |
| `pose/pose.css` | 姿势工坊全屏弹层样式与响应式断点（1240 / 1080 / 720） |
| `pose/data/` | 生成的静态数据：`pose_presets.js`（16 骨骼 / 24 预设 / 7 机位 / 6 画幅）、`shisei_catalog.js`（286 姿势 × 5 机位）、`imgprompt_tags.js`（5040 条中英词条，第 5 位为配图 URL） |
| `pose/shisei/` | Shisei 线稿图库 `w300/`、`w600/`（各 1212 张 webp）与图片许可 |
| `pose/vendor/` | `three.module.min.js`（r160）与各上游项目 LICENSE |
| `build/pose_assets.py` | 从上游仓库快照重新生成 `pose/data/*.js`、复制线稿与许可证（需配合 `--poseref / --shisei / --imgprompt / --openpose / --posethree` 五个目录参数） |
| `build/check_pose.py` | 姿势工坊 Playwright 自检：3D 渲染、预设、滑杆、拖拽、导出、图库、词库、提示词与插入主提示词 |

### 常用命令

```bash
# 重新生成标签数据（改了 build/raw_tags.json 或 gen_tags.py 之后）
python3 build/gen_tags.py

# 起本地预览
python3 -m http.server 8891

# 跑主界面自检（需要本机 Chrome，且 8891 端口已起服务）
python3 build/check_ui.py

# 姿势工坊自检
python3 build/check_pose.py
```

### 这次做了什么

- **重构**：数据与界面分离；去掉 jQuery + layui 依赖，改为原生 JS；HTML 从 48 万字符降到 7 KB。
- **新分类**：在原有 14 类之外新增 15 类，共 40 类、2021 条标签（画质出图 / 光影氛围 / 色彩 /
  镜头构图 / 场景地点 / 季节天气 / 特效画面 / 媒介画风 / 道具物品 / 动物生物 / 情绪神态 /
  起手式主体 / 模型起手式 / 语法技巧 / 材质纹理 / 题材世界观 / 画家风格致敬 / 食物饮品 / 乐器演出 /
  交通载具 / 负面词库 / 摄影风格 / 胶片相机 / 构图机位 / 布光光位）。
- **新提示词**：46 套成组模板分四节展示——基础模板（头像、立绘、赛博朋克、国风水墨、日系清透、机甲少女…）、
  风格配方（A1111 `styles.csv` 的 sai-* 与 Style:* 系列：电影感 / 胶片 / 动漫 / 数字绘画 / 美漫 /
  黏土 / 3D / 线稿 / 低多边形 / 折纸 / 霓虹朋克 / 写实摄影）、具名预设（IMAX 70mm、Film Noir、
  赛博、Wes Anderson、Polaroid、Macro、National Geo、Street Photo、吉卜力、新海诚）、
  结构框架（OpenArt 七要素、摄影混搭七列表）；负面词预设 12 套，组合长串 6 条。
- **新交互**：跨分类中英文搜索、分类内分组、已选区拖拽排序与前后移动、加权/降权、撤销、
  导出 txt、`/` 聚焦搜索、`Ctrl/⌘ + Enter` 复制、深浅主题、本地持久化。
- **界面**：顶栏与页脚 `position: fixed`，中间滚动；高度由脚本量测后写回 CSS 变量，
  顶栏折行或页脚链接换行都不会遮挡正文。窄屏自动单列。
- **Colab 跳转**：生成区按钮下方固定一个「在 Colab 中生成 →」链接（`#btn-colab`），
  `syncColab()` 在正/负面提示词每次变化（输入、点标签、套模板、清空、恢复默认）时重建 href：
  `...?usp=sharing&Positive=<encodeURIComponent(当前正面)>&Negative=<encodeURIComponent(当前负面)>`，
  单参数上限 3000 字防 URL 过长；`fitComposer()` 已把这行高度计入预算。点击（`pointerdown` /
  `click` / 回车）时会再调用一次 `syncColab()`，即使页面刚更新、浏览器还缓存着旧 JS，跳转出去的
  也一定是带当前参数的新链接；`index.html` 里 `app.css` / `tags.js` / `presets.js` / `app.js` 均带
  `?v=` 版本号，改动后需同步更新版本戳以便破缓存。
- **生成区定高**：右侧卡片高度固定为 `100vh - 顶栏 - 页脚`，`fitComposer()` 按内容量分配
  `#selected` / `#positive` / `#negative` 三块高度（已选区 78px 起、上限 30%，剩余按 55/45 分给正负两框，
  再把余量补满），窗口缩放、字体加载、增删标签都会重算，卡片内部不出现滚动条。
- **公共页脚**：`links.json` 里新增 `aiTag01` 目标（用 `path` 指向 `goSqlite_gorm/static/aiTag01`），
  由 `python3 site-links/sync.py` 统一生成 `js/footer.js` 并刷新 `?v=` 缓存戳。

### 标签库悬停配图

主界面标签库（`#tag-panel`）的标签支持「鼠标悬停显示配图」：按标签英文名归一化（忽略大小写、下划线/空格/连字符差异）
匹配 IMGPrompt 词条自带的 `preview` 图（`pose/data/imgprompt_tags.js` 第 5 位），命中时在标签旁弹出 `.tag-preview` 浮层
（图片 + 英文 + 中文），鼠标移开、列表滚动、窗口缩放、按下鼠标即收起；没有配图的标签不弹。
覆盖：全部 7763 条中 4123 条有图，其中「动作·姿势」分类 534 条里 503 条有图（如 `hand_to_mouth` 手放在嘴边）。
配图是上游托管在 `img.aishort.top` 的外链图，需联网；逻辑在 `js/app.js` 的 `bindTagPreview()`，样式在 `css/app.css` 的 `.tag-preview`。

### 注意

- `js/tags.js`、`js/footer.js` 与 `pose/data/*.js` 都是生成物，手改会被覆盖（`js/footer.js` 在本仓库内是静态副本，可直接修改）。
- R18 分类常驻分类栏且**默认可见**，没有开关、也没有确认遮罩；「开关」面板里已不再有 R18 项。
  该类已扩充到 519 条（原 161 条 + 新增 358 条，分 18 组：人数 / 场景 / 体位 / 行为 / 部位 /
  服装 / 道具 / 支配 / 液体 / 镜头 / 氛围 / 服装材质 / 家具 / 镜头语言 / 情绪互动 / 负面词 / 组合长串），
  词条只登记英文标签与中文短名，不含任何描述性文字；收录边界见 `build/r18_scope.py`。

---

## 姿势工坊（V2.3，2026-12）

顶栏「姿势编辑」打开的全屏弹层：一个离线可用的 3D 姿势编辑台 + 线稿姿势图库 + 英文提示词词库，
最终产出一段可直接粘贴到 NovelAI / Stable Diffusion（ControlNet OpenPose / Depth）的姿势提示词，
或一键插入主界面的已选标签。

### 集成来源与许可

| 上游 | 用到了什么 | 许可 |
| --- | --- | --- |
| [Termnix-IT/PoseRef](https://github.com/Termnix-IT/PoseRef) | 16 关节骨架与骨骼层级、24 套 Euler 预设、7 个机位、6 种画幅、构图/机位提示词模板与 `[Composition]` 格式、镜像公式 | MIT |
| [wquguru/Shisei](https://github.com/wquguru/shisei) | 姿势目录（去重后 286 套 × 5 机位 = 1212 张线稿，w300 / w600 两档） | 代码 Apache-2.0 / 图片 CC0-1.0 |
| [rockbenben/img-prompt](https://github.com/rockbenben/img-prompt) | `prompt-zh.json` 5040 条「英文 / 中文 / 对象 / 子类」词条（内置词库） | MIT |
| [jtydhr88/pose-three](https://github.com/jtydhr88/pose-three) | CCD IK 解算、FK 拖拽、OpenPose / 深度 / 法线导出思路 | MIT |
| [ZhUyU1997/open-pose-editor](https://github.com/ZhUyU1997/open-pose-editor) | 关节旋转编辑、撤销重做、导出交互 | MIT |
| [three.js r160](https://threejs.org) | 3D 渲染（本地 vendor，无 CDN 依赖） | MIT |

许可证副本都在 `pose/vendor/LICENSE-*.txt` 与 `pose/shisei/`。

### 能做什么

- **3D 姿势编辑**：16 个骨骼（腰/胸/颈/头、左右肩/上臂/前臂/手、左右大腿/小腿），24 套预设分站立 / 手势 / 动作 / 坐卧四组；
  点选关节后拖拽骨骼末端做 FK 旋转，或直接拖四个蓝色 IK 手柄（双手、双脚）做 CCD 逆解；
  也可用 X/Y/Z 滑杆精确到度。支持撤销 / 重做 / 镜像 / 重置姿势。
- **视角与画幅**：7 个机位（斜前 / 正面 / 左右侧面 / 背面 / 高机位 / 低机位）、FOV 滑杆、滚轮缩放、拖空白处旋转；
  画幅可选 1:1 / 3:4 / 4:5 / 9:16 / 4:3 / 16:9，视口按画幅做 letterbox；背景浅灰 / 白 / 深色，地面网格可关。
- **导出**：透明/带背景 PNG、OpenPose 18 关键点骨架图与 JSON、深度图、法线图，全部本地离屏渲染生成，可直接喂 ControlNet。
- **Shisei 线稿图库**：286 套姿势卡片缩略图（懒加载）、搜索、系列筛选（全身 / 半身 / 性感 / 双人）、
  大图预览可切 5 个机位、上下张翻页、下载，以及「用此姿势生成提示词」直接带入姿势描述。
  `rating` 非 general 的 179 张默认模糊，需手动开「成人向」开关才清晰显示。
- **IMGPrompt 词库**：5040 条内置词条按 16 个对象 / 子类筛选与中英文搜索，点选成 chips（最多 60 个）作为补充词；
  **鼠标悬停词条时弹出浮层显示该词条的配图**（`preview` URL 来自上游 `prompt-zh.json`，图片托管在 `img.aishort.top`，需联网；本地词库条目也可带 `preview` 字段，无配图则不弹）；
  也支持「导入 JSON」扩充本地词库（校验：≤ 2MB、`object` / `attribute` / `displayName` 非空、`displayName` 不含逗号），写入 `localStorage` 的 `aitag01.pose.imglib`。
- **提示词**：右侧实时生成英文 / 中文提示词，结构为「3D 参考图使用说明 + `[Composition] Pose / Camera / Aspect ratio` + 补充词」；
  另有短标签串。三个动作：复制提示词、复制标签串、「插入到主提示词」（走 `window.AITagApp.addPromptTag(tags, '姿势')`，
  去重后追加到主界面已选区并刷新提示词，主界面会 toast 提示字符数）。
- **持久化**：姿势状态存在 `localStorage` 的 `aitag01.pose.v1`（机位、画幅、背景、选中的预设/骨骼、当前姿势等），刷新后仍在。
  支持「保存姿势 / 载入姿势」为本地 JSON。

### 协作约定

- 姿势弹层打开时 `body` 带 `pose-open`，`app.js` 的全局快捷键（`/` 搜索、`Ctrl+Enter` 复制等）会直接 return；
  `Esc` 按层级关闭：大图 lightbox → 弹层本体。
- 弹层 `z-index: 80`，toast 容器提到 `120`，保证在弹层之上可见。
- 主界面给姿势板块的接口只有两个：`window.AITagApp.addPromptTag(en, zh)` 与 `openPose()`；
  姿势板块对外暴露 `window.AITagPose = { open, close, getState, getViewer, buildPrompt, buildTagLine }` 便于自检与调试。
- 静态资源版本戳：`index.html` 中 `pose/pose.css`、`pose/pose.js` 及 `pose/data/*.js` 均带 `?v=`，
  改完要同步更新；数据文件由 `build/pose_assets.py` 生成，不手改。
- `three.module.min.js` 通过 ES module `import` 引入，因此 `pose.js` 必须以 `<script type="module">` 加载，
  不能直接双击 `file://` 打开（需走 http 服务）。
