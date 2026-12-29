const path = require('node:path')
const assert = require('node:assert/strict')
const { launchBrowser, ADMIN_WEB } = require('./system-support.cjs')
const outputDir = process.env.CAMPUS_TEST_OUTPUT || path.join(require('node:os').tmpdir(), 'campus-browser-checks')
require('node:fs').mkdirSync(outputDir, { recursive: true })

async function run() {
  const browser = await launchBrowser({ softwareWebGL: false })
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    let fail = true
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(() => {
      localStorage.setItem('admin_token', 'test-only')
      localStorage.setItem('admin_info', JSON.stringify({ id: 1, role: 'super', nickname: '测试管理员' }))
    })
    const responses = {
      overview: { totalUsers: 20, todayActiveUsers: 4, todayAiCalls: 8, pendingAudits: 0 },
      trend: { dates: ['09-19'], dailyActiveUsers: [4] },
      module: [{ name: '活动', value: 6 }],
      pie: { lostStatus: [{ name: '已找回', value: 2 }] },
      pending: { list: [], total: 0 },
      outcomes: { list: [], total: 0 }
    }
    await page.route('**/api/**', route => {
      const pathname = new URL(route.request().url()).pathname
      if (!pathname.startsWith('/api/')) return route.continue()
      if (fail) return route.fulfill({ status: 500, json: { code: 500, message: '测试加载失败' } })
      return route.fulfill({ json: { code: 200, data: responses[pathname.split('/').pop()] || {} } })
    })
    await page.goto(ADMIN_WEB + '/admin/dashboard')
    await page.getByText('读取失败，请重试。').waitFor()
    assert.equal(await page.getByText('暂无待审核内容', { exact: true }).count(), 0)
    await page.screenshot({ path: path.join(outputDir, 'system-admin-error.png') })
    fail = false
    await page.getByRole('button', { name: '重新加载', exact: true }).click()
    await page.getByText('暂无待审核内容', { exact: true }).waitFor()
    await page.getByText('服务成效暂时不可用', { exact: false }).waitFor()
    responses.outcomes = [{ code: 'attendance', completed: 3, total: 4 }]
    await page.getByRole('button', { name: '刷新数据', exact: true }).click()
    await page.getByText('概览数据已更新').waitFor()
    await page.locator('.outcomes').getByText('75.0%').waitFor()
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: path.join(outputDir, 'system-admin-mobile.png') })
    assert.deepEqual(errors, [])
    console.log('PASS 管理概览加载失败、异常数据隔离、刷新恢复和手机图表')
  } finally {
    await browser.close()
  }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
