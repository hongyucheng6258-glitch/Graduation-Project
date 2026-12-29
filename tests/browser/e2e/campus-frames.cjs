// Report browser frame intervals for a reproducible route. A touch viewport still uses the host GPU.
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
const { STUDENT_WEB } = require('./config.cjs').resolveEndpoints()

async function main() {
  const args = ['--enable-gpu']
  if (process.platform === 'darwin') args.push('--use-angle=metal')
  const browser = await chromium.launch({ args })
  try {
    for (const touch of [false, true]) {
      const page = await browser.newPage({
        viewport: touch ? { width: 393, height: 852 } : { width: 1440, height: 860 },
        deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch
      })
      page.setDefaultTimeout(20000)
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(STUDENT_WEB + '/campus-3d?measure=1&place=lake')
      await page.getByRole('button', { name: '自动行走', exact: true }).click({ timeout: 60000 })
      await page.getByText('手动接管').first().waitFor()
      const renderer = await page.locator('.walk > canvas').evaluate(canvas => {
        const gl = canvas.getContext('webgl2')
        const info = gl?.getExtension('WEBGL_debug_renderer_info')
        return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown'
      })
      await page.getByText('测量 30 秒').click()
      const save = page.getByText('保存数据', { exact: true })
      await save.waitFor({ timeout: 55000 })
      const [download] = await Promise.all([page.waitForEvent('download'), save.click()])
      const stats = JSON.parse(await fs.readFile(await download.path(), 'utf8'))
      assert.ok(stats.seconds >= 30 && stats.frames > 0 && stats.p95Ms > 0)
      assert.deepEqual(errors, [])
      console.log(JSON.stringify({ viewport: touch ? 'touch' : 'desktop', browser: browser.version(), renderer, ...stats }))
      await page.close()
    }
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
