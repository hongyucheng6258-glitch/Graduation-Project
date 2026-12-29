const { randomBytes } = require('node:crypto')
const assert = require('node:assert/strict')
const h = require('./helpers.cjs')

async function run(browser, request) {
  const category = '09-公告'
  const account = h.TEST_ACCOUNTS.buyer
  const login = await h.apiLoginStudent(request, account.studentNo, account.password)
  const buyer = h.apiWithToken(request, login.token)
  const page = await browser.newPage()
  const keyword = '校园阅读' + randomBytes(5).toString('hex')
  let admin, created
  try {
    // Exercise publishing and keyword filtering even when the isolated database has no demo rows.
    if (process.env.E2E_ISOLATED === '1') {
      admin = h.apiWithToken(request, (await h.apiLoginAdmin(request)).token)
      const draft = await admin.post('/admin/notice', {
        title: h.PREFIX + keyword, content: '本周 **图书馆** 延长开放时间。'
      })
      h.assertApi(draft)
      created = draft.data.id
      h.assertApi(await admin.put('/admin/notice/' + created + '/publish'))
    }
    const result = await buyer.get('/notice/list', {
      pageNum: 1, pageSize: 10, ...(created ? { keyword } : {})
    })
    h.assertApi(result)
    const notices = result.data.list
    if (created) assert.deepEqual(notices.map(row => row.id), [created])
    h.record(category, '公告列表加载', 'PASS', '共 ' + notices.length + ' 条')
    if (!notices.length) {
      h.record(category, '公告详情', 'BLOCK', '无公告数据')
      return
    }
    const first = notices[0]
    const detail = await buyer.get('/notice/' + first.id)
    h.assertApi(detail)
    assert.equal(detail.data.title, first.title)
    if (created) assert.match(detail.data.content, /图书馆/)
    h.record(category, '公告详情含内容', 'PASS')
    await h.injectStudentAuth(page, login.token, login.userInfo)
    await page.goto(h.STUDENT_WEB + '/notice' + (created ? '?q=' + encodeURIComponent(keyword) : ''))
    const link = page.locator('a[href="/notice/detail/' + first.id + '"]')
    await link.waitFor()
    const shot = await h.screenshot(page, '09-notice', 'notice-list')
    await link.click()
    await page.getByRole('heading', { name: first.title, exact: true }).waitFor()
    if (created) await page.locator('.notice-detail strong').filter({ hasText: '图书馆' }).first().waitFor()
    h.record(category, '列表跳转与正文渲染', 'PASS', '', shot)
  } finally {
    await page.close()
    if (created) h.assertApi(await admin.delete('/admin/notice/' + created))
  }
}
module.exports = { run }
