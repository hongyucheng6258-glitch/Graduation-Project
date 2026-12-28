// Use a disposable Compose stack. These tests create actual records and regular
// admin sessions, and verify the results again through the student application.
const assert = require('node:assert/strict')
const { randomBytes } = require('node:crypto')
const { readFile } = require('node:fs/promises')
const h = require('./helpers.cjs')

const marker = Date.now().toString(36)
const studentNo = 'QA' + marker
const name = '测试学生' + marker
const button = (scope, text) => scope.getByRole('button', { name: text, exact: true })
const rowFor = (page, text) => page.locator('.el-table__row').filter({ hasText: text })
const modal = page => page.locator('.el-message-box:visible')
const confirm = page => modal(page).locator('.el-button--primary').click()
const visit = (page, path) => page.goto(h.ADMIN_WEB + '/admin/' + path)

async function data(promise) {
  const response = await promise
  h.assertApi(response)
  return response.data
}

async function submit(page, method, route, action) {
  const [response] = await Promise.all([
    page.waitForResponse(r => r.request().method() === method &&
      route.test(new URL(r.url()).pathname)),
    action()
  ])
  return data(response.json())
}

async function notices(page, student) {
  const title = '校内通知' + marker
  await visit(page, 'notice')
  await button(page, '新建公告').click()
  await page.getByLabel('标题', { exact: true }).fill(title)
  await page.locator('.md-editor textarea').fill('## 自习区\n\n周末延长开放时间。')
  await page.locator('.md-preview h2').getByText('自习区').waitFor()
  const draft = await submit(page, 'POST', /\/admin\/notice$/, () => button(page, '保存草稿').click())
  assert.ok(draft.id)
  const row = rowFor(page, title)
  await row.getByText('草稿', { exact: true }).waitFor()
  await button(row, '编辑').click()
  await page.locator('.md-preview h2').getByText('自习区').waitFor()
  await page.locator('.md-editor textarea').fill('请携带校园卡进入自习区。')
  await submit(page, 'PUT', /\/notice\/\d+\/publish$/, () => button(page, '保存并发布').click())
  await row.getByText('已发布', { exact: true }).waitFor()
  const notice = await data(student.get('/notice/' + draft.id))
  assert.equal(notice.title, title)
  assert.match(notice.content, /校园卡/)
  await button(row, '下线').click()
  await row.getByText('已下线').waitFor()
  await button(row, '删除').click()
  await submit(page, 'DELETE', /\/notice\/\d+$/, () => confirm(page))
  await row.waitFor({ state: 'detached' })
  console.log('PASS 公告草稿、编辑、发布、学生端读取、下线与删除')
}

async function moderation(page, student) {
  const title = '校外读书会' + marker
  const activity = await data(student.post('/activity', { title, maxMembers: 8 }))
  assert.equal(activity.auditStatus, 0)
  await visit(page, 'dashboard')
  await page.locator('.jobs .wt-tabs button').filter({ hasText: 'AI 复核' }).click()
  await page.locator('.jobs .job').filter({ hasText: title }).click()
  const panel = page.locator('.el-drawer:visible')
  await panel.getByRole('heading', { name: title }).waitFor()
  await submit(page, 'PUT', /\/activity\/\d+\/pass$/, () => button(panel, '通过').click())
  assert.equal((await data(student.get('/activity/' + activity.id))).auditStatus, 1)

  await visit(page, 'content?type=activity')
  await page.getByLabel('内容关键词').fill(title)
  await button(page, '查询').click()
  const row = rowFor(page, title)
  await button(row, '签到报表').click()
  for (const kind of ['报名', '签到']) {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 45000 }),
      button(page, '导出' + kind + '名单').click()
    ])
    assert.ok(download.suggestedFilename().endsWith(kind + '名单.xlsx'))
    assert.equal((await readFile(await download.path())).subarray(0, 2).toString(), 'PK')
  }
  await page.keyboard.press('Escape')
  await button(row, '下架').click()
  await button(row, '恢复上架').click()
  await button(row, '下架').waitFor()
  console.log('PASS 风险待办、审核通过、上下架、报名与签到报表导出')

  const report = await data(student.post('/report', {
    targetType: 'activity', targetId: activity.id, reasonType: 'other', reason: '核实时间' + marker
  }))
  await visit(page, 'report?view=pending')
  await button(rowFor(page, title), '处置').click()
  await panel.getByText('举报不成立').click()
  await panel.getByPlaceholder('必填，将通知举报人').fill('已核实活动说明')
  await submit(page, 'PUT', /\/report\/\d+\/handle$/, () => button(panel, '确认处置').click())
  await button(page, '已处理').click()
  await rowFor(page, title).getByText('已核实活动说明').waitFor()
  const mine = await data(student.get('/report/my', { pageNum: 1, pageSize: 10 }))
  assert.equal(mine.list.find(r => r.id === report.id).status, 1)
  console.log('PASS 举报提交、处置和学生端状态同步')
}

