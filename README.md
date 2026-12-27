# AI Tag Studio

**A fully client-side prompt (tag) builder + 3D Pose Studio for NovelAI / Stable Diffusion / ControlNet.**

[![Live demo](https://img.shields.io/badge/demo-aitag.51pwn.com-0f766e)](https://aitag.51pwn.com/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![No build step](https://img.shields.io/badge/build-none%20(vanilla%20JS)-f59e0b)](#quick-start)

> Chinese docs: [README.zh-CN.md](README.zh-CN.md) · Live demo: [https://aitag.51pwn.com/](https://aitag.51pwn.com/)

---

## What it is

Pick tags on the left, they are composed in order into the positive prompt on the right, then copy it straight into NovelAI / Stable Diffusion. Everything runs in the browser — no account, no server logic, no tracking, and all state is kept in `localStorage`.

There are two panels:

1. **Tag library** — 25 categories, 7,700+ bilingual (English / Chinese) tags, 61 prompt templates, 13 negative presets and 6 combo presets. Hover a tag to preview its sample image.
2. **Pose Studio** — a three.js 3D mannequin editor (24 presets, FK drag + IK handles, degree sliders, 7 camera angles, 6 aspect ratios), a 286-pose line-art gallery (Shisei, 5 view angles each) and a 5,040-entry bilingual dictionary (IMGPrompt) that turn a pose into an English / Chinese prompt you can copy or push straight into the main tag builder.

## Features

### Prompt builder (main screen)

- **Tag library**: 25 categories, 7,700+ tags with English + Chinese names, grouped, cross-category search (`/` to focus).
- **Hover previews**: hover a tag to see its sample image (mapped from the IMGPrompt `preview` URLs; 4,123 of 7,763 tags, 503 of 534 pose tags).
- **Order is weight**: drag to reorder the selected tags — the earlier a tag is, the higher its weight. `+` up-weights to `{ }` or `( )`, `−` down-weights to `[ ]`, plus move left / right / remove handles.
- **Prompt templates**: 61 templates (portrait, cyberpunk, ink-wash, film recipes, named presets, structure frameworks…).
- **Negative presets**: 4 built-in sets (general / anatomy & hands / low quality / NSFW exclusion) and 13 extra presets.
- **Composer**: live positive / negative textareas, token & character stats, copy buttons, export `.txt`, undo, clear.
- **Shortcuts**: `/` focus search, `Esc` clear search / close dialogs, `Ctrl / ⌘ + Enter` copy the positive prompt.
- **Persistence**: your selection, settings and theme are stored locally (`localStorage` key `aitag01.v2`).

### Pose Studio (`pose/`)

- **3D mannequin**: 16 bones (pelvis, torso, neck, head, clavicles, arms, hands, legs), 24 pose presets in 4 groups (standing / hand gestures / actions / sitting & lying).
- **Editing**: click a bone to select it, drag its end to rotate (FK); drag the blue handles on hands and ankles for CCD IK; or use X / Y / Z sliders to the degree. Undo / redo / mirror / reset.
- **Camera & frame**: 7 camera presets (three-quarter, front, left, right, back, high, low), FOV slider, orbit / zoom, 6 aspect ratios with letterbox, 3 backgrounds, optional ground grid.
- **Export (all offline)**: PNG, OpenPose 18-keypoint skeleton PNG + JSON, depth map, normal map — ready for ControlNet.
- **Shisei gallery**: 286 poses × 5 view angles (1,212 line-art images, w300 / w600), search, series filter, lightbox with angle switching, download, "use this pose" to generate a prompt. Non-`general` rated images (179) are blurred until the adult toggle is enabled.
- **IMGPrompt dictionary**: 5,040 bilingual entries, filter by object / sub-category, search, pick up to 60 as extra words, hover for the entry's preview image, import your own JSON library (≤ 2 MB, stored locally).
- **Prompt output**: English or Chinese prompt (`[Composition] Pose / Camera / Aspect ratio` format + extra words), short tag line, copy prompt / copy tag line, and **insert into the main prompt** (`window.AITagApp.addPromptTag`).
- **Save / load** the pose as JSON; state persists in `localStorage` (key `aitag01.pose.v1`).

## Screenshots

| Main screen (tag hover preview) | Pose Studio (3D mannequin) |
| --- | --- |
| ![main](docs/screenshot-main.png) | ![pose studio](docs/screenshot-pose-studio.png) |

## Quick start

No build step and nothing to install — plain HTML + CSS + ES modules.

```bash
git clone https://github.com/hktalent/aiTag01.git
cd aiTag01
python3 -m http.server 8891
# open http://127.0.0.1:8891/
```

> `pose/pose.js` is an ES module that imports the bundled three.js (`pose/vendor/three.module.min.js`), so the page must be served over HTTP(S) — opening `index.html` via `file://` will not load the Pose Studio.

## Repository layout

| Path | Purpose |
| --- | --- |
| `index.html` | Page shell: fixed header, tag library, composer, About modal, Pose Studio modal |
| `css/app.css` | Main-screen styles; light / dark theme variables |
| `js/tags.js` | Generated tag library (50 tabs, 7,763 tags with en + zh) — do not edit by hand |
| `js/presets.js` | 61 prompt templates, 13 negative presets, 6 combos |
| `js/app.js` | Main interaction layer: categories, search, selection, weighting, templates, persistence, hover previews |
| `js/footer.js` | Footer links module (static copy in this repo) |
| `pose/pose.js` | Pose Studio controller (ES module) |
| `pose/pose-viewer.js` | three.js viewport: mannequin, FK / IK, undo / redo, mirror, OpenPose / depth / normal export |
| `pose/pose.css` | Pose Studio styles and responsive breakpoints (1240 / 1080 / 720) |
| `pose/data/` | Generated data: `pose_presets.js`, `shisei_catalog.js`, `imgprompt_tags.js` |
| `pose/shisei/` | Shisei line-art gallery (`w300/`, `w600/`, 1,212 webp images) + license |
| `pose/vendor/` | three.js r160 and upstream LICENSE files |
| `build/` | Reproducible generator scripts, checks and raw snapshots (not needed at runtime) |
| `build/pose_assets.py` | Regenerates `pose/data/*.js`, copies Shisei images and licenses from upstream checkouts |
| `build/check_ui.py`, `build/check_pose.py` | Playwright end-to-end checks (need a local Chrome) |
| `build/gen_tags.py` + `build/*_prompts.py` | Pipeline that produces `js/tags.js` and `js/presets.js` |
| `font/` | Self-hosted web fonts |

## Rebuilding data and running checks

```bash
# regenerate the tag library from build/raw_tags.json
python3 build/gen_tags.py

# regenerate Pose Studio assets from upstream checkouts
python3 build/pose_assets.py \
  --poseref  ../PoseRef \
  --shisei   ../shisei \
  --imgprompt ../img-prompt \
  --openpose ../open-pose-editor \
  --posethree ../pose-three

# end-to-end UI checks (Playwright + local Chrome; needs http://127.0.0.1:8891 running)
python3 build/check_ui.py
python3 build/check_pose.py
```

`build/vendor/` holds snapshots of the open datasets used to build the tag list (Danbooru tag CSV, CLIP / Midjourney word lists, sd-webui-prompt-all-in-one Chinese dictionary…). They are only needed when rebuilding data.

## Credits

Pose Studio integrates ideas and data from these open-source projects (license copies ship with the repo):

| Upstream | What was used | License |
| --- | --- | --- |
| [Termnix-IT/PoseRef](https://github.com/Termnix-IT/PoseRef) | 16-joint skeleton, 24 Euler pose presets, camera presets, framing copy, prompt template, mirror formula | MIT |
| [wquguru/shisei](https://github.com/wquguru/shisei) | 286-pose catalogue × 5 view angles (1,212 line-art images) | Code Apache-2.0 / images CC0-1.0 |
| [rockbenben/img-prompt](https://github.com/rockbenben/img-prompt) | 5,040-entry bilingual dictionary with preview image URLs | MIT |
| [jtydhr88/pose-three](https://github.com/jtydhr88/pose-three) | CCD IK / FK dragging, OpenPose / depth / normal export approach | MIT |
| [ZhUyU1997/open-pose-editor](https://github.com/ZhUyU1997/open-pose-editor) | Joint rotation editing, undo / redo, export UX | MIT |
| [three.js r160](https://threejs.org) | 3D rendering (vendored locally, no CDN needed) | MIT |

Sample preview images are hot-linked from `img.aishort.top` (IMGPrompt's image host) — hover previews need network access; everything else works offline.

## Notes

- `js/tags.js`, `js/footer.js` and `pose/data/*.js` are generated files.
- The R18 tag category is always visible in the tab bar (no toggle); the list only shows English tags and short Chinese names.
- The UI language is Chinese; the About dialog shows English as the primary text with a link to the Chinese version.

## License

[MIT](LICENSE) © hktalent. Third-party components keep their own licenses — see `pose/vendor/LICENSE-*.txt`, `pose/shisei/` and the Credits section above.