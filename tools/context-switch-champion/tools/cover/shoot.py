import asyncio, sys
from playwright.async_api import async_playwright
from PIL import Image
OUT = sys.argv[1]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1600, 'height': 1000})
        await pg.goto('file:///home/claude/csc/tools/cover/cover.html'); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/tmp/cover.png')
        pg2 = await b.new_page(viewport={'width': 1200, 'height': 630})
        await pg2.goto('file:///home/claude/csc/tools/cover/cover.html#og'); await pg2.wait_for_timeout(400)
        await pg2.screenshot(path='/tmp/og.png')
        await b.close()
asyncio.run(main())
im = Image.open('/tmp/cover.png').convert('RGB')
im.save(OUT + '/cover.webp', quality=86, method=6)
im.resize((800, 500), Image.LANCZOS).save(OUT + '/cover-800.webp', quality=84, method=6)
Image.open('/tmp/og.png').convert('RGB').save(OUT + '/og.jpg', quality=88, optimize=True, progressive=True)
print('ok')