async function accounts(page) {
  await visit(page, 'user')
  await page.getByLabel('学号或昵称').fill(studentNo)
  await button(page.locator('main'), '搜索').click()
  const row = rowFor(page, studentNo)
  await button(row, '禁用').click()
  await confirm(page)
  await button(row, '启用').click()
  await confirm(page)
  await button(row, '禁用').waitFor()
  await row.getByRole('link', { name }).click()
  await button(page, '重置密码').waitFor()
  await page.getByRole('link', { name: '查看全部用户' }).click()
  await row.waitFor()

  const apply = await page.request.post(h.BACKEND + '/api/auth/recovery/apply', { data: {
    studentNo, name, contact: 'test@example.invalid', explanation: '测试找回流程',
    captchaId: 'e2e-test', captchaCode: 'e2e'
  } })
  const application = await data(apply.json())
  await visit(page, 'password-recovery')
  const recovery = rowFor(page, studentNo)
  await button(recovery, '审核').click()
  await button(page.locator('.el-drawer'), '驳回').click()
  await modal(page).locator('input').fill('请补充证明')
  await submit(page, 'PUT', /\/password-recovery\/\d+$/, () => confirm(page))
  await recovery.getByText('已驳回').waitFor()
  const result = await page.request.post(h.BACKEND + '/api/auth/recovery/status', { data: application })
  assert.equal((await data(result.json())).status, 'REJECTED')
  console.log('PASS 用户搜索、启停账号、详情返回及找回申请审核')
}

async function settings(page) {
  await visit(page, 'system')
  await page.getByRole('button', { name: /新建管理员/ }).click()
  const form = page.locator('.account-edit-dialog')
  const username = 'audit' + marker
  const password = randomBytes(9).toString('hex') + 'Q8'
  await form.getByLabel('用户名').fill(username)
  await form.locator('input[type=password]').fill(password)
  await form.getByLabel('昵称').fill('值班审核员')
  await submit(page, 'POST', /\/system\/admin$/, () => button(form, '保存').click())
  const row = rowFor(page, username)
  await button(row, '编辑').click()
  await form.getByLabel('昵称').fill('实习审核员')
  await submit(page, 'PUT', /\/system\/admin\/\d+$/, () => button(form, '保存').click())
  await row.getByText(/实习审核员/).waitFor()

  // A nickname-only edit must leave the new reviewer's original password usable.
  const reviewer = await page.context().browser().newPage()
  try {
    await h.adminLoginPage(reviewer, '/audit/activity', { username, password })
    const profile = reviewer.getByRole('button', { name: username + '的账户菜单' })
    await profile.getByText('实习审核员').waitFor()
    await profile.getByText('审核员', { exact: true }).waitFor()
    assert.equal(await reviewer.getByRole('link', { name: '管理员账号' }).count(), 0)
  } finally {
    await reviewer.close()
  }

  await visit(page, 'system/operation-log')
  await page.getByLabel('操作账号').fill(h.ADMIN.username)
  await button(page, '查询').click()
  await rowFor(page, h.ADMIN.username).first().waitFor()
  await button(page, '重置').click()
  await visit(page, 'system/config')
  await button(page, '站点信息').click()
  const site = page.locator('.el-form-item').filter({ hasText: 'site_name' }).locator('input')
  const original = await site.inputValue()
  const save = () => submit(page, 'PUT', /\/system\/config$/, () => button(page, '保存全部配置').click())
  try {
    await site.fill('测试站点' + marker)
    await save()
    await page.reload()
    assert.equal(await site.inputValue(), '测试站点' + marker)
  } finally {
    await site.fill(original)
    await save()
  }
  console.log('PASS 管理员新建和编辑、审核员原密码登录、操作日志查询、配置保存和恢复')
}

