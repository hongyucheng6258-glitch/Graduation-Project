const assert = require('node:assert/strict')
const { launchBrowser, ADMIN_WEB, STUDENT_WEB } = require('./system-support.cjs')

async function check(browser, url) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(10000)
  let attempts = 0
  await page.route('**/api/auth/captcha', route => {
    attempts++
    if (attempts === 1) return route.fulfill({ status: 500, json: { code: 500, message: '暂时无法获取验证码' } })
    const data = attempts === 3 ? {} : { captchaId: 'test-' + attempts, mode: 'math', expression: '3 + 4 = ?' }
    return route.fulfill({ json: { code: 200, data } })
  })
  try {
    await page.goto(url)
    const retry = page.getByRole('button', { name: '重新加载验证码' })
    const field = page.locator('.captcha-row input, .captcha-line input')
    const challenge = page.getByText('3 + 4 = ?', { exact: true })
    await retry.waitFor()
    assert.ok(await field.isDisabled())
    await retry.click()
    await challenge.waitFor()
    await field.fill('7')
    await challenge.click()
    await retry.waitFor()
    assert.equal(await field.inputValue(), '')
    assert.ok(await field.isDisabled())
    await retry.click()
    await challenge.waitFor()
    assert.ok(await field.isEnabled())
    assert.equal(attempts, 4)
    assert.deepEqual(errors, [])
    console.log('PASS 验证码失败重试、清除旧答案、恢复输入', new URL(url).pathname)
  } finally {
    await page.close()
  }
}

async function run() {
  const browser = await launchBrowser({ softwareWebGL: false })
  try {
    for (const url of [STUDENT_WEB + '/login', STUDENT_WEB + '/register',
      STUDENT_WEB + '/forgot-password', ADMIN_WEB + '/admin/login']) await check(browser, url)
  } finally {
    await browser.close()
  }
}

run().catch(error => { console.error(error); process.exitCode = 1 })
