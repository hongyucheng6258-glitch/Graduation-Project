// Walk, search and capture through the public controls, without a test camera.
const { launchBrowser, STUDENT_WEB } = require('./system-support.cjs')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const output =
  process.env.CAMPUS_TEST_OUTPUT || path.join(require('node:os').tmpdir(), 'campus-browser-checks')
fs.mkdirSync(output, { recursive: true })

async function verify(browser, mobile) {
  const viewport = mobile ? { width: 393, height: 852 } : { width: 1440, height: 860 }
  const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile, acceptDownloads: true })
  const prefix = mobile ? 'touch-' : 'walk-'
  const file = (name) => path.join(output, prefix + name)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (/GL_INVALID|Shader Error|INVALID_FRAMEBUFFER_OPERATION/.test(msg.text()))
      errors.push(msg.text().slice(-240))
  })
  page.setDefaultTimeout(9000)
  const action = (name, role = 'button') => page.getByRole(role, { name, exact: true })
  const click = async (name, role) => {
    const target = action(name, role)
    if (mobile) await target.tap()
    else await target.click()
  }
  const wait = (n) => page.waitForTimeout(n)
  const shot = async (name) => {
    await wait(280)
    await page.screenshot({ path: file(name + '.jpg'), quality: 91 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  const stats = {}
  const profile = async (name, ms) => {
    const result = await page.evaluate(
      (ms) =>
        new Promise((resolve) => {
          let start,
            last,
            frames = []
          function step(now) {
            if (start === undefined) start = now
            if (last !== undefined) frames.push(now - last)
            last = now
            if (now - start < ms) return requestAnimationFrame(step)
            frames.sort((a, b) => a - b)
            resolve({
              count: frames.length,
              avgFps: (frames.length * 1000) / (now - start),
              p95Ms: frames[Math.floor(frames.length * 0.95)],
              maxMs: frames.at(-1),
              over50Ms: frames.filter((t) => t > 50).length,
            })
          }
          requestAnimationFrame(step)
        }),
      ms,
    )
    stats[name] = result
    assert.ok(result.count > 3)
  }
  async function findPlace(text) {
    await click('全校地图')
    await page.getByLabel('搜索地点').fill(text)
    await page.getByLabel('搜索地点').press('Enter')
    await page.locator('.focus-place img').evaluate((img) => img.decode())
  }
  try {
    await page.goto(STUDENT_WEB + '/campus-3d')
    await page.locator('[data-state=walking]').waitFor({ timeout: 60000 })
    await wait(1400)
    await shot('gate')
    if (!mobile) {
      // Stone gate pillar, to the right of the central opening.
      await page.mouse.click(viewport.width * 0.722, viewport.height * 0.456)
      await page.locator('.focus-place h3').filter({ hasText: '西南大门' }).waitFor()
      await click('关闭地图')
      await page.keyboard.press('m')
    } else await click('展开全校地图')
    await shot('atlas')
    const before = await page.locator('.paper g').first().getAttribute('transform')
    await click('地图旋转')
    await click('放大地图')
    assert.notEqual(await page.locator('.paper g').first().getAttribute('transform'), before)
    await click('全校概览')
    await click('教学')
    const search = page.getByLabel('搜索地点')
    await search.fill('mingli3')
    await search.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true })
    assert.equal(await page.locator('.focus-place').count(), 0)
    await page.getByLabel('搜索地点').press('Enter')
    await page.locator('.focus-place h3').filter({ hasText: '明理园3号楼' }).waitFor()
    await page.locator('.focus-place img').evaluate((img) => img.decode())
    await shot('place')
    await click('风景优先')
    await click('自动行走')
    await page.locator('.trip-main span').filter({ hasText: '剩余' }).waitFor({ timeout: 20000 })
    await profile('navigation', 2400)
    await shot('route')
    await click('暂停行程')
    await click('继续行程')
    await page.keyboard.press('ArrowUp')
    await action('自动行走').waitFor()
    await click('结束导航')
    await click('自动游览')
    assert.equal(await page.locator('.itinerary').count(), 5)
    await shot('itineraries')
    await page.locator('.itinerary').filter({ hasText: '三鉴湖风光' }).click()
    await shot('lake')
    await click('下一景点')
    await page.locator('.trip-main b').filter({ hasText: '三鉴湖观景台' }).waitFor()
    await click('上一景点')
    await page.locator('.trip-main b').filter({ hasText: '三鉴湖' }).waitFor()
    await click('结束游览')
    await click('环境设置')
    await click('自动流逝')
    const start = await page.locator('.sky-card strong').innerText()
    await page.waitForFunction((v) => document.querySelector('.sky-card strong')?.innerText !== v, start)
    await click('北京时间')
    await click('黄昏')
    await wait(500)
    await shot('sunset')
    await click('夜晚')
    await click('小雨')
    await wait(1800)
    await shot('rain')
    await click('收起面板')
    await profile('rainAtNight', 3100)
    await shot('night')
    await click('环境设置')
    await click('清晨')
    for (const k of ['晨雾', '雨后初晴', '多云', '阴天', '晴天']) await click(k)
    await click('恢复午后晴天')
    await click('收起面板')
    await click('环境音')
    await click('开启环境音', 'switch')
    assert.equal(await action('开启环境音', 'switch').getAttribute('aria-checked'), 'true')
    await shot('sound')
    await click('收起面板')
    await click('航拍模式')
    await click('自由飞行')
    await wait(2450)
    await shot('fly')
    await click('环绕前方')
    await wait(2300)
    await profile('orbit', 3100)
    if (mobile) await click('自由飞行')
    else {
      await click('暂停行程')
      await page.mouse.move(600, 350)
      await page.mouse.down()
      await page.mouse.move(680, 360, { steps: 6 })
      await page.mouse.up()
      await action('环绕前方').waitFor()
      await page.waitForFunction(() => document.querySelector('.marker').style.transform !== '')
      const heading = await page.locator('.marker').evaluate((e) => e.style.transform)
      await page.mouse.move(500, 360)
      await page.mouse.down()
      await page.mouse.move(600, 360, { steps: 4 })
      await page.mouse.up()
      await page.waitForFunction((v) => document.querySelector('.marker').style.transform !== v, heading)
    }
    await click('摄影模式')
    for (const label of ['曝光补偿', '背景虚化', '焦距']) {
      await page.getByRole('slider', { name: label, exact: true }).press('ArrowRight')
    }
    await click('收藏机位')
    await shot('photo')
    await click('收起面板')
    await click('隐藏界面')
    await page.locator('.desk').waitFor({ state: 'hidden' })
    await page.mouse.click(100, 200)
    await action('摄影模式').waitFor()
    const download = page.waitForEvent('download', { timeout: 45000 })
    await click('保存照片')
    const image = await download
    await image.saveAs(file('capture.png'))
    const png = fs.readFileSync(file('capture.png'))
    const width = png.readUInt32BE(16),
      height = png.readUInt32BE(20)
    assert.ok(Math.abs(width / height - viewport.width / viewport.height) < 0.002)
    assert.ok([1280, 1920, 3840].includes(Math.max(width, height)))
    stats.capture = { width, height }
    await click('摄影模式')
    await click('退出摄影')
    await click('返回地面')
    await page.locator('.trip').waitFor({ state: 'hidden', timeout: 18000 })
    await findPlace('校训石')
    await click('直接前往')
    await click('摄影模式')
    await click('收起面板')
    await findPlace('西南大门')
    await click('自动行走')
    await action('保存照片').waitFor({ state: 'hidden' })
    await page.getByLabel('行程倍速').selectOption('2')
    await page.locator('.trip').waitFor({ state: 'hidden', timeout: 25000 })
    await page.locator('.toast').filter({ hasText: '已抵达' }).waitFor()
    await click('自动游览')
    await page.locator('.itinerary').last().click()
    await page.getByLabel('行程倍速').selectOption('2')
    await wait(1800)
    await click('下一景点')
    await wait(1000)
    await shot('sky')
    await profile('aerialTour', 3600)
    await click('暂停行程')
    await click('继续行程')
    await click('返回地面')
    await page.locator('.trip').waitFor({ state: 'hidden', timeout: 16000 })
    await click('暂停漫游')
    await click('回到西南大门')
    await page.locator('.name small').filter({ hasText: '西南大门' }).waitFor()
    await page.getByRole('link', { name: '返回首页' }).click()
    await page.locator('a.hero-3d').waitFor()
    assert.deepEqual(errors, [])
    console.log(prefix, 'OK', JSON.stringify(stats))
    fs.writeFileSync(file('experience.json'), JSON.stringify(stats, null, 2))
  } catch (error) {
    await page.screenshot({ path: file('failed.png') })
    console.log((await page.locator('main').innerText()).slice(-460), errors)
    throw error
  } finally {
    await page.close()
  }
}
launchBrowser()
  .then(async (browser) => {
    try {
      for (const mobile of [false, true]) await verify(browser, mobile)
    } finally {
      await browser.close()
    }
  })
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
