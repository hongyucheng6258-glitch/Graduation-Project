const { launchBrowser, STUDENT_WEB } = require('./system-support.cjs')
const assert = require('node:assert/strict')
async function run() {
  const browser = await launchBrowser()
  let release
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 820 }, hasTouch: true })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (/Shader Error|GL_INVALID/.test(e.text())) errors.push(e.text())
    })
    await p.addInitScript(() => localStorage.setItem('wutong-campus-comfort', 'true'))
    const gate = new Promise((resolve) => (release = resolve))
    const returned = []
    const near = /\/atelier-(denim|student|cream)\.glb$/
    await p.route(near, async (route) => {
      await gate
      await route.continue()
    })
    p.on('response', (r) => {
      if (near.test(r.url()) && r.ok()) returned.push(r.url())
    })
    const button = (name) => p.getByRole('button', { name, exact: true })
    await p.goto(STUDENT_WEB + '/campus-3d')
    await button('实景巡游').click()
    await button('播放巡游').waitFor()
    await p.keyboard.press('ArrowRight')
    await p.locator('.tour h2').filter({ hasText: '梧桐广场' }).waitFor()
    assert.equal(returned.length, 0)
    release()
    await button('播放巡游').click()
    await button('暂停巡游').click()
    await button('下一站').click()
    await button('巡游切换时段').click()
    await p.setViewportSize({ width: 390, height: 844 })
    for (const stop of await p.locator('.tour nav button').all()) {
      await stop.tap()
      assert.equal(await stop.getAttribute('aria-current'), 'step')
      assert.equal(await p.locator('.tour h2').innerText(), await stop.getAttribute('title'))
      assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth))
    }
    await pageReady()
    async function pageReady() {
      for (let i = 0; i < 60 && new Set(returned).size < 3; i++) await p.waitForTimeout(100)
      assert.equal(new Set(returned).size, 3)
    }
    const download = p.waitForEvent('download')
    await button('保存巡游照片').tap()
    assert.match((await download).suggestedFilename(), /湖畔栈道.+\.png$/)
    await p.keyboard.press('Escape')
    await button('开始探索').waitFor()
    await button('实景巡游').tap()
    await button('前往巡游站点图书馆').tap()
    await button('从这里探索').tap()
    await button('鸟瞰').tap()
    await button('实景巡游').tap()
    await button('退出巡游').tap()
    await button('校园全景').waitFor()
    assert.deepEqual(errors, [])
    console.log('PASS: delayed near assets, nine stops, keyboard, mobile, photo, landing, aerial resume')
  } finally {
    release?.()
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
