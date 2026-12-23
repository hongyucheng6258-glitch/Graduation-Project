// Requires an isolated backend with default moderation rules, CAPTCHA and RAG disabled.
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const h = require('./helpers.cjs')

async function data(promise) {
  const body = await promise
  h.assertApi(body)
  return body.data
}

async function run() {
  assert.equal(process.env.E2E_ISOLATED, '1')
  const browser = await h.launchBrowser()
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(15000)
    const request = page.request
    const id = 'PIC' + Date.now().toString(36)
    const password = h.TEST_ACCOUNTS.seller.password
    h.assertApi(await h.apiRegisterStudent(request, id, password, '图文测试'))
    const student = await h.apiLoginStudent(request, id, password)
    const api = h.apiWithToken(request, student.token)
    const adminLogin = await h.apiLoginAdmin(request)
    const admin = h.apiWithToken(request, adminLogin.token)
    await page.route('https://fonts.googleapis.com/**', route => route.abort())
    await h.injectStudentAuth(page, student.token, student.userInfo)
    await page.goto(h.STUDENT_WEB + '/idle/publish')
    await page.getByPlaceholder(/九成新《数据结构》/).fill('校外学习教材')
    const picture = h.testAssetPath('02-机械键盘.png')
    const upload = page.waitForResponse(r => r.url().includes('/api/upload/image'))
    await page.locator('.upload-img input[type=file]').setInputFiles(picture)
    const image = await data((await upload).json())
    assert.equal(image.url, '/api/media/picture/' + image.resourceId + '/0')
    await page.locator('.preview-img img').waitFor()
    const submit = page.waitForResponse(r => r.url().endsWith('/api/idle') && r.request().method() === 'POST')
    await page.getByRole('button', { name: '提交审核' }).click()
    const response = await submit
    assert.ok(response.request().postData().length < 1000)
    const item = await data(response.json())
    assert.equal(item.auditStatus, 0)
    const publicImage = () => request.get(h.BACKEND + image.url)
    h.assertApi(await (await publicImage()).json(), 404)
    assert.ok((await data(admin.get('/admin/audit/picture/' + image.resourceId))).startsWith('data:image/png;'))
    const review = await browser.newPage()
    await review.addInitScript(token => localStorage.setItem('admin_token', token), adminLogin.token)
    await review.goto(h.ADMIN_WEB + '/admin/audit/idle?record=' + item.id)
    await review.waitForFunction(() => document.querySelector('.review-cover img')?.naturalWidth > 0, null, { timeout: 10000 })
    await review.close()
    await data(admin.put('/admin/audit/idle/' + item.id + '/pass?pendingOnly=true'))
    assert.ok((await (await publicImage()).body()).equals(fs.readFileSync(picture)))
    await data(api.put('/idle/' + item.id, { title: '学习教材', images: [image.url] }))
    assert.ok((await (await publicImage()).body()).equals(fs.readFileSync(picture)))
    await data(api.put('/idle/' + item.id, { title: '学习教材', images: [] }))
    h.assertApi(await (await publicImage()).json(), 404)
    console.log('发布图片、审核、编辑和移图通过')

    for (const [kind, fields] of [
      ['post', { content: '校园随拍' }], ['activity', { title: '读书分享会', maxMembers: 10 }],
      ['lostfound', { type: 0, title: '寻找书包' }]
    ]) {
      const upload = await request.post(h.BACKEND + '/api/upload/image?reference=true', {
        headers: { Authorization: 'Bearer ' + student.token },
        multipart: { file: { name: 'demo.png', mimeType: 'image/png', buffer: fs.readFileSync(picture) } }
      })
      const ref = await data(upload.json())
      const saved = await data(api.post('/' + kind, { ...fields, images: [ref.url] }))
      assert.equal(saved.auditStatus, 1)
      assert.ok((await (await request.get(h.BACKEND + ref.url)).body()).equals(fs.readFileSync(picture)))
      const alias = kind === 'post' ? '/api/post/' + saved.id + '/images/0' : '/api/media/' + kind + '/' + saved.id + '/0'
      assert.ok((await (await request.get(h.BACKEND + alias)).body()).equals(fs.readFileSync(picture)))
      h.assertApi(await api.post('/' + kind, { ...fields, images: [ref.url] }), 400)
    }
    console.log('动态、活动和失物图片引用、新旧读取地址与重复绑定检查通过')

    const file = path.resolve(__dirname, '../../../docker/demo/campus/library-guide.pdf')
    await page.goto(h.STUDENT_WEB + '/ai/chat')
    const pdfTab = page.getByText('PDF问答', { exact: true }).first()
    await pdfTab.click()
    const input = page.locator('.pdf-bar input[type=file]')
    const uploadPdf = page.waitForResponse(r => r.url().includes('/api/pdf/upload'))
    await input.setInputFiles(file)
    const doc = await data((await uploadPdf).json())
    assert.equal(doc.state, 'QUEUED')
    await page.locator('.pdf-info').filter({ hasText: '已解析' }).waitFor()
    await page.getByText('AI答疑', { exact: true }).first().click()
    await pdfTab.click()
    await page.locator('.pdf-info').filter({ hasText: '已解析' }).waitFor()
    assert.ok((await data(api.get('/pdf/' + doc.docId))).pageCount > 0)
    await input.setInputFiles({ name: 'invalid.pdf', mimeType: 'application/pdf', buffer: Buffer.from('invalid') })
    const retry = page.getByRole('button', { name: '重试解析' })
    await retry.waitFor()
    const retried = page.waitForResponse(r => /\/api\/pdf\/\d+\/retry$/.test(r.url()))
    await retry.click()
    const job = await data((await retried).json())
    assert.equal(job.state, 'QUEUED')
    await retry.waitFor()
    assert.equal((await data(api.get('/pdf/' + job.docId))).attempts, 2)
    console.log('PDF 后台解析、切换会话恢复、失败重试通过')
  } finally {
    await browser.close()
  }
}

run().catch(error => { console.error(error); process.exitCode = 1 })
