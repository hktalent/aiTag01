"""用 Playwright 跑一遍页面：抓控制台错误 + 关键交互断言 + 多视图截图。"""
import asyncio, json, pathlib
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8891/index.html"
OUT = pathlib.Path(__file__).parent / "shots"
OUT.mkdir(exist_ok=True)


async def main():
    errors = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
        page = await browser.new_page(viewport={"width": 1440, "height": 1000},
                                      color_scheme="light")
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        await page.goto(BASE, wait_until="networkidle")

        # 固定头尾 + 变量回写
        pos = await page.evaluate("""() => {
            const cs = (el) => getComputedStyle(el).position;
            const h = document.querySelector('#app-header'), f = document.querySelector('footer');
            return {
              headerPos: cs(h), footerPos: cs(f),
              headerH: Math.round(h.getBoundingClientRect().height),
              footerH: Math.round(f.getBoundingClientRect().height),
              varHeader: getComputedStyle(document.documentElement).getPropertyValue('--header-h').trim(),
              varFooter: getComputedStyle(document.documentElement).getPropertyValue('--footer-h').trim(),
              footerLinks: document.querySelectorAll('.foot-links a').length,
              tabs: document.querySelectorAll('#cat-tabs .tab').length,
              tags: document.querySelectorAll('#tag-panel .tag').length,
              firstTab: document.querySelector('#cat-tabs .tab')?.textContent,
            };
        }""")
        print("布局:", json.dumps(pos, ensure_ascii=False))

        # 点选两个标签
        await page.click('#tag-panel .tag >> nth=0')
        await page.click('#tag-panel .tag >> nth=1')
        val = await page.input_value("#positive")
        print("选中后正面提示词:", repr(val))

        # 加权 / 清空 / 撤销
        await page.evaluate("document.querySelector('#settings-panel').classList.add('open')")
        await page.click('label.toggle:has-text("加权 +")')
        await page.click('#selected .chip [data-act=plus] >> nth=0')
        print("加权后:", repr(await page.input_value("#positive")))
        await page.click("#btn-undo")
        print("撤销后:", repr(await page.input_value("#positive")))

        # 搜索
        await page.fill("#search-input", "猫耳")
        await page.wait_for_timeout(200)
        res = await page.evaluate("""() => ({
            n: document.querySelectorAll('#tag-panel .tag').length,
            head: document.querySelector('#tag-panel .group-head')?.textContent,
            count: document.querySelector('#lib-count')?.textContent
        })""")
        print("搜索『猫耳』:", res)
        await page.screenshot(path=str(OUT / "search.png"))
        await page.fill("#search-input", "")
        await page.wait_for_timeout(150)

        # 分类切换：光影
        await page.click('#cat-tabs .tab:has-text("光影·氛围")')
        await page.wait_for_timeout(150)
        print("切到光影:", await page.evaluate("document.querySelector('#tag-panel .group-head')?.textContent"))

        # 模板弹窗
        await page.click("#btn-templates")
        await page.wait_for_timeout(200)
        print("模板数:", await page.evaluate("document.querySelectorAll('#tpl-grid .tpl').length"))
        await page.screenshot(path=str(OUT / "templates.png"))
        await page.click('#tpl-grid [data-tpl="cyberpunk-night"]')
        await page.wait_for_timeout(250)
        print("套用模板后标签数:", await page.evaluate("document.querySelectorAll('#selected .chip').length"))
        print("负面词长度:", len(await page.input_value("#negative")))

        # 拖拽排序：把第 1 个 chip 拖到第 3 个位置
        order_before = await page.evaluate("[...document.querySelectorAll('#selected .chip .chip-text')].map(e=>e.textContent)")
        await page.drag_and_drop('#selected .chip >> nth=0', '#selected .chip >> nth=2')
        await page.wait_for_timeout(200)
        order_after = await page.evaluate("[...document.querySelectorAll('#selected .chip .chip-text')].map(e=>e.textContent)")
        print("拖拽前:", order_before[:3])
        print("拖拽后:", order_after[:3])

        await page.screenshot(path=str(OUT / "desktop-light.png"))

        # 深色主题
        await page.click("#btn-theme")
        await page.wait_for_timeout(200)
        await page.screenshot(path=str(OUT / "desktop-dark.png"))

        # 窄屏
        await page.set_viewport_size({"width": 420, "height": 900})
        await page.wait_for_timeout(300)
        mobile = await page.evaluate("""() => ({
            headerH: Math.round(document.querySelector('#app-header').getBoundingClientRect().height),
            varHeader: getComputedStyle(document.documentElement).getPropertyValue('--header-h').trim(),
            footerH: Math.round(document.querySelector('footer').getBoundingClientRect().height),
            footerVisible: document.querySelector('footer').getBoundingClientRect().bottom <= innerHeight + 1
        })""")
        print("移动端:", mobile)
        await page.screenshot(path=str(OUT / "mobile.png"))

        # R18 分类常驻（无开关）
        await page.set_viewport_size({"width": 1440, "height": 1000})
        await page.wait_for_timeout(200)
        info = await page.evaluate("""() => ({
            tabs: document.querySelectorAll('#cat-tabs .tab').length,
            hasR18Toggle: [...document.querySelectorAll('#settings-grid .toggle-label')].some(e => e.textContent.includes('R18')),
            r18Tab: [...document.querySelectorAll('#cat-tabs .tab')].some(t => t.textContent.includes('R18')),
            libCount: document.querySelector('#lib-count')?.textContent
        })""")
        print("R18 常驻检查:", info)

        # 标签悬停配图：动作·姿势分类下悬停带配图的词条应弹出 .tag-preview 并加载图片
        await page.click("#cat-tabs .tab:has-text('动作·姿势')")
        await page.wait_for_timeout(300)
        hov = await page.evaluate("""() => { const I = window.AITAG_IMGPROMPT || [];
            const norm = s => String(s || '').toLowerCase().replace(/[_\\s\\-]+/g, ' ').trim();
            const m = new Map(); I.forEach(t => { if (t[4]) m.set(norm(t[0]), t[4]); });
            const b = [...document.querySelectorAll('#tag-panel .tag')].find(x => m.has(norm(x.dataset.en)));
            if (!b) return null; const r = b.getBoundingClientRect();
            return { x: r.x + r.width / 2, y: r.y + r.height / 2, en: b.dataset.en }; }""")
        if hov:
            await page.mouse.move(hov["x"], hov["y"])
            await page.wait_for_timeout(300)
            pv = await page.evaluate("""() => { const el = document.querySelector('.tag-preview'); if (!el) return null;
                const r = el.getBoundingClientRect(); return { hidden: el.hidden, label: el.querySelector('b').textContent,
                src: el.querySelector('img').getAttribute('src'),
                inView: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; }""")
            print("悬停配图（%s）:" % hov["en"], pv)
            await page.screenshot(path=str(OUT / "main-pose-hover.png"))
            await page.mouse.move(720, 30)
            await page.wait_for_timeout(250)
            print("移开后配图隐藏:", await page.evaluate("document.querySelector('.tag-preview').hidden"))

        print("控制台错误:", errors if errors else "无")
        await browser.close()


asyncio.run(main())
