"""姿势工坊自检：控制台报错、3D 渲染、关节编辑、Shisei 图库、IMGPrompt 词库、提示词复制/插入。"""
import asyncio
import json
import pathlib
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8891/index.html"
OUT = pathlib.Path(__file__).parent / "shots"
OUT.mkdir(exist_ok=True)
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


async def main():
    errors = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(
            executable_path=CHROME,
            headless=True,
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
        )
        ctx = await browser.new_context(viewport={"width": 1440, "height": 1000}, color_scheme="light",
                                        accept_downloads=True, permissions=["clipboard-read", "clipboard-write"])
        page = await ctx.new_page()
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        await page.goto(BASE, wait_until="networkidle")

        # 打开姿势工坊
        await page.click("#btn-pose")
        await page.wait_for_timeout(900)
        info = await page.evaluate("""() => {
            const v = window.AITagPose && window.AITagPose.getViewer();
            const c = document.querySelector('#pose-canvas');
            const r = c.getBoundingClientRect();
            return {
              viewer: !!v, renderer: !!(v && v.renderer), presetCount: document.querySelectorAll('#pose-presets .preset-item').length,
              libCards: document.querySelectorAll('#pose-lib-grid .lib-card').length,
              ipObjects: document.querySelectorAll('#ip-object option').length,
              ipTags: document.querySelectorAll('#ip-tags .ip-tag').length,
              ipCount: document.querySelector('#ip-count')?.textContent,
              canvas: [Math.round(r.width), Math.round(r.height), c.width, c.height],
              promptLen: document.querySelector('#pose-prompt')?.value.length,
              promptHead: document.querySelector('#pose-prompt')?.value.slice(0, 90),
              fallbackHidden: document.querySelector('#pose-fallback').hidden,
            };
        }""")
        print("打开面板:", json.dumps(info, ensure_ascii=False))
        await page.screenshot(path=str(OUT / "pose-open.png"))

        # 套用预设 → 提示词变化
        await page.click('.preset-item[data-preset="handsOnHips"]')
        await page.wait_for_timeout(300)
        print("预设提示词片段:", (await page.input_value("#pose-prompt")).split("\n\n")[1][:130])

        # 选关节 + 滑杆旋转
        await page.click('#pose-bone-picker [data-bone="rightUpperArm"]')
        await page.wait_for_timeout(150)
        await page.evaluate("""() => {
            const r = document.querySelector('#pose-joint-sliders input[data-axis="0"]');
            r.value = -60; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true }));
        }""")
        await page.wait_for_timeout(200)
        rot = await page.evaluate("() => window.AITagPose.getViewer().getBoneRotation('rightUpperArm')")
        print("右上臂旋转(度):", rot)

        # 3D 画布上拖拽关节（FK）：点画布中心附近的身体再拖
        box = await page.locator("#pose-canvas").bounding_box()
        cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] * 0.42
        await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 40, cy + 5, steps=5); await page.mouse.up()
        await page.wait_for_timeout(200)
        print("画布拖拽后 selected:", await page.evaluate("() => window.AITagPose.getViewer().selectedId"),
              "undo栈:", await page.evaluate("() => window.AITagPose.getViewer().undoStack.length"))

        # 撤销
        await page.click("#pose-undo")
        await page.wait_for_timeout(150)

        # 机位 / 画幅 / 背景
        await page.click('#pose-cam-presets [data-cam="lowAngle"]')
        await page.click('#pose-aspects [data-aspect="9:16"]')
        await page.click('#pose-bgs [data-bg="dark"]')
        await page.wait_for_timeout(400)
        print("相机:", await page.evaluate("() => JSON.stringify(window.AITagPose.getState().cam)"))
        await page.screenshot(path=str(OUT / "pose-dark-916.png"))

        # 导出 OpenPose PNG
        async with page.expect_download() as dl:
            await page.click("#pose-export-openpose")
        d = await dl.value
        await d.save_as(str(OUT / "pose-openpose.png"))
        print("下载 OpenPose:", d.suggested_filename)

        async with page.expect_download() as dl:
            await page.click("#pose-export-depth")
        d = await dl.value
        await d.save_as(str(OUT / "pose-depth.png"))
        print("下载深度图:", d.suggested_filename)

        # 回到浅灰 + 3:4
        await page.click('#pose-bgs [data-bg="light"]')
        await page.click('#pose-aspects [data-aspect="3:4"]')

        # Shisei 图库
        await page.click('#pose-ltabs [data-ltab="library"]')
        await page.wait_for_timeout(500)
        print("图库:", await page.evaluate("""() => ({
            cards: document.querySelectorAll('#pose-lib-grid .lib-card').length,
            blurred: document.querySelectorAll('#pose-lib-grid .lib-card.blur').length,
            firstImg: document.querySelector('#pose-lib-grid img')?.getAttribute('src'),
            loaded: document.querySelector('#pose-lib-grid img')?.naturalWidth
        })"""))
        await page.screenshot(path=str(OUT / "pose-library.png"))
        await page.fill("#pose-lib-search", "坐")
        await page.wait_for_timeout(300)
        print("搜索『坐』:", await page.evaluate("() => document.querySelectorAll('#pose-lib-grid .lib-card').length"))
        await page.click("#pose-lib-grid .lib-card >> nth=0")
        await page.wait_for_timeout(400)
        print("大图:", await page.evaluate("""() => ({
            hidden: document.querySelector('#shisei-box').hidden,
            title: document.querySelector('#shisei-title').textContent,
            angles: document.querySelectorAll('#shisei-angles button').length,
            img: document.querySelector('#shisei-img').naturalWidth
        })"""))
        await page.screenshot(path=str(OUT / "pose-shisei-box.png"))
        await page.click("#shisei-use")
        await page.wait_for_timeout(250)
        print("选用后提示词:", (await page.input_value("#pose-prompt")).split("\n\n")[1][:120])

        # IMGPrompt 词库：选词
        await page.fill("#ip-search", "1girl")
        await page.wait_for_timeout(200)
        n = await page.evaluate("() => document.querySelectorAll('#ip-tags .ip-tag').length")
        if n:
            await page.click("#ip-tags .ip-tag >> nth=0")
        await page.fill("#ip-search", "")
        await page.select_option("#ip-object", "人物")
        await page.wait_for_timeout(150)
        await page.click("#ip-tags .ip-tag >> nth=1")
        await page.wait_for_timeout(200)
        print("补充词:", await page.evaluate("() => window.AITagPose.getState().extra"))
        print("提示词结尾:", (await page.input_value("#pose-prompt"))[-90:])

        # 词条悬停配图：切到 动作/基本姿态，悬停带 preview 的词条应弹出浮层并加载图片
        await page.select_option("#ip-object", "动作")
        await page.wait_for_timeout(150)
        await page.select_option("#ip-attr", "基本姿态")
        await page.wait_for_timeout(250)
        hov = await page.evaluate("""() => { const b=[...document.querySelectorAll('#ip-tags .ip-tag')]
            .find(x => (window.AITAG_IMGPROMPT[+x.dataset.ipidx] || [])[4]); if (!b) return null;
            const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, en: b.textContent.trim() }; }""")
        print("悬停词条:", hov and hov["en"])
        if hov:
            await page.mouse.move(hov["x"], hov["y"])
            await page.wait_for_timeout(300)
            st = await page.evaluate("""() => { const el = document.querySelector('.ip-preview'); if (!el) return null;
                const r = el.getBoundingClientRect(); return { hidden: el.hidden, label: el.querySelector('b').textContent,
                src: el.querySelector('img').getAttribute('src'), inView: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; }""")
            print("配图浮层:", st)
            await page.screenshot(path=str(OUT / "pose-ip-hover.png"))
            await page.mouse.move(400, 400)
            await page.wait_for_timeout(250)
            print("移开后浮层隐藏:", await page.evaluate("() => document.querySelector('.ip-preview').hidden"))
        await page.select_option("#ip-object", "人物")
        await page.wait_for_timeout(150)

        # 中文提示词
        await page.click('#pose-lang-seg [data-lang="zh"]')
        await page.wait_for_timeout(200)
        print("中文提示词:", (await page.input_value("#pose-prompt")).split("\n\n")[1][:120])

        # 复制提示词（走剪贴板权限）
        await page.click("#pose-copy-prompt")
        await page.wait_for_timeout(200)
        clip = await page.evaluate("() => navigator.clipboard.readText().catch(e => 'ERR ' + e)")
        print("剪贴板长度:", len(clip), "开头:", clip[:40])

        # 插入主提示词
        await page.click("#pose-insert-prompt")
        await page.wait_for_timeout(400)
        print("主提示词 chip 数:", await page.evaluate("() => document.querySelectorAll('#selected .chip').length"),
              "| 主提示词尾部:", (await page.input_value("#positive"))[-80:])
        await page.screenshot(path=str(OUT / "pose-inserted.png"))

        # 关闭
        await page.keyboard.press("Escape")
        await page.wait_for_timeout(300)
        print("关闭后 pose-open:", await page.evaluate("() => document.body.classList.contains('pose-open')"))

        print("控制台错误:", json.dumps(errors[:10], ensure_ascii=False))
        await browser.close()


asyncio.run(main())