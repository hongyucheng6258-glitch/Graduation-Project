// Use only the published walk controls. The mobile profile exercises a
// high-DPI viewport and the joystick, not the performance of a physical phone.
const { launchBrowser, STUDENT_WEB } = require('./system-support.cjs')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const output =
  process.env.CAMPUS_TEST_OUTPUT || path.join(require('node:os').tmpdir(), 'campus-browser-checks')
fs.mkdirSync(output, { recursive: true })

async function verify(browser, mobile) {
  const viewport = mobile ? { width: 393, height: 852 } : { width: 1440, height: 860 }
  const page = await browser.newPage({
    viewport,
    hasTouch: mobile,
    isMobile: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
  })
  const name = mobile ? 'touch' : 'desktop'
  const file = (s) => path.join(output, 'weather-' + name + '-' + s)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (/GL_INVALID|Shader Error|INVALID_FRAMEBUFFER_OPERATION|WebGL: CONTEXT_LOST/.test(m.text()))
      errors.push(m.text().slice(-460))
  })
  page.setDefaultTimeout(14000)
  const choose = async (label, role = 'button') => {
    const el = page.getByRole(role, { name: label, exact: true })
    if (mobile) await el.tap()
    else await el.click()
  }
  const status = (label) => page.locator('.weather-heading small').filter({ hasText: label }).waitFor()
  const shot = (label) => page.screenshot({ path: file(label + '.jpg'), quality: 91 })
  const stats = {}
  async function move(direction, weather) {
    const key = direction < 0 ? 'w' : 's'
    if (mobile) {
      const { x, y, width, height } = await page.getByLabel('移动摇杆').boundingBox()
      await page.mouse.move(x + width / 2, y + height / 2)
      await page.mouse.down()
      await page.mouse.move(x + width / 2, y + height / 2 + direction * 33)
    } else await page.keyboard.down(key)
    try {
      stats[weather] = await page.evaluate(
        () =>
          new Promise((resolve) => {
            const frames = []
            let start, last
            function tick(now) {
              start ??= now
              if (last !== undefined) frames.push(now - last)
              last = now
              if (now - start < 3600) return requestAnimationFrame(tick)
              frames.sort((a, b) => a - b)
              resolve({
                count: frames.length,
                avgFps: (frames.length * 1000) / (now - start),
                p95Ms: frames[Math.floor(frames.length * 0.95)],
                maxMs: frames.at(-1),
                over50Ms: frames.filter((ms) => ms > 50).length,
              })
            }
            requestAnimationFrame(tick)
          }),
      )
      assert.ok(stats[weather].count > 3)
    } finally {
      if (mobile) await page.mouse.up()
      else await page.keyboard.up(key)
    }
  }
  try {
    await page.goto(STUDENT_WEB + '/campus-3d')
    await page.locator('[data-state=walking]').waitFor({ timeout: 60000 })
    await choose('环境音')
    await choose('开启环境音', 'switch')
    await choose('收起面板')
    await choose('环境设置')
    await status('路面干燥')
    assert.equal(await page.locator('.weather button').count(), 9)
    await choose('小雪')
    await status('薄层积雪')
    await choose('大雪')
    await status('积雪较厚')
    assert.equal(await page.locator('.weather button[aria-pressed=true]').innerText(), '大雪')
    await shot('panel')
    await choose('收起面板')
    await shot('snow')
    await move(-1, 'heavySnow')
    await choose('环境设置')
    await choose('晴天')
    await status('积雪融化中')
    await choose('小雨')
    await status('局部积水')
    await choose('大雨')
    await status('多处积水')
    await choose('收起面板')
    await shot('rain')
    await move(1, 'downpour')
    await choose('环境设置')
    await choose('夜晚')
    await choose('雨后初晴')
    await status('局部积水')
    await choose('恢复午后晴天')
    await status('积水消退中')
    await status('路面渐干')
    await status('路面干燥')
    await choose('收起面板')
    await shot('dry')
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert.equal(await page.locator('[data-state=walking]').count(), 1)
    assert.deepEqual(errors, [])
    fs.writeFileSync(file('stats.json'), JSON.stringify(stats, null, 2))
    console.log(name, JSON.stringify(stats))
  } catch (error) {
    await shot('failed')
    console.error(name, errors, (await page.locator('main').innerText()).slice(-370))
    throw error
  } finally {
    await page.close()
  }
}
async function run() {
  const browser = await launchBrowser()
  try {
    for (const mobile of [false, true]) await verify(browser, mobile)
  } finally {
    await browser.close()
  }
}
run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
