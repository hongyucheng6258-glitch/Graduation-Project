// Run against a running student app. All requests and sockets stay in the browser fixtures.
const assert = require('node:assert/strict')
const { launchBrowser, STUDENT_WEB } = require('./system-support.cjs')

const student = { id: 101, nickname: '叶子同学' }
const first = {
  id: 47, title: '校园草坪音乐开放麦', startTime: '2026-12-30 15:30:00', location: '中心草坪',
  userId: 71, publisherNickname: '柚子', memberCount: 36, canSignup: true, favorited: true
}
const second = { ...first, id: 48, title: '校羽毛球社年末交流场', location: '体艺馆', favorited: false }

async function fixtures(page, requests) {
  let failFilter = true
  await page.routeWebSocket('**/*', () => {})
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url())
    if (!url.pathname.startsWith('/api/')) return route.continue()
    const path = url.pathname.slice(4)
    const reply = data => route.fulfill({ json: { code: 200, data } })
    const list = rows => reply({ list: rows, total: rows.length })
    switch (path) {
      case '/activity/list':
        if (!url.searchParams.get('category')) return list([first, second])
        if (failFilter) {
          failFilter = false
          return route.fulfill({ json: { code: 500, message: '暂时无法加载' } })
        }
        return list([second])
      case '/agenda/week':
        return reply({
          from: '2026-12-29', through: '2027-01-04',
          tasks: [], suggestions: [], reviewCount: 3,
          entries: [{ ...first, activityId: first.id, signupStatus: 1, endTime: '2026-12-30 17:00:00' }]
        })
      case '/home/aggregate':
        return reply({ idleItems: [], lostFounds: [] })
      case '/post/list':
        return list([{ id: 33, userId: 71, nickname: '柚子', content: '图书馆一楼的座位有阳光。', likeCount: 3 }])
      case '/favorite/activity/47':
      case '/post/33/like':
        requests.push(route.request().method() + ' ' + path)
        return reply(true)
      case '/user/info':
        return reply(student)
      case '/post/friends':
        requests.push(route.request().method() + ' ' + path)
        return list([{ id: 38, userId: 71, nickname: '柚子', content: '好友分享的读书笔记。', likeCount: 1 }])
      case '/wrong-question/stats':
        return reply({ todayPending: 3 })
      case '/chat/conversations':
        return reply([])
      case '/chat/unread-count':
      case '/message/unread-count':
        return reply({ count: 0 })
      case '/chat/ws-ticket':
        return reply({ ticket: 'test-only' })
      default:
        return list([])
    }
  })
}

async function mobile(page) {
  await page.goto(STUDENT_WEB)
  await page.getByRole('button', { name: '切换导航' }).click()
  await page.getByRole('dialog', { name: '校园导航' }).waitFor()
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === '切换导航')
  await page.getByRole('button', { name: '发布', exact: true }).click()
  await page.getByRole('menuitem', { name: '发布动态' }).click()
  await page.waitForURL(url => url.pathname === '/login')
  assert.equal(new URL(page.url()).searchParams.get('redirect'), '/social?compose=1')

  await page.addInitScript(info => {
    localStorage.setItem('token', 'test-only')
    localStorage.setItem('userInfo', JSON.stringify(info))
  }, student)
  await page.goto(STUDENT_WEB)
  await page.getByRole('button', { name: '日程', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: '我的日程' })
  await sheet.getByRole('link', { name: first.title }).waitFor()
  await sheet.getByText('回到今天').click()
  await sheet.getByText('当天暂无安排').waitFor()
  await sheet.getByRole('button', { name: /12月30日/ }).click()
  await sheet.getByText('已通过').waitFor()
  await sheet.getByText('整周安排').click()
  await page.waitForURL('**/activity/my-signup?tab=schedule')
  await page.getByRole('region', { name: '校园日程' }).getByRole('link', { name: first.title }).waitFor()
  assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true)
}

async function desktop(page, requests) {
  await page.setViewportSize({ width: 1366, height: 840 })
  await page.goto(STUDENT_WEB)
  await page.getByRole('button', { name: '下一场活动' }).click()
  const poster = page.getByRole('link', { name: second.title + '，立即报名' })
  assert.equal(await poster.getAttribute('href'), '/activity/detail/48')
  const favorite = page.getByRole('button', { name: '收藏 ' + first.title, pressed: true })
  await favorite.click()
  await page.getByRole('button', { name: '收藏 ' + first.title, pressed: false }).waitFor()
  await page.getByRole('button', { name: '点赞', exact: true }).click()
  await page.getByRole('button', { name: '取消点赞' }).waitFor()
  assert.deepEqual(requests, ['DELETE /favorite/activity/47', 'POST /post/33/like'])
  await page.getByRole('button', { name: '好友', exact: true }).click()
  await page.getByText('好友分享的读书笔记。').waitFor()
  assert.equal(requests.at(-1), 'GET /post/friends')
  assert.equal(await page.getByText('图书馆一楼的座位有阳光。').count(), 0)
  await page.getByRole('button', { name: '筛选内容' }).click()
  await page.getByRole('menuitem', { name: '校园活动' }).click()
  await page.getByRole('button', { name: '体育运动' }).click()
  const retry = page.getByText('活动加载失败，重试')
  await retry.waitFor()
  const feed = page.getByRole('region', { name: '校园新鲜事' })
  assert.equal(await feed.getByRole('article').count(), 0)
  await retry.click()
  await feed.getByRole('heading', { name: second.title }).waitFor()
  assert.equal(await feed.getByRole('article').count(), 1)
}

async function run() {
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce' })
    const errors = []
    const requests = []
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(10000)
    await fixtures(page, requests)
    await mobile(page)
    await desktop(page, requests)
    assert.deepEqual(errors, [])
    console.log('PASS 学生端导航、登录回跳、日程票夹、海报、收藏、点赞及分类重试')
  } finally {
    await browser.close()
  }
}

run().catch(error => {
  console.error(error)
  process.exitCode = 1
})
