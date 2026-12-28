// Profile a real keyboard walk. Browser device emulation does not represent phone GPU speed.
const { launchBrowser, STUDENT_WEB } = require('./system-support.cjs')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const output =
  process.env.CAMPUS_TEST_OUTPUT || path.join(require('node:os').tmpdir(), 'campus-browser-checks')

async function profile(browser, mobile, ultra = false) {
  const viewport = mobile ? { width: 393, height: 852 } : { width: 1440, height: 860 }
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile,
    hasTouch: mobile,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (/GL_INVALID|Shader Error/.test(m.text())) errors.push(m.text())
  })
  const prefix = ultra ? 'ultra' : mobile ? 'mobile' : 'desktop'
  const capture = (label) => page.screenshot({ path: path.join(output, prefix + '-' + label + '.png') })
  // Only instrument this browser context. A new shader linked on the walk
  // can stall a frame even when the average rate is near the refresh rate.
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype
    const link = gl.linkProgram
    window.campusLinks = 0
    gl.linkProgram = function (program) {
      window.campusLinks++
      return link.call(this, program)
    }
  })
  await page.goto(STUDENT_WEB + '/campus-3d')
  await page.locator('[data-state=walking]').waitFor({ timeout: 60000 })
  await page.locator('.name small').filter({ hasText: '西南大门' }).waitFor()
  const first = await page.evaluate(() => Math.round(performance.now()))
  if (ultra) {
    await page.keyboard.press('Escape')
    const option = page.getByRole('button', { name: '极致', exact: true })
    await option.click()
    assert.equal(await option.getAttribute('aria-pressed'), 'true')
    await capture('panel')
    await page.getByRole('button', { name: '继续漫游', exact: true }).click()
    await page.waitForTimeout(1200)
  }
  await capture('gate')
  await page.keyboard.down('Shift')
  // Walk past the right end of the central motto stone, inside the line of planters.
  await page.keyboard.down('d')
  // The controller clamps elapsed time after a long frame. Accumulate the
  // same animation intervals so a cold start cannot leave us facing the stone.
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        let last,
          elapsed = 0
        function tick(now) {
          if (last !== undefined) elapsed += Math.min(85, now - last)
          last = now
          if (elapsed >= 805) resolve()
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )
  await page.keyboard.up('d')
  await page.keyboard.down('w')
  await page.evaluate(() => {
    const frames = []
    const links = window.campusLinks
    let last = performance.now(),
      id
    const next = (t) => {
      if (t > last) frames.push(t - last)
      last = t
      id = requestAnimationFrame(next)
    }
    id = requestAnimationFrame(next)
    window.endSample = () => {
      cancelAnimationFrame(id)
      return { frames, shaderLinks: window.campusLinks - links }
    }
  })
  try {
    for (const name of ['校园大道', '三鉴湖'])
      await page.locator('.name small').filter({ hasText: name }).waitFor({ timeout: 90000 })
  } catch (e) {
    await capture('stopped')
    console.error('Active area:', await page.locator('.name small').innerText())
    throw e
  }
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  const { frames, shaderLinks } = await page.evaluate(() => window.endSample())
  const stalls = []
  const duration = frames.reduce((sum, ms) => {
    if (ms > 50) stalls.push({ atMs: Math.round(sum), gapMs: Math.round(ms * 10) / 10 })
    return sum + ms
  }, 0)
  // Percentiles below are measured after leaving the gate screenshot.
  const count = frames.length
  frames.sort((a, b) => a - b)
  const modelBytes = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .filter((r) => r.name.includes('/models/'))
      .reduce((n, r) => n + r.decodedBodySize, 0),
  )
  const profile = {
    viewport,
    first,
    modelBytes,
    seconds: duration / 1000,
    avgFps: (1000 * frames.length) / duration,
    p95Ms: frames[Math.floor(frames.length * 0.95)],
    p99Ms: frames[Math.floor(frames.length * 0.99)],
    over50Ms: frames.filter((ms) => ms > 50).length,
    maxMs: frames.at(-1),
    count,
    shaderLinks,
    stalls,
  }
  console.log(JSON.stringify(profile, null, 2))
  assert.ok(modelBytes > 0 && modelBytes < 5 * 1024 * 1024)
  assert.ok(frames.length > 100)
  await page.keyboard.down('w')
  await page.waitForTimeout(4200)
  await page.keyboard.up('w')
  await page.mouse.move(viewport.width / 2, 375)
  await page.mouse.down()
  await page.mouse.move(viewport.width / 2, 406, { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  await capture('lake')
  if (ultra) {
    profile.drawingBuffer = await page.locator('main canvas').evaluate((c) => [c.width, c.height])
    profile.compressed = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .some((r) => r.name.endsWith('mineral.ktx2') && r.decodedBodySize > 0),
    )
    await page.keyboard.press('Escape')
    for (const width of [393, 320]) {
      await page.setViewportSize({ width, height: 785 })
      await page.waitForTimeout(110)
      assert.ok(
        await page.locator('.options').evaluate((el) => {
          const bounds = el.getBoundingClientRect()
          return el.scrollWidth <= el.clientWidth && bounds.left >= 0 && bounds.right <= innerWidth
        }),
      )
    }
    for (const mode of ['流畅', '高清', '自动画质']) {
      await page.getByRole('button', { name: mode, exact: true }).click()
      await page.waitForTimeout(95)
    }
    await page.getByRole('button', { name: '继续漫游' }).click()
    await page.waitForTimeout(360)
  }
  assert.deepEqual(errors, [])
  await page.close()
  return profile
}
fs.mkdirSync(output, { recursive: true })
launchBrowser()
  .then(async (browser) => {
    try {
      if (process.env.E2E_CAMPUS_ULTRA === '1') {
        const ultra = await profile(browser, false, true)
        fs.writeFileSync(path.join(output, 'ultra.json'), JSON.stringify(ultra, null, 2) + '\n')
        return
      }
      const desktop = await profile(browser, false)
      const mobileEmulation = await profile(browser, true)
      fs.writeFileSync(
        path.join(output, 'profile.json'),
        JSON.stringify({ desktop, mobileEmulation }, null, 2) + '\n',
      )
    } finally {
      await browser.close()
    }
  })
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
