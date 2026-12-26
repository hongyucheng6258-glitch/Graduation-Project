const { launchBrowser, STUDENT_WEB } = require('./system-support.cjs')
const assert = require('node:assert/strict')

async function run() {
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 600 } })
    const errors = []
    const models = new Set()
    page.on('response', (response) => {
      const path = new URL(response.url()).pathname
      if (response.ok() && path.startsWith('/models/campus/') && path.endsWith('.glb')) models.add(path)
    })
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('console', (msg) => {
      if (/GL_INVALID|Shader Error/.test(msg.text())) errors.push(msg.text())
    })
    await page.addInitScript(() => {
      localStorage.setItem('campus-quality', 'low')
      localStorage.setItem('wutong-campus-comfort', 'false')
    })
    await page.goto(STUDENT_WEB + '/campus-3d')
    await page.getByRole('button', { name: '开始探索' }).click()
    await page.getByRole('button', { name: '跳过航拍' }).click()
    await page.locator('.mini').waitFor()
    assert.ok(models.has('/models/campus/plane-tree-0.glb'))
    assert.ok(models.has('/models/campus/casual-walker-1.glb'))
    const initialZ = Number(
      (await page.locator('.mini g').getAttribute('transform')).match(/translate\([^ ]+ ([^)]+)/)[1],
    )
    await page.keyboard.down('w')
    await page.waitForFunction(
      (startZ) =>
        Number(
          document
            .querySelector('.mini g')
            .getAttribute('transform')
            .match(/translate\([^ ]+ ([^)]+)/)[1],
        ) < startZ,
      initialZ,
    )
    await page.keyboard.up('w')
    await page.keyboard.press('m')
    assert.equal(
      await page.getByRole('link', { name: '模型来源与许可' }).getAttribute('href'),
      '/models/campus/CREDITS.txt',
    )
    await page.locator('.map-dialog input').fill('代码纠错')
    assert.equal(await page.locator('.map-room').count(), 1)
    await page.locator('.map-room-route').click()
    await page.getByRole('button', { name: '取消前往' }).click()
    await page.locator('.mini').waitFor()
    await page.getByRole('button', { name: '鸟瞰', exact: true }).click()
    await page.locator('.place-pin').filter({ hasText: '图书馆' }).click()
    await page.locator('.entry').filter({ hasText: '学习搭子' }).click()
    await page.getByRole('heading', { name: '学习搭子' }).waitFor()
    await page.getByRole('button', { name: '回到门口' }).click()
    await page.getByRole('button', { name: '切换舒适模式' }).click()
    await page.getByRole('button', { name: '广场', exact: true }).click()
    await page.setViewportSize({ width: 390, height: 844 })
    const stick = await page.locator('.joystick').boundingBox()
    const marker = page.locator('.mini g')
    const before = await marker.getAttribute('transform')
    await page.mouse.move(stick.x + 49, stick.y + 49)
    await page.mouse.down()
    await page.mouse.move(stick.x + 49, stick.y + 14)
    await page.waitForFunction(
      (value) => document.querySelector('.mini g').getAttribute('transform') !== value,
      before,
    )
    await page.mouse.up()
    await page.getByRole('button', { name: '校园导览', exact: true }).click()
    await page.locator('.map-overview button').filter({ hasText: '湖畔栈道' }).click()
    await page.locator('.here').filter({ hasText: '湖畔栈道' }).waitFor()
    assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true)
    assert.deepEqual(errors, [])
    await page.close()
    const fallback = await browser.newPage()
    await fallback.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return /webgl/.test(type) ? null : original.call(this, type, ...args)
      }
    })
    await fallback.goto(STUDENT_WEB + '/campus-3d')
    await fallback.getByRole('button', { name: '从导览打开校园服务' }).click()
    await fallback.locator('.map-room-route').filter({ hasText: '校园活动' }).click()
    await fallback.waitForURL('**/activity')
    console.log('PASS: intro, keyboard, search, cancel, aerial, room, mobile stick, lake, WebGL fallback')
  } finally {
    await browser.close()
  }
}
run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
