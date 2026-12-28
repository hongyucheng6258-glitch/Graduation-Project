const { launchBrowser, STUDENT_WEB } = require('./system-support.cjs')
const assert = require('node:assert/strict')

async function check(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    window.noGraphics = true
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (window.noGraphics && type.includes('webgl')) return null
      return get.call(this, type, ...args)
    }
  })
  await page.goto(STUDENT_WEB + '/campus-3d')
  const error = page.getByRole('alert')
  const retry = page.getByRole('button', { name: '重新加载' })
  const loaded = page.locator('main[data-state="walking"]')
  await error.filter({ hasText: 'WebGL 2' }).waitFor()
  await page.evaluate(() => {
    window.noGraphics = false
  })
  await page.route('**/models/xmut/Gate.glb', (r) => r.abort(), { times: 1 })
  await retry.click()
  await error.filter({ hasText: '校园资源加载失败' }).waitFor()
  await retry.click()
  await loaded.waitFor({ timeout: 60000 })
  await loaded.locator('canvas').evaluate((canvas) => {
    canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()
  })
  await error.filter({ hasText: '图形设备暂时中断' }).waitFor()
  await retry.click()
  await loaded.waitFor({ timeout: 60000 })
  assert.equal(await page.locator('canvas').count(), 1)
  await page.getByRole('link', { name: '返回首页' }).click()
  await page.locator('a.hero-3d').waitFor()
  assert.deepEqual(errors, [])
  console.log('PASS WebGL 不可用、校门资源失败、图形上下文丢失、原地重试与退出')
}

launchBrowser()
  .then(async (browser) => {
    try {
      await check(browser)
    } finally {
      await browser.close()
    }
  })
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