async function faq(page) {
  await visit(page, 'ai/config')
  await button(page, '提示词模板').click()
  await page.locator('.prompt-panel .el-table__row').first().waitFor()
  const agent = button(page, '智能体与知识库')
  await agent.click()
  await page.getByRole('tab', { name: 'FAQ 管理' }).click()
  await button(page, '新增 FAQ').click()
  const dialog = page.locator('.el-dialog:visible')
  const question = '自习室预约方式' + marker
  await dialog.getByPlaceholder(/图书馆的开放时间/).fill(question)
  await dialog.getByPlaceholder(/命中后直接返回/).fill('请在自习室前台登记。')
  await submit(page, 'POST', /\/agent\/faqs$/, () => button(dialog, '保存').click())
  const keyword = page.getByPlaceholder('搜索问题、答案或分类')
  await keyword.fill(question)
  await keyword.press('Enter')
  const row = rowFor(page, question)
  await button(row, '编辑').click()
  await dialog.getByPlaceholder(/命中后直接返回/).fill('请携带校园卡在自习室前台登记。')
  await submit(page, 'PUT', /\/faqs\/\d+$/, () => button(dialog, '保存').click())
  for (const action of ['停用', '启用']) {
    await submit(page, 'PATCH', /\/faqs\/\d+\/status$/, () => button(row, action).click())
  }
  await button(row, '停用').waitFor()
  await button(row, '删除').click()
  await submit(page, 'DELETE', /\/faqs\/\d+$/, () => confirm(page))
  await row.waitFor({ state: 'detached' })
  console.log('PASS 提示词列表和 FAQ 新建、检索、编辑、启停与删除')
}

async function run() {
  assert.equal(process.env.E2E_ISOLATED, '1', '请使用独立测试环境')
  const browser = await h.launchBrowser()
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
    page.setDefaultTimeout(20000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    const password = h.TEST_ACCOUNTS.seller.password
    await data(h.apiRegisterStudent(page.request, studentNo, password, name))
    const student = await h.apiLoginStudent(page.request, studentNo, password)
    const api = h.apiWithToken(page.request, student.token)
    await h.adminLoginPage(page)
    await button(page, '30 天').click()
    await button(page, '失物').click()
    await page.getByRole('heading', { name: '失物状态' }).waitFor()
    await page.getByRole('img', { name: /近 30 天/ }).waitFor()

    const failed = []
    for (const scenario of [notices, moderation, accounts, settings, faq]) {
      try {
        await scenario(page, api)
      } catch (error) {
        failed.push(scenario.name)
        console.error(scenario.name, error.message, await page.locator('.el-message').allTextContents())
      }
    }
    await visit(page, 'dashboard')
    await page.getByRole('button', { name: /的账户菜单/ }).click()
    await page.getByText('退出登录', { exact: true }).click()
    await page.waitForURL(h.ADMIN_WEB + '/admin/login')
    assert.deepEqual(errors, [])
    assert.deepEqual(failed, [])
    console.log('PASS 登录、工作台图表及退出登录')
  } finally {
    await browser.close()
  }
}

run().catch(e => { console.error(e.message); process.exitCode = 1 })
