// Requires an isolated test DB, default moderation rules and the E2E account settings.
const assert = require('node:assert/strict')
const h = require('./helpers.cjs')

async function data(promise) {
  const result = await promise
  h.assertApi(result)
  return result.data
}

async function run() {
  assert.equal(process.env.E2E_ISOLATED, '1', '请使用隔离测试环境')
  const browser = await h.launchBrowser()
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(10000)
    const request = page.request
    const id = 'HOME' + Date.now().toString(36)
    const password = h.TEST_ACCOUNTS.seller.password
    h.assertApi(await h.apiRegisterStudent(request, id, password, '首页回归'))
    const student = await h.apiLoginStudent(request, id, password)
    const api = h.apiWithToken(request, student.token)
    const admin = h.apiWithToken(request, (await h.apiLoginAdmin(request)).token)
    const original = await data(admin.get('/admin/stats/overview'))
    const partner = await data(api.post('/partner', { subject: '英语阅读', intro: '校外学习' }))
    assert.equal(partner.auditStatus, 0)
    const pending = await data(admin.get('/admin/stats/overview'))
    assert.equal(pending.pendingAudits, original.pendingAudits + 1)
    const queues = await data(admin.get('/admin/stats/pending-counts'))
    await data(admin.put('/admin/audit/partner/' + partner.id + '/pass?pendingOnly=true'))
    const after = await data(admin.get('/admin/stats/pending-counts'))
    assert.equal(after.partner, queues.partner - 1)
    assert.equal((await data(admin.get('/admin/stats/overview'))).pendingAudits, original.pendingAudits)
    console.log('审核与待办即时刷新通过')

    await data(api.post('/wrong-question', { question: '三角形内角和是多少？' }))
    const stats = await data(api.get('/wrong-question/stats'))
    assert.equal(stats.todayPending, 1)
    assert.equal(stats.reviewing, 0)
    const title = '校园阅读交流' + id
    const activity = await data(api.post('/activity', { title, maxMembers: 5 }))
    await data(api.post('/favorite/activity/' + activity.id))
    const report = await data(api.post('/report', {
      targetType: 'activity', targetId: activity.id, reasonType: '其他', reason: '回归测试'
    }))
    const reports = await data(admin.get('/admin/report/list', { record: report.id }))
    assert.equal(reports.list[0].reporterName, '首页回归')
    assert.equal(reports.list[0].targetTitle, title)
    assert.equal((await data(admin.get('/admin/stats/pending-counts'))).report, after.report + 1)

    const calls = []
    const covers = []
    page.on('request', req => {
      const path = new URL(req.url()).pathname
      if (path.startsWith('/api/media/')) covers.push(req.response().then(res => res?.finished()))
      if (/^\/api\/(home\/aggregate|wrong-question\/stats|activity\/list|favorite\/)/.test(path)) calls.push(path)
    })
    await page.route('https://fonts.googleapis.com/**', route => route.abort())
    await h.injectStudentAuth(page, student.token, student.userInfo)
    const aggregate = page.waitForResponse(res => new URL(res.url()).pathname === '/api/home/aggregate')
    await page.goto(h.STUDENT_WEB + '/')
    const response = await aggregate
    assert.equal(new URL(response.url()).searchParams.get('compact'), 'true')
    const cards = await data(response.json())
    assert.ok(Array.isArray(cards.idleItems) && Array.isArray(cards.lostFounds))
    assert.ok(cards.idleItems.length <= 3 && cards.lostFounds.length <= 2)
    assert.ok(!JSON.stringify(cards).includes('data:image/'), '首页卡片不得内嵌原图')
    await page.getByText('1 道错题待复习').waitFor()
    const save = page.getByRole('button', { name: '收藏 ' + title })
    await save.waitFor()
    assert.equal(await save.getAttribute('aria-pressed'), 'true')
    // Let the browser finish any lazy cover downloads before navigating away.
    await Promise.all(covers)
    assert.deepEqual(calls.sort(), ['/api/activity/list', '/api/home/aggregate', '/api/wrong-question/stats'])
    console.log('首页三个业务请求、待复习数与收藏状态通过')

    const uid = student.userInfo.id
    await page.route('**/api/user/profile/' + uid, route => route.abort(), { times: 1 })
    await page.goto(h.STUDENT_WEB + '/user/' + uid)
    const retry = page.getByRole('button', { name: '重试' })
    await retry.waitFor()
    const tab = page.waitForResponse(res => res.url().endsWith('/api/user/' + uid + '/idles'))
    await retry.click()
    h.assertApi(await (await tab).json())
    await page.locator('.home-banner').waitFor()
    assert.equal(await page.locator('.detail-state').count(), 0)
    console.log('个人主页失败后重试与默认列表恢复通过')
  } finally {
    await browser.close()
  }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
