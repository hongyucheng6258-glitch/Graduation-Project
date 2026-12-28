const { launchBrowser, STUDENT_WEB } = require('./system-support.cjs')
const assert = require('node:assert/strict')

async function checkWalk(browser, onCheck = console.log) {
  const errors = []
  const requests = new Set()
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const ready = (p) => p.locator('main[data-state="walking"]').waitFor({ timeout: 60000 })
  const url = STUDENT_WEB + '/campus-3d'
  const observe = (p) => {
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (/GL_INVALID|Shader Error/.test(m.text())) errors.push(m.text())
    })
    p.on('request', (r) => requests.add(new URL(r.url()).pathname))
  }
  observe(page)
  try {
    await page.goto(url)
    await ready(page)
    await page.locator('.name small').filter({ hasText: '西南大门' }).waitFor()
    assert.equal(await page.locator('canvas').count(), 1)
    for (const name of ['Gate', 'Library', 'Palm', 'Motto', 'Tower'])
      assert.ok(requests.has('/models/xmut/' + name + '.glb'), name)
    await onCheck('西南大门与核心建筑加载', page)
    if (await button('全屏').count()) {
      await button('全屏').click()
      await button('退出全屏').waitFor()
      assert.ok(await page.evaluate(() => Boolean(document.fullscreenElement)))
      await page.keyboard.press('f')
      await button('全屏').waitFor()
      await onCheck('进入全屏并用 F 退出', page)
    }
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    await page.locator('.name small').filter({ hasText: '校园大道' }).waitFor({ timeout: 60000 })
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
    await page.mouse.move(630, 380)
    await page.mouse.down()
    await page.mouse.move(730, 408, { steps: 6 })
    await page.mouse.up()
    await onCheck('穿过校门、加速与环视', page)
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor()
    for (const q of ['流畅', '高清', '极致', '自动画质']) {
      await button(q).click()
      assert.equal(await button(q).getAttribute('aria-pressed'), 'true')
      if (q === '极致') {
        await button('继续漫游').click()
        await ready(page)
        await page.waitForTimeout(350)
        await button('暂停漫游').click()
      }
    }
    await button('继续漫游').click()
    await ready(page)
    await button('暂停漫游').click()
    await button('回到西南大门').click()
    await page.locator('.name small').filter({ hasText: '西南大门' }).waitFor()
    await page.keyboard.press('m')
    await page.getByLabel('搜索地点').waitFor()
    await page.keyboard.press('Escape')
    await page.getByLabel('搜索地点').waitFor({ state: 'hidden' })
    for (const key of ['b', 'v', 'e']) await page.keyboard.press(key)
    assert.equal(await page.locator('.mini,.room-workspace,.map-dialog,.room-prompt,dialog').count(), 0)
    assert.deepEqual(
      [...requests].filter((s) => /\/models\/campus\/.*\.glb$/.test(s)),
      ['/models/campus/tree-camphor.glb'],
    )
    assert.equal(
      [...requests].some((p) => /^\/api\/(ai|chat|activity)\//.test(p)),
      false,
    )
    await onCheck('暂停、画质、复位与旧业务隔离', page)
  } finally {
    await page.close()
  }
  const mobile = await browser.newPage({
    viewport: { width: 393, height: 852 },
    hasTouch: true,
    isMobile: true,
  })
  observe(mobile)
  try {
    await mobile.goto(url)
    await ready(mobile)
    const pad = await mobile.locator('.joystick').boundingBox()
    assert.ok(pad)
    const session = await mobile.context().newCDPSession(mobile)
    const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
    const left = { id: 1, x: pad.x + pad.width / 2, y: pad.y + pad.height / 2 }
    await touch('touchStart', left)
    left.y -= 39
    await touch('touchMove', left)
    await touch('touchStart', left, { id: 2, x: 300, y: 435 })
    await touch('touchMove', left, { id: 2, x: 300, y: 495 })
    await mobile.locator('.name small').filter({ hasText: '校园大道' }).waitFor({ timeout: 60000 })
    await touch('touchEnd')
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    await mobile.setViewportSize({ width: 852, height: 393 })
    await mobile.getByRole('button', { name: '暂停漫游' }).tap()
    await mobile.getByRole('button', { name: '继续漫游' }).tap()
    await ready(mobile)
    await onCheck('手机双指摇杆、环视与横竖屏切换', mobile)
  } finally {
    await mobile.close()
  }
  assert.deepEqual(errors, [])
}

if (require.main === module) {
  launchBrowser()
    .then(async (browser) => {
      try {
        await checkWalk(browser, (name) => console.log('PASS', name))
      } finally {
        await browser.close()
      }
    })
    .catch((e) => {
      console.error(e)
      process.exitCode = 1
    })
}
module.exports = { checkWalk }
