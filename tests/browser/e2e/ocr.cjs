// Exercise the real image upload and local OCR worker in a fresh browser profile.
const assert = require('node:assert/strict')
const { randomBytes } = require('node:crypto')
const h = require('./helpers.cjs')

async function run() {
  assert.equal(process.env.E2E_ISOLATED, '1', '请使用隔离测试环境')
  const browser = await h.launchBrowser()
  try {
    const page = await browser.newPage()
    const id = 'OCR' + randomBytes(6).toString('hex')
    const password = h.TEST_ACCOUNTS.buyer.password
    h.assertApi(await h.apiRegisterStudent(page.request, id, password, '识别测试'))
    const login = await h.apiLoginStudent(page.request, id, password)
    const origin = new URL(h.STUDENT_WEB).origin
    await page.context().route('**/*', route =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
    const requests = new Set()
    page.on('response', response => {
      const { pathname } = new URL(response.url())
      if (pathname.startsWith('/ocr/') && response.ok()) requests.add(pathname)
    })
    await h.injectStudentAuth(page, login.token, login.userInfo)
    await page.goto(h.STUDENT_WEB + '/ai/wrong')
    await page.getByRole('button', { name: /快速收录/ }).first().click()
    const image = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = 600
      canvas.height = 120
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.fillStyle = 'black'
      ctx.font = 'bold 58px Arial'
      ctx.fillText('CAMPUS 2026', 36, 78)
      return canvas.toDataURL().split(',')[1]
    })
    await page.locator('.img-row input[type=file]').setInputFiles({
      name: 'question.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64')
    })
    await page.waitForFunction(() => /2026/.test(document.querySelector('.wrong-ui-dialog textarea')?.value),
      null, { timeout: 65000 })
    for (const file of ['worker.min.js', 'chi_sim.traineddata.gz', 'eng.traineddata.gz']) {
      assert.ok(requests.has('/ocr/' + file), file)
    }
    assert.ok([...requests].some(name => name.endsWith('.wasm.js')))
    console.log('PASS 错题图片上传、本地中英文识别和题目回填')
  } finally {
    await browser.close()
  }
}

run().catch(error => { console.error(error.stack); process.exitCode = 1 })
