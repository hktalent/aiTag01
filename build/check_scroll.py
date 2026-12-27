"""补充检查：滚动时头尾是否始终可见、R18 开启后的分组与整类视图。"""
import asyncio, json, pathlib
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8891/index.html"
OUT = pathlib.Path(__file__).parent / "shots"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page(viewport={"width": 1440, "height": 900}, color_scheme="light")
        await pg.goto(BASE, wait_until="networkidle")

        # 打开 R18，查看带 {} 的 R18 分类与各分类里的锁提示
        await pg.click("#btn-settings")
        await pg.click('label.toggle:has-text("R18")')
        await pg.wait_for_timeout(200)
        await pg.click('#cat-tabs .tab:has-text("R18")')
        await pg.wait_for_timeout(200)
        print("R18 分类标签数:", await pg.evaluate("document.querySelectorAll('#tag-panel .tag').length"))
        await pg.click('#cat-tabs .tab:has-text("常用")')
        await pg.wait_for_timeout(150)

        # 选中若干标签后滚到页面底部，检查头尾是否仍可见、有无遮挡
        for i in range(5):
            await pg.click('#tag-panel .tag >> nth=%d' % i)
        await pg.mouse.wheel(0, 4000)
        await pg.wait_for_timeout(300)
        state = await pg.evaluate("""() => {
            const h = document.querySelector('#app-header').getBoundingClientRect();
            const f = document.querySelector('footer').getBoundingClientRect();
            const c = document.querySelector('.composer').getBoundingClientRect();
            return {
              scrollY: Math.round(scrollY),
              headerTop: Math.round(h.top), headerBottom: Math.round(h.bottom),
              footerTop: Math.round(f.top), footerBottom: Math.round(f.bottom),
              viewport: innerHeight,
              composerTop: Math.round(c.top), composerBottom: Math.round(c.bottom),
              overlapFooter: c.bottom > f.top + 1
            };
        }""")
        print("滚动后:", json.dumps(state, ensure_ascii=False))
        await pg.screenshot(path=str(OUT / "scrolled.png"))

        # 选中项持久化：重载后恢复
        await pg.reload(wait_until="networkidle")
        await pg.wait_for_timeout(200)
        print("重载后已选:", await pg.evaluate("document.querySelectorAll('#selected .chip').length"))
        print("重载后正面:", repr(await pg.input_value("#positive"))[:80])
        print("重载后 R18 tab:", await pg.evaluate("[...document.querySelectorAll('#cat-tabs .tab')].some(t=>t.textContent.includes('R18'))"))

        # 空状态截图
        await pg.fill("#search-input", "zzzz-nothing")
        await pg.wait_for_timeout(200)
        await pg.screenshot(path=str(OUT / "empty-search.png"))
        await b.close()


asyncio.run(main())
