const { launchBrowser, STUDENT_WEB } = require('./system-support.cjs')
const assert = require('node:assert/strict')
;(async () => {
  const b = await launchBrowser()
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } })
  const errors = [],
    requests = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log('ERROR', e.stack)
  })
  await p.addInitScript(() => {
    localStorage.setItem('token', 'test-only')
    localStorage.setItem('userInfo', JSON.stringify({ id: 9, nickname: '测试同学' }))
  })
  await p.route('**/cdn.jsdelivr.net/**', (r) => r.abort())
  await p.route('**/api/**', async (r) => {
    const u = new URL(r.request().url()),
      path = u.pathname
    if (!path.startsWith('/api/')) return r.continue()
    requests.push(path + u.search)
    let data = {}
    if (path.endsWith('/list')) data = { list: [], total: 0 }
    else if (
      path.endsWith('/sessions') ||
      path.endsWith('/subjects') ||
      path.endsWith('/today') ||
      path.endsWith('/conversations')
    )
      data = []
    else if (path.endsWith('/weak-points')) data = { knowledgePoints: [], errorReasons: [] }
    else if (path.endsWith('/ws-ticket')) data = { ticket: 'test' }
    else if (path.endsWith('/unread-count')) data = { count: 0 }
    await r.fulfill({ json: { code: 200, data } })
  })
  const completed = []
  for (const [name, route, selector] of [
    ['闲置互换', 'idle', '.idle-list'],
    ['学习搭子', 'partner', '.partner-list'],
    ['失物招领', 'lostfound', '.lf-list'],
    ['互助问答', 'qa', '.qa-list'],
    ['动态广场', 'social', '.square'],
    ['校园公告', 'notice', '.notice-list'],
    ['消息中心', 'message', '.message-center'],
    ['AI 答疑', 'ai/chat', '.student-assistant'],
    ['代码纠错', 'ai/code', '.codefix'],
    ['错题本', 'ai/wrong', '.wrongbook'],
  ]) {
    await p.goto(STUDENT_WEB + '/' + route)
    await p.locator(selector).first().waitFor()
    assert.equal(new URL(p.url()).pathname, '/' + route)
    if (name === '消息中心') {
      await p.getByRole('button', { name: '系统通知', exact: true }).click()
      await p.waitForTimeout(150)
      assert(requests.some((x) => x.includes('/message/list?type=system')))
    }
    if (name === '互助问答') {
      await p.locator('.qa-list .chip').filter({ hasText: '课程' }).click()
      await p.waitForTimeout(150)
      assert(requests.some((x) => decodeURIComponent(x).includes('category=课程')))
    }
    console.log('SERVICE', name)
    completed.push(name)
  }
  console.log(JSON.stringify({ completed, errors }))
  assert.deepEqual(errors, [])
  await b.close()
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
