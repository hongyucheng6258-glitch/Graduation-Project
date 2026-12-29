// Exercise only public inputs, including the mobile joystick and photo export.
const { launchBrowser, STUDENT_WEB } = require('./system-support.cjs')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const output =
  process.env.CAMPUS_TEST_OUTPUT || path.join(require('node:os').tmpdir(), 'campus-browser-checks')
fs.mkdirSync(output, { recursive: true })
async function test(browser, mobile) {
  const p = await browser.newPage({
    viewport: mobile ? { width: 393, height: 852 } : { width: 1440, height: 860 },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
    acceptDownloads: true,
  })
  const tag = mobile ? 'touch' : 'desktop'
  const file = (k) => path.join(output, 'walker-' + tag + '-' + k)
  const shot = (k) => p.screenshot({ path: file(k + '.jpg'), quality: 93 })
  const btn = (name, role = 'button') => p.getByRole(role, { name, exact: true })
  const click = async (name, role) => (mobile ? btn(name, role).tap() : btn(name, role).click())
  const pause = (n) => p.waitForTimeout(n)
  const errors = [],
    assets = []
  const position = async () => {
    const box = await p.locator('.mini-paper').getAttribute('viewBox')
    return box.split(/[, ]+/).slice(0, 2).map(Number)
  }
  const travel = async (start) => {
    const [x, z] = await position()
    return Math.hypot(x - start[0], z - start[1])
  }
  const session = mobile ? await p.context().newCDPSession(p) : null
  const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (/GL_INVALID|Shader Error|INVALID_FRAMEBUFFER|WebGL: CONTEXT_LOST/.test(m.text()))
      errors.push(m.text().slice(-300))
  })
  // Static servers can return the SPA's index page with HTTP 200 for
  // omitted assets. Catch this even for an optional medium mesh or atlas.
  p.on('response', (r) => {
    const name = new URL(r.url()).pathname
    if (!/^\/models\/(walker\/|campus\/(atelier-|relief\.ktx2))/.test(name)) return
    if (!r.ok() || r.headers()['content-type']?.includes('text/html')) errors.push(name)
  })
  p.on('request', (r) => {
    if (/\/walker\/|atelier-|relief.ktx2/.test(r.url())) assets.push(new URL(r.url()).pathname)
  })
  p.setDefaultTimeout(13000)
  const loaded = async () => {
    await btn('切换第一人称').waitFor()
    await p.locator('.avatar-loading').waitFor({ state: 'hidden', timeout: 30000 })
    await pause(380)
    assert.ok(await btn('切换第一人称').isVisible())
  }
  const checkWidth = async () => {
    assert.ok(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll('.dock,.sheet,.skybar,.wardrobe')].every(
            (o) =>
              o.getBoundingClientRect().right <= innerWidth + 1 &&
              o.getBoundingClientRect().left >= -1 &&
              o.scrollWidth <= o.clientWidth + 1,
          ),
      ),
    )
  }
  try {
    await p.goto(STUDENT_WEB + '/campus-3d')
    await p.locator('main[data-state=walking]').waitFor({ timeout: 60000 })
    await pause(1200)
    assert.equal(assets.length, 0)
    if (!mobile) {
      // First request fails. Keep the campus interactive, then retry in place.
      await p.route('**/models/campus/atelier-student.glb', (r) => r.abort(), { times: 1 })
      await p.keyboard.press('v')
      await p.locator('.toast').filter({ hasText: '已恢复第一人称' }).waitFor()
      await btn('切换第三人称').waitFor()
      await click('切换第三人称')
    } else await click('切换第三人称')
    await loaded()
    assert.ok(assets.includes('/models/campus/atelier-student.glb'))
    assert.equal(await p.locator('.toast').filter({ hasText: '已恢复第一人称' }).count(), 0)
    await shot('gate')
    if (!mobile) {
      await p.mouse.move(592, 379)
      await p.mouse.wheel(0, -155)
      await pause(470)
    }
    await click('人物与视角')
    await checkWidth()
    if (!mobile) assert.ok(Number(await p.getByLabel('跟随距离').inputValue()) < 3.55)
    const movement = p.locator('.follow-options summary')
    await movement.click()
    await click('慢走')
    await click('左肩')
    await movement.filter({ hasText: '慢走 · 左肩' }).waitFor()
    assert.equal(await btn('左肩').getAttribute('aria-pressed'), 'true')
    await click('快走')
    await click('右肩')
    await p.getByLabel('视角灵敏度').fill('1.25')
    await movement.filter({ hasText: '快走 · 右肩' }).waitFor()
    await p.locator('.follow-options small').filter({ hasText: '125%' }).waitFor()
    assert.equal(await p.getByLabel('视角灵敏度').inputValue(), '1.25')
    await checkWidth()
    await shot('camera')
    await movement.click()
    await click('短发女生')
    await p.locator('.wardrobe button[aria-pressed=true]').filter({ hasText: '短发女生' }).waitFor()
    await loaded()
    await click('造型3')
    await click('松绿')
    await pause(470)
    await shot('wardrobe')
    await click('盘发女生')
    await pause(300)
    await loaded()
    await click('背包男生')
    await click('造型1')
    await click('米白')
    await click('继续探索')
    if (mobile) {
      await click('切换跑步')
      await click('跳跃')
    } else await p.keyboard.press('Space')
    await pause(255)
    await shot('jump')
    await pause(500)
    await click('环境设置')
    await click('大雪')
    await p.locator('.weather-heading small').filter({ hasText: '积雪较厚' }).waitFor()
    await click('收起面板')
    await shot('winter')
    const start = await position()
    if (mobile) {
      const box = await p.getByLabel('移动摇杆').boundingBox()
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2
      await touch('touchStart', { x, y, id: 1 })
      await touch('touchMove', { x, y: y - 35, id: 1 })
    } else {
      await p.keyboard.down('Shift')
      await p.keyboard.down('w')
    }
    const frames = await p.evaluate(
      () =>
        new Promise((resolve) => {
          let start, last
          const times = []
          function frame(t) {
            start ??= t
            if (last !== undefined) times.push(t - last)
            last = t
            if (t - start < 4700) return requestAnimationFrame(frame)
            times.sort((a, b) => a - b)
            resolve({
              count: times.length,
              avgFps: (1000 * times.length) / (t - start),
              p95Ms: times[Math.floor(times.length * 0.95)],
              maxMs: times.at(-1),
              over50Ms: times.filter((n) => n > 50).length,
            })
          }
          requestAnimationFrame(frame)
        }),
    )
    if (mobile) await touch('touchEnd')
    else {
      await p.keyboard.up('w')
      await p.keyboard.up('Shift')
    }
    await pause(310)
    frames.metres = await travel(start)
    assert.ok(frames.count > 3 && frames.metres > 8 && frames.metres < 25, JSON.stringify(frames))
    await shot('walk')
    const before = await p.locator('.marker').first().getAttribute('style')
    if (mobile) {
      await touch('touchStart', { x: 299, y: 280, id: 1 })
      await touch('touchMove', { x: 256, y: 280, id: 1 })
      await touch('touchEnd')
    } else {
      await p.mouse.move(628, 393)
      await p.mouse.down()
      await p.mouse.move(576, 393, { steps: 6 })
      await p.mouse.up()
    }
    await pause(285)
    assert.notEqual(await p.locator('.marker').first().getAttribute('style'), before)
    await click('环境设置')
    await click('大雨')
    await p.locator('.weather-heading small').filter({ hasText: '多处积水' }).waitFor()
    await click('收起面板')
    await pause(820)
    await shot('rain')
    await click('摄影模式')
    await click('招手')
    await click('高清长边 · 1920')
    await click('收起面板')
    await pause(800)
    await shot('pose')
    if (!mobile) {
      const saved = p.waitForEvent('download', { timeout: 45000 })
      await click('保存照片')
      await (await saved).saveAs(file('capture.png'))
      const png = fs.readFileSync(file('capture.png'))
      assert.ok(png.length > 50000)
      assert.equal(Math.max(png.readUInt32BE(16), png.readUInt32BE(20)), 1920)
    }
    await click('摄影模式')
    await click('收藏机位')
    await click('人物入镜', 'switch')
    await p.locator('[role=switch][aria-checked=false]').filter({ hasText: '人物入镜' }).waitFor()
    await click('收起面板')
    await pause(280)
    await shot('no-person')
    await click('切换第一人称')
    await click('摄影模式')
    await p.locator('.saved > button').first().click()
    await loaded()
    await p.locator('[role=switch][aria-checked=true]').filter({ hasText: '人物入镜' }).waitFor()
    assert.equal(await btn('招手').getAttribute('aria-pressed'), 'true')
    await click('退出摄影')
    const launch = await position()
    await click('航拍模式')
    await click('自由飞行')
    await pause(2500)
    await shot('air')
    await click('返回地面')
    await p.locator('.trip').waitFor({ state: 'hidden', timeout: 17000 })
    await loaded()
    await shot('land')
    assert.ok((await travel(launch)) < 0.1)
    if (!mobile) {
      await click('全校地图')
      await p.getByLabel('搜索地点').fill('mingli3')
      await p.getByLabel('搜索地点').press('Enter')
      await click('自动行走')
      await p.locator('.trip-main span').filter({ hasText: '剩余' }).waitFor({ timeout: 20000 })
      await pause(1300)
      await p.keyboard.press('Space')
      await btn('继续行程').waitFor()
      const atRest = await position()
      await pause(400)
      assert.ok((await travel(atRest)) < 0.1)
      await p.keyboard.press('Space')
      await btn('暂停行程').waitFor()
      await pause(1060)
      assert.ok((await travel(atRest)) > 1)
      await shot('guide')
      await p.keyboard.press('ArrowUp')
      await btn('自动行走').waitFor()
      await click('结束导航')
      await click('自动游览')
      await p.locator('.itinerary').filter({ hasText: '三鉴湖风光' }).click()
      await click('下一景点')
      await p.locator('.trip-main b').filter({ hasText: '三鉴湖观景台' }).waitFor()
      await shot('tour')
      await click('结束游览')
    }
    await click('切换第一人称')
    await btn('切换第三人称').waitFor()
    if (mobile) {
      await p.setViewportSize({ width: 320, height: 680 })
      await click('人物与视角')
      await checkWidth()
      await shot('small')
    }
    assert.deepEqual(errors, [])
    console.log(tag, JSON.stringify(frames))
    fs.writeFileSync(file('stats.json'), JSON.stringify({ frames, assets }, null, 2))
  } catch (e) {
    await shot('failure')
    console.error(tag, errors, (await p.locator('main').innerText()).slice(-410))
    throw e
  } finally {
    await p.close()
  }
}
async function run() {
  const b = await launchBrowser()
  try {
    for (const mobile of [false, true]) await test(b, mobile)
  } finally {
    await b.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
