const path = require('node:path')
const outputDir =
  process.env.CAMPUS_TEST_OUTPUT || path.join(require('node:os').tmpdir(), 'campus-browser-checks')
require('node:fs').mkdirSync(outputDir, { recursive: true })
const { launchBrowser, STUDENT_WEB } = require('./system-support.cjs')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await launchBrowser()
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const errors = [],
    writes = []
  let signed = false
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    localStorage.setItem('token', 'browser-test-only')
    localStorage.setItem('userInfo', JSON.stringify({ id: 9, nickname: '测试同学' }))
  })
  const act = {
    id: 42,
    title: '校园摄影活动',
    category: '文艺娱乐',
    description: '报名流程验证',
    startTime: '2027-10-01T10:00:00',
    location: '图书馆',
    userId: 2,
    publisherNickname: '同学',
    canSignup: true,
    memberCount: 0,
    maxMembers: 20,
    images: [
      'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="300"%3E%3Crect width="800" height="300" fill="%232864ea"/%3E%3C/svg%3E',
    ],
  }
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url()),
      p = url.pathname,
      m = route.request().method()
    if (!p.startsWith('/api/')) return route.continue()
    let data = {}
    if (m !== 'GET') writes.push({ p, m, data: route.request().postDataJSON() })
    if (p === '/api/activity/list') data = { list: [act], total: 24 }
    else if (p === '/api/activity/42') data = { ...act, mySignupStatus: signed ? 0 : null }
    else if (p === '/api/activity/42/signup') {
      signed = true
      data = null
    } else if (p === '/api/chat/conversations') data = m === 'POST' ? { id: 8 } : []
    else if (p === '/api/chat/conversations/8') data = { id: 8, peerUserId: 2, peerNickname: '发布者' }
    else if (p.endsWith('/messages')) data = []
    else if (p === '/api/chat/ws-ticket') data = { ticket: 'test' }
    else if (p.includes('favorite')) data = false
    else if (p.endsWith('/list')) data = { list: [], total: 0 }
    await route.fulfill({ json: { code: 200, data } })
  })
  await page.goto(STUDENT_WEB + '/activity?q=摄影')
  await page.locator('.activity-page').waitFor()
  const searchSent = page.waitForRequest(
    (r) =>
      new URL(r.url()).pathname === '/api/activity/list' &&
      new URL(r.url()).searchParams.get('keyword') === '摄影',
  )
  await page.getByPlaceholder('搜索活动…').fill('摄影')
  await page.getByPlaceholder('搜索活动…').press('Enter')
  await searchSent
  await page.locator('.event-card').first().click()
  await page.getByRole('button', { name: '立即报名' }).click()
  await page.getByPlaceholder('报名说明/组队信息（如：计科2201张三，求组队）').fill('计科班，参加摄影活动')
  await page.getByRole('button', { name: '确认报名', exact: true }).click()
  await page.getByText('报名待审批', { exact: true }).waitFor()
  assert.equal(writes.filter((x) => x.p === '/api/activity/42/signup').length, 1)
  await page.goBack()
  await page.locator('.activity-page').waitFor()
  assert.equal(await page.getByPlaceholder('搜索活动…').inputValue(), '摄影')
  await page.locator('.event-card').first().click()
  await page.getByRole('button', { name: '联系发布者' }).click()
  await page.waitForURL('**/chat/8*')
  await page.goBack()
  await page.locator('.event-page').waitFor()
  await page.getByRole('button', { name: '举报此内容' }).click()
  await page.locator('.el-dialog:visible').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.el-dialog:visible').waitFor({ state: 'hidden' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: path.join(outputDir, 'system-activity-mobile.png') })
  assert.equal(await page.evaluate(() => document.body.scrollWidth > innerWidth + 1), false)
  console.log('PASS signup once, search, chat, report dialog, mobile')
  assert.deepEqual(errors, [])
  await browser.close()
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
