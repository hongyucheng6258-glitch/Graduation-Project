const { launchBrowser, STUDENT_WEB } = require('./system-support.cjs')
const assert = require('node:assert/strict')
;(async () => {
  const b = await launchBrowser()
  const p = await b.newPage()
  let code = 403
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    localStorage.setItem('token', 'test-only')
    localStorage.setItem('userInfo', JSON.stringify({ id: 9 }))
  })
  await p.route('**/api/**', (r) => {
    const path = new URL(r.request().url()).pathname
    if (!path.startsWith('/api/')) return r.continue()
    return r.fulfill({
      json:
        path === '/api/activity/list'
          ? {
              code,
              message: code === 403 ? '无权读取' : code === 401 ? '登录过期' : '',
              data: { list: [], total: 0 },
            }
          : { code: 200, data: { ticket: 'test', list: [], total: 0 } },
    })
  })
  await p.goto(STUDENT_WEB + '/activity')
  await p.locator('.load-error').waitFor()
  assert.equal(await p.evaluate(() => localStorage.getItem('token')), 'test-only')
  code = 200
  await p.getByRole('button', { name: '重新加载', exact: true }).click()
  await p.locator('.activity-page .empty-box').getByText('还没有进行中的活动', { exact: true }).waitFor()
  code = 401
  await p.getByPlaceholder('搜索活动…').press('Enter')
  await p.locator('input[type=password]').waitFor()
  assert.equal(new URL(p.url()).pathname, '/login')
  assert.equal(await p.evaluate(() => localStorage.getItem('token')), null)
  console.log(
    JSON.stringify({
      passed: ['403 keeps session and shows retry', 'retry recovers list', '401 opens login'],
      errors,
    }),
  )
  assert.deepEqual(errors, [])
  await b.close()
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
